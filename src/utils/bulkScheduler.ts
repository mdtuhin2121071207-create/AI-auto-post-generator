import type {
  PublishedPostRecord,
  ScheduledBulkJob,
} from '../types/automation.ts';
import type { UILanguage } from '../types/phone.ts';

export interface ParsedBulkItem {
  sourceUrl: string;
  topicTitle: string;
  isUrl: boolean;
}

export interface ScheduledSlotItem extends ParsedBulkItem {
  scheduledForIso: string;
}

export interface WorkspaceMetrics {
  published: number;
  scheduled: number;
  publishingNow: number;
  needsAttention: number;
}

export function deriveTopicTitleFromInput(rawLine: string): string {
  const cleaned = rawLine.trim();
  if (!cleaned) return 'Smartphone Review';

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      const segments = parsed.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);
      const last = segments[segments.length - 1] || parsed.hostname;
      const slug = decodeURIComponent(last)
        .replace(/\.(html?|php|aspx)$/i, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (slug) {
        return slug
          .split(' ')
          .map((w) =>
            /^(4g|5g|hd|pro|max|ultra|plus|se|fe|ai|xl|nfc|lte|gt)$/i.test(w)
              ? w.toUpperCase()
              : w.charAt(0).toUpperCase() + w.slice(1)
          )
          .join(' ')
          .slice(0, 280);
      }
    } catch {
      // fall through
    }
  }

  return cleaned.slice(0, 280);
}

export function parseBulkUrlsInput(
  rawText: string,
  maxItems = 50
): { items: ParsedBulkItem[]; rejectedLines: string[] } {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const items: ParsedBulkItem[] = [];
  const rejectedLines: string[] = [];

  for (const line of lines) {
    if (items.length >= maxItems) break;

    if (/^(javascript|data|file|vbscript):/i.test(line)) {
      rejectedLines.push(line);
      continue;
    }

    const dedupeKey = line.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const isUrl = /^https?:\/\//i.test(line);
    if (isUrl) {
      try {
        const parsed = new URL(line);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          rejectedLines.push(line);
          continue;
        }
      } catch {
        rejectedLines.push(line);
        continue;
      }
    }

    items.push({
      sourceUrl: line.slice(0, 990),
      topicTitle: deriveTopicTitleFromInput(line),
      isUrl,
    });
  }

  return { items, rejectedLines };
}

export function buildScheduledSlots(options: {
  items: ParsedBulkItem[];
  firstPostAtIso: string;
  gapMinutes: number;
}): ScheduledSlotItem[] {
  const safeGapMinutes = Math.max(1, Math.min(10080, Math.round(options.gapMinutes || 60)));
  const startDate = new Date(options.firstPostAtIso);
  const startMs = Number.isNaN(startDate.getTime()) ? Date.now() + 60_000 : startDate.getTime();

  return options.items.map((item, idx) => ({
    ...item,
    scheduledForIso: new Date(startMs + idx * safeGapMinutes * 60_000).toISOString(),
  }));
}

export function findDueScheduledJobs(
  jobs: ScheduledBulkJob[],
  nowMs: number = Date.now()
): ScheduledBulkJob[] {
  return jobs
    .filter((job) => {
      if (job.status !== 'scheduled') return false;
      const targetMs = Date.parse(job.scheduledForIso);
      return !Number.isNaN(targetMs) && targetMs <= nowMs;
    })
    .sort((a, b) => Date.parse(a.scheduledForIso) - Date.parse(b.scheduledForIso));
}

export function formatRelativeCountdown(
  scheduledForIso: string,
  nowMs: number,
  lang: UILanguage
): string {
  const targetMs = Date.parse(scheduledForIso);
  if (Number.isNaN(targetMs)) {
    return lang === 'bn' ? 'সময় নির্ধারিত নয়' : 'Unscheduled';
  }
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return lang === 'bn' ? 'এখনই প্রস্তুত' : 'Due now';
  }
  const totalMins = Math.ceil(diffMs / 60_000);
  if (totalMins < 60) {
    return lang === 'bn' ? `${totalMins} মিনিট পর` : `in ${totalMins}m`;
  }
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours < 24) {
    return lang === 'bn'
      ? mins > 0
        ? `${hours} ঘণ্টা ${mins} মি. পর`
        : `${hours} ঘণ্টা পর`
      : mins > 0
        ? `in ${hours}h ${mins}m`
        : `in ${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return lang === 'bn'
    ? remHours > 0
      ? `${days} দিন ${remHours} ঘণ্টা পর`
      : `${days} দিন পর`
    : remHours > 0
      ? `in ${days}d ${remHours}h`
      : `in ${days}d`;
}

export function computeWorkspaceMetrics(
  posts: PublishedPostRecord[],
  jobs: ScheduledBulkJob[]
): WorkspaceMetrics {
  const published = posts.filter((p) => p.status === 'published' || p.status === 'draft').length;
  const scheduled = jobs.filter((j) => j.status === 'scheduled').length;
  const publishingNow = jobs.filter((j) => j.status === 'publishing').length;
  const needsAttention =
    jobs.filter((j) => j.status === 'failed').length +
    posts.filter((p) => p.status === 'failed' || p.indexingStatus === 'failed').length;

  return {
    published,
    scheduled,
    publishingNow,
    needsAttention,
  };
}
