import { useState } from 'react';
import { Bell, Loader2, Plus, Trash2 } from 'lucide-react';
import type { AdminNotice } from '../types/automation';
import type { UILanguage } from '../types/phone';

interface NoticesViewProps {
  lang: UILanguage;
  notices: AdminNotice[];
  isAdmin: boolean;
  onCreateNotice: (title: string, body: string) => Promise<void>;
  onDeleteNotice: (noticeId: string) => Promise<void>;
}

export function NoticesView({
  lang,
  notices,
  isAdmin,
  onCreateNotice,
  onDeleteNotice,
}: NoticesViewProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setErr(
        lang === 'bn'
          ? 'নোটিশের শিরোনাম ও বিস্তারিত দুটোই লিখুন।'
          : 'Please enter both a notice title and message.'
      );
      return;
    }
    setErr(null);
    setSubmitting(true);
    try {
      await onCreateNotice(title.trim(), body.trim());
      setTitle('');
      setBody('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to post notice.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'নোটিশ (Notices)' : 'Notices'}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'সাইট অ্যাডমিনের দেওয়া গুরুত্বপূর্ণ আপডেট ও ঘোষণা এখানে দেখাবে।'
            : 'News and messages from the site admin.'}
        </p>
      </div>

      {isAdmin && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3"
        >
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'নতুন নোটিশ পোস্ট করুন (অ্যাডমিন)' : 'Post a notice (Admin)'}
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={lang === 'bn' ? 'নোটিশের শিরোনাম...' : 'Notice headline...'}
            className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
          />
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'সকল ইউজারের জন্য আপডেট বার্তা লিখুন...'
                : 'Write an announcement for all logged-in users...'
            }
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
          />
          {err && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {err}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{lang === 'bn' ? 'নোটিশ প্রকাশ করুন' : 'Publish Notice'}</span>
          </button>
        </form>
      )}

      {notices.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-6 py-14 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400">
            <Bell className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'এখনো কোনো নোটিশ নেই' : 'No notices yet'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'অ্যাডমিনের পাঠানো যেকোনো বার্তা এখানে দেখা যাবে।'
                : 'Messages from the site admin will appear here.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {notices.map((notice) => (
            <article
              key={notice.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {notice.title}
                  </h2>
                  {notice.createdAtMs && (
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Date(notice.createdAtMs).toLocaleString('en-US', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  )}
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void onDeleteNotice(notice.id)}
                    aria-label={`Delete notice ${notice.title}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                {notice.body}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
