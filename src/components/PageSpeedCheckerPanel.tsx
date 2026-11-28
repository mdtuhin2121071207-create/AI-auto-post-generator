import { useState } from 'react';
import { Gauge, Loader2, Monitor, Smartphone } from 'lucide-react';
import type { PageSpeedReport, PageSpeedStrategy } from '../server/pageSpeedService';
import type { UILanguage } from '../types/phone';

interface PageSpeedCheckerPanelProps {
  lang: UILanguage;
  accessCode?: string;
  onUnauthorized?: () => void;
}

type StrategySelection = 'both' | 'mobile' | 'desktop';

function getScoreBadgeClasses(score: number): {
  pill: string;
  bar: string;
} {
  if (score >= 90) {
    return {
      pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      bar: 'bg-emerald-600',
    };
  }
  if (score >= 50) {
    return {
      pill: 'border-amber-200 bg-amber-50 text-amber-800',
      bar: 'bg-amber-600',
    };
  }
  return {
    pill: 'border-rose-200 bg-rose-50 text-rose-800',
    bar: 'bg-rose-600',
  };
}

export function PageSpeedCheckerPanel({
  lang,
  accessCode,
  onUnauthorized,
}: PageSpeedCheckerPanelProps) {
  const [targetUrl, setTargetUrl] = useState('');
  const [strategyChoice, setStrategyChoice] = useState<StrategySelection>('both');
  const [isChecking, setIsChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reports, setReports] = useState<{
    mobile?: PageSpeedReport;
    desktop?: PageSpeedReport;
  } | null>(null);
  const [activeReportTab, setActiveReportTab] = useState<PageSpeedStrategy>('mobile');

  const fetchSingleStrategy = async (
    urlToCheck: string,
    strategy: PageSpeedStrategy
  ): Promise<PageSpeedReport> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (accessCode) {
      headers['x-access-code'] = accessCode;
    }

    const res = await fetch('/api/pagespeed-score', {
      method: 'POST',
      headers,
      body: JSON.stringify({ url: urlToCheck, strategy }),
    });

    const rawText = await res.text();
    let data: {
      report?: PageSpeedReport;
      error?: string;
      requiresAuth?: boolean;
    } = {};
    let parsedJson = false;
    try {
      data = JSON.parse(rawText) as typeof data;
      parsedJson = true;
    } catch {
      parsedJson = false;
    }

    if (res.status === 401 || data.requiresAuth) {
      onUnauthorized?.();
    }

    if (!parsedJson && (res.status === 404 || res.status === 405 || res.ok)) {
      throw new Error(
        lang === 'bn'
          ? 'লাইভ PageSpeed স্কোর চেক করতে প্রজেক্টটি GitHub থেকে Netlify-তে Deploy করুন (অথবা Netlify CLI দিয়ে) এবং PAGESPEED_API_KEY সেট করুন।'
          : 'Live PageSpeed checking requires Netlify Functions (deploy via GitHub or Netlify CLI) with PAGESPEED_API_KEY configured.'
      );
    }

    if (!res.ok || !data.report) {
      throw new Error(
        data.error ||
          (lang === 'bn'
            ? 'ওয়েবসাইটের স্কোর আনা যায়নি। লিংকটি সঠিক কিনা দেখুন।'
            : 'Could not retrieve PageSpeed scores for that URL.')
      );
    }

    return data.report;
  };

  const handleCheckScore = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = targetUrl.trim();
    if (!cleaned) {
      setErrorMsg(
        lang === 'bn'
          ? 'স্কোর দেখার জন্য একটি ওয়েবসাইটের লিংক (https://...) দিন।'
          : 'Please enter a valid website URL (https://...) to check scores.'
      );
      return;
    }

    setErrorMsg(null);
    setIsChecking(true);

    try {
      if (strategyChoice === 'both') {
        const [mobileRes, desktopRes] = await Promise.allSettled([
          fetchSingleStrategy(cleaned, 'mobile'),
          fetchSingleStrategy(cleaned, 'desktop'),
        ]);

        const nextReports: { mobile?: PageSpeedReport; desktop?: PageSpeedReport } = {};
        if (mobileRes.status === 'fulfilled') nextReports.mobile = mobileRes.value;
        if (desktopRes.status === 'fulfilled') nextReports.desktop = desktopRes.value;

        if (!nextReports.mobile && !nextReports.desktop) {
          const reason =
            mobileRes.status === 'rejected'
              ? mobileRes.reason
              : desktopRes.status === 'rejected'
                ? desktopRes.reason
                : new Error('PageSpeed check failed.');
          throw reason instanceof Error ? reason : new Error(String(reason));
        }

        setReports(nextReports);
        setActiveReportTab(nextReports.mobile ? 'mobile' : 'desktop');
      } else {
        const report = await fetchSingleStrategy(cleaned, strategyChoice);
        setReports({ [strategyChoice]: report });
        setActiveReportTab(strategyChoice);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'স্কোর চেক করতে সমস্যা হয়েছে।'
            : 'Failed to run PageSpeed check.'
      );
    } finally {
      setIsChecking(false);
    }
  };

  const currentReport = reports?.[activeReportTab] ?? reports?.mobile ?? reports?.desktop;

  const scoreItems = currentReport
    ? [
        {
          key: 'performance',
          label: lang === 'bn' ? 'পারফরম্যান্স' : 'Performance',
          value: currentReport.scores.performance,
        },
        {
          key: 'accessibility',
          label: lang === 'bn' ? 'অ্যাক্সেসিবিলিটি' : 'Accessibility',
          value: currentReport.scores.accessibility,
        },
        {
          key: 'bestPractices',
          label: lang === 'bn' ? 'বেস্ট প্র্যাকটিস' : 'Best Practices',
          value: currentReport.scores.bestPractices,
        },
        {
          key: 'seo',
          label: lang === 'bn' ? 'এসইও (SEO)' : 'SEO',
          value: currentReport.scores.seo,
        },
      ]
    : [];

  return (
    <section
      aria-label="Live Website SEO and Performance Checker"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
    >
      <div className="border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-900">
            {lang === 'bn'
              ? 'ওয়েবসাইট SEO ও পারফরম্যান্স স্কোর দেখুন'
              : 'Live Website SEO & Performance Score'}
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          {lang === 'bn'
            ? 'যেকোনো ব্লগ পোস্ট বা ওয়েবসাইটের লিংক দিলে সরাসরি Google PageSpeed অনুযায়ী Performance, SEO, Accessibility ও Best Practices স্কোর (%) দেখাবে।'
            : 'Enter any published blog post or site URL to inspect live Google PageSpeed Mobile & Desktop percentages.'}
        </p>
      </div>

      <form onSubmit={handleCheckScore} className="space-y-3">
        <div>
          <label
            htmlFor="pagespeed-url-input"
            className="block text-xs font-semibold text-slate-800 mb-1"
          >
            {lang === 'bn' ? 'ওয়েবসাইট বা পোস্টের লিংক (URL)' : 'Website or Blog Post URL'}
          </label>
          <input
            id="pagespeed-url-input"
            type="url"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://yourblog.blogspot.com/2026/11/phone-review.html"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-500 focus:border-amber-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Device strategy"
            className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          >
            {(
              [
                { id: 'both', labelBn: 'মোবাইল + ডেস্কটপ', labelEn: 'Both' },
                { id: 'mobile', labelBn: 'মোবাইল', labelEn: 'Mobile' },
                { id: 'desktop', labelBn: 'ডেস্কটপ', labelEn: 'Desktop' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStrategyChoice(opt.id)}
                className={`min-h-[28px] rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  strategyChoice === opt.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? opt.labelBn : opt.labelEn}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={isChecking}
            className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {isChecking ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{lang === 'bn' ? 'স্কোর চেক হচ্ছে...' : 'Checking...'}</span>
              </>
            ) : (
              <span>{lang === 'bn' ? 'স্কোর চেক করুন' : 'Check Score'}</span>
            )}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 leading-relaxed"
        >
          {errorMsg}
        </div>
      )}

      {currentReport && (
        <div
          role="status"
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
              {reports?.mobile && (
                <button
                  type="button"
                  onClick={() => setActiveReportTab('mobile')}
                  className={`inline-flex min-h-[28px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    activeReportTab === 'mobile'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'মোবাইল' : 'Mobile'}</span>
                </button>
              )}
              {reports?.desktop && (
                <button
                  type="button"
                  onClick={() => setActiveReportTab('desktop')}
                  className={`inline-flex min-h-[28px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    activeReportTab === 'desktop'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'ডেস্কটপ' : 'Desktop'}</span>
                </button>
              )}
            </div>

            <span className="text-xs font-medium text-slate-600 truncate max-w-[200px]">
              {currentReport.url}
            </span>
          </div>

          {/* 4 Category Percentages */}
          <div className="grid grid-cols-2 gap-2.5">
            {scoreItems.map((item) => {
              const cls = getScoreBadgeClasses(item.value);
              return (
                <div
                  key={item.key}
                  className={`rounded-lg border px-3 py-2 space-y-1.5 ${cls.pill}`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{item.label}</span>
                    <span className="font-mono font-bold tabular-nums">{item.value}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      style={{ width: `${item.value}%` }}
                      className={`h-full rounded-full ${cls.bar}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Core Web Vitals Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5">
              <div className="text-xs text-slate-600">FCP</div>
              <div className="font-mono font-bold text-slate-900 tabular-nums">
                {currentReport.metrics.fcp}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5">
              <div className="text-xs text-slate-600">LCP</div>
              <div className="font-mono font-bold text-slate-900 tabular-nums">
                {currentReport.metrics.lcp}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5">
              <div className="text-xs text-slate-600">CLS</div>
              <div className="font-mono font-bold text-slate-900 tabular-nums">
                {currentReport.metrics.cls}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5">
              <div className="text-xs text-slate-600">TBT</div>
              <div className="font-mono font-bold text-slate-900 tabular-nums">
                {currentReport.metrics.tbt}
              </div>
            </div>
          </div>

          {currentReport.opportunities.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 space-y-1">
              <div className="text-xs font-semibold text-slate-800">
                {lang === 'bn' ? 'আরও উন্নত করার টিপস:' : 'Improvement Opportunities:'}
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-xs text-slate-700">
                {currentReport.opportunities.map((op) => (
                  <li key={op.id}>
                    {op.title}
                    {op.displayValue ? ` (${op.displayValue})` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
