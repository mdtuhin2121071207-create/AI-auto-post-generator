import { CalendarClock, Globe, Moon, Search, Smartphone, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/automation';
import type { UILanguage } from '../types/phone';

interface LoginScreenProps {
  lang: UILanguage;
  onLangChange: (lang: UILanguage) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isSigningIn: boolean;
  errorMsg: string | null;
  onGoogleLogin: () => void;
  onContinueLocal: () => void;
}

export function LoginScreen({
  lang,
  onLangChange,
  theme,
  onToggleTheme,
  isSigningIn,
  errorMsg,
  onGoogleLogin,
  onContinueLocal,
}: LoginScreenProps) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B111E] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Minimal Header */}
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/80 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white font-display font-bold text-sm">
            SP
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            SpecPress Auto
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onLangChange(lang === 'bn' ? 'en' : 'bn')}
            className="min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Main Split Card */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
              {lang === 'bn'
                ? 'Blogger অটো পোস্ট ও গুগল সার্চ কনসোল ইন্ডেক্সিং স্টুডিও'
                : 'Mobile Blogger Auto-Post & Search Console Indexing Studio'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              {lang === 'bn'
                ? 'লগইন করুন, লিংক দিন — শিডিউল অনুযায়ী ব্লগারে অটো পোস্ট ও ইন্ডেক্স হোক'
                : 'Sign in, queue phone URLs, and auto-publish to Blogger with Search Console indexing'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              {lang === 'bn'
                ? 'যেকোনো ইউজার নিজের গুগল অ্যাকাউন্ট দিয়ে লগইন করে নিজের ব্লগার ওয়েবসাইট কানেক্ট করতে পারবে, ১০০% SEO মোবাইল রিভিউ পোস্ট বানাতে পারবে, বাল্ক শিডিউল করে রাখতে পারবে এবং পোস্ট হওয়ার সাথে সাথে Google Search Console-এ ইন্ডেক্সিং রিকোয়েস্ট পাঠাতে পারবে।'
                : 'Every user gets a private workspace: connect your Blogger blogs, generate 100% SEO & Performance mobile review HTML, schedule bulk URLs at custom time gaps, and submit new posts straight to Google Search Console.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3.5 space-y-1.5">
                <Smartphone className="h-4 w-4 text-orange-600 dark:text-orange-400" aria-hidden="true" />
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? '১০০% SEO মোবাইল পোস্ট' : '100% SEO Phone Posts'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'ভ্যারিয়েন্ট প্রাইস, Pros/Cons, WebP স্লাইডার ও ডিসক্লেইমার'
                    : 'Variant prices, Pros/Cons, WebP slider & Disclaimer'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3.5 space-y-1.5">
                <CalendarClock className="h-4 w-4 text-orange-600 dark:text-orange-400" aria-hidden="true" />
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'বাল্ক টাইম শিডিউল' : 'Bulk Time Schedule'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'একসাথে ৫০টি লিংক দিয়ে নির্দিষ্ট সময় পরপর অটো পোস্ট'
                    : 'Queue up to 50 URLs and publish at fixed intervals'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3.5 space-y-1.5">
                <Search className="h-4 w-4 text-orange-600 dark:text-orange-400" aria-hidden="true" />
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'সার্চ কনসোল ইন্ডেক্স' : 'Search Console Auto-Index'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'পোস্ট পাবলিশের পরপরই গুগল সার্চ কনসোলে সাবমিট'
                    : 'Automatic sitemap & URL indexing ping on publish'}
                </p>
              </div>
            </div>
          </div>

          {/* Sign-In Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-7 space-y-5 shadow-sm">
              <div className="space-y-1.5">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'অ্যাকাউন্টে লগইন করুন' : 'Sign in to your workspace'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'আপনার নিজস্ব ড্যাশবোর্ড, পোস্ট হিস্ট্রি ও বাল্ক শিডিউল সেভ রাখতে গুগল দিয়ে লগইন করুন।'
                    : 'Use your Google account to save your own Blogger connections, bulk schedules, and post history.'}
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              {/* Official Google Sign-In Button Styling */}
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={isSigningIn}
                className="flex w-full min-h-[46px] items-center justify-center gap-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50 dark:hover:bg-white transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg
                  className="h-5 w-5 shrink-0"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>
                  {isSigningIn
                    ? lang === 'bn'
                      ? 'সাইন-ইন হচ্ছে...'
                      : 'Signing in...'
                    : lang === 'bn'
                      ? 'Sign in with Google'
                      : 'Sign in with Google'}
                </span>
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="mx-3 shrink-0 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'অথবা' : 'or'}
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              <button
                type="button"
                onClick={onContinueLocal}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <Globe className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'লগইন ছাড়াই ড্যাশবোর্ড ও HTML স্টুডিও প্রিভিউ দেখুন'
                    : 'Explore Dashboard & HTML Studio without signing in'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
