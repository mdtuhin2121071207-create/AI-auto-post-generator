import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  PenSquare,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {
  ConnectedBlog,
  DashboardView,
  PublishedPostRecord,
  ScheduledBulkJob,
  UserWorkspaceConfig,
} from '../types/automation';
import type { UILanguage } from '../types/phone';
import {
  computeWorkspaceMetrics,
  formatRelativeCountdown,
} from '../utils/bulkScheduler';
import {
  buildSearchConsoleInspectUrl,
  buildSearchConsolePropertyUrl,
  CONSOLE_URLS,
} from '../utils/consoleLinks';

interface DashboardHomeViewProps {
  lang: UILanguage;
  userDisplayName: string;
  userEmail: string;
  workspace: UserWorkspaceConfig | null;
  posts: PublishedPostRecord[];
  scheduledJobs: ScheduledBulkJob[];
  googleBloggerConnected: boolean;
  isConnectingGoogle: boolean;
  indexingPostId: string | null;
  onNavigate: (view: DashboardView) => void;
  onConnectGoogle: () => void;
  onSelectBlog: (blog: ConnectedBlog) => void;
  onRequestIndexPost: (post: PublishedPostRecord) => void;
  onDeletePost: (post: PublishedPostRecord) => void;
  onRunDueJobsNow: () => void;
}

function getTimeGreeting(lang: UILanguage): string {
  const hour = new Date().getHours();
  if (hour < 12) return lang === 'bn' ? 'শুভ সকাল' : 'Good morning';
  if (hour < 17) return lang === 'bn' ? 'শুভ অপরাহ্ণ' : 'Good afternoon';
  if (hour < 21) return lang === 'bn' ? 'শুভ সন্ধ্যা' : 'Good evening';
  return lang === 'bn' ? 'শুভ রাত্রি' : 'Good night';
}

