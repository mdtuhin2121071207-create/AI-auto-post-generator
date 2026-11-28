import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import type {
  ConnectedBlog,
  GeminiModelPreference,
  PhotoAiMode,
  PhotoPlacement,
  UserWorkspaceConfig,
} from '../types/automation';
import type { UILanguage } from '../types/phone';
import {
  buildSearchConsolePropertyUrl,
  buildSearchConsoleSitemapsUrl,
  CONSOLE_URLS,
  GOOGLE_OAUTH_SCOPES,
} from '../utils/consoleLinks';
import { SetupGuideSteps } from './SetupGuideSteps';

export interface GeminiTestResult {
  ok: boolean;
  mode: 'gemini' | 'auto-fallback';
  model: string;
  latencyMs: number;
  message: string;
  error?: string;
}

export interface PhotoAiTestResult {
  ok: boolean;
  dataUrl?: string;
  altText?: string;
  fileName?: string;
  strippedMetadataBytes?: number;
  summary?: string;
  error?: string;
}

interface SettingsViewProps {
  lang: UILanguage;
  isSignedIn: boolean;
  workspace: UserWorkspaceConfig | null;
  googleBloggerConnected: boolean;
  isConnectingGoogle: boolean;
  geminiConfigured: boolean;
  onConnectGoogle: () => void;
  onSelectBlog: (blog: ConnectedBlog) => void;
  onTestSearchConsoleSite: (siteUrl: string) => Promise<string>;
  onTestGemini: (model: GeminiModelPreference) => Promise<GeminiTestResult>;
  onTestPhotoAi: () => Promise<PhotoAiTestResult>;
  onImportBloggerLabels: () => Promise<{ labels: string[]; count: number }>;
  onSaveSettings: (patch: {
    geminiModel: GeminiModelPreference;
    photoAiMode: PhotoAiMode;
    photoPlacement: PhotoPlacement;
    autoCoverPhoto: boolean;
    autoIndexEnabled: boolean;
    searchConsoleSiteUrl: string;
    savedLabels: string[];
    timezone: string;
    disclaimerUrl: string;
    contactWhatsapp: string;
    contactEmail: string;
  }) => Promise<void>;
}

const TIMEZONES = [
  'Asia/Dhaka',
  'Asia/Kolkata',
  'Asia/Dubai',
  'UTC',
  'America/New_York',
  'Europe/London',
];

