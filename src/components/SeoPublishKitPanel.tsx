import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Link2, Sparkles } from 'lucide-react';
import { PhoneReviewData, UILanguage } from '../types/phone';
import {
  buildBloggerPublishKit,
  evaluatePostSeoScore,
} from '../utils/seoOptimizer';

const BLOG_DOMAIN_STORAGE_KEY = 'specpress_blog_domain_v1';

interface SeoPublishKitPanelProps {
  phone: PhoneReviewData;
  generatedHtml: string;
  lang: UILanguage;
}

export function SeoPublishKitPanel({
  phone,
  generatedHtml,
  lang,
}: SeoPublishKitPanelProps) {
  const [blogDomain, setBlogDomain] = useState<string>(() => {
    try {
      return localStorage.getItem(BLOG_DOMAIN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (blogDomain.trim()) {
        localStorage.setItem(BLOG_DOMAIN_STORAGE_KEY, blogDomain.trim());
      } else {
        localStorage.removeItem(BLOG_DOMAIN_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [blogDomain]);

  const publishKit = useMemo(
    () => buildBloggerPublishKit(phone, blogDomain),
    [phone, blogDomain]
  );

  const seoAudit = useMemo(
    () => evaluatePostSeoScore(phone, generatedHtml),
    [phone, generatedHtml]
  );

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const fields = [
    {
      key: 'title',
      labelBn: 'এসইও টাইটেল (SEO Title)',
      labelEn: 'SEO Post Title',
      value: publishKit.postTitle,
      mono: false,
    },
    {
      key: 'meta',
      labelBn: 'মেটা ডেসক্রিপশন (Meta Description)',
      labelEn: 'Meta / Search Description',
      value: publishKit.searchDescription,
      mono: false,
    },
    {
      key: 'labels',
      labelBn: 'লেবেলস (Labels)',
      labelEn: 'Blogger Labels',
      value: publishKit.labels.join(', '),
      mono: false,
    },
    {
      key: 'primary-link',
      labelBn: 'প্রাইমারি লিংক (Custom Slug)',
      labelEn: 'Primary Link (Permalink Slug)',
      value: publishKit.permalinkSlug,
      mono: true,
    },
    {
      key: 'permanent-link',
      labelBn: 'পার্মানেন্ট লিংক (Permanent URL)',
      labelEn: 'Permanent Link (Full URL)',
      value: publishKit.permanentLink,
      mono: true,
    },
  ];

  const handleCopyAll = () => {
    const bundleText = fields
      .map((f) => `${lang === 'bn' ? f.labelBn : f.labelEn}: ${f.value}`)
      .join('\n');
    handleCopy('all', bundleText);
  };

  return (
    <section
      aria-label="SEO Title, Meta Description, Labels, Primary & Permanent Links"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold text-slate-900">
              {lang === 'bn'
                ? 'পোস্টের এসইও টাইটেল, মেটা ডেসক্রিপশন, লেবেলস ও লিংক'
                : 'SEO Title, Meta Description, Labels & Permalinks'}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            {lang === 'bn'
              ? `ফোকাস কিওয়ার্ড "${seoAudit.focusKeyword}" (${seoAudit.keywordCount}x) · SEO ${seoAudit.seoScore}% · Performance ${seoAudit.performanceScore}% · Best Practices ${seoAudit.bestPracticesScore}%`
              : `Focus Keyword "${seoAudit.focusKeyword}" (${seoAudit.keywordCount}x) · SEO ${seoAudit.seoScore}% · Performance ${seoAudit.performanceScore}% · Best Practices ${seoAudit.bestPracticesScore}%`}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyAll}
          className="inline-flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
        >
          {copiedKey === 'all' ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span>{lang === 'bn' ? 'সব কপি হয়েছে' : 'All Copied'}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'সবগুলো কপি' : 'Copy All'}</span>
            </>
          )}
        </button>
      </div>

      {/* Optional Blog Domain Input so Permanent Link matches user's actual Blogger domain */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2">
        <label
          htmlFor="seo-kit-blog-domain"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 whitespace-nowrap"
        >
          <Link2 className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
          <span>
            {lang === 'bn' ? 'আপনার ব্লগ ডোমেইন:' : 'Your Blog Domain:'}
          </span>
        </label>
        <input
          id="seo-kit-blog-domain"
          type="text"
          value={blogDomain}
          onChange={(e) => setBlogDomain(e.target.value)}
          placeholder="yourblog.blogspot.com"
          className="min-w-[180px] flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-500 focus:border-amber-600 focus:outline-none"
        />
      </div>

      <div className="space-y-2.5">
        {fields.map((field) => {
          const isCopied = copiedKey === field.key;
          return (
            <div
              key={field.key}
              className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-xs font-bold text-slate-800">
                  {lang === 'bn' ? field.labelBn : field.labelEn}
                </div>
                <div
                  className={`text-xs text-slate-900 break-words leading-relaxed ${
                    field.mono ? 'font-mono' : ''
                  }`}
                >
                  {field.value}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(field.key, field.value)}
                aria-label={`Copy ${field.labelEn}`}
                className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
              >
                {isCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