function formatDateShort(ms?: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardHomeView({
  lang,
  userDisplayName,
  userEmail,
  workspace,
  posts,
  scheduledJobs,
  googleBloggerConnected,
  isConnectingGoogle,
  indexingPostId,
  onNavigate,
  onConnectGoogle,
  onSelectBlog,
  onRequestIndexPost,
  onDeletePost,
  onRunDueJobsNow,
}: DashboardHomeViewProps) {
  const metrics = computeWorkspaceMetrics(posts, scheduledJobs);
  const firstName = (userDisplayName || 'Publisher').split(/\s+/)[0];
  const blogs = workspace?.blogs || [];
  const upcomingJobs = scheduledJobs
    .filter((j) => j.status === 'scheduled' || j.status === 'publishing')
    .slice(0, 4);
  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      {/* Hero Greeting Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {getTimeGreeting(lang)}, {firstName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? '১০০% SEO মোবাইল রিভিউ পোস্ট তৈরি করুন, শিডিউল করুন এবং এক ক্লিকে ব্লগারে পাবলিশ ও গুগলে ইন্ডেক্স করুন।'
              : 'Write SEO-ready mobile spec posts with AI and publish them to Blogger with automatic Search Console indexing.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <PenSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'পোস্ট তৈরি (AI)' : 'Write with AI'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bulk')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'বাল্ক শিডিউল' : 'Bulk schedule'}</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards Row */}
      <section aria-label="Workspace metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <span>{lang === 'bn' ? 'পাবলিশড' : 'Published'}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {metrics.published}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'মোট পোস্ট ও ড্রাফট' : 'Total published & drafts'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <span>{lang === 'bn' ? 'শিডিউল করা' : 'Scheduled'}</span>
            <CalendarClock className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {metrics.scheduled}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'কিউতে অপেক্ষমাণ' : 'Waiting in queue'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <span>{lang === 'bn' ? 'এখন পাবলিশ হচ্ছে' : 'Publishing now'}</span>
            <Send className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {metrics.publishingNow}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'চলমান প্রসেস' : 'In progress'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <span>{lang === 'bn' ? 'মনোযোগ প্রয়োজন' : 'Needs attention'}</span>
            <AlertTriangle
              className={`h-4 w-4 ${
                metrics.needsAttention > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {metrics.needsAttention}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {metrics.needsAttention > 0
              ? lang === 'bn'
                ? 'রিট্রাই বা চেক প্রয়োজন'
                : 'Review failed items'
              : lang === 'bn'
                ? 'সব ঠিক আছে'
                : 'All good'}
          </div>
        </div>
      </section>

      {/* Main 2-Column Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Recent Posts */}
        <section
          aria-label="Recent posts"
          className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'সাম্প্রতিক পোস্টসমূহ' : 'Recent posts'}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {posts.length} {lang === 'bn' ? 'টি মোট' : 'total'}
            </span>
          </div>

          {posts.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-3">
              <Smartphone
                className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'এখনো কোনো পোস্ট পাবলিশ হয়নি' : 'No published posts yet'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                  {lang === 'bn'
                    ? 'Write with AI দিয়ে প্রথম মোবাইল রিভিউ তৈরি করে ব্লগারে পাবলিশ করুন অথবা Bulk schedule-এ লিংক দিয়ে রাখুন।'
                    : 'Create your first mobile spec post in Write with AI or queue phone URLs in Bulk schedule.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 transition-colors cursor-pointer"
              >
                <PenSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'প্রথম পোস্ট তৈরি করুন' : 'Create First Post'}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {posts.map((post) => {
                const isIndexing = indexingPostId === post.id;
                const statusLabel =
                  post.status === 'published'
                    ? lang === 'bn'
                      ? 'পাবলিশড'
                      : 'Published'
                    : post.status === 'draft'
                      ? lang === 'bn'
                        ? 'ড্রাফট'
                        : 'Draft'
                      : lang === 'bn'
                        ? 'ফেইল'
                        : 'Failed';

                const indexLabel =
                  post.indexingStatus === 'indexed'
                    ? lang === 'bn'
                      ? 'Search Console: ইন্ডেক্সড'
                      : 'Search Console: Indexed'
                    : post.indexingStatus === 'submitted'
                      ? lang === 'bn'
                        ? 'Search Console: সাবমিট হয়েছে'
                        : 'Search Console: Submitted'
                      : post.indexingStatus === 'failed'
                        ? lang === 'bn'
                          ? 'Search Console: আবার চেষ্টা করুন'
                          : 'Search Console: Needs retry'
                        : post.indexingStatus === 'off'
                          ? lang === 'bn'
                            ? 'Search Console: বন্ধ'
                            : 'Search Console: Off'
                          : lang === 'bn'
                            ? 'Search Console: অপেক্ষমাণ'
                            : 'Search Console: Pending';

                return (
                  <div
                    key={post.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                        {post.thumbnailUrl ? (
                          <img
                            src={post.thumbnailUrl}
                            alt={post.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain p-0.5"
                          />
                        ) : (
                          <Smartphone
                            className="h-5 w-5 text-slate-400 dark:text-slate-500"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {post.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {post.blogName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatDateShort(post.createdAtMs)}</span>
                          {post.seoScore !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                SEO {post.seoScore}%
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                              post.indexingStatus === 'indexed' ||
                              post.indexingStatus === 'submitted'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : post.indexingStatus === 'failed'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            <Search className="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                            <span>{indexLabel}</span>
                          </span>
                          {post.indexingNote && (
                            <span className="text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                              — {post.indexingNote}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <span
                        className={`text-xs font-semibold ${
                          post.status === 'published'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : post.status === 'draft'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {statusLabel}
                      </span>

                      {post.postUrl && (
                        <button
                          type="button"
                          onClick={() => onRequestIndexPost(post)}
                          disabled={isIndexing}
                          title={
                            lang === 'bn'
                              ? 'Google Search Console-এ Sitemap ও URL Inspection সাবমিট করুন'
                              : 'Submit sitemap & inspect in Search Console'
                          }
                          aria-label={`Submit ${post.title} to Search Console`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                        >
                          {isIndexing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Search className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}

                      {post.postUrl && (
                        <a
                          href={buildSearchConsoleInspectUrl(
                            workspace?.searchConsoleSiteUrl || workspace?.selectedBlogUrl,
                            post.postUrl
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={
                            lang === 'bn'
                              ? 'Google Search Console-এ ওপেন করে ১ ক্লিকে Request Indexing করুন'
                              : 'Open in Search Console to request indexing'
                          }
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-500 transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="hidden md:inline">
                            {lang === 'bn' ? 'Search Console' : 'Inspect'}
                          </span>
                        </a>
                      )}

                      {post.postUrl && (
                        <a
                          href={post.postUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${post.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeletePost(post)}
                        aria-label={`Delete ${post.title}`}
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

        {/* Right Column: Blogger Connection + Coming Up */}
        <div className="lg:col-span-4 space-y-5">
          {/* Blogger Connection Card */}
          <section
            aria-label="Blogger connection"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ব্লগার কানেকশন' : 'Blogger connection'}
              </h2>
              <span
                className={`text-xs font-semibold ${
                  googleBloggerConnected
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {googleBloggerConnected
                  ? lang === 'bn'
                    ? 'কানেক্টেড'
                    : 'Connected'
                  : lang === 'bn'
                    ? 'কানেক্ট করুন'
                    : 'Not connected'}
              </span>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 truncate">
              {userEmail}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {workspace?.autoIndexEnabled !== false
                ? lang === 'bn'
                  ? 'Google Search Console চালু আছে — নতুন পোস্ট পাবলিশ হওয়ার সাথে সাথেই গুগলে ইন্ডেক্সের জন্য পাঠানো হবে।'
                  : 'Search Console is on — new posts are submitted to Google automatically after publishing.'
                : lang === 'bn'
                  ? 'Search Console অটো-ইন্ডেক্স বন্ধ আছে। Settings থেকে চালু করুন।'
                  : 'Search Console auto-indexing is off. Enable it in Settings.'}
            </div>

            {blogs.length > 0 ? (
              <div className="space-y-1.5">
                {blogs.map((blog) => {
                  const isSelected = workspace?.selectedBlogId === blog.id;
                  return (
                    <div
                      key={blog.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                        isSelected
                          ? 'border-orange-500/60 bg-orange-50/70 dark:bg-orange-500/10 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectBlog(blog)}
                        className="flex items-center gap-2 min-w-0 text-left cursor-pointer flex-1"
                      >
                        <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span className="font-medium truncate">{blog.name}</span>
                      </button>
                      <a
                        href={blog.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${blog.name}`}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'আপনার ব্লগার ওয়েবসাইটগুলো দেখতে নিচের বাটনে চাপ দিয়ে Google Blogger কানেক্ট করুন।'
                  : 'Click below to connect your Google Blogger & Search Console account.'}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onConnectGoogle}
                disabled={isConnectingGoogle}
                className="inline-flex flex-1 min-h-[38px] items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isConnectingGoogle ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {googleBloggerConnected
                    ? lang === 'bn'
                      ? 'রিফ্রেশ / রিকানেক্ট'
                      : 'Reconnect Google'
                    : lang === 'bn'
                      ? 'Blogger ও Search Console কানেক্ট'
                      : 'Connect Blogger & Search Console'}
                </span>
              </button>
            </div>

            {/* Direct Console Links */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'সরাসরি কনসোল লিংকসমূহ' : 'Direct console links'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <a
                  href={CONSOLE_URLS.bloggerDashboard}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B111E] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-500 transition-colors"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">Blogger</span>
                </a>
                <a
                  href={buildSearchConsolePropertyUrl(
                    workspace?.searchConsoleSiteUrl || workspace?.selectedBlogUrl
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B111E] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-500 transition-colors"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">Search Console</span>
                </a>
                <a
                  href={CONSOLE_URLS.googleCloudDashboard}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B111E] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-500 transition-colors"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">Google Cloud</span>
                </a>
                <a
                  href={CONSOLE_URLS.googleAiStudioApiKey}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B111E] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-500 transition-colors"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">AI Studio</span>
                </a>
              </div>
            </div>
          </section>

          {/* Coming Up Card */}
          <section
            aria-label="Coming up scheduled posts"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'আসন্ন শিডিউল পোস্ট' : 'Coming up'}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('bulk')}
                className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                {lang === 'bn' ? 'আরও শিডিউল করুন →' : 'Schedule more →'}
              </button>
            </div>

            {upcomingJobs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'কোনো শিডিউল করা পোস্ট নেই। Bulk schedule ব্যবহার করে একাধিক লিংক দিয়ে রাখলে সময়মতো অটো পোস্ট হবে।'
                  : 'No scheduled posts yet. Use Bulk schedule to queue URLs and publish them automatically on time.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcomingJobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {job.topicTitle}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {job.blogName}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-orange-700 dark:text-orange-400 shrink-0 tabular-nums">
                      {job.status === 'publishing'
                        ? lang === 'bn'
                          ? 'পাবলিশ হচ্ছে'
                          : 'Publishing'
                        : formatRelativeCountdown(job.scheduledForIso, nowMs, lang)}
                    </span>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={onRunDueJobsNow}
                  className="w-full min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'বকেয়া শিডিউল এখনই চালান' : 'Run due schedule now'}
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
