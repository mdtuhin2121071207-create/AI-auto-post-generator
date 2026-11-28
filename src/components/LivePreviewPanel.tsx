import { useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Cpu,
  Download,
  Eye,
  Monitor,
  Smartphone,
  X,
  ZoomIn,
} from 'lucide-react';
import { ExportOptions, PhoneReviewData, UILanguage } from '../types/phone';
import {
  DEFAULT_DISCLAIMER_TEXT,
  DEFAULT_DISCLAIMER_TITLE,
  DEFAULT_DISCLAIMER_URL,
  SCORE_CATEGORIES,
  calculateOverallScore,
  formatThumbLabel,
  getOverallBadgeColor,
  getScoreColorClass,
  pickFeaturedPriceVariants,
  upgradeBloggerImageUrl,
} from '../utils/bloggerHtml';
import {
  buildKeywordRichScoreNote,
  ensurePhoneSeoMetadata,
  evaluatePostSeoScore,
} from '../utils/seoOptimizer';

interface LivePreviewPanelProps {
  phone: PhoneReviewData;
  exportOptions: ExportOptions;
  generatedHtml: string;
  viewMode: 'preview' | 'code';
  onChangeViewMode: (mode: 'preview' | 'code') => void;
  onCopyHtml: () => void;
  copied: boolean;
  lang: UILanguage;
}

