import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  ConnectedBlog,
  ScheduledBulkJob,
  UserWorkspaceConfig,
} from '../types/automation';
import type { UILanguage } from '../types/phone';
import {
  buildScheduledSlots,
  formatRelativeCountdown,
  parseBulkUrlsInput,
} from '../utils/bulkScheduler';

interface BulkScheduleViewProps {
  lang: UILanguage;
  workspace: UserWorkspaceConfig | null;
  scheduledJobs: ScheduledBulkJob[];
  googleBloggerConnected: boolean;
  runningJobId: string | null;
  onScheduleBatch: (
    items: Array<{
      sourceUrl: string;
      topicTitle: string;
      blogId?: string;
      blogName: string;
      blogUrl?: string;
      labels: string[];
      rewriteMode: 'balanced' | 'distinct';
      saveAsDraft: boolean;
      autoIndex: boolean;
      scheduledForIso: string;
    }>
  ) => Promise<void>;
  onRunJobNow: (job: ScheduledBulkJob) => void;
  onRunDueJobsNow: () => void;
  onRetryJob: (job: ScheduledBulkJob) => void;
  onDeleteJob: (job: ScheduledBulkJob) => void;
  onConnectGoogle: () => void;
}

function getDefaultLocalDateTimeValue(): string {
  const d = new Date(Date.now() + 5 * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function BulkScheduleView({
  lang,
  workspace,
  scheduledJobs,
  googleBloggerConnected,
  runningJobId,
  onScheduleBatch,
  onRunJobNow,
  onRunDueJobsNow,
  onRetryJob,
  onDeleteJob,
  onConnectGoogle,
}: BulkScheduleViewProps) {
  const blogs: ConnectedBlog[] = workspace?.blogs || [];
  const defaultBlogId = workspace?.selectedBlogId || blogs[0]?.id || '';

  const [selectedBlogId, setSelectedBlogId] = useState(defaultBlogId);
  const [urlsText, setUrlsText] = useState('');
  const [labelsInput, setLabelsInput] = useState('Mobile Price in Bangladesh, Smartphone');
  const [firstPostAt, setFirstPostAt] = useState(getDefaultLocalDateTimeValue);
  const [gapMinutes, setGapMinutes] = useState(180);
  const [rewriteMode, setRewriteMode] = useState<'balanced' | 'distinct'>('distinct');
  const [saveAsDraft, setSaveAsDraft] = useState(false);
  const [autoIndex, setAutoIndex] = useState(workspace?.autoIndexEnabled !== false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeBlog =
    blogs.find((b) => b.id === (selectedBlogId || defaultBlogId)) ||
    (workspace?.selectedBlogName
      ? {
          id: workspace.selectedBlogId || '',
          name: workspace.selectedBlogName,
          url: workspace.selectedBlogUrl || '',
        }
      : { id: '', name: 'Mobile Dokanas', url: '' });

  const savedLabels = workspace?.savedLabels?.length
    ? workspace.savedLabels
    : ['Mobile Price in Bangladesh', 'Xiaomi', 'Samsung', 'Apple', 'Infinix', 'Vivo'];

  const handleToggleLabelChip = (label: string) => {
    const current = labelsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (current.some((c) => c.toLowerCase() === label.toLowerCase())) {
      setLabelsInput(
        current.filter((c) => c.toLowerCase() !== label.toLowerCase()).join(', ')
      );
    } else {
      setLabelsInput([...current, label].slice(0, 15).join(', '));
    }
  };

  const handleFillSampleUrls = () => {
    setUrlsText(
      [
        'https://www.mobiledokan.co/product/apple-iphone-18-pro-max/',
        'https://www.mobiledokan.co/product/xiaomi-redmi-note-15-4g/',
      ].join('\n')
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const { items, rejectedLines } = parseBulkUrlsInput(urlsText, 50);
    if (items.length === 0) {
      setFeedback({
        type: 'err',
        text:
          lang === 'bn'
            ? 'কমপক্ষে ১টি সঠিক মোবাইল স্পেসিফিকেশন লিংক (https://...) প্রতি লাইনে দিন।'
            : 'Please paste at least one valid product URL (one per line).',
      });
      return;
    }

    const parsedDate = new Date(firstPostAt);
    const firstIso = Number.isNaN(parsedDate.getTime())
      ? new Date(Date.now() + 60_000).toISOString()
      : parsedDate.toISOString();

    const slots = buildScheduledSlots({
      items,
      firstPostAtIso: firstIso,
      gapMinutes,
    });

    const parsedLabels = labelsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);

    setIsSubmitting(true);
    try {
      await onScheduleBatch(
        slots.map((slot) => ({
          sourceUrl: slot.sourceUrl,
          topicTitle: slot.topicTitle,
          blogId: activeBlog.id,
          blogName: activeBlog.name,
          blogUrl: activeBlog.url,
          labels: parsedLabels,
          rewriteMode,
          saveAsDraft,
          autoIndex,
          scheduledForIso: slot.scheduledForIso,
        }))
      );
      setUrlsText('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'bn'
            ? `${slots.length}টি পোস্ট সফলভাবে শিডিউল কিউতে যোগ হয়েছে!${
                rejectedLines.length > 0 ? ` (${rejectedLines.length}টি অবৈধ লাইন বাদ দেওয়া হয়েছে)` : ''
              }`
            : `Scheduled ${slots.length} post(s) in your queue!${
                rejectedLines.length > 0 ? ` (${rejectedLines.length} invalid line(s) skipped)` : ''
              }`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to schedule posts.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const nowMs = Date.now();
  const scheduledPendingCount = scheduledJobs.filter((j) => j.status === 'scheduled').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'বাল্ক শিডিউল (Bulk schedule)' : 'Schedule topics & URLs'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'প্রতি লাইনে ১টি করে মোবাইল ওয়েবসাইটের লিংক দিন। নির্ধারিত সময় অনুযায়ী একটার পর একটা কপিরাইট-মুক্ত পোস্ট ব্লগারে পাবলিশ হয়ে অটো ইন্ডেক্স হবে।'
              : 'One phone URL per line. At each scheduled time, SpecPress extracts specs, rewrites with 100% SEO, posts to Blogger, and pings Search Console.'}
          </p>
        </div>

        {!googleBloggerConnected && (
          <button
            type="button"
            onClick={onConnectGoogle}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-amber-400/70 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>
              {lang === 'bn'
                ? 'অটো পোস্টের জন্য Google Blogger কানেক্ট করুন'
                : 'Connect Google Blogger for auto-post'}
            </span>
          </button>
        )}
      </div>

      {/* Schedule Form Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="bulk-blog-select"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'bn' ? 'টার্গেট ব্লগ (Blog)' : 'Blog'}
            </label>
            <select
              id="bulk-blog-select"
              value={selectedBlogId || defaultBlogId}
              onChange={(e) => setSelectedBlogId(e.target.value)}
              className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            >
              {blogs.length > 0 ? (
                blogs.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.url.replace(/^https?:\/\//, '').replace(/\/$/, '')})
                  </option>
                ))
              ) : (
                <option value="">
                  {activeBlog.name} ({lang === 'bn' ? 'Settings-এ কানেক্ট করুন' : 'Connect in Settings'})
                </option>
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="bulk-rewrite-select"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'bn' ? 'কপিরাইট-মুক্ত রিরাইট মোড' : 'Originality Rewrite Mode'}
            </label>
            <select
              id="bulk-rewrite-select"
              value={rewriteMode}
              onChange={(e) => setRewriteMode(e.target.value as 'balanced' | 'distinct')}
              className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            >
              <option value="distinct">
                {lang === 'bn'
                  ? 'ডিস্টিংক্ট (সম্পূর্ণ নিজস্ব ভাষা — প্রস্তাবিত)'
                  : 'Distinct (Fresh original wording — Recommended)'}
              </option>
              <option value="balanced">
                {lang === 'bn' ? 'ব্যালেন্সড (Balanced)' : 'Balanced Rewrite'}
              </option>
            </select>
          </div>
        </div>

        {/* URLs Textarea */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="bulk-urls-textarea"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              {lang === 'bn'
                ? 'মোবাইল ওয়েবসাইটের লিংকসমূহ (সর্বোচ্চ ৫০টি, প্রতি লাইনে ১টি)'
                : 'Phone URLs (max 50, one per line)'}
            </label>
            <button
              type="button"
              onClick={handleFillSampleUrls}
              className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
            >
              {lang === 'bn' ? 'স্যাম্পল লিংক বসান' : 'Insert sample URLs'}
            </button>
          </div>
          <textarea
            id="bulk-urls-textarea"
            rows={5}
            value={urlsText}
            onChange={(e) => setUrlsText(e.target.value)}
            placeholder={
              'https://www.mobiledokan.co/product/apple-iphone-18-pro-max/\nhttps://www.mobiledokan.co/product/xiaomi-redmi-note-15-4g/'
            }
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
          />
        </div>

        {/* Labels */}
        <div className="space-y-2">
          <label
            htmlFor="bulk-labels-input"
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            {lang === 'bn' ? 'ব্লগার লেভেলস (কমা দিয়ে আলাদা করুন)' : 'Labels (comma separated)'}
          </label>
          <input
            id="bulk-labels-input"
            type="text"
            value={labelsInput}
            onChange={(e) => setLabelsInput(e.target.value)}
            placeholder="Mobile Price in Bangladesh, Smartphone, Xiaomi"
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {savedLabels.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => handleToggleLabelChip(lbl)}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
              >
                + {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* First post at + Gap between posts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="bulk-first-post-at"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'bn' ? 'প্রথম পোস্টের সময় (First post at)' : 'First post at'}
            </label>
            <input
              id="bulk-first-post-at"
              type="datetime-local"
              value={firstPostAt}
              onChange={(e) => setFirstPostAt(e.target.value)}
              className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:border-orange-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'টাইমজোন:' : 'Timezone:'} {workspace?.timezone || 'Asia/Dhaka'}
            </p>
          </div>

          <div>
            <label
              htmlFor="bulk-gap-minutes"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'bn'
                ? 'দুই পোস্টের মাঝে বিরতি (মিনিট)'
                : 'Gap between posts (minutes)'}
            </label>
            <input
              id="bulk-gap-minutes"
              type="number"
              min={1}
              max={10080}
              value={gapMinutes}
              onChange={(e) => setGapMinutes(Math.max(1, Number(e.target.value) || 1))}
              className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:border-orange-500 focus:outline-none"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {[
                { m: 5, label: '5m' },
                { m: 30, label: '30m' },
                { m: 60, label: '1h (60m)' },
                { m: 180, label: '3h (180m)' },
              ].map((preset) => (
                <button
                  key={preset.m}
                  type="button"
                  onClick={() => setGapMinutes(preset.m)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                    gapMinutes === preset.m
                      ? 'bg-orange-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Checkboxes */}
        <div className="space-y-2.5 pt-1">
          <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={saveAsDraft}
              onChange={(e) => setSaveAsDraft(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            <span>
              {lang === 'bn'
                ? 'ব্লগারে ড্রাফট হিসেবে সেভ করুন (পাবলিশের আগে রিভিউ করার জন্য)'
                : 'Save to Blogger as draft (review before publishing)'}
            </span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoIndex}
              onChange={(e) => setAutoIndex(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            <span>
              {lang === 'bn'
                ? 'পোস্ট পাবলিশ হওয়ার সাথে সাথে Google Search Console-এ অটো ইন্ডেক্স রিকোয়েস্ট পাঠান'
                : 'Auto-submit to Google Search Console right after publishing'}
            </span>
          </label>
        </div>

        {feedback && (
          <div
            role={feedback.type === 'err' ? 'alert' : 'status'}
            className={`rounded-lg border px-3.5 py-2.5 text-xs ${
              feedback.type === 'err'
                ? 'border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                : 'border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-orange-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-orange-500 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{lang === 'bn' ? 'শিডিউল করুন (Schedule)' : 'Schedule'}</span>
          </button>

          {urlsText.trim() && (
            <button
              type="button"
              onClick={() => setUrlsText('')}
              className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {lang === 'bn' ? 'মুছুন' : 'Clear'}
            </button>
          )}
        </div>
      </form>

      {/* Live Scheduled Queue Table */}
      <section
        aria-label="Scheduled bulk queue"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'শিডিউল কিউ (Scheduled Queue)' : 'Scheduled Queue'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'ট্যাব খোলা থাকলে নির্ধারিত সময়ে অটোমেটিক একটার পর একটা পোস্ট হবে, অথবা এখনই "Run Now" চাপুন।'
                : 'Runs automatically on time while open, or click Run Now to publish immediately.'}
            </p>
          </div>
          {scheduledPendingCount > 0 && (
            <button
              type="button"
              onClick={onRunDueJobsNow}
              disabled={Boolean(runningJobId)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'বকেয়াগুলো এখনই চালান' : 'Run Due Now'}</span>
            </button>
          )}
        </div>

        {scheduledJobs.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'কোনো শিডিউল কিউ নেই। উপরের ফর্মে মোবাইল লিংক দিয়ে Schedule বাটনে ক্লিক করুন।'
              : 'Your schedule queue is empty. Paste phone URLs above and click Schedule.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
            {scheduledJobs.map((job) => {
              const isRunning = runningJobId === job.id || job.status === 'publishing';
              return (
                <div
                  key={job.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/35"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {job.topicTitle}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          job.status === 'published'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : job.status === 'publishing'
                              ? 'text-sky-600 dark:text-sky-400'
                              : job.status === 'failed'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {job.status === 'published'
                          ? lang === 'bn'
                            ? '· পাবলিশড'
                            : '· Published'
                          : job.status === 'publishing'
                            ? lang === 'bn'
                              ? '· পাবলিশ হচ্ছে...'
                              : '· Publishing...'
                            : job.status === 'failed'
                              ? lang === 'bn'
                                ? '· ফেইল'
                                : '· Failed'
                              : `· ${formatRelativeCountdown(job.scheduledForIso, nowMs, lang)}`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{job.blogName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(job.scheduledForIso).toLocaleString('en-US', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {job.saveAsDraft && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{lang === 'bn' ? 'ড্রাফট' : 'Draft'}</span>
                        </>
                      )}
                      {job.autoIndex && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Search Console Auto-Index</span>
                        </>
                      )}
                    </div>

                    {job.errorMessage && (
                      <p className="text-xs text-rose-600 dark:text-rose-400">
                        {job.errorMessage}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {job.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => onRunJobNow(job)}
                        disabled={Boolean(runningJobId)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {isRunning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{lang === 'bn' ? 'এখনই পোস্ট' : 'Run now'}</span>
                      </button>
                    )}

                    {job.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => onRetryJob(job)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-400/70 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{lang === 'bn' ? 'আবার চেষ্টা' : 'Retry'}</span>
                      </button>
                    )}

                    {job.publishedPostUrl && (
                      <a
                        href={job.publishedPostUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${job.topicTitle}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}

                    {job.status === 'published' && !job.publishedPostUrl && (
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteJob(job)}
                      aria-label={`Remove ${job.topicTitle}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:border-rose-300 hover:text-rose-600 dark:text-slate-400 dark:hover:border-rose-800 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
