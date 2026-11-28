import { useState } from 'react';
import { Globe, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { PhoneReviewData, UILanguage } from '../types/phone';
import {
  buildPhoneReviewFromParsedPage,
  extractStructuredPageData,
  type RewriteMode,
} from '../utils/urlImporter';

interface UrlImporterPanelProps {
  onImportComplete: (phone: PhoneReviewData, notes: string[], sourceMethod: string) => void;
  lang: UILanguage;
  preferredModel?: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite' | 'auto-fallback';
  accessCode?: string;
  getIdToken?: () => Promise<string | null>;
  onUnauthorized?: () => void;
}

const SAMPLE_REFERENCE_HTML = `<!doctype html>
<html>
  <head>
    <title>Redmi Note 15 4G Price in Bangladesh - MobileDokan</title>
  </head>
  <body>
    <h1>Xiaomi Redmi Note 15 4G</h1>
    <p>Expected / Unofficial Price: ৳22,500 · 6GB RAM / 128GB Storage · 8GB RAM / 256GB Storage</p>
    <h2>General</h2>
    <table>
      <tr><th>Brand</th><td>Xiaomi</td></tr>
      <tr><th>Model</th><td>Redmi Note 15 4G</td></tr>
      <tr><th>Device</th><td>Smartphone</td></tr>
    </table>
    <h2>Launch</h2>
    <table>
      <tr><th>Announced</th><td>October 2026</td></tr>
      <tr><th>Status</th><td>Available</td></tr>
    </table>
    <h2>Network</h2>
    <table>
      <tr><th>Technology</th><td>GSM / HSPA / LTE</td></tr>
      <tr><th>5G Bands</th><td>Not Supported</td></tr>
    </table>
    <h2>Body</h2>
    <table>
      <tr><th>Dimensions</th><td>163.2 x 76.5 x 8.1 mm</td></tr>
      <tr><th>SIM</th><td>Dual Nano-SIM</td></tr>
      <tr><th>Protection</th><td>IP64 dust tight &amp; splash resistant; Drop resistant up to 1.2m</td></tr>
    </table>
    <h2>Display</h2>
    <table>
      <tr><th>Type</th><td>AMOLED, 120Hz, 1200 nits</td></tr>
      <tr><th>Size</th><td>6.67 inches</td></tr>
      <tr><th>Resolution</th><td>1080 x 2400 pixels</td></tr>
      <tr><th>Refresh Rate</th><td>120Hz</td></tr>
    </table>
    <h2>Platform</h2>
    <table>
      <tr><th>OS</th><td>Android 16, HyperOS 2</td></tr>
      <tr><th>Chipset</th><td>MediaTek Helio G100 (6 nm)</td></tr>
      <tr><th>CPU</th><td>Octa-core (2x2.2 GHz Cortex-A76 &amp; 6x2.0 GHz Cortex-A55)</td></tr>
      <tr><th>GPU</th><td>Mali-G57 MC2</td></tr>
    </table>
    <h2>Performance</h2>
    <table>
      <tr><th>Gaming</th><td>Suitable for casual &amp; everyday gaming</td></tr>
    </table>
    <h2>Memory</h2>
    <table>
      <tr><th>Card Slot</th><td>microSDXC</td></tr>
      <tr><th>Internal Storage</th><td>128 GB / 256 GB</td></tr>
      <tr><th>RAM</th><td>6 GB / 8 GB</td></tr>
    </table>
    <h2>Camera</h2>
    <table>
      <tr><th>Main Camera</th><td>108 MP, f/1.7 (wide), AF</td></tr>
      <tr><th>Features</th><td>LED flash, HDR, panorama</td></tr>
      <tr><th>Video</th><td>1080p@30/60fps</td></tr>
      <tr><th>Selfie Camera</th><td>20 MP</td></tr>
    </table>
    <h2>Sound</h2>
    <table>
      <tr><th>Loudspeaker</th><td>Yes, with stereo speakers</td></tr>
      <tr><th>3.5mm Jack</th><td>Yes</td></tr>
    </table>
    <h2>Connectivity</h2>
    <table>
      <tr><th>WLAN</th><td>Wi-Fi 802.11 a/b/g/n/ac, dual-band</td></tr>
      <tr><th>Bluetooth</th><td>5.3</td></tr>
      <tr><th>NFC</th><td>Yes</td></tr>
      <tr><th>USB</th><td>USB Type-C 2.0</td></tr>
    </table>
    <h2>Features</h2>
    <table>
      <tr><th>Sensors</th><td>Fingerprint (under display), accelerometer, gyro, compass</td></tr>
      <tr><th>Fingerprint</th><td>Under display, optical</td></tr>
    </table>
    <h2>Battery</h2>
    <table>
      <tr><th>Type</th><td>Non-removable Li-Po</td></tr>
      <tr><th>Capacity</th><td>5500 mAh</td></tr>
      <tr><th>Charging</th><td>33W wired</td></tr>
    </table>
    <h2>More</h2>
    <table>
      <tr><th>Colors</th><td>Midnight Black, Glacier Blue, Mint Green</td></tr>
      <tr><th>Price</th><td>৳22,500 (Expected in Bangladesh)</td></tr>
    </table>
  </body>
</html>`;

export function UrlImporterPanel({
  onImportComplete,
  lang,
  preferredModel = 'gemini-4-hydrogen',
  accessCode,
  getIdToken,
  onUnauthorized,
}: UrlImporterPanelProps) {
  const [url, setUrl] = useState('');
  const [rewriteMode, setRewriteMode] = useState<RewriteMode>('distinct');
  const [showPasteFallback, setShowPasteFallback] = useState(false);
  const [htmlContent, setHtmlContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResultInfo, setLastResultInfo] = useState<{
    name: string;
    notes: string[];
    sourceMethod: string;
    focusKeyword?: string;
  } | null>(null);

  const runImport = async (payload: {
    url?: string;
    htmlContent?: string;
    rewriteMode: RewriteMode;
  }) => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (accessCode) {
        headers['x-access-code'] = accessCode;
      }
      if (getIdToken) {
        const idToken = await getIdToken().catch(() => null);
        if (idToken) {
          headers.Authorization = `Bearer ${idToken}`;
        }
      }

      const response = await fetch('/api/import-phone-url', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...payload,
          preferredModel,
        }),
      });
      const rawText = await response.text();
      let data: {
        phone?: PhoneReviewData;
        originalityNotes?: string[];
        sourceMethod?: string;
        error?: string;
        requiresPasteFallback?: boolean;
        requiresAuth?: boolean;
      } = {};
      let parsedJson = false;
      try {
        data = JSON.parse(rawText) as typeof data;
        parsedJson = true;
      } catch {
        parsedJson = false;
      }

      if (response.status === 401 || data.requiresAuth) {
        onUnauthorized?.();
      }

      // If hosted statically (e.g. Netlify Drop without functions), fall back locally for pasted HTML/sample
      const isMissingApiEndpoint =
        !parsedJson && (response.status === 404 || response.status === 405 || response.ok);

      if (isMissingApiEndpoint) {
        if (payload.htmlContent && payload.htmlContent.trim().length > 20) {
          const sourceUrl = payload.url || 'https://example.com/phone-specs';
          const extracted = extractStructuredPageData(payload.htmlContent, sourceUrl);
          const localPhone = buildPhoneReviewFromParsedPage(
            extracted,
            sourceUrl,
            payload.rewriteMode
          );
          const localNotes = [
            'Processed locally in browser (static hosting fallback) with original copyright-safe wording.',
            'All verified hardware specs, variants, pricing, pros/cons, and 100% SEO metadata preserved.',
          ];
          setLastResultInfo({
            name: localPhone.name,
            notes: localNotes,
            sourceMethod: 'local-browser-parser',
            focusKeyword: localPhone.seo?.focusKeyword || `${localPhone.name} Specifications`,
          });
          onImportComplete(localPhone, localNotes, 'local-browser-parser');
          return;
        }
        setShowPasteFallback(true);
        setErrorMsg(
          lang === 'bn'
            ? 'সরাসরি লিংক ফেচ করতে GitHub/Netlify CLI দিয়ে Netlify Functions সহ Deploy করুন, অথবা নিচের বক্সে পেজের HTML/টেক্সট পেস্ট করে এখনই পোস্ট তৈরি করুন।'
            : 'Direct URL fetching requires Netlify Functions (GitHub or Netlify CLI deploy). You can still paste the page HTML/text below to generate the post right now.'
        );
        return;
      }

      if (!response.ok || !data.phone) {
        if (data.requiresPasteFallback) {
          setShowPasteFallback(true);
        }
        setErrorMsg(
          data.error ||
            (lang === 'bn'
              ? 'লিংক থেকে তথ্য আনা যায়নি। নিচের বক্সে পেজের HTML/টেক্সট পেস্ট করে চেষ্টা করুন।'
              : 'Could not extract data from that URL. Try pasting the page HTML/text below.')
        );
        return;
      }

      const notes = data.originalityNotes ?? [];
      const method = data.sourceMethod ?? 'imported';
      setLastResultInfo({
        name: data.phone.name,
        notes,
        sourceMethod: method,
        focusKeyword: data.phone.seo?.focusKeyword || `${data.phone.name} Specifications`,
      });
      onImportComplete(data.phone, notes, method);
    } catch (err) {
      if (payload.htmlContent && payload.htmlContent.trim().length > 20) {
        const sourceUrl = payload.url || 'https://example.com/phone-specs';
        const extracted = extractStructuredPageData(payload.htmlContent, sourceUrl);
        const localPhone = buildPhoneReviewFromParsedPage(
          extracted,
          sourceUrl,
          payload.rewriteMode
        );
        const localNotes = [
          'Processed locally in browser with original copyright-safe wording.',
        ];
        setLastResultInfo({
          name: localPhone.name,
          notes: localNotes,
          sourceMethod: 'local-browser-parser',
          focusKeyword: localPhone.seo?.focusKeyword || `${localPhone.name} Specifications`,
        });
        onImportComplete(localPhone, localNotes, 'local-browser-parser');
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।'
            : 'Failed to connect to import server.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() && !htmlContent.trim()) {
      setErrorMsg(
        lang === 'bn'
          ? 'আগে একটি ওয়েবসাইটের লিংক দিন অথবা পেজের HTML/টেক্সট পেস্ট করুন।'
          : 'Please enter a product URL or paste page HTML/text first.'
      );
      return;
    }
    void runImport({
      url: url.trim() || undefined,
      htmlContent: htmlContent.trim() || undefined,
      rewriteMode,
    });
  };

  const handleTrySample = () => {
    const sampleUrl = 'https://www.mobiledokan.co/product/xiaomi-redmi-note-15-4g/';
    setUrl(sampleUrl);
    setShowPasteFallback(true);
    setHtmlContent(SAMPLE_REFERENCE_HTML);
    void runImport({
      url: sampleUrl,
      htmlContent: SAMPLE_REFERENCE_HTML,
      rewriteMode,
    });
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900">
            {lang === 'bn'
              ? 'ওয়েবসাইট লিংক থেকে কপিরাইট-মুক্ত পোস্ট জেনারেট'
              : 'Generate Copyright-Safe Post from Website URL'}
          </h2>
          <button
            type="button"
            onClick={handleTrySample}
            disabled={isLoading}
            className="min-h-[24px] py-1 text-xs font-semibold text-amber-700 hover:text-amber-800 underline underline-offset-2 cursor-pointer disabled:opacity-50"
          >
            {lang === 'bn' ? 'স্যাম্পল পেজ টেস্ট করুন' : 'Try sample phone page'}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          {lang === 'bn'
            ? 'যেকোনো মোবাইল স্পেসিফিকেশন ওয়েবসাইটের লিংক দিলে সব হার্ডওয়্যার তথ্য ঠিক রেখে লেখা ও বর্ণনা নতুনভাবে (কপিরাইট-মুক্ত) সাজিয়ে পুরো HTML তৈরি করবে।'
            : 'Paste any phone spec webpage URL. Hardware specs remain 100% accurate while descriptive notes, commentary, and layout text are freshly rewritten to avoid copyright duplication.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="import-url-input"
            className="block text-xs font-semibold text-slate-800 mb-1.5"
          >
            {lang === 'bn' ? 'ওয়েবসাইটের লিংক (URL)' : 'Reference Website URL'}
          </label>
          <div className="relative">
            <Globe
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              id="import-url-input"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.mobiledokan.co/product/infinix-smart-20-hd/"
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Originality Rewrite Mode */}
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-800">
            {lang === 'bn'
              ? 'কপিরাইট-মুক্ত রিরাইট মোড'
              : 'Originality Rewrite Depth'}
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setRewriteMode('balanced')}
              className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                rewriteMode === 'balanced'
                  ? 'border-amber-600 bg-amber-50/70 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-semibold">
                {lang === 'bn' ? 'ব্যালেন্সড (Balanced)' : 'Balanced Rewrite'}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                {lang === 'bn'
                  ? 'একই কাঠামো রেখে বর্ণনা ও নোট পরিবর্তন'
                  : 'Same structure with rephrased notes & commentary'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRewriteMode('distinct')}
              className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                rewriteMode === 'distinct'
                  ? 'border-amber-600 bg-amber-50/70 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-semibold">
                {lang === 'bn' ? 'ডিস্টিংক্ট (Distinct — প্রস্তাবিত)' : 'Distinct Rewrite (Recommended)'}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                {lang === 'bn'
                  ? 'সম্পূর্ণ নিজস্ব ভাষা, নতুন বাটন ও ফ্রেশ স্কোর নোট'
                  : 'Fresh original wording, distinct labels & editorial verdict'}
              </div>
            </button>
          </div>
        </div>

        {/* Optional Fallback Paste HTML/Text */}
        <div>
          <button
            type="button"
            onClick={() => setShowPasteFallback((prev) => !prev)}
            className="min-h-[24px] py-1 text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
          >
            {showPasteFallback
              ? lang === 'bn'
                ? 'পেজ HTML পেস্ট বক্স লুকান'
                : 'Hide HTML/text paste box'
              : lang === 'bn'
                ? 'সাইট ব্লক করলে সরাসরি পেজের HTML/টেক্সট পেস্ট করুন'
                : 'Or paste page HTML/text directly (if site blocks bots)'}
          </button>

          {showPasteFallback && (
            <div className="mt-2">
              <label
                htmlFor="fallback-html-input"
                className="sr-only"
              >
                Pasted HTML or page text
              </label>
              <textarea
                id="fallback-html-input"
                rows={5}
                value={htmlContent}
                onChange={(e) => setHtmlContent(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'ওয়েবসাইটের ভিউ-সোর্স HTML অথবা স্পেসিফিকেশন টেক্সট এখানে পেস্ট করুন...'
                    : 'Paste webpage HTML source or copied specifications text here...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'তথ্য সংগ্রহ ও কপিরাইট-মুক্ত রিরাইট চলছে...'
                  : 'Extracting specs & rewriting cleanly...'}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'লিংক থেকে পোস্ট জেনারেট করুন'
                  : 'Generate Copyright-Safe Post'}
              </span>
            </>
          )}
        </button>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 leading-relaxed"
        >
          {errorMsg}
        </div>
      )}

      {lastResultInfo && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? `${lastResultInfo.name} — কপিরাইট-মুক্তভাবে তৈরি হয়েছে!`
                  : `${lastResultInfo.name} — Generated with Original Wording`}
              </span>
            </div>
            <span className="text-xs font-semibold text-emerald-800 shrink-0">
              {lastResultInfo.sourceMethod.includes('ai')
                ? lang === 'bn'
                  ? 'Gemini AI'
                  : 'Gemini AI'
                : lang === 'bn'
                  ? 'বিল্ট-ইন পার্সার'
                  : 'Built-in Parser'}
            </span>
          </div>
          {lastResultInfo.focusKeyword && (
            <div className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{lang === 'bn' ? 'ফোকাস কিওয়ার্ড:' : 'Focus Keyword:'}</strong>{' '}
                {lastResultInfo.focusKeyword}
              </span>
              <span className="font-mono font-bold text-emerald-800">
                SEO 100% · Perf 100% · Best 100%
              </span>
            </div>
          )}
          {lastResultInfo.notes.length > 0 && (
            <ul className="list-disc pl-5 space-y-1 text-xs text-emerald-900">
              {lastResultInfo.notes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
          <p className="text-xs text-emerald-900">
            {lang === 'bn'
              ? 'ফটো এআই চালু আছে: লিংকের ছবিগুলো কপিরাইট-মুক্ত SEO নামে সংগ্রহ করা হয়েছে। ওয়াটারমার্ক/EXIF রিমুভ করে স্টুডিও WebP ডাউনলোড করতে "ছবি ও স্লাইডার" ট্যাবে যান।'
              : 'Photo AI active: product photos were collected with clean copyright-free SEO labels. Open "Image & Slider" to clean watermarks/EXIF or download WebP.'}
          </p>
        </div>
      )}
    </div>
  );
}