export function LivePreviewPanel({
  phone,
  exportOptions,
  generatedHtml,
  viewMode,
  onChangeViewMode,
  onCopyHtml,
  copied,
  lang,
}: LivePreviewPanelProps) {
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (activeSlideIdx >= phone.images.length) {
      setActiveSlideIdx(0);
    }
    if (phone.images.length === 0) {
      setLightboxOpen(false);
    }
  }, [phone.images.length, activeSlideIdx]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowLeft' && phone.images.length > 1) {
        setActiveSlideIdx((prev) => (prev - 1 + phone.images.length) % phone.images.length);
      } else if (e.key === 'ArrowRight' && phone.images.length > 1) {
        setActiveSlideIdx((prev) => (prev + 1) % phone.images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, phone.images.length]);

  const resolvedImages = phone.images.map((img) => ({
    ...img,
    url: upgradeBloggerImageUrl(img.url, exportOptions.imageSizeUpgrade).url,
  }));

  const zoomTargetSize = exportOptions.imageSizeUpgrade === 'original' ? 'original' : 's1600';
  const zoomImages = phone.images.map((img) => ({
    ...img,
    url: upgradeBloggerImageUrl(img.url, zoomTargetSize).url,
  }));

  const currentImage = resolvedImages[activeSlideIdx] ?? resolvedImages[0];
  const currentZoomImage = zoomImages[activeSlideIdx] ?? zoomImages[0];
  const isMulti = resolvedImages.length > 1;
  const overall = calculateOverallScore(phone.scores);
  const overallPct = Math.round(overall * 10);
  const overallBadgeHex = getOverallBadgeColor(overall);
  const seo = useMemo(() => ensurePhoneSeoMetadata(phone), [phone]);
  const enrichedScoreNote = useMemo(
    () => buildKeywordRichScoreNote(phone.scoreNote, seo.focusKeyword, overall),
    [phone.scoreNote, seo.focusKeyword, overall]
  );
  const seoAudit = useMemo(
    () => evaluatePostSeoScore(phone, generatedHtml),
    [phone, generatedHtml]
  );

  const handleDownloadHtml = () => {
    const slug = phone.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([generatedHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'phone-review'}-blogger.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const quickItems = [
    { label: 'Release Date', value: phone.quick.releaseDate, Icon: Calendar },
    { label: 'Operating System', value: phone.quick.os, Icon: Smartphone },
    { label: 'Display', value: phone.quick.display, Icon: Monitor },
    { label: 'Main Camera', value: phone.quick.mainCamera, Icon: Camera },
    { label: 'RAM', value: phone.quick.ram, Icon: Cpu },
    { label: 'Battery', value: phone.quick.battery, Icon: BatteryCharging },
  ];

  const priceVariants = (phone.priceVariants || []).filter(
    (v) => v.variant.trim() && v.price.trim()
  );
  const hasPriceVariants = priceVariants.length > 0;
  const featuredVariants = useMemo(
    () => pickFeaturedPriceVariants(priceVariants, 3),
    [priceVariants]
  );
  const prosList = (phone.pros || []).map((item) => item.trim()).filter(Boolean);
  const consList = (phone.cons || []).map((item) => item.trim()).filter(Boolean);
  const hasProsCons = prosList.length > 0 || consList.length > 0;

  const getStatusBadgeClasses = (status: string) => {
    const lower = status.toLowerCase();
    if (lower.includes('unofficial')) {
      return 'bg-orange-50 text-orange-800 border-orange-200';
    }
    if (lower.includes('official')) {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    }
    return 'bg-blue-50 text-blue-800 border-blue-200';
  };

  const byteSizeKb = (new Blob([generatedHtml]).size / 1024).toFixed(1);

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Preview / Code Switch Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => onChangeViewMode('preview')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'preview'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'লাইভ প্রিভিউ' : 'Live Preview'}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('code')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'code'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'Blogger HTML কোড' : 'Blogger HTML'}</span>
          </button>
        </div>

        {viewMode === 'preview' ? (
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewportMode('desktop')}
              className={`min-h-[28px] rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewportMode === 'desktop'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? 'ডেস্কটপ' : 'Desktop'}
            </button>
            <button
              type="button"
              onClick={() => setViewportMode('mobile')}
              className={`min-h-[28px] rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewportMode === 'mobile'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? 'মোবাইল (390px)' : 'Mobile (390px)'}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {byteSizeKb} KB
            </span>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex min-h-[28px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>.html</span>
            </button>
            <button
              type="button"
              onClick={onCopyHtml}
              className="inline-flex min-h-[28px] items-center gap-1.5 rounded-md bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'কোড কপি' : 'Copy Code'}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {viewMode === 'preview' ? (
        <div className="bg-slate-100/80 p-4 sm:p-6 overflow-x-auto">
          <div
            data-testid="preview-frame"
            className={`mx-auto transition-all duration-200 ${
              viewportMode === 'mobile' ? 'max-w-[390px]' : 'max-w-full'
            }`}
          >
            {/* Simulated Blogger Post Container */}
            <div className="space-y-5 text-slate-900">
              {/* Overview Card: Side-by-side on Desktop, Stacked on Mobile */}
              <div
                className={`rounded-xl border border-slate-200 bg-white p-5 flex gap-6 ${
                  viewportMode === 'mobile'
                    ? 'flex-col text-center'
                    : 'flex-col sm:flex-row sm:items-center text-center sm:text-left'
                }`}
              >
                {/* Left: Gallery or Single Image */}
                <div
                  className={
                    viewportMode === 'mobile'
                      ? 'w-full'
                      : 'w-full sm:w-[270px] sm:shrink-0'
                  }
                >
                  <div className="relative flex h-[250px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
                    {isMulti && (
                      <button
                        type="button"
                        aria-label="Previous slide"
                        onClick={() =>
                          setActiveSlideIdx(
                            (activeSlideIdx - 1 + resolvedImages.length) %
                              resolvedImages.length
                          )
                        }
                        className="absolute left-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                    )}

                    {currentImage && !brokenUrls[currentImage.id] ? (
                      <button
                        type="button"
                        onClick={() => setLightboxOpen(true)}
                        aria-label={
                          lang === 'bn'
                            ? `${currentImage.alt} বড় করে দেখুন`
                            : `Enlarge ${currentImage.alt}`
                        }
                        className="group relative flex h-full w-full items-center justify-center cursor-zoom-in focus:outline-none"
                      >
                        <img
                          src={currentImage.url}
                          alt={currentImage.alt}
                          width={225}
                          height={225}
                          decoding="async"
                          fetchPriority="high"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenUrls((prev) => ({
                              ...prev,
                              [currentImage.id]: true,
                            }))
                          }
                          className="h-auto w-auto max-h-[225px] max-w-full object-contain transition-transform duration-150 group-hover:scale-[1.02]"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-1 bottom-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/65 text-white transition-colors group-hover:bg-slate-900"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                        <Smartphone className="h-10 w-10" aria-hidden="true" />
                        <span className="text-xs font-medium text-slate-600">
                          {phone.name}
                        </span>
                      </div>
                    )}

                    {isMulti && (
                      <button
                        type="button"
                        aria-label="Next slide"
                        onClick={() =>
                          setActiveSlideIdx(
                            (activeSlideIdx + 1) % resolvedImages.length
                          )
                        }
                        className="absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {isMulti && exportOptions.includeDots && (
                    <div className="mt-1.5 flex justify-center gap-0.5">
                      {resolvedImages.map((img, i) => (
                        <button
                          key={img.id}
                          type="button"
                          aria-label={`Go to slide ${i + 1}`}
                          onClick={() => setActiveSlideIdx(i)}
                          className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center rounded-full cursor-pointer"
                        >
                          <span
                            aria-hidden="true"
                            className={`h-2 rounded-full transition-all ${
                              i === activeSlideIdx
                                ? 'w-5 bg-amber-600'
                                : 'w-2 bg-slate-400 hover:bg-amber-500'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {isMulti && exportOptions.includeThumbs && (
                    <div className="mt-1.5 flex flex-wrap justify-center gap-2">
                      {resolvedImages.map((img, i) => {
                        const thumbLabel = formatThumbLabel(img.alt, phone.name, i);
                        const isActive = i === activeSlideIdx;
                        return (
                          <button
                            key={img.id}
                            type="button"
                            title={img.alt || thumbLabel}
                            aria-label={`Select ${img.alt || thumbLabel}`}
                            onClick={() => setActiveSlideIdx(i)}
                            className={`flex w-[84px] flex-col items-center overflow-hidden rounded-md border-2 bg-white transition-all cursor-pointer ${
                              isActive
                                ? 'border-sky-700 shadow-xs'
                                : 'border-slate-200 hover:border-sky-600'
                            }`}
                          >
                            <div className="flex h-12 w-full items-center justify-center p-1">
                              <img
                                src={img.url}
                                alt={img.alt}
                                width={40}
                                height={40}
                                referrerPolicy="no-referrer"
                                className="h-auto w-auto max-h-10 max-w-full object-contain"
                              />
                            </div>
                            <span
                              className={`w-full truncate px-1 py-0.5 text-center text-xs font-semibold leading-tight text-white ${
                                isActive ? 'bg-sky-700' : 'bg-slate-700'
                              }`}
                            >
                              {thumbLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right: Phone Info & Price */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="text-xs font-bold tracking-wider uppercase text-amber-700">
                    {phone.badge}
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-slate-900 leading-tight">
                    {phone.name}
                  </h2>
                  <p className="text-xs font-medium text-slate-600">
                    {phone.variantsMeta}
                  </p>
                  {hasPriceVariants ? (
                    <div className="space-y-1.5 pt-1">
                      {featuredVariants.map((v) => (
                        <div
                          key={v.id}
                          className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs ${
                            viewportMode === 'mobile' ? 'justify-center' : ''
                          }`}
                        >
                          <span
                            className={`rounded-md border px-2 py-0.5 text-xs font-bold ${getStatusBadgeClasses(
                              v.status
                            )}`}
                          >
                            {v.status || 'Official'}
                          </span>
                          <span className="font-bold text-slate-900">{v.variant}</span>
                          <span
                            className={`inline-flex flex-wrap items-center gap-1.5 font-mono text-sm font-bold text-slate-900 tabular-nums ${
                              viewportMode === 'mobile' ? '' : 'ml-auto'
                            }`}
                          >
                            {v.originalPrice && (
                              <del className="text-xs font-normal text-slate-500">
                                {v.originalPrice}
                              </del>
                            )}
                            <span>{v.price}</span>
                            {v.discountBadge && (
                              <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-sans text-xs font-bold text-rose-700">
                                {v.discountBadge}
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    phone.price.trim() && (
                      <div className="font-display text-2xl font-bold text-slate-900 tabular-nums pt-1">
                        {phone.price}
                      </div>
                    )
                  )}
                  <p className="text-xs text-slate-600">
                    Updated: {phone.updatedDate}
                  </p>
                  <div className="pt-2">
                    <a
                      href={hasPriceVariants ? '#preview-pr-prices' : '#preview-pr-more'}
                      className="inline-block rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      {phone.ctaLabel || 'View Prices'}
                    </a>
                  </div>
                </div>
              </div>

              {/* SEO Intro Summary */}
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                <p className="text-xs leading-relaxed text-slate-700">
                  {seo.seoIntro}
                </p>
              </div>

              {/* Quick Highlights */}
              <div
                className={`grid gap-2.5 ${
                  viewportMode === 'mobile'
                    ? 'grid-cols-2'
                    : 'grid-cols-2 sm:grid-cols-3'
                }`}
              >
                {quickItems.map(({ label, value, Icon }) => (
                  <div
                    key={label}
                    className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <Icon
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-600">
                        {label}
                      </div>
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {value}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 10-Point Specification Score */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex items-center justify-between mb-2.5">
                  <strong className="font-display text-base font-bold text-slate-900">
                    Specification Score
                  </strong>
                  <span
                    style={{ backgroundColor: overallBadgeHex }}
                    className="rounded-md px-3 py-1 font-mono text-sm font-bold text-white tabular-nums"
                  >
                    {overall.toFixed(1)} / 10
                  </span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 mb-4">
                  <div
                    style={{
                      width: `${overallPct}%`,
                      backgroundColor: overallBadgeHex,
                    }}
                    className="h-full rounded-full transition-all duration-200"
                  />
                </div>

                <div
                  className={`grid gap-x-5 gap-y-3 ${
                    viewportMode === 'mobile' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {SCORE_CATEGORIES.map((cat) => {
                    const val = phone.scores[cat.key];
                    const barClass = getScoreColorClass(val);
                    const barBg =
                      barClass === 'bar-green'
                        ? 'bg-emerald-500'
                        : barClass === 'bar-amber'
                          ? 'bg-amber-500'
                          : 'bg-rose-500';
                    return (
                      <div key={cat.key}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-700 font-medium">
                            {cat.label}
                          </span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {val} / 10
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            style={{ width: `${val * 10}%` }}
                            className={`h-full rounded-full transition-all duration-200 ${barBg}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-3.5 text-xs text-slate-700 leading-relaxed">
                  {enrichedScoreNote}
                </p>
              </div>

              {/* Jump Nav */}
              <nav
                aria-label="Preview specification sections"
                className="flex flex-wrap gap-x-4 gap-y-1 border-y border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 rounded-lg"
              >
                {hasPriceVariants && (
                  <a
                    href="#preview-pr-prices"
                    className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center py-0.5 hover:text-amber-700 hover:underline underline-offset-2"
                  >
                    Prices
                  </a>
                )}
                {phone.sections.map((sec) => (
                  <a
                    key={sec.id}
                    href={`#preview-${sec.id}`}
                    className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center py-0.5 hover:text-amber-700 hover:underline underline-offset-2"
                  >
                    {sec.title}
                  </a>
                ))}
                {hasProsCons && (
                  <a
                    href="#preview-pr-pros-cons"
                    className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center py-0.5 hover:text-amber-700 hover:underline underline-offset-2"
                  >
                    Pros &amp; Cons
                  </a>
                )}
                {seo.faqItems && seo.faqItems.length > 0 && (
                  <a
                    href="#preview-pr-faq"
                    className="inline-flex min-h-[24px] min-w-[28px] items-center justify-center py-0.5 hover:text-amber-700 hover:underline underline-offset-2"
                  >
                    FAQ
                  </a>
                )}
              </nav>

              {/* Spec Tables + Variant Prices + Pros & Cons */}
              <div className="space-y-3">
                {hasPriceVariants && (
                  <section
                    id="preview-pr-prices"
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-700">
                      {phone.name} Official &amp; Unofficial Price in Bangladesh
                    </h3>
                    <div
                      className={`grid gap-2.5 p-3.5 ${
                        viewportMode === 'mobile'
                          ? 'grid-cols-1'
                          : 'grid-cols-1 sm:grid-cols-2'
                      }`}
                    >
                      {priceVariants.map((v) => (
                        <div
                          key={v.id}
                          className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {v.variant}
                            </span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-xs font-bold ${getStatusBadgeClasses(
                                v.status
                              )}`}
                            >
                              {v.status || 'Official'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {v.originalPrice && (
                              <del className="text-xs font-normal text-slate-500">
                                {v.originalPrice}
                              </del>
                            )}
                            <span>{v.price}</span>
                            {v.discountBadge && (
                              <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-sans text-xs font-bold text-rose-700">
                                {v.discountBadge}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {phone.sections.map((sec) => (
                  <section
                    key={sec.id}
                    id={`preview-${sec.id}`}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-700">
                      {sec.title}
                    </h3>
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-slate-100">
                        {sec.rows.map((row) => (
                          <tr key={row.id}>
                            <th
                              scope="row"
                              className="w-1/3 px-4 py-2 font-semibold text-slate-700 align-top"
                            >
                              {row.label}
                            </th>
                            <td className="px-4 py-2 text-slate-900">{row.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                ))}

                {hasProsCons && (
                  <section
                    id="preview-pr-pros-cons"
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-700">
                      {phone.name} Pros &amp; Cons
                    </h3>
                    <div
                      className={`grid gap-3 p-3.5 ${
                        viewportMode === 'mobile'
                          ? 'grid-cols-1'
                          : 'grid-cols-1 sm:grid-cols-2'
                      }`}
                    >
                      {prosList.length > 0 && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                          <div className="mb-1.5 text-xs font-bold text-emerald-900">
                            Pros
                          </div>
                          <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-800">
                            {prosList.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {consList.length > 0 && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
                          <div className="mb-1.5 text-xs font-bold text-rose-900">
                            Cons
                          </div>
                          <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-800">
                            {consList.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {seo.faqItems && seo.faqItems.length > 0 && (
                  <section
                    id="preview-pr-faq"
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-700">
                      {seo.focusKeyword} — Key Questions &amp; Review
                    </h3>
                    <div className="divide-y divide-slate-100 px-4 py-2">
                      {seo.faqItems.map((item, idx) => (
                        <div key={idx} className="py-2">
                          <h4 className="text-xs font-bold text-slate-900">
                            {item.question}
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-700 leading-relaxed">
                            {item.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <aside
                  id="preview-pr-disclaimer"
                  aria-label={DEFAULT_DISCLAIMER_TITLE}
                  className="rounded-xl border border-orange-300 bg-orange-50 px-5 py-4 shadow-xs"
                >
                  <strong className="block font-display text-lg font-extrabold text-amber-950 mb-1">
                    {DEFAULT_DISCLAIMER_TITLE}
                  </strong>
                  <p className="text-sm leading-relaxed text-amber-950">
                    <em className="italic">
                      {phone.disclaimerText?.trim() || DEFAULT_DISCLAIMER_TEXT}
                    </em>{' '}
                    <a
                      href={
                        phone.disclaimerUrl?.trim() &&
                        /^https?:\/\//i.test(phone.disclaimerUrl.trim())
                          ? phone.disclaimerUrl.trim()
                          : DEFAULT_DISCLAIMER_URL
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="not-italic font-semibold text-slate-800 underline underline-offset-2 hover:text-amber-800"
                    >
                      Read more
                    </a>
                  </p>
                </aside>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3 p-4">
          {/* 100% SEO, Performance & Best Practices Scorecard */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
            <div className="text-xs font-bold text-emerald-950">
              {lang === 'bn'
                ? `এসইও কিওয়ার্ড: "${seoAudit.focusKeyword}" (${seoAudit.keywordCount}x)`
                : `Focus Keyword: "${seoAudit.focusKeyword}" (${seoAudit.keywordCount}x)`}
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs font-bold text-emerald-800 tabular-nums">
              <span>SEO {seoAudit.seoScore}%</span>
              <span aria-hidden="true">·</span>
              <span>Performance {seoAudit.performanceScore}%</span>
              <span aria-hidden="true">·</span>
              <span>Best Practices {seoAudit.bestPracticesScore}%</span>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950 space-y-1">
            <p className="font-semibold">
              {lang === 'bn'
                ? 'ব্লগারে পেস্ট করার ৩টি সহজ নিয়ম:'
                : '3 Rules for Publishing in Blogger:'}
            </p>
            <p>
              {lang === 'bn'
                ? '১) পোস্ট এডিটরের বাম কোণা থেকে HTML View (<>) চালু করে সম্পূর্ণ কোডটি পেস্ট করুন। ২) ভুলেও Compose View-তে ফিরবেন না, সরাসরি Publish/Update দিন। ৩) ডাবল ছবি এড়াতে Layout > Blog Posts > Show first image বন্ধ রাখুন।'
                : '1) Switch Blogger editor to HTML View (<>) and paste this entire snippet. 2) Do NOT switch back to Compose View before clicking Publish/Update. 3) Disable "Show first image" in Blog Posts layout if your theme duplicates the lead photo.'}
            </p>
          </div>

          <pre className="max-h-[680px] overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{generatedHtml}</code>
          </pre>
        </div>
      )}

      {/* Full-size Image Zoom Lightbox Modal */}
      {lightboxOpen && currentZoomImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={currentZoomImage.alt || phone.name}
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-3xl flex-col items-center rounded-2xl bg-white p-4 sm:p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label={lang === 'bn' ? 'বড় ছবি বন্ধ করুন' : 'Close enlarged image'}
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative flex w-full items-center justify-center">
              {isMulti && (
                <button
                  type="button"
                  aria-label="Previous enlarged image"
                  onClick={() =>
                    setActiveSlideIdx(
                      (activeSlideIdx - 1 + resolvedImages.length) % resolvedImages.length
                    )
                  }
                  className="absolute left-0 sm:left-1 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-slate-900 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              <img
                src={currentZoomImage.url}
                alt={currentZoomImage.alt}
                referrerPolicy="no-referrer"
                className="max-h-[68vh] max-w-full object-contain px-8 sm:px-12"
              />

              {isMulti && (
                <button
                  type="button"
                  aria-label="Next enlarged image"
                  onClick={() =>
                    setActiveSlideIdx((activeSlideIdx + 1) % resolvedImages.length)
                  }
                  className="absolute right-0 sm:right-1 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-slate-900 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-700">
              <span>{currentZoomImage.alt || phone.name}</span>
              {isMulti && (
                <span className="font-mono text-slate-500 tabular-nums">
                  ({activeSlideIdx + 1} / {resolvedImages.length})
                </span>
              )}
            </div>

            {isMulti && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {resolvedImages.map((img, i) => {
                  const thumbLabel = formatThumbLabel(img.alt, phone.name, i);
                  const isActive = i === activeSlideIdx;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      title={img.alt || thumbLabel}
                      aria-label={`View image ${i + 1}: ${thumbLabel}`}
                      onClick={() => setActiveSlideIdx(i)}
                      className={`flex w-[84px] flex-col items-center overflow-hidden rounded-md border-2 bg-white cursor-pointer ${
                        isActive
                          ? 'border-sky-700'
                          : 'border-slate-200 hover:border-sky-600'
                      }`}
                    >
                      <div className="flex h-12 w-full items-center justify-center p-1">
                        <img
                          src={img.url}
                          alt={img.alt}
                          width={40}
                          height={40}
                          referrerPolicy="no-referrer"
                          className="h-auto w-auto max-h-10 max-w-full object-contain"
                        />
                      </div>
                      <span
                        className={`w-full truncate px-1 py-0.5 text-center text-xs font-semibold leading-tight text-white ${
                          isActive ? 'bg-sky-700' : 'bg-slate-700'
                        }`}
                      >
                        {thumbLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
