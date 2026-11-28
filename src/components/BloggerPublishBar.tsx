import { Check, Copy, Globe, Loader2, Search, Send } from 'lucide-react';
import type { ConnectedBlog } from '../types/automation';
import type { UILanguage } from '../types/phone';

interface BloggerPublishBarProps {
  lang: UILanguage;
  blogs: ConnectedBlog[];
  selectedBlogId: string;
  selectedBlogName: string;
  onSelectBlogId: (blogId: string) => void;
  saveAsDraft: boolean;
  onToggleDraft: (val: boolean) => void;
  autoIndex: boolean;
  onToggleAutoIndex: (val: boolean) => void;
  googleBloggerConnected: boolean;
  isPublishing: boolean;
  copied: boolean;
  publishFeedback: { type: 'ok' | 'err'; text: string; postUrl?: string } | null;
  onConnectGoogle: () => void;
  onRequestPublish: () => void;
  onCopyHtml: () => void;
}

export function BloggerPublishBar({
  lang,
  blogs,
  selectedBlogId,
  selectedBlogName,
  onSelectBlogId,
  saveAsDraft,
  onToggleDraft,
  autoIndex,
  onToggleAutoIndex,
  googleBloggerConnected,
  isPublishing,
  copied,
  publishFeedback,
  onConnectGoogle,
  onRequestPublish,
  onCopyHtml,
}: BloggerPublishBarProps) {
  return (
    <section
      aria-label="Direct Blogger publish and Search Console indexing controls"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-orange-600 dark:text-orange-400 shrink-0" aria-hidden="true" />
            <label
              htmlFor="studio-target-blog"
              className="text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap"
            >
              {lang === 'bn' ? 'ব্লগার সাইট:' : 'Target Blog:'}
            </label>
            <select
              id="studio-target-blog"
              value={selectedBlogId}
              onChange={(e) => onSelectBlogId(e.target.value)}
              className="min-h-[36px] max-w-[240px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            >
              {blogs.length > 0 ? (
                blogs.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))
              ) : (
                <option value="">
                  {selectedBlogName || (lang === 'bn' ? 'ব্লগার কানেক্ট করুন' : 'Connect Blogger')}
                </option>
              )}
            </select>
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={saveAsDraft}
              onChange={(e) => onToggleDraft(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            <span>{lang === 'bn' ? 'ড্রাফট হিসেবে' : 'Save as Draft'}</span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={autoIndex}
              onChange={(e) => onToggleAutoIndex(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <Search className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{lang === 'bn' ? 'অটো ইন্ডেক্স' : 'Auto-Index'}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCopyHtml}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>{lang === 'bn' ? 'HTML কপি হয়েছে' : 'HTML Copied'}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'HTML কপি করুন' : 'Copy Blogger HTML'}</span>
              </>
            )}
          </button>

          {googleBloggerConnected ? (
            <button
              type="button"
              onClick={onRequestPublish}
              disabled={isPublishing}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isPublishing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {saveAsDraft
                  ? lang === 'bn'
                    ? 'ব্লগারে ড্রাফট সেভ করুন'
                    : 'Save Draft to Blogger'
                  : lang === 'bn'
                    ? 'ব্লগারে অটো পাবলিশ ও ইন্ডেক্স'
                    : 'Publish to Blogger & Index'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectGoogle}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'অটো পোস্টের জন্য Blogger কানেক্ট'
                  : 'Connect Blogger to Auto-Publish'}
              </span>
            </button>
          )}
        </div>
      </div>

      {publishFeedback && (
        <div
          role={publishFeedback.type === 'err' ? 'alert' : 'status'}
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
            publishFeedback.type === 'err'
              ? 'border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
              : 'border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <span>{publishFeedback.text}</span>
          {publishFeedback.postUrl && (
            <a
              href={publishFeedback.postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline underline-offset-2 shrink-0"
            >
              {lang === 'bn' ? 'পোস্ট দেখুন →' : 'View Post →'}
            </a>
          )}
        </div>
      )}
    </section>
  );
}