export function SettingsView({
  lang,
  isSignedIn,
  workspace,
  googleBloggerConnected,
  isConnectingGoogle,
  geminiConfigured,
  onConnectGoogle,
  onSelectBlog,
  onTestSearchConsoleSite,
  onTestGemini,
  onTestPhotoAi,
  onImportBloggerLabels,
  onSaveSettings,
}: SettingsViewProps) {
  const [geminiModel, setGeminiModel] = useState<GeminiModelPreference>(
    workspace?.geminiModel || 'gemini-4-hydrogen'
  );
  const [photoAiMode, setPhotoAiMode] = useState<PhotoAiMode>(
    workspace?.photoAiMode || 'source-copyright-free'
  );
  const [photoPlacement, setPhotoPlacement] = useState<PhotoPlacement>(
    workspace?.photoPlacement || 'post-start'
  );
  const [autoCoverPhoto, setAutoCoverPhoto] = useState<boolean>(
    workspace?.autoCoverPhoto !== false
  );
  const [autoIndexEnabled, setAutoIndexEnabled] = useState(
    workspace?.autoIndexEnabled !== false
  );
  const [searchConsoleSiteUrl, setSearchConsoleSiteUrl] = useState(
    workspace?.searchConsoleSiteUrl || workspace?.selectedBlogUrl || ''
  );
  const [labelsText, setLabelsText] = useState(
    (
      workspace?.savedLabels || [
        'Mobile Price in Bangladesh',
        'Smartphone',
        'Xiaomi',
        'Samsung',
        'Apple',
      ]
    ).join('\n')
  );
  const [timezone, setTimezone] = useState(workspace?.timezone || 'Asia/Dhaka');
  const [disclaimerUrl, setDisclaimerUrl] = useState(
    workspace?.disclaimerUrl || 'https://mobiledokanas.blogspot.com/p/disclaimer.html'
  );
  const [contactWhatsapp, setContactWhatsapp] = useState(workspace?.contactWhatsapp || '');
  const [contactEmail, setContactEmail] = useState(workspace?.contactEmail || '');

  // Interactive test / action states
  const [isTestingGemini, setIsTestingGemini] = useState(false);
  const [geminiTestFeedback, setGeminiTestFeedback] = useState<GeminiTestResult | null>(null);
  const [isTestingPhoto, setIsTestingPhoto] = useState(false);
  const [photoTestFeedback, setPhotoTestFeedback] = useState<PhotoAiTestResult | null>(null);
  const [isImportingLabels, setIsImportingLabels] = useState(false);
  const [labelImportFeedback, setLabelImportFeedback] = useState<string | null>(null);
  const [testingSiteUrl, setTestingSiteUrl] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const currentOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://your-site.netlify.app';

  useEffect(() => {
    if (!workspace) return;
    if (workspace.geminiModel) setGeminiModel(workspace.geminiModel);
    if (workspace.photoAiMode) setPhotoAiMode(workspace.photoAiMode);
    if (workspace.photoPlacement) setPhotoPlacement(workspace.photoPlacement);
    if (workspace.autoCoverPhoto !== undefined) setAutoCoverPhoto(workspace.autoCoverPhoto);
    setAutoIndexEnabled(workspace.autoIndexEnabled !== false);
    if (workspace.searchConsoleSiteUrl) setSearchConsoleSiteUrl(workspace.searchConsoleSiteUrl);
    if (workspace.savedLabels && workspace.savedLabels.length > 0) {
      setLabelsText(workspace.savedLabels.join('\n'));
    }
    if (workspace.timezone) setTimezone(workspace.timezone);
    if (workspace.disclaimerUrl) setDisclaimerUrl(workspace.disclaimerUrl);
    if (workspace.contactWhatsapp !== undefined) setContactWhatsapp(workspace.contactWhatsapp);
    if (workspace.contactEmail !== undefined) setContactEmail(workspace.contactEmail);
  }, [workspace]);

  const blogs = workspace?.blogs || [];
  const hasBlog = blogs.length > 0 || Boolean(workspace?.selectedBlogUrl);
  const labelCount = labelsText
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean).length;

  const setupSteps = [
    {
      label: lang === 'bn' ? 'AI ইঞ্জিন' : 'AI engine',
      sub:
        geminiModel === 'auto-fallback'
          ? lang === 'bn'
            ? 'No-Gemini ফ্রি'
            : 'No-Gemini Free'
          : geminiConfigured
            ? lang === 'bn'
              ? 'Gemini প্রস্তুত'
              : 'Gemini ready'
            : lang === 'bn'
              ? 'অটো ফলব্যাক'
              : 'Auto fallback',
      done: true,
    },
    {
      label: lang === 'bn' ? 'ফটো এআই' : 'Photo AI',
      sub: autoCoverPhoto
        ? lang === 'bn'
          ? 'কপিরাইট-মুক্ত চালু'
          : 'Auto clean on'
        : lang === 'bn'
          ? 'ম্যানুয়াল'
          : 'Manual',
      done: autoCoverPhoto,
    },
    {
      label: lang === 'bn' ? 'Google কানেক্ট' : 'Connect Google',
      sub: googleBloggerConnected
        ? lang === 'bn'
          ? 'Blogger অ্যাক্সেস'
          : 'Blogger access'
        : lang === 'bn'
          ? 'কানেক্ট বাকি'
          : 'Needs connect',
      done: googleBloggerConnected,
    },
    {
      label: lang === 'bn' ? 'ব্লগ পাওয়া গেছে' : 'Blog found',
      sub:
        blogs.length > 0
          ? `${blogs.length} ${lang === 'bn' ? 'টি ব্লগ' : blogs.length === 1 ? 'blog' : 'blogs'}`
          : workspace?.selectedBlogName || (lang === 'bn' ? 'ব্লগ বাছুন' : 'Pick blog'),
      done: hasBlog,
    },
    {
      label: 'Search Console',
      sub: !autoIndexEnabled
        ? lang === 'bn'
          ? 'বন্ধ'
          : 'Off'
        : googleBloggerConnected
          ? lang === 'bn'
            ? 'অটো ইন্ডেক্সিং'
            : 'Auto indexing'
          : lang === 'bn'
            ? 'Google কানেক্ট বাকি'
            : 'Connect Google',
      done: autoIndexEnabled && googleBloggerConnected,
    },
  ];

  const doneCount = setupSteps.filter((s) => s.done).length;
  const progressPct = Math.round((doneCount / setupSteps.length) * 100);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setIsSaving(true);
    try {
      const parsedLabels = labelsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 30);

      await onSaveSettings({
        geminiModel,
        photoAiMode,
        photoPlacement,
        autoCoverPhoto,
        autoIndexEnabled,
        searchConsoleSiteUrl: searchConsoleSiteUrl.trim(),
        savedLabels: parsedLabels,
        timezone,
        disclaimerUrl:
          disclaimerUrl.trim() || 'https://mobiledokanas.blogspot.com/p/disclaimer.html',
        contactWhatsapp: contactWhatsapp.trim(),
        contactEmail: contactEmail.trim(),
      });
      setStatusMsg({
        type: 'ok',
        text:
          lang === 'bn'
            ? 'আপনার অ্যাকাউন্টের সব সেটিংস সফলভাবে সেভ হয়েছে!'
            : 'All settings saved privately for your account!',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save settings.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunGeminiTest = async () => {
    setIsTestingGemini(true);
    setGeminiTestFeedback(null);
    try {
      const res = await onTestGemini(geminiModel);
      setGeminiTestFeedback(res);
    } catch (err) {
      setGeminiTestFeedback({
        ok: false,
        mode: geminiModel === 'auto-fallback' ? 'auto-fallback' : 'gemini',
        model: geminiModel,
        latencyMs: 0,
        message: '',
        error: err instanceof Error ? err.message : 'Gemini test failed.',
      });
    } finally {
      setIsTestingGemini(false);
    }
  };

  const handleRunPhotoTest = async () => {
    setIsTestingPhoto(true);
    setPhotoTestFeedback(null);
    try {
      const res = await onTestPhotoAi();
      setPhotoTestFeedback(res);
    } catch (err) {
      setPhotoTestFeedback({
        ok: false,
        error: err instanceof Error ? err.message : 'Photo AI test failed.',
      });
    } finally {
      setIsTestingPhoto(false);
    }
  };

  const handleImportLabelsClick = async () => {
    setIsImportingLabels(true);
    setLabelImportFeedback(null);
    try {
      const res = await onImportBloggerLabels();
      const existing = labelsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const merged = Array.from(new Set([...existing, ...res.labels])).slice(0, 30);
      setLabelsText(merged.join('\n'));
      setLabelImportFeedback(
        lang === 'bn'
          ? `${res.count}টি ব্লগার লেভেল ইম্পোর্ট করা হয়েছে (Save settings ক্লিক করে সংরক্ষণ করুন)।`
          : `Imported ${res.count} label(s) from your Blogger blogs. Click Save settings to keep them.`
      );
    } catch (err) {
      setLabelImportFeedback(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'লেভেল ইম্পোর্ট করতে আগে Google Blogger কানেক্ট করুন।'
            : 'Connect Google Blogger first to import labels.'
      );
    } finally {
      setIsImportingLabels(false);
    }
  };

  const handlePingSite = async (siteUrl: string) => {
    setStatusMsg(null);
    setTestingSiteUrl(siteUrl);
    try {
      const msg = await onTestSearchConsoleSite(siteUrl);
      setStatusMsg({ type: 'ok', text: msg });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Search Console check failed.',
      });
    } finally {
      setTestingSiteUrl(null);
    }
  };

  const connectedSitesForList =
    blogs.length > 0
      ? blogs
      : searchConsoleSiteUrl
        ? [{ id: 'custom-site', name: searchConsoleSiteUrl, url: searchConsoleSiteUrl }]
        : [];

  const quickConsoleLinks = [
    {
      label: lang === 'bn' ? 'ব্লগার কনসোল (Blogger)' : 'Blogger Console',
      href: CONSOLE_URLS.bloggerDashboard,
    },
    {
      label: lang === 'bn' ? 'Google Search Console' : 'Google Search Console',
      href: buildSearchConsolePropertyUrl(searchConsoleSiteUrl || workspace?.selectedBlogUrl),
    },
    {
      label: lang === 'bn' ? 'Google Cloud Console' : 'Google Cloud Console',
      href: CONSOLE_URLS.googleCloudDashboard,
    },
    {
      label: 'Blogger API v3',
      href: CONSOLE_URLS.bloggerApiLibrary,
    },
    {
      label: 'Search Console API',
      href: CONSOLE_URLS.searchConsoleApiLibrary,
    },
    {
      label: 'Google AI Studio (API Key)',
      href: CONSOLE_URLS.googleAiStudioApiKey,
    },
    {
      label: 'OAuth Consent Screen',
      href: CONSOLE_URLS.oauthConsentBranding,
    },
    {
      label: 'OAuth Credentials',
      href: CONSOLE_URLS.oauthCredentials,
    },
    {
      label: 'Firebase Console',
      href: CONSOLE_URLS.firebaseConsole,
    },
    {
      label: 'Netlify Dashboard',
      href: CONSOLE_URLS.netlifyDashboard,
    },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'সেটিংস (Settings)' : 'Settings'}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'আপনার AI, ফটো এআই, Blogger এবং Google Search Console একবার কানেক্ট করুন। প্রতিটি ধাপের সাথে সরাসরি কনসোল লিংক ও গাইড দেওয়া আছে।'
            : 'Connect your AI and Blogger once. Every step includes direct Google Cloud, Blogger, Search Console, and AI Studio links.'}
        </p>
      </div>

      {/* 1. Setup Progress Card */}
      <section
        aria-label="Setup progress"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'সেটআপ অগ্রগতি (Setup progress)' : 'Setup progress'}
          </h2>
          <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
            {doneCount} of {setupSteps.length} {lang === 'bn' ? 'সম্পন্ন' : 'done'}
          </span>
        </div>

        {/* Orange-to-red progress bar */}
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Setup completion"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-500 via-rose-500 to-pink-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {setupSteps.map((step, idx) => (
            <div
              key={idx}
              className={`rounded-lg border px-3 py-2.5 text-xs ${
                step.done
                  ? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    step.done
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-600'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{step.label}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 truncate">
                {step.sub}
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {isSignedIn
            ? lang === 'bn'
              ? 'সব সেটিংস শুধুমাত্র আপনার নিজস্ব অ্যাকাউন্টের জন্য সংরক্ষিত থাকে। API Key গুলো নিরাপদে সার্ভারে থাকে, ব্রাউজারে এক্সপোজ হয় না।'
              : 'Everything here is saved for your account only. API keys are managed securely on the server and never exposed in the browser.'
            : lang === 'bn'
              ? 'অফলাইন প্রিভিউ মোডে আছেন — ক্লাউডে স্থায়ীভাবে সেভ করতে Google দিয়ে লগইন করুন।'
              : 'You are in local preview mode — sign in with Google to persist settings securely across sessions.'}
        </p>
      </section>

      {/* 2. All Direct Console & Official Site Links Card */}
      <section
        aria-label="Direct console and API links"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3.5"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/20">
            <Link2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn'
                ? 'সব গুরুত্বপূর্ণ কনসোল ও অফিশিয়াল লিংক (Direct Console Links)'
                : 'Direct Console & API Links'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'ব্লগার কনসোল, গুগল সার্চ কনসোল, গুগল ক্লাউড, Blogger API, Search Console API ও Google AI Studio — এক ক্লিকে সরাসরি ওপেন করুন।'
                : 'One-click shortcuts to Blogger Console, Google Search Console, Google Cloud APIs, OAuth Consent, AI Studio, and Netlify.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {quickConsoleLinks.map((lnk) => (
            <a
              key={lnk.href + lnk.label}
              href={lnk.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700/90 bg-slate-50 dark:bg-[#0B111E] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-orange-500/70 hover:text-orange-600 dark:hover:text-orange-400 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{lnk.label}</span>
            </a>
          ))}
        </div>
      </section>

      {/* 3. AI Writer Selector Card (3-card layout matching reference screenshot) */}
      <section
        aria-label="AI writer selector"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'AI রাইটার (AI writer)' : 'AI writer'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'কোন AI দিয়ে পোস্ট লেখা ও কপিরাইট-মুক্ত রিরাইট হবে তা বেছে নিন। Gemini ব্যস্ত থাকলে বিল্ট-ইন ফ্রি ইঞ্জিন অটোমেটিক কাজ করবে।'
                : 'Choose which engine rewrites your posts. If Gemini is busy or unconfigured, the built-in free engine runs automatically.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              {
                id: 'gemini-4-hydrogen' as const,
                title: 'Google Gemini (Default)',
                descBn: 'গুগলের ফ্রি API। সেরা বাংলা ও ইংরেজি SEO মোবাইল রিভিউ কোয়ালিটি।',
                descEn: "Google's free tier AI. Best Bangla & English SEO review quality.",
                badge: geminiConfigured
                  ? lang === 'bn'
                    ? 'সার্ভারে কানেক্টেড'
                    : 'Server ready'
                  : lang === 'bn'
                    ? 'অটো ফলব্যাক'
                    : 'Auto fallback',
                badgeGreen: geminiConfigured,
              },
              {
                id: 'gemini-3.1-flash-lite' as const,
                title: 'Gemini Fast Lite',
                descBn: 'অতি দ্রুত ও বেশি ফ্রি কোটা — একসাথে অনেক বাল্ক শিডিউলের জন্য দারুণ।',
                descEn: 'Ultra-fast free tier with high quota — great for bulk scheduling.',
                badge: geminiConfigured
                  ? lang === 'bn'
                    ? 'সার্ভারে কানেক্টেড'
                    : 'Server ready'
                  : lang === 'bn'
                    ? 'অটো ফলব্যাক'
                    : 'Auto fallback',
                badgeGreen: geminiConfigured,
              },
              {
                id: 'auto-fallback' as const,
                title: lang === 'bn' ? 'No-Gemini Auto Engine' : 'No-Gemini Auto Engine',
                descBn: 'কোনো API Key ছাড়াই ১০০% ফ্রি অটো পার্সার, স্পেক টেবিল ও ছবি ক্লিনার।',
                descEn: '100% free built-in engine — zero API key needed, works offline too.',
                badge: lang === 'bn' ? 'সর্বদা চালু' : 'Always ready',
                badgeGreen: true,
              },
            ] as const
          ).map((opt) => {
            const active = geminiModel === opt.id;
            return (
              <label
                key={opt.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
                  active
                    ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B111E] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name="ai-writer-choice"
                    value={opt.id}
                    checked={active}
                    onChange={() => setGeminiModel(opt.id)}
                    className="mt-0.5 h-4 w-4 accent-orange-500 shrink-0"
                  />
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {opt.title}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      {lang === 'bn' ? opt.descBn : opt.descEn}
                    </p>
                  </div>
                </div>
                <div className="pl-6">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      opt.badgeGreen
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        opt.badgeGreen ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    {opt.badge}
                  </span>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* 4. Google Gemini Card (with numbered timeline guide + aistudio.google.com/apikey link) */}
      <section
        aria-label="Google Gemini AI settings"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-500 dark:text-blue-400 border border-blue-500/20">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Google Gemini
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'ফ্রি Google AI দিয়ে বাংলা ও ইংরেজিতে ১০০% SEO মোবাইল রিভিউ তৈরি হয়। নিরাপত্তা বজায় রাখতে API Key সার্ভারে/Netlify-এ রাখা হয়।'
                  : 'Free AI from Google for SEO phone reviews in Bangla and English. Key is stored safely server-side (never exposed in the browser).'}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Free
                </span>
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  ~2 minutes
                </span>
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Google account needed
                </span>
              </div>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold shrink-0 ${
              geminiModel === 'auto-fallback' || geminiConfigured
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                geminiModel === 'auto-fallback' || geminiConfigured
                  ? 'bg-emerald-500'
                  : 'bg-amber-500'
              }`}
              aria-hidden="true"
            />
            {geminiModel === 'auto-fallback'
              ? lang === 'bn'
                ? 'অটো ফ্রি মোড'
                : 'Auto Free Mode'
              : geminiConfigured
                ? lang === 'bn'
                  ? 'কানেক্টেড'
                  : 'Connected'
                : lang === 'bn'
                  ? 'অটো ফলব্যাক'
                  : 'Auto Fallback'}
          </span>
        </div>

        {/* Step-by-step guide matching reference screenshot */}
        <SetupGuideSteps
          lang={lang}
          defaultOpen={false}
          title={
            lang === 'bn'
              ? 'ধাপে ধাপে নির্দেশিকা: Gemini API Key সংগ্রহ ও সার্ভারে/Netlify-এ সেটআপ'
              : 'Step-by-step guide: get a Gemini API key & configure securely'
          }
          steps={[
            {
              title: lang === 'bn' ? 'Google AI Studio ওপেন করুন' : 'Open Google AI Studio',
              description:
                lang === 'bn'
                  ? 'যেকোনো Gmail অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।'
                  : 'Sign in with any Google account (Gmail).',
              links: [
                {
                  label: 'aistudio.google.com/apikey',
                  href: CONSOLE_URLS.googleAiStudioApiKey,
                },
              ],
            },
            {
              title: lang === 'bn' ? 'ফ্রি API Key তৈরি করুন' : 'Create the key',
              description:
                lang === 'bn'
                  ? 'Create API key বাটনে ক্লিক করে Create API key in new project সিলেক্ট করুন। কী-টি দেখতে AIza... দিয়ে শুরু হবে।'
                  : 'Click Create API key. If asked, choose Create API key in new project. The key starts with AIza....',
            },
            {
              title:
                lang === 'bn'
                  ? 'নিরাপদে Netlify বা সার্ভার Environment Variable-এ বসান'
                  : 'Add securely to Netlify / Server Environment Variables',
              description:
                lang === 'bn'
                  ? 'ব্রাউজারে API Key রাখা নিরাপদ নয়—তাই আপনার Netlify Site Configuration -> Environment Variables-এ নিচের নামে কী-টি সেভ করে রিকোয়েস্ট দিন (AI Studio প্রিভিউতে এটি আগে থেকেই সার্ভারের মাধ্যমে প্রস্তুত)।'
                  : 'To keep your key private from browsers, save it in Netlify (Site configuration -> Environment variables) or AI Studio Secrets using this variable name:',
              copyBoxes: [
                {
                  value: 'GEMINI_API_KEY',
                  hint:
                    lang === 'bn'
                      ? 'এই নামটি কপি করে Netlify Environment Variables-এ Key হিসেবে দিন এবং Value-তে আপনার AIza... কী বসান।'
                      : 'Use this exact variable name in Netlify Environment Variables, then redeploy.',
                },
              ],
              links: [
                {
                  label: 'app.netlify.com',
                  href: CONSOLE_URLS.netlifyDashboard,
                },
              ],
            },
            {
              title: lang === 'bn' ? 'টেস্ট করুন (Test Gemini)' : 'Test it',
              description:
                lang === 'bn'
                  ? 'নিচের মডেল লিস্ট থেকে মডেল বেছে নিয়ে Test Gemini বাটনে ক্লিক করুন। সবুজ মেসেজ এলে বুঝতে পারবেন কাজ করছে—আর Gemini ছাড়াও No-Gemini Auto Mode সবসময় কাজ করবে।'
                  : 'Pick your preferred model below and click Test Gemini. A green message confirms it is ready.',
            },
          ]}
          commonProblems={[
            {
              problem:
                lang === 'bn'
                  ? 'Gemini কোটা শেষ বা লিমিট দেখালে কী হবে?'
                  : 'What happens if Gemini hits free-tier rate limits?',
              fix:
                lang === 'bn'
                  ? 'উপরের মডেল তালিকা থেকে Fast Lite (gemini-3.1-flash-lite) অথবা No-Gemini Auto Mode বেছে নিন — আপনার পোস্ট জেনারেট ও কপিরাইট-মুক্ত ছবি সংগ্রহ কখনো থামবে না।'
                  : 'Switch to Fast Lite (gemini-3.1-flash-lite) or No-Gemini Auto Mode — post generation and copyright-free photo cleaning keep working without interruption.',
            },
          ]}
        />

        {/* Model Selector */}
        <div className="space-y-1.5">
          <label
            htmlFor="settings-gemini-model"
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            {lang === 'bn' ? 'মডেল (Model)' : 'Model'}
          </label>
          <select
            id="settings-gemini-model"
            value={geminiModel}
            onChange={(e) => setGeminiModel(e.target.value as GeminiModelPreference)}
            className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
          >
            <option value="gemini-4-hydrogen">
              Default (gemini-4-hydrogen — Fast &amp; Free Tier)
            </option>
            <option value="gemini-3.1-flash-lite">
              Fast Lite (gemini-3.1-flash-lite — High Quota)
            </option>
            <option value="auto-fallback">
              {lang === 'bn'
                ? 'No-Gemini Auto Mode (কোনো API ছাড়াই ১০০% ফ্রি)'
                : 'No-Gemini Auto Mode (100% Free Built-in Engine)'}
            </option>
          </select>
        </div>

        {/* Test Gemini Action Row */}
        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-200 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => void handleRunGeminiTest()}
            disabled={isTestingGemini}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isTestingGemini ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{lang === 'bn' ? 'Gemini টেস্ট করুন' : 'Test Gemini'}</span>
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'সার্ভারের Gemini সংযোগ ও অটো ফলব্যাক এখনই যাচাই করুন।'
              : 'Sends one tiny test request to verify your selected AI engine.'}
          </span>
        </div>

        {geminiTestFeedback && (
          <div
            role={geminiTestFeedback.ok ? 'status' : 'alert'}
            className={`rounded-lg border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
              geminiTestFeedback.ok
                ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                : 'border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span>{geminiTestFeedback.ok ? geminiTestFeedback.message : geminiTestFeedback.error}</span>
            {geminiTestFeedback.ok && (
              <span className="font-mono text-[11px] opacity-80">
                {geminiTestFeedback.model} · {geminiTestFeedback.latencyMs}ms
              </span>
            )}
          </div>
        )}
      </section>

      {/* 5. Photo AI — Automatic Copyright-Free Photos Card */}
      <section
        aria-label="Photo AI automatic copyright-free photos"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <ImageIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? 'ফটো এআই — অটো কপিরাইট-মুক্ত ছবি (Photo AI)'
                  : 'Photo AI — automatic copyright-free photos'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'সিঙ্গেল বা বাল্ক লিংক পেস্ট করলে ওই লিংক থেকেই আসল মোবাইলের ছবি অটোমেটিক সংগ্রহ করে EXIF/মেটাডাটা মুছে, ওয়াটারমার্ক ক্লিন করে ও নতুন SEO Alt নাম দিয়ে কপিরাইট-মুক্ত করে দেয়। Gemini ছাড়াও ১০০% ফ্রি কাজ করে।'
                  : 'Automatically collects real product photos from any single or bulk phone link, strips EXIF/XMP metadata, cleans corner watermarks, and rewrites copyright-free SEO alt tags — works with or without Gemini.'}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Free
                </span>
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Unlimited
                </span>
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'এক্সট্রা কী লাগে না' : 'No extra key needed'}
                </span>
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            {lang === 'bn' ? 'চালু আছে' : 'Connected'}
          </span>
        </div>

        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <div className="font-semibold">
              {lang === 'bn'
                ? 'অটো লিংক ফটো কালেক্টর ও কপিরাইট ক্লিনার সক্রিয়'
                : 'Automatic Link Photo Collector & Copyright Cleaner Active'}
            </div>
            <p className="text-[11px] opacity-90 leading-relaxed">
              {lang === 'bn'
                ? 'প্রতিটি লিংক থেকে আসল ফোনের ছবি নেওয়া হবে, পুরোনো ওয়েবসাইটের নাম/ট্যাগ ও EXIF মেটাডাটা মুছে ফেলা হবে এবং WebP স্টুডিও ফরম্যাটে প্রস্তুত হবে।'
                : 'Pulls real product images directly from pasted single or bulk links, strips source branding & EXIF metadata, and cleans edge watermarks automatically.'}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'bn' ? 'ফটো কালেকশন মোড (Photo Engine)' : 'Photo collection mode'}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label
              className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                photoAiMode === 'source-copyright-free'
                  ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="photo-ai-mode"
                value="source-copyright-free"
                checked={photoAiMode === 'source-copyright-free'}
                onChange={() => setPhotoAiMode('source-copyright-free')}
                className="mt-0.5 h-4 w-4 accent-orange-500"
              />
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {lang === 'bn'
                    ? 'অটো কপিরাইট-মুক্ত ক্লিনার (প্রস্তাবিত)'
                    : 'Auto Copyright-Free Collector (Recommended)'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'লিংক থেকে আসল ছবি নিয়ে EXIF/ব্র্যান্ডিং ক্লিন করে (Gemini থাকুক বা না থাকুক)।'
                    : 'Collects real phone photos from the URL & strips metadata/branding (works with or without Gemini).'}
                </div>
              </div>
            </label>

            <label
              className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                photoAiMode === 'source-clean-gemini-meta'
                  ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="photo-ai-mode"
                value="source-clean-gemini-meta"
                checked={photoAiMode === 'source-clean-gemini-meta'}
                onChange={() => setPhotoAiMode('source-clean-gemini-meta')}
                className="mt-0.5 h-4 w-4 accent-orange-500"
              />
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {lang === 'bn'
                    ? 'Gemini SEO Alt + অটো ক্লিনার'
                    : 'Gemini SEO Alt + Auto Cleaner'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'লিংকের ছবি ক্লিন করার সাথে Gemini দিয়ে বাড়তি কালার/ভিউ SEO ক্যাপশন তৈরি করে।'
                    : 'Pairs URL photo cleaning with Gemini-enhanced color/view SEO alt descriptions.'}
                </div>
              </div>
            </label>
          </div>
        </div>

        {/* Where should the photo go on Blogger? */}
        <div className="space-y-2 pt-1">
          <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'bn'
              ? 'ব্লগার পোস্টে ছবি কোথায় বসবে? (Where should the photo go on Blogger?)'
              : 'Where should the photo go on Blogger?'}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label
              className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                photoPlacement === 'featured-only'
                  ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="photo-placement"
                value="featured-only"
                checked={photoPlacement === 'featured-only'}
                onChange={() => setPhotoPlacement('featured-only')}
                className="mt-0.5 h-4 w-4 accent-orange-500"
              />
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {lang === 'bn'
                    ? 'শুধু ফিচার্ড থাম্বনেইল (পোস্টের ভেতরে লুকানো)'
                    : 'Featured image only (hidden inside the post)'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'ব্লগের হোমপেজ কার্ডে ছবি দেখাবে, তবে পোস্টের ভেতরে ডাবল ছবি দেখাবে না।'
                    : 'Your theme shows it as the big cover / thumbnail; readers do not see it twice.'}
                </div>
              </div>
            </label>

            <label
              className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                photoPlacement === 'post-start'
                  ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="photo-placement"
                value="post-start"
                checked={photoPlacement === 'post-start'}
                onChange={() => setPhotoPlacement('post-start')}
                className="mt-0.5 h-4 w-4 accent-orange-500"
              />
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {lang === 'bn'
                    ? 'পোস্টের শুরুতে ফুল গ্যালারি সহ (At the start of the post)'
                    : 'At the start of the post content'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'হোমপেজ থাম্বনেইল ও পোস্টের শুরুতে MobileDokan স্টাইলের WebP গ্যালারি স্লাইডার দেখাবে।'
                    : 'Shown as the first thing in the post with full WebP gallery & lightbox slider.'}
                </div>
              </div>
            </label>
          </div>
        </div>

        <label className="flex items-start gap-2.5 pt-1 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={autoCoverPhoto}
            onChange={(e) => setAutoCoverPhoto(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-orange-500"
          />
          <span>
            {lang === 'bn'
              ? 'প্রতিটি নতুন পোস্টে (Write with AI এবং Bulk schedule) অটোমেটিক কপিরাইট-মুক্ত ছবি সংগ্রহ ও ক্লিন করুন'
              : 'Make / clean a copyright-free cover photo automatically for every new post (Write with AI and Bulk schedule)'}
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => void handleRunPhotoTest()}
            disabled={isTestingPhoto}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isTestingPhoto ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{lang === 'bn' ? 'ফটো এআই টেস্ট করুন' : 'Test photo AI'}</span>
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'কপিরাইট-মুক্ত ক্লিন প্রিভিউ জেনারেট করে পরীক্ষা করুন।'
              : 'Generates one clean copyright-free sample card.'}
          </span>
        </div>

        {photoTestFeedback && (
          <div
            role={photoTestFeedback.ok ? 'status' : 'alert'}
            className={`rounded-lg border p-3 text-xs ${
              photoTestFeedback.ok
                ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                : 'border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
            }`}
          >
            {photoTestFeedback.ok ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                {photoTestFeedback.dataUrl && (
                  <img
                    src={photoTestFeedback.dataUrl}
                    alt={photoTestFeedback.altText || 'Copyright-free studio preview'}
                    className="h-20 w-28 rounded-lg border border-emerald-200 dark:border-emerald-800 object-cover bg-white shrink-0"
                  />
                )}
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold">{photoTestFeedback.summary}</div>
                  {photoTestFeedback.altText && (
                    <div className="text-[11px] opacity-85 truncate">
                      SEO Alt: {photoTestFeedback.altText}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <span>{photoTestFeedback.error}</span>
            )}
          </div>
        )}
      </section>

      {/* 6. Google & Blogger Connection Card (with full numbered step-by-step console guide!) */}
      <section
        aria-label="Google and Blogger connection"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? 'Google ও Blogger কানেকশন (Google & Blogger connection)'
                  : 'Google & Blogger connection'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'আপনার Blogger ব্লগে অটো পোস্ট পাবলিশ এবং Google Search Console-এ পোস্ট পাঠাতে Google কানেক্ট করুন।'
                  : 'Lets the app publish to your Blogger blog and send posts to Google Search Console.'}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Free
                </span>
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  ~10 minutes, one time
                </span>
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Google Cloud
                </span>
              </div>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold shrink-0 ${
              googleBloggerConnected
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                googleBloggerConnected ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              aria-hidden="true"
            />
            {googleBloggerConnected
              ? lang === 'bn'
                ? 'কানেক্টেড'
                : 'Connected'
              : lang === 'bn'
                ? 'কানেক্ট বাকি'
                : 'Not connected'}
          </span>
        </div>

        {/* Green pre-configured banner matching reference screenshot */}
        <div className="rounded-lg border border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'bn'
              ? 'OAuth আগে থেকেই সেটআপ করা আছে — সরাসরি নিচের "Connect Google" বাটনে ক্লিক করলেই Blogger ও Search Console কানেক্ট হয়ে যাবে। নিজে Google Cloud-এ API চালু করতে নিচের সরাসরি লিংকগুলো ব্যবহার করুন।'
              : 'Already pre-configured — just click Connect Google below. Use the direct Google Cloud & Blogger console links below whenever you configure your own project.'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onConnectGoogle}
            disabled={isConnectingGoogle}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2 text-xs font-semibold text-white hover:from-orange-400 hover:to-rose-400 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isConnectingGoogle ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {googleBloggerConnected
                ? lang === 'bn'
                  ? 'Google রিকানেক্ট করুন'
                  : 'Reconnect Google'
                : lang === 'bn'
                  ? 'Google Blogger ও Search Console কানেক্ট করুন'
                  : 'Connect Google'}
            </span>
          </button>

          <a
            href={CONSOLE_URLS.bloggerDashboard}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-600 dark:hover:text-orange-400 transition-colors whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'ব্লগার কনসোল ওপেন করুন' : 'Open Blogger Console'}</span>
          </a>
        </div>

        {/* Full numbered step-by-step Google Cloud & Blogger guide matching screenshots */}
        <SetupGuideSteps
          lang={lang}
          defaultOpen={true}
          title={
            lang === 'bn'
              ? 'ধাপে ধাপে নির্দেশিকা: Google Cloud প্রজেক্ট, Blogger API ও OAuth কনসোল লিংক'
              : 'Step-by-step guide: Google Cloud project, Blogger API & OAuth setup links'
          }
          steps={[
            {
              title:
                lang === 'bn'
                  ? 'Google Cloud প্রজেক্ট তৈরি বা ওপেন করুন'
                  : 'Create a Google Cloud project',
              description:
                lang === 'bn'
                  ? 'যে Gmail অ্যাকাউন্ট দিয়ে আপনার Blogger ব্লগ চালান, সেই অ্যাকাউন্টে লগইন করে একটি প্রজেক্ট তৈরি করুন (যেমন: "Blog Auto Poster")।'
                  : 'Use the same Google account that owns your Blogger blog. Give the project any name (e.g. "Blog Auto Poster") and click Create.',
              links: [
                {
                  label: lang === 'bn' ? 'Create project (Google Cloud)' : 'Create project',
                  href: CONSOLE_URLS.googleCloudCreateProject,
                },
                {
                  label: lang === 'bn' ? 'Blogger ড্যাশবোর্ড' : 'Blogger Dashboard',
                  href: CONSOLE_URLS.bloggerDashboard,
                },
              ],
            },
            {
              title: lang === 'bn' ? 'দুটি API চালু করুন (Turn on two APIs)' : 'Turn on two APIs',
              description:
                lang === 'bn'
                  ? 'উপরে আপনার প্রজেক্ট সিলেক্ট আছে কিনা নিশ্চিত হয়ে নিচের দুটি লিংক খুলে Enable বাটনে ক্লিক করুন:'
                  : 'Make sure your project is selected at the top, then open each link and click Enable:',
              links: [
                {
                  label: 'Blogger API v3',
                  href: CONSOLE_URLS.bloggerApiLibrary,
                },
                {
                  label: 'Google Search Console API',
                  href: CONSOLE_URLS.searchConsoleApiLibrary,
                },
              ],
            },
            {
              title: lang === 'bn' ? 'Consent Screen সেটআপ করুন' : 'Set up the consent screen',
              description:
                lang === 'bn'
                  ? 'Google Auth Platform -> Branding ওপেন করুন। App name যেকোনো নাম দিন, User support email ও Developer email-এ আপনার Gmail দিন, Audience: External এবং Test users-এ আপনার Gmail যোগ করুন।'
                  : 'Open Google Auth Platform -> Branding. App name: anything; User support email & Developer email: your Gmail. Audience: External. Under Audience -> Test users, add your Gmail.',
              links: [
                {
                  label: lang === 'bn' ? 'Open consent screen' : 'Open consent screen',
                  href: CONSOLE_URLS.oauthConsentBranding,
                },
              ],
            },
            {
              title:
                lang === 'bn'
                  ? 'পারমিশন (Scopes) যোগ করুন'
                  : 'Add the permissions (scopes)',
              description:
                lang === 'bn'
                  ? 'Data access -> Add or remove scopes-এ গিয়ে নিচের দুটি লাইন কপি করে "Manually add scopes"-এ পেস্ট করুন, তারপর Update ও Save ক্লিক করুন:'
                  : 'In Data access -> Add or remove scopes, paste these two lines into "Manually add scopes", then click Update and Save:',
              copyBoxes: [
                { value: GOOGLE_OAUTH_SCOPES.blogger },
                { value: GOOGLE_OAUTH_SCOPES.webmasters },
              ],
              links: [
                {
                  label: 'Open Data Access / Scopes',
                  href: CONSOLE_URLS.oauthConsentScopes,
                },
              ],
            },
            {
              title:
                lang === 'bn'
                  ? 'OAuth Credentials ও Authorized Domain চেক করুন'
                  : 'Open OAuth credentials & Firebase Auth domains',
              description:
                lang === 'bn'
                  ? 'ক্লায়েন্ট-সাইড পপআপ সাইন-ইনের জন্য Firebase Authentication -> Settings -> Authorized domains এবং Google Cloud Credentials-এ আপনার ওয়েবসাইটের ডোমেইন যুক্ত রাখুন।'
                  : 'Make sure your live app origin is listed under Authorized JavaScript origins in Google Cloud Credentials and Authorized domains in Firebase Authentication.',
              links: [
                {
                  label: 'Open credentials',
                  href: CONSOLE_URLS.oauthCredentials,
                },
                {
                  label: 'Firebase Console',
                  href: CONSOLE_URLS.firebaseConsole,
                },
              ],
              copyBoxes: [
                {
                  value: currentOrigin,
                  hint:
                    lang === 'bn'
                      ? 'এটি আপনার বর্তমান ওয়েবসাইটের Authorized Origin — Netlify-এ হোস্ট করলে আপনার .netlify.app লিংকটিও যোগ করবেন।'
                      : 'Your current Authorized JavaScript Origin (also add your custom/Netlify domain when deployed).',
                },
              ],
            },
            {
              title: lang === 'bn' ? 'Google কানেক্ট করুন' : 'Connect Google',
              description:
                lang === 'bn'
                  ? 'উপরের "Connect Google" বাটনে ক্লিক করে আপনার Gmail সিলেক্ট করুন এবং Blogger ও Search Console সব পারমিশন বক্সে টিক দিন। "Google hasn\'t verified this app" দেখালে Advanced -> Continue ক্লিক করুন।'
                  : 'Click Connect Google above, choose your account and tick all permission boxes (Blogger and Search Console). If you see "Google hasn\'t verified this app", click Continue — it is your own app.',
            },
            {
              title:
                lang === 'bn'
                  ? '৭ দিন পরপর লগআউট বন্ধ করুন (প্রস্তাবিত)'
                  : 'Stop the 7-day logout (recommended)',
              description:
                lang === 'bn'
                  ? 'Audience পেজে গিয়ে Publish app ক্লিক করুন। অ্যাপ "Testing" অবস্থায় থাকলে Google প্রতি ৭ দিন পরপর ডিসকানেক্ট করে দেয়।'
                  : 'In Audience, click Publish app. While the app is in "Testing", Google disconnects you every 7 days.',
              links: [
                {
                  label: 'Open Audience (Publish app)',
                  href: CONSOLE_URLS.oauthConsentAudience,
                },
              ],
            },
          ]}
          commonProblems={[
            {
              problem:
                lang === 'bn'
                  ? '"Access blocked: This app has not completed the Google verification process"'
                  : '"Access blocked" or "App not verified" warning during Google sign-in',
              fix:
                lang === 'bn'
                  ? 'Google Cloud -> Audience -> Test users-এ আপনার Gmail যোগ করুন অথবা "Publish app" ক্লিক করুন, এবং ওয়ার্নিং স্ক্রিনে Advanced -> Continue চাপুন।'
                  : 'Add your Gmail under Audience -> Test users (or click Publish app), then click Advanced -> Continue on the consent screen.',
            },
            {
              problem:
                lang === 'bn'
                  ? 'Blogger ব্লগ লিস্ট খালি দেখাচ্ছে বা 403 error আসছে'
                  : 'Connected Google but Blogger blog list returns 403 / empty',
              fix:
                lang === 'bn'
                  ? 'ধাপ ২-এর Blogger API v3 লিংকে গিয়ে API-টি Enable করুন এবং যে Gmail-এ আপনার ব্লগ আছে সেই Gmail দিয়ে Reconnect Google করুন।'
                  : 'Open the Blogger API v3 link in Step 2, click Enable, and reconnect with the Gmail account that owns your Blogger blog.',
            },
          ]}
        />

        {blogs.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'আপনার কানেক্টেড ব্লগসমূহ:' : 'Your connected Blogger blogs:'}
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              {blogs.map((blog) => {
                const isSelected = workspace?.selectedBlogId === blog.id;
                return (
                  <div
                    key={blog.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectBlog(blog)}
                      className="flex items-center gap-2 text-left cursor-pointer min-w-0"
                    >
                      <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {blog.name}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        ({blog.url})
                      </span>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={blog.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-orange-500"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>{lang === 'bn' ? 'সাইট' : 'Visit'}</span>
                      </a>
                      <span
                        className={`text-xs font-semibold ${
                          isSelected
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {isSelected
                          ? lang === 'bn'
                            ? 'ডিফল্ট ব্লগ'
                            : 'Default blog'
                          : lang === 'bn'
                            ? 'সিলেক্ট করুন'
                            : 'Click to select'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 7. Google Search Console (auto indexing) Card (matching screenshots 003500 & 003511) */}
      <section
        aria-label="Google Search Console auto-indexing"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/20">
              <Search className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? 'Google Search Console (অটো-ইন্ডেক্সিং)'
                  : 'Google Search Console (auto indexing)'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'প্রতিটি পোস্ট পাবলিশ হওয়ার সাথে সাথে আপনার ব্লগের sitemap.xml গুগলে পাঠায় এবং পোস্ট ইন্ডেক্স হয়েছে কিনা দেখায়।'
                  : "After every publish the app sends your blog's sitemap to Google and later shows whether each post is indexed."}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Free
                </span>
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  ~5 minutes
                </span>
                <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                  Recommended for SEO
                </span>
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 rounded-full border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={autoIndexEnabled}
              onChange={(e) => setAutoIndexEnabled(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-500"
            />
            <span
              className={
                autoIndexEnabled
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }
            >
              {autoIndexEnabled
                ? lang === 'bn'
                  ? 'চালু (On)'
                  : 'On'
                : lang === 'bn'
                  ? 'বন্ধ (Off)'
                  : 'Off'}
            </span>
          </label>
        </div>

        {/* Connected blogs indexing status rows + direct Search Console / Sitemaps links */}
        {connectedSitesForList.length > 0 && (
          <div className="space-y-2">
            {connectedSitesForList.map((site) => (
              <div
                key={site.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B111E] px-3.5 py-2.5 text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-white min-w-0">
                  <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{site.name}</span>
                </span>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={buildSearchConsolePropertyUrl(site.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-500 transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'Search Console' : 'Search Console'}</span>
                  </a>
                  <a
                    href={buildSearchConsoleSitemapsUrl(site.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-500 transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'সাইটম্যাপ' : 'Sitemaps'}</span>
                  </a>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        autoIndexEnabled ? 'bg-blue-400' : 'bg-slate-500'
                      }`}
                      aria-hidden="true"
                    />
                    {autoIndexEnabled
                      ? lang === 'bn'
                        ? 'পরবর্তী পাবলিশে চেক হবে'
                        : 'Checked on next publish'
                      : lang === 'bn'
                        ? 'বন্ধ আছে'
                        : 'Paused'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          <label
            htmlFor="gsc-site-url-input"
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
          >
            {lang === 'bn'
              ? 'Search Console ভেরিফাইড সাইট লিংক (Property URL)'
              : 'Search Console Verified Site URL'}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="gsc-site-url-input"
              type="url"
              value={searchConsoleSiteUrl}
              onChange={(e) => setSearchConsoleSiteUrl(e.target.value)}
              placeholder="https://mobiledokanas.blogspot.com/"
              className="flex-1 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                handlePingSite(searchConsoleSiteUrl || workspace?.selectedBlogUrl || '')
              }
              disabled={
                Boolean(testingSiteUrl) || !(searchConsoleSiteUrl || workspace?.selectedBlogUrl)
              }
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {testingSiteUrl ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {lang === 'bn' ? 'এখনই Sitemap সাবমিট করুন' : 'Submit Sitemap Now'}
              </span>
            </button>
          </div>
        </div>

        {/* Full numbered step-by-step Search Console guide matching Screenshots 003500 & 003511 */}
        <SetupGuideSteps
          lang={lang}
          defaultOpen={true}
          title={
            lang === 'bn'
              ? 'ধাপে ধাপে নির্দেশিকা: Google Search Console অটো-ইন্ডেক্সিং চালু করুন'
              : 'Step-by-step guide: turn on auto indexing'
          }
          steps={[
            {
              title:
                lang === 'bn'
                  ? 'Search Console API চালু করুন (Enable the Search Console API)'
                  : 'Enable the Search Console API',
              description:
                lang === 'bn'
                  ? 'আপনার Google Cloud প্রজেক্টে নিচের লিংকটি ওপেন করে Enable বাটনে ক্লিক করুন (অ্যাডভান্সড সার্ভিস অ্যাকাউন্ট পিং চাইলে Indexing API-ও চালু করতে পারেন)।'
                  : 'In the same Google Cloud project, open this link and click Enable.',
              links: [
                {
                  label: 'Google Search Console API',
                  href: CONSOLE_URLS.searchConsoleApiLibrary,
                },
                {
                  label: 'Web Search Indexing API (Optional)',
                  href: CONSOLE_URLS.indexingApiLibrary,
                },
              ],
            },
            {
              title:
                lang === 'bn'
                  ? 'Webmasters স্কোপ যোগ করুন (Add the webmasters scope)'
                  : 'Add the webmasters scope',
              description:
                lang === 'bn'
                  ? 'Consent screen -> Data access-এ গিয়ে নিচের স্কোপটি যোগ করে Update -> Save করুন:'
                  : 'Consent screen -> Data access -> add this scope -> Update -> Save:',
              copyBoxes: [{ value: GOOGLE_OAUTH_SCOPES.webmasters }],
            },
            {
              title:
                lang === 'bn'
                  ? 'Search Console-এ আপনার ব্লগ যোগ করুন'
                  : 'Add your blog to Search Console',
              description:
                lang === 'bn'
                  ? 'আপনার ব্লগের Gmail দিয়ে Search Console ওপেন করুন -> Add property -> URL prefix -> আপনার ব্লগের লিংক (যেমন https://mobiledokanas.blogspot.com/) পেস্ট করুন। Blogger ব্লগ সাধারণত অটোমেটিক ভেরিফাই হয়ে যায়।'
                  : 'Open Search Console with the Google account that owns the blog -> Add property -> URL prefix -> paste your blog address (e.g. https://yourblog.blogspot.com/). Blogger blogs are usually verified automatically.',
              links: [
                {
                  label: 'search.google.com/search-console',
                  href: CONSOLE_URLS.googleSearchConsole,
                },
              ],
            },
            {
              title: lang === 'bn' ? 'Google রিকানেক্ট করুন' : 'Reconnect Google',
              description:
                lang === 'bn'
                  ? 'নিচের Reconnect Google বাটনে ক্লিক করে Search Console পারমিশন বক্সে টিক দিন। এরপর প্রতিটি নতুন পোস্ট অটোমেটিক সাবমিট হবে।'
                  : 'Click Reconnect Google and tick the Search Console permission. This card then shows On.',
              inlineAction: (
                <button
                  type="button"
                  onClick={onConnectGoogle}
                  disabled={isConnectingGoogle}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-2 text-xs font-semibold text-white hover:from-orange-400 hover:to-rose-400 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {isConnectingGoogle ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {lang === 'bn' ? 'Google রিকানেক্ট করুন' : 'Reconnect Google'}
                  </span>
                </button>
              ),
            },
          ]}
          footnote={
            lang === 'bn'
              ? 'Google-এর "Request indexing" বাটনের জন্য সরাসরি কোনো পাবলিক OAuth API নেই। তাই এই অ্যাপ প্রতিটি পোস্ট পাবলিশ হওয়ার সাথে সাথে আপনার sitemap.xml রিসাবমিট করে ও URL Inspection চালায়, আর ড্যাশবোর্ডে প্রতিটি পোস্টের পাশে "Open in Search Console" বাটন থাকে যাতে ১ ক্লিকেই ম্যানুয়াল ইন্ডেক্সিং রিকোয়েস্ট পাঠাতে পারেন।'
              : 'Google offers no public OAuth API for the "Request indexing" button. The app resubmits your sitemap automatically, and every post in your Dashboard has an "Open in Search Console" button to request indexing with one click.'
          }
          commonProblems={[
            {
              problem:
                lang === 'bn'
                  ? 'অপশনাল: Google Indexing API সার্ভিস অ্যাকাউন্ট JSON কোথায় বসাবো?'
                  : 'Optional: Where do I add a Google Indexing API service account JSON?',
              fix:
                lang === 'bn'
                  ? 'নিরাপত্তার জন্য সার্ভিস অ্যাকাউন্ট প্রাইভেট কী ব্রাউজারে নয়, Netlify বা সার্ভার Environment Variable-এ GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON নামে সেভ করুন — সার্ভার স্বয়ংক্রিয়ভাবে সেটি ব্যবহার করবে।'
                  : 'For security, save your service account JSON in Netlify / Server Environment Variables under GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON — the backend proxy detects and uses it automatically.',
            },
          ]}
        />
      </section>

      {/* 8. Blogger Labels Card */}
      <section
        aria-label="Saved Blogger labels"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/20">
              <Tag className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'সংরক্ষিত ব্লগার লেভেলস (Blogger labels)' : 'Blogger labels'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'আপনার ব্লগের সব লেভেল এখানে একবার সেভ করে রাখুন — পোস্ট বা বাল্ক শিডিউলের সময় এক ক্লিকে সিলেক্ট করতে পারবেন।'
                  : "Save all your blog's labels here once. When you post, just click the ones you need."}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" aria-hidden="true" />
            {labelCount} {lang === 'bn' ? 'টি লেভেল' : labelCount === 1 ? 'label' : 'labels'}
          </span>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="settings-blogger-labels"
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            {lang === 'bn'
              ? 'আপনার লেভেলসমূহ (প্রতি লাইনে একটি অথবা কমা দিয়ে)'
              : 'Your labels (one per line or separated by commas)'}
          </label>
          <textarea
            id="settings-blogger-labels"
            rows={4}
            value={labelsText}
            onChange={(e) => setLabelsText(e.target.value)}
            placeholder={'Mobile Price in Bangladesh\nSmartphone\nXiaomi\nSamsung'}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => void handleImportLabelsClick()}
            disabled={isImportingLabels}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isImportingLabels ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {lang === 'bn'
                ? 'আমার Blogger ব্লগ থেকে লেভেল ইম্পোর্ট করুন'
                : 'Import labels from my Blogger blogs'}
            </span>
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'আপনার ব্লগে আগে ব্যবহৃত সব লেভেল যুক্ত করবে (নিজের লেভেলগুলো অক্ষত থাকবে)।'
              : 'Adds every label already used on your blogs. Your own labels are kept.'}
          </span>
        </div>

        {labelImportFeedback && (
          <p role="status" className="text-xs font-medium text-sky-700 dark:text-sky-300">
            {labelImportFeedback}
          </p>
        )}
      </section>

      {/* 9. General & Disclaimer Link Card */}
      <section
        aria-label="General settings"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-500/15 text-slate-600 dark:text-slate-300 border border-slate-500/20">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'সাধারণ সেটিংস ও ডিসক্লেইমার লিংক' : 'General'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'বাল্ক শিডিউলের সময় ও প্রতিটি পোস্টের নিচের অটো ডিসক্লেইমার লিংক এখান থেকে নিয়ন্ত্রণ করুন।'
                : 'Schedule times are entered and shown in this timezone. Your disclaimer link is auto-added to every post.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="settings-timezone"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'bn' ? 'আপনার টাইমজোন (Your timezone)' : 'Your timezone'}
            </label>
            <select
              id="settings-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-disclaimer-url"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'bn'
                ? 'অটো ডিসক্লেইমার "Read more" লিংক'
                : 'Auto Disclaimer "Read more" URL'}
            </label>
            <input
              id="settings-disclaimer-url"
              type="url"
              value={disclaimerUrl}
              onChange={(e) => setDisclaimerUrl(e.target.value)}
              className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="settings-whatsapp"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'bn' ? 'WhatsApp কন্টাক্ট (ঐচ্ছিক)' : 'WhatsApp Contact (Optional)'}
            </label>
            <input
              id="settings-whatsapp"
              type="text"
              value={contactWhatsapp}
              onChange={(e) => setContactWhatsapp(e.target.value)}
              placeholder="+880 1XXX-XXXXXX"
              className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="settings-contact-email"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              {lang === 'bn' ? 'সাপোর্ট ইমেইল (ঐচ্ছিক)' : 'Support Email (Optional)'}
            </label>
            <input
              id="settings-contact-email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="support@yourdomain.com"
              className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {statusMsg && (
        <div
          role={statusMsg.type === 'err' ? 'alert' : 'status'}
          className={`rounded-lg border px-4 py-3 text-xs ${
            statusMsg.type === 'err'
              ? 'border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
              : 'border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Sticky Save Settings Bar */}
      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md px-5 py-3.5 shadow-lg">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {lang === 'bn'
            ? 'সব পরিবর্তন শুধুমাত্র আপনার অ্যাকাউন্টের জন্য সংরক্ষিত হবে।'
            : 'Changes are saved privately for your account only.'}
        </span>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 px-5 py-2 text-xs font-semibold text-white hover:from-orange-400 hover:to-rose-400 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{lang === 'bn' ? 'সেটিংস সেভ করুন' : 'Save settings'}</span>
        </button>
      </div>
    </form>
  );
}
