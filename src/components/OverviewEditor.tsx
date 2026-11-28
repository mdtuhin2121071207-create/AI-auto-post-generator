import { Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  PhonePriceVariant,
  PhoneQuickSpec,
  PhoneReviewData,
  PhoneScores,
  UILanguage,
} from '../types/phone';
import {
  SCORE_CATEGORIES,
  calculateOverallScore,
  getScoreColorClass,
} from '../utils/bloggerHtml';
import {
  buildKeywordRichScoreNote,
  buildPhoneSeoMetadata,
  ensurePhoneSeoMetadata,
} from '../utils/seoOptimizer';

interface OverviewEditorProps {
  phone: PhoneReviewData;
  onChange: (next: PhoneReviewData) => void;
  lang: UILanguage;
}

export function OverviewEditor({ phone, onChange, lang }: OverviewEditorProps) {
  const overall = calculateOverallScore(phone.scores);
  const seo = ensurePhoneSeoMetadata(phone);

  const updateField = <K extends keyof PhoneReviewData>(
    key: K,
    value: PhoneReviewData[K]
  ) => {
    onChange({ ...phone, [key]: value });
  };

  const updateQuick = (key: keyof PhoneQuickSpec, value: string) => {
    onChange({
      ...phone,
      quick: { ...phone.quick, [key]: value },
    });
  };

  const updateScore = (key: keyof PhoneScores, value: number) => {
    const clamped = Math.min(10, Math.max(1, value));
    const nextScores = { ...phone.scores, [key]: clamped };
    const nextOverall = calculateOverallScore(nextScores);
    onChange({
      ...phone,
      scores: nextScores,
      scoreNote: buildKeywordRichScoreNote(
        phone.scoreNote,
        seo.focusKeyword,
        nextOverall
      ),
    });
  };

  const updateSeoField = (
    key: 'focusKeyword' | 'metaDescription' | 'seoIntro',
    value: string
  ) => {
    onChange({
      ...phone,
      seo: {
        ...seo,
        [key]: value,
      },
    });
  };

  const handleAutoOptimizeSeo = () => {
    const nextSeo = buildPhoneSeoMetadata(phone);
    onChange({
      ...phone,
      seo: nextSeo,
      scoreNote: buildKeywordRichScoreNote(
        phone.scoreNote,
        nextSeo.focusKeyword,
        overall
      ),
    });
  };

  const badgePresets = ['OFFICIAL', 'EXPECTED / UNOFFICIAL', 'RUMORED', 'AVAILABLE'];
  const isCustomBadge = !badgePresets.includes(phone.badge);

  const priceVariants = phone.priceVariants || [];
  const prosList = phone.pros || [];
  const consList = phone.cons || [];

  const handleAddVariant = () => {
    const nextVariant: PhonePriceVariant = {
      id: `pv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      variant: '256GB',
      price: '৳0',
      status: 'Official',
    };
    onChange({
      ...phone,
      priceVariants: [...priceVariants, nextVariant],
    });
  };

  const handleUpdateVariant = (
    idx: number,
    field: keyof PhonePriceVariant,
    value: string
  ) => {
    const next = priceVariants.map((item, i) =>
      i === idx ? { ...item, [field]: value } : item
    );
    onChange({ ...phone, priceVariants: next });
  };

  const handleRemoveVariant = (idx: number) => {
    onChange({
      ...phone,
      priceVariants: priceVariants.filter((_, i) => i !== idx),
    });
  };

  const handleAddListPoint = (key: 'pros' | 'cons') => {
    const current = phone[key] || [];
    onChange({ ...phone, [key]: [...current, ''] });
  };

  const handleUpdateListPoint = (key: 'pros' | 'cons', idx: number, value: string) => {
    const current = phone[key] || [];
    const next = current.map((item, i) => (i === idx ? value : item));
    onChange({ ...phone, [key]: next });
  };

  const handleRemoveListPoint = (key: 'pros' | 'cons', idx: number) => {
    const current = phone[key] || [];
    onChange({
      ...phone,
      [key]: current.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="font-display text-base font-bold text-slate-900">
          {lang === 'bn'
            ? '২. ফোনের নাম, দাম ও কুইক স্পেসিফিকেশন'
            : '2. Phone Overview, Pricing & Quick Highlights'}
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          {lang === 'bn'
            ? 'বাম পাশে ছবি এবং ডান পাশে ফোনের নাম, ভ্যারিয়েন্ট ও দাম পাশাপাশি বসবে।'
            : 'Displayed side-by-side to the right of the product image gallery.'}
        </p>
      </div>

      {/* Main Overview Fields */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="phone-name"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {lang === 'bn' ? 'মডেলের নাম' : 'Phone Model Name'}
          </label>
          <input
            id="phone-name"
            type="text"
            value={phone.name}
            onChange={(e) => updateField('name', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="phone-price"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {lang === 'bn' ? 'দাম (Price)' : 'Price'}
          </label>
          <input
            id="phone-price"
            type="text"
            value={phone.price}
            onChange={(e) => updateField('price', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="phone-badge"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {lang === 'bn' ? 'স্ট্যাটাস ব্যাজ' : 'Status Label'}
          </label>
          <div className="space-y-1.5">
            <select
              id="phone-badge"
              value={isCustomBadge ? 'CUSTOM' : phone.badge}
              onChange={(e) => {
                if (e.target.value === 'CUSTOM') {
                  if (!isCustomBadge) updateField('badge', 'UPCOMING');
                } else {
                  updateField('badge', e.target.value);
                }
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
            >
              {badgePresets.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
              <option value="CUSTOM">
                {lang === 'bn' ? 'কাস্টম লিখুন...' : 'Custom label...'}
              </option>
            </select>
            {isCustomBadge && (
              <input
                type="text"
                value={phone.badge}
                onChange={(e) => updateField('badge', e.target.value)}
                aria-label="Custom status badge"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
              />
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="phone-variants"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {lang === 'bn' ? 'র‍্যাম ও স্টোরেজ ভ্যারিয়েন্ট' : 'RAM / Storage Variants'}
          </label>
          <input
            id="phone-variants"
            type="text"
            value={phone.variantsMeta}
            onChange={(e) => updateField('variantsMeta', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="phone-updated"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {lang === 'bn' ? 'আপডেটের তারিখ' : 'Updated Date'}
          </label>
          <input
            id="phone-updated"
            type="text"
            value={phone.updatedDate}
            onChange={(e) => updateField('updatedDate', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="phone-cta"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            {lang === 'bn' ? 'বাটন লেখা' : 'CTA Button Label'}
          </label>
          <input
            id="phone-cta"
            type="text"
            value={phone.ctaLabel}
            onChange={(e) => updateField('ctaLabel', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Multi-variant Memory Pricing */}
      <div className="border-t border-slate-200 pt-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {lang === 'bn'
                ? 'মেমোরি ভ্যারিয়েন্ট অনুযায়ী দাম (Official / Unofficial)'
                : 'Memory Variant Pricing (Official / Unofficial)'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {lang === 'bn'
                ? 'সোর্স সাইট থেকে পাওয়া সব স্টোরেজ ভ্যারিয়েন্ট ও ডিসকাউন্ট দাম এখানে সম্পাদনা করুন।'
                : 'Edit storage variants, status, discounts, and prices imported from the reference site.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddVariant}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            <span>{lang === 'bn' ? 'ভ্যারিয়েন্ট যোগ' : 'Add Variant'}</span>
          </button>
        </div>

        {priceVariants.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            {lang === 'bn'
              ? 'এখনো আলাদা ভ্যারিয়েন্ট যোগ করা হয়নি — শুধু উপরের প্রধান দাম দেখানো হবে।'
              : 'No variant rows added yet — only the main overview price is shown.'}
          </div>
        ) : (
          <div className="space-y-2">
            {priceVariants.map((variant, idx) => (
              <div
                key={variant.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">
                      {lang === 'bn' ? 'ভ্যারিয়েন্ট' : 'Variant'}
                    </label>
                    <input
                      type="text"
                      value={variant.variant}
                      placeholder="256GB"
                      onChange={(e) =>
                        handleUpdateVariant(idx, 'variant', e.target.value)
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">
                      {lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}
                    </label>
                    <select
                      value={variant.status || 'Official'}
                      onChange={(e) =>
                        handleUpdateVariant(idx, 'status', e.target.value)
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
                    >
                      <option value="Official">Official</option>
                      <option value="Unofficial">Unofficial</option>
                      <option value="Expected">Expected</option>
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">
                      {lang === 'bn' ? 'বর্তমান দাম' : 'Price'}
                    </label>
                    <input
                      type="text"
                      value={variant.price}
                      placeholder="৳2,64,999 +VAT"
                      onChange={(e) =>
                        handleUpdateVariant(idx, 'price', e.target.value)
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-1 flex items-end justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(idx)}
                      aria-label={`Remove variant ${variant.variant}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">
                      {lang === 'bn' ? 'পূর্বের দাম (ঐচ্ছিক)' : 'Old Price (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={variant.originalPrice || ''}
                      placeholder="৳2,99,999"
                      onChange={(e) =>
                        handleUpdateVariant(idx, 'originalPrice', e.target.value)
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">
                      {lang === 'bn' ? 'সেভ ব্যাজ (ঐচ্ছিক)' : 'Save Badge (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={variant.discountBadge || ''}
                      placeholder="Save ৳35,000 -12%"
                      onChange={(e) =>
                        handleUpdateVariant(idx, 'discountBadge', e.target.value)
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-rose-700 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Highlights */}
      <div className="border-t border-slate-200 pt-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
          {lang === 'bn' ? 'কুইক হাইলাইটস (৬টি বক্স)' : 'Quick Highlights (6 Key Specs)'}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="q-release"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Release Date
            </label>
            <input
              id="q-release"
              type="text"
              value={phone.quick.releaseDate}
              onChange={(e) => updateQuick('releaseDate', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="q-os"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Operating System
            </label>
            <input
              id="q-os"
              type="text"
              value={phone.quick.os}
              onChange={(e) => updateQuick('os', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="q-display"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Display
            </label>
            <input
              id="q-display"
              type="text"
              value={phone.quick.display}
              onChange={(e) => updateQuick('display', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="q-camera"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Main Camera
            </label>
            <input
              id="q-camera"
              type="text"
              value={phone.quick.mainCamera}
              onChange={(e) => updateQuick('mainCamera', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="q-ram"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              RAM
            </label>
            <input
              id="q-ram"
              type="text"
              value={phone.quick.ram}
              onChange={(e) => updateQuick('ram', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="q-battery"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Battery
            </label>
            <input
              id="q-battery"
              type="text"
              value={phone.quick.battery}
              onChange={(e) => updateQuick('battery', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 10-Point Score Sliders */}
      <div className="border-t border-slate-200 pt-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {lang === 'bn'
              ? '১০-এর স্কেলে স্পেসিফিকেশন স্কোর'
              : '10-Point Specification Score'}
          </h3>
          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
            {overall.toFixed(1)} / 10
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SCORE_CATEGORIES.map((cat) => {
            const val = phone.scores[cat.key];
            const colorClass = getScoreColorClass(val);
            const barColor =
              colorClass === 'bar-green'
                ? 'accent-emerald-600'
                : colorClass === 'bar-amber'
                  ? 'accent-amber-500'
                  : 'accent-rose-500';

            return (
              <div
                key={cat.key}
                className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2.5"
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label
                    htmlFor={`score-${cat.key}`}
                    className="font-semibold text-slate-800"
                  >
                    {lang === 'bn' ? `${cat.label} (${cat.labelBn})` : cat.label}
                  </label>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {val} / 10
                  </span>
                </div>
                <input
                  id={`score-${cat.key}`}
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={val}
                  onChange={(e) => updateScore(cat.key, Number(e.target.value))}
                  className={`w-full cursor-pointer ${barColor}`}
                />
              </div>
            );
          })}
        </div>

        <div className="mt-3">
          <label
            htmlFor="score-note"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            {lang === 'bn' ? 'স্কোর নোট (নিচে দেখাবে)' : 'Editorial Score Note'}
          </label>
          <input
            id="score-note"
            type="text"
            value={phone.scoreNote}
            onChange={(e) => updateField('scoreNote', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* SEO Keywords & 100% Score Optimizer */}
      <div className="border-t border-slate-200 pt-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {lang === 'bn'
              ? 'এসইও কিওয়ার্ড ও সার্চ ডেসক্রিপশন'
              : 'SEO Keywords & Search Metadata'}
          </h3>
          <button
            type="button"
            onClick={handleAutoOptimizeSeo}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >
            <Sparkles className="h-3 w-3 text-amber-700" aria-hidden="true" />
            <span>
              {lang === 'bn' ? 'কিওয়ার্ড অটো-সিঙ্ক' : 'Auto-Sync Keywords'}
            </span>
          </button>
        </div>

        <div>
          <label
            htmlFor="seo-focus-keyword"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            {lang === 'bn' ? 'প্রধান ফোকাস কিওয়ার্ড' : 'Focus Keyword'}
          </label>
          <input
            id="seo-focus-keyword"
            type="text"
            value={seo.focusKeyword}
            onChange={(e) => updateSeoField('focusKeyword', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="seo-meta-description"
              className="block text-xs font-medium text-slate-700"
            >
              {lang === 'bn'
                ? 'ব্লগার সার্চ ডেসক্রিপশন (Meta Description)'
                : 'Blogger Search Description'}
            </label>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {seo.metaDescription.length}/160
            </span>
          </div>
          <textarea
            id="seo-meta-description"
            rows={2}
            value={seo.metaDescription}
            onChange={(e) => updateSeoField('metaDescription', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="seo-intro-text"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            {lang === 'bn'
              ? 'শুরুর এসইও পরিচিতি অনুচ্ছেদ'
              : 'Opening SEO Intro Paragraph'}
          </label>
          <textarea
            id="seo-intro-text"
            rows={3}
            value={seo.seoIntro}
            onChange={(e) => updateSeoField('seoIntro', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Pros & Cons Editor */}
      <div className="border-t border-slate-200 pt-5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          {lang === 'bn' ? 'ভালো ও খারাপ দিক (Pros & Cons)' : 'Pros & Cons Highlights'}
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900">
                {lang === 'bn' ? 'ভালো দিক (Pros)' : 'Pros'}
              </span>
              <button
                type="button"
                onClick={() => handleAddListPoint('pros')}
                className="inline-flex min-h-[26px] items-center gap-1 rounded border border-emerald-300 bg-white px-2 py-0.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
              </button>
            </div>
            {prosList.length === 0 ? (
              <p className="text-xs text-emerald-800/80">
                {lang === 'bn' ? 'কোনো ভালো দিক যোগ করা হয়নি।' : 'No pros listed yet.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {prosList.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) =>
                        handleUpdateListPoint('pros', idx, e.target.value)
                      }
                      aria-label={`Pro ${idx + 1}`}
                      className="w-full rounded-md border border-emerald-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveListPoint('pros', idx)}
                      aria-label={`Remove pro ${idx + 1}`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-emerald-200 bg-white text-slate-500 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-rose-900">
                {lang === 'bn' ? 'খারাপ দিক (Cons)' : 'Cons'}
              </span>
              <button
                type="button"
                onClick={() => handleAddListPoint('cons')}
                className="inline-flex min-h-[26px] items-center gap-1 rounded border border-rose-300 bg-white px-2 py-0.5 text-xs font-semibold text-rose-800 hover:bg-rose-50 cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
              </button>
            </div>
            {consList.length === 0 ? (
              <p className="text-xs text-rose-800/80">
                {lang === 'bn' ? 'কোনো খারাপ দিক যোগ করা হয়নি।' : 'No cons listed yet.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {consList.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) =>
                        handleUpdateListPoint('cons', idx, e.target.value)
                      }
                      aria-label={`Con ${idx + 1}`}
                      className="w-full rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveListPoint('cons', idx)}
                      aria-label={`Remove con ${idx + 1}`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-rose-200 bg-white text-slate-500 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
