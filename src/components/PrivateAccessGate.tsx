import { useState } from 'react';
import { Lock, ArrowRight, Loader2 } from 'lucide-react';
import { UILanguage } from '../types/phone';

interface PrivateAccessGateProps {
  lang: UILanguage;
  onChangeLang: (lang: UILanguage) => void;
  onUnlock: (accessCode: string) => Promise<boolean>;
}

export function PrivateAccessGate({
  lang,
  onChangeLang,
  onUnlock,
}: PrivateAccessGateProps) {
  const [code, setCode] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError(
        lang === 'bn'
          ? 'প্রাইভেট অ্যাক্সেস কোড লিখুন।'
          : 'Please enter your private access code.'
      );
      return;
    }

    setError(null);
    setIsChecking(true);
    try {
      const ok = await onUnlock(code.trim());
      if (!ok) {
        setError(
          lang === 'bn'
            ? 'অ্যাক্সেস কোডটি সঠিক নয়। আবার চেষ্টা করুন।'
            : 'Invalid access code. Please try again.'
        );
      }
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-amber-400">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="font-display text-base font-bold text-slate-900">
              SpecPress Studio
            </span>
          </div>

          <div
            className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            role="group"
            aria-label="Interface language"
          >
            <button
              type="button"
              onClick={() => onChangeLang('bn')}
              className={`rounded-md px-2.5 py-1.5 min-h-[28px] text-xs font-semibold cursor-pointer ${
                lang === 'bn'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`rounded-md px-2.5 py-1.5 min-h-[28px] text-xs font-semibold cursor-pointer ${
                lang === 'en'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
            {lang === 'bn' ? 'প্রাইভেট স্টুডিও লক' : 'Private Studio Access'}
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === 'bn'
              ? 'এই টুলটি প্রাইভেট ব্যবহারের জন্য সুরক্ষিত। AI Studio Secrets বা Netlify-তে আপনি যে APP_ACCESS_CODE পাসওয়ার্ডটি সেট করেছেন, সেটি দিয়ে আনলক করুন।'
              : 'This studio is protected for personal private use. Enter the APP_ACCESS_CODE passcode you configured in AI Studio Secrets or Netlify.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="private-access-code"
              className="block text-xs font-semibold text-slate-800 mb-1.5"
            >
              {lang === 'bn' ? 'অ্যাক্সেস কোড' : 'Access Passcode'}
            </label>
            <input
              id="private-access-code"
              type="password"
              autoComplete="current-password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isChecking}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {isChecking ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{lang === 'bn' ? 'যাচাই হচ্ছে...' : 'Verifying...'}</span>
              </>
            ) : (
              <>
                <span>{lang === 'bn' ? 'স্টুডিও আনলক করুন' : 'Unlock Studio'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
