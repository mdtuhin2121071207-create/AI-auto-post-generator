import { validateExternalHttpUrl } from '../utils/urlImporter.ts';
import {
  checkRateLimit,
  isAuthorizedAccessCode,
  redactSecrets,
  type ServiceResponse,
} from './phoneImportService.ts';

export type PageSpeedStrategy = 'mobile' | 'desktop';

export interface PageSpeedAuditItem {
  id: string;
  title: string;
  displayValue?: string;
  score: number | null;
}

export interface PageSpeedReport {
  url: string;
  strategy: PageSpeedStrategy;
  fetchedAt: string;
  scores: {
    performance: number;
    accessibility: number;
    bestPractices: number;
    seo: number;
  };
  metrics: {
    fcp: string;
    lcp: string;
    cls: string;
    tbt: string;
  };
  opportunities: PageSpeedAuditItem[];
}

export interface PageSpeedRequestPayload {
  url?: unknown;
  strategy?: unknown;
}

function redactAllKeys(input: string): string {
  let out = redactSecrets(input);
  const psKey = process.env.PAGESPEED_API_KEY?.trim();
  if (psKey && psKey.length >= 4) {
    out = out.split(psKey).join('[REDACTED]');
  }
  return out.replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]');
}

function getPageSpeedApiKey(): string | undefined {
  const key = process.env.PAGESPEED_API_KEY?.trim();
  if (!key || key === 'MY_PAGESPEED_API_KEY') {
    return undefined;
  }
  return key;
}

function toPctScore(rawScore: unknown): number {
  if (typeof rawScore !== 'number' || Number.isNaN(rawScore)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(rawScore * 100)));
}

export function parsePageSpeedApiResponse(
  rawJson: unknown,
  strategy: PageSpeedStrategy,
  fallbackUrl: string
): PageSpeedReport {
  const data = (rawJson ?? {}) as Record<string, unknown>;
  const lighthouse = (data.lighthouseResult ?? {}) as Record<string, unknown>;
  const categories = (lighthouse.categories ?? {}) as Record<
    string,
    { score?: unknown } | undefined
  >;
  const audits = (lighthouse.audits ?? {}) as Record<
    string,
    | {
        id?: string;
        title?: string;
        score?: number | null;
        displayValue?: string;
        details?: { type?: string };
      }
    | undefined
  >;

  const finalUrl =
    (typeof lighthouse.finalDisplayedUrl === 'string' && lighthouse.finalDisplayedUrl) ||
    (typeof lighthouse.finalUrl === 'string' && lighthouse.finalUrl) ||
    (typeof data.id === 'string' && data.id) ||
    fallbackUrl;

  const scores = {
    performance: toPctScore(categories.performance?.score),
    accessibility: toPctScore(categories.accessibility?.score),
    bestPractices: toPctScore(categories['best-practices']?.score),
    seo: toPctScore(categories.seo?.score),
  };

  const metrics = {
    fcp: audits['first-contentful-paint']?.displayValue || '—',
    lcp: audits['largest-contentful-paint']?.displayValue || '—',
    cls: audits['cumulative-layout-shift']?.displayValue || '—',
    tbt: audits['total-blocking-time']?.displayValue || '—',
  };

  const candidateIds = [
    'render-blocking-resources',
    'unused-javascript',
    'unused-css-rules',
    'modern-image-formats',
    'uses-optimized-images',
    'uses-responsive-images',
    'color-contrast',
    'target-size',
    'font-size',
    'image-aspect-ratio',
    'meta-description',
    'is-crawlable',
  ];

  const opportunities: PageSpeedAuditItem[] = [];
  for (const id of candidateIds) {
    const audit = audits[id];
    if (!audit || typeof audit.title !== 'string') continue;
    if (typeof audit.score === 'number' && audit.score < 0.9) {
      opportunities.push({
        id,
        title: audit.title,
        displayValue: audit.displayValue,
        score: Math.round(audit.score * 100),
      });
    }
    if (opportunities.length >= 4) break;
  }

  return {
    url: finalUrl,
    strategy,
    fetchedAt: new Date().toISOString(),
    scores,
    metrics,
    opportunities,
  };
}

function getPageSpeedTimeoutMs(): number {
  const isServerless = Boolean(
    process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  return isServerless ? 9000 : 25000;
}

export async function processPageSpeedRequest(
  payload: PageSpeedRequestPayload,
  accessCode: string | null | undefined,
  clientIp: string,
  fetchImpl: typeof fetch = fetch
): Promise<ServiceResponse> {
  if (!isAuthorizedAccessCode(accessCode)) {
    return {
      status: 401,
      body: {
        error: 'Private studio passcode required.',
        requiresAuth: true,
      },
    };
  }

  if (!checkRateLimit('pagespeed', clientIp, 15, 60 * 1000)) {
    return {
      status: 429,
      body: {
        error: 'Too many PageSpeed checks right now. Please wait a minute and try again.',
      },
    };
  }

  const rawUrl = typeof payload.url === 'string' ? payload.url.trim() : '';
  const urlCheck = validateExternalHttpUrl(rawUrl);
  if (!urlCheck.valid || !urlCheck.normalizedUrl) {
    return {
      status: 400,
      body: { error: urlCheck.error || 'Please enter a valid http(s) URL.' },
    };
  }

  const strategy: PageSpeedStrategy =
    payload.strategy === 'desktop' ? 'desktop' : 'mobile';

  const endpoint = new URL(
    'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
  );
  endpoint.searchParams.set('url', urlCheck.normalizedUrl);
  endpoint.searchParams.set('strategy', strategy);
  endpoint.searchParams.append('category', 'performance');
  endpoint.searchParams.append('category', 'accessibility');
  endpoint.searchParams.append('category', 'best-practices');
  endpoint.searchParams.append('category', 'seo');

  const apiKey = getPageSpeedApiKey();
  if (apiKey) {
    endpoint.searchParams.set('key', apiKey);
  }

  const timeoutMs = getPageSpeedTimeoutMs();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    const data = (await response.json().catch(() => ({}))) as {
      error?: { message?: string; code?: number };
    };

    if (!response.ok) {
      const apiMsg = redactAllKeys(
        data?.error?.message || `PageSpeed API HTTP ${response.status}`
      );
      const isQuotaError = response.status === 429 || /quota/i.test(apiMsg);
      return {
        status: response.status >= 400 && response.status < 600 ? response.status : 502,
        body: {
          error: isQuotaError
            ? 'Google PageSpeed daily quota reached without an API key. Add PAGESPEED_API_KEY in Secrets / Netlify Environment Variables.'
            : apiMsg,
          hasApiKey: Boolean(apiKey),
        },
      };
    }

    const report = parsePageSpeedApiResponse(data, strategy, urlCheck.normalizedUrl);
    return {
      status: 200,
      body: {
        report,
        hasApiKey: Boolean(apiKey),
      },
    };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'PageSpeed Insights request timed out. Please try Mobile and Desktop separately.'
          : redactAllKeys(err.message)
        : 'Failed to contact PageSpeed Insights API.';
    return {
      status: 504,
      body: {
        error: msg,
        hasApiKey: Boolean(apiKey),
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
