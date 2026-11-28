import type {
  ExportOptions,
  ParsedImageResult,
  PhoneImage,
  PhonePriceVariant,
  PhoneReviewData,
  PhoneScores,
} from '../types/phone.ts';
import {
  buildKeywordRichScoreNote,
  ensurePhoneSeoMetadata,
} from './seoOptimizer.ts';

export const DEFAULT_DISCLAIMER_TITLE = 'Disclaimer';
export const DEFAULT_DISCLAIMER_TEXT =
  'We do not guarantee that the information on this page is 100% accurate or up to date.';
export const DEFAULT_DISCLAIMER_URL =
  'https://mobiledokanas.blogspot.com/p/disclaimer.html';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const BLOGGER_SLASH_SIZE_REGEX =
  /\/(s\d+(?:-c)?(?:-rw)?|w\d+-h\d+(?:-[a-z0-9-]+)?)\//i;
const BLOGGER_EQUALS_SIZE_REGEX =
  /=(s\d+(?:-c)?(?:-rw)?|w\d+-h\d+(?:-[a-z0-9-]+)?)(?:$|[&#])/i;

function isBloggerHostedUrl(url: string): boolean {
  return (
    url.includes('blogger.googleusercontent.com') ||
    url.includes('bp.blogspot.com') ||
    url.includes('googleusercontent.com')
  );
}

function hasBloggerSizeToken(url: string): boolean {
  return (
    BLOGGER_SLASH_SIZE_REGEX.test(url) ||
    BLOGGER_EQUALS_SIZE_REGEX.test(url) ||
    url.includes('blogger.googleusercontent.com/img/a/')
  );
}

export function upgradeBloggerImageUrl(
  rawUrl: string,
  targetSize: 's800' | 's1600' | 'original' = 's800'
): { url: string; upgraded: boolean } {
  const trimmed = rawUrl.trim();
  if (!trimmed || targetSize === 'original') {
    return { url: trimmed, upgraded: false };
  }

  if (!isBloggerHostedUrl(trimmed)) {
    return { url: trimmed, upgraded: false };
  }

  const slashMatch = trimmed.match(BLOGGER_SLASH_SIZE_REGEX);
  if (slashMatch) {
    const currentToken = slashMatch[1].toLowerCase();
    if (currentToken === targetSize) {
      return { url: trimmed, upgraded: false };
    }
    const nextUrl = trimmed.replace(BLOGGER_SLASH_SIZE_REGEX, `/${targetSize}/`);
    return { url: nextUrl, upgraded: nextUrl !== trimmed };
  }

  const eqMatch = trimmed.match(BLOGGER_EQUALS_SIZE_REGEX);
  if (eqMatch) {
    const currentToken = eqMatch[1].toLowerCase();
    if (currentToken === targetSize) {
      return { url: trimmed, upgraded: false };
    }
    const nextUrl = trimmed.replace(
      /=(s\d+(?:-c)?(?:-rw)?|w\d+-h\d+(?:-[a-z0-9-]+)?)(?=$|[&#])/i,
      `=${targetSize}`
    );
    return { url: nextUrl, upgraded: nextUrl !== trimmed };
  }

  if (trimmed.includes('blogger.googleusercontent.com/img/a/') && !trimmed.includes('=')) {
    return { url: `${trimmed}=${targetSize}`, upgraded: true };
  }

  return { url: trimmed, upgraded: false };
}

function resizeBloggerImageToSize(rawUrl: string, token: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || !isBloggerHostedUrl(trimmed)) {
    return trimmed;
  }
  if (BLOGGER_SLASH_SIZE_REGEX.test(trimmed)) {
    return trimmed.replace(BLOGGER_SLASH_SIZE_REGEX, `/${token}/`);
  }
  if (BLOGGER_EQUALS_SIZE_REGEX.test(trimmed)) {
    return trimmed.replace(
      /=(s\d+(?:-c)?(?:-rw)?|w\d+-h\d+(?:-[a-z0-9-]+)?)(?=$|[&#])/i,
      `=${token}`
    );
  }
  if (trimmed.includes('blogger.googleusercontent.com/img/a/') && !trimmed.includes('=')) {
    return `${trimmed}=${token}`;
  }
  return trimmed;
}

function buildBloggerSrcSetAttr(rawUrl: string, sizesAttr: string): string {
  if (!isBloggerHostedUrl(rawUrl) || !hasBloggerSizeToken(rawUrl)) {
    return '';
  }
  const s320 = resizeBloggerImageToSize(rawUrl, 's320');
  const s480 = resizeBloggerImageToSize(rawUrl, 's480');
  const s800 = resizeBloggerImageToSize(rawUrl, 's800');
  if (s320 === s480 && s480 === s800) return '';
  return ` srcset="${escapeHtml(s320)} 320w, ${escapeHtml(s480)} 480w, ${escapeHtml(s800)} 800w" sizes="${escapeHtml(sizesAttr)}"`;
}

function buildBloggerWebpPicture(
  imgTagHtml: string,
  rawUrl: string,
  sizesAttr?: string
): string {
  if (!isBloggerHostedUrl(rawUrl) || !hasBloggerSizeToken(rawUrl)) {
    return imgTagHtml;
  }
  if (sizesAttr) {
    const s320w = resizeBloggerImageToSize(rawUrl, 's320-rw');
    const s480w = resizeBloggerImageToSize(rawUrl, 's480-rw');
    const s800w = resizeBloggerImageToSize(rawUrl, 's800-rw');
    return `<picture><source type="image/webp" srcset="${escapeHtml(s320w)} 320w, ${escapeHtml(s480w)} 480w, ${escapeHtml(s800w)} 800w" sizes="${escapeHtml(sizesAttr)}">${imgTagHtml}</picture>`;
  }
  const s120w = resizeBloggerImageToSize(rawUrl, 's120-rw');
  return `<picture><source type="image/webp" srcset="${escapeHtml(s120w)}">${imgTagHtml}</picture>`;
}

function isLikelyImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes('blogger.googleusercontent.com/img/') ||
    lower.includes('bp.blogspot.com/') ||
    /\.(webp|jpe?g|png|gif|avif|svg)(\?|$)/i.test(lower) ||
    lower.startsWith('/src/assets/') ||
    lower.startsWith('/assets/')
  );
}

export function parseBloggerImageHtml(
  rawHtml: string,
  phoneName = 'Phone',
  targetSize: 's800' | 's1600' | 'original' = 's800'
): ParsedImageResult {
  const input = rawHtml.trim();
  if (!input) {
    return { images: [], strippedJunkCount: 0, upgradedCount: 0 };
  }

  const junkMatches = input.match(
    /(clear\s*:\s*(?:both|left|right)|float\s*:\s*(?:left|right)|class=["']separator["']|imageanchor=["']\d+["'])/gi
  );
  const strippedJunkCount = junkMatches ? junkMatches.length : 0;

  const candidateUrls: Array<{ url: string; alt: string }> = [];

  // 1. Parse <a href="..."><img src="..." alt="..."></a> blocks or standalone tags
  const anchorWithImgRegex =
    /<a\b[^>]*href=["']([^"']+)["'][^>]*>[\s\S]*?<img\b[^>]*src=["']([^"']+)["'][^>]*>[\s\S]*?<\/a>/gi;
  let match: RegExpExecArray | null;
  const matchedImgSrcs = new Set<string>();

  while ((match = anchorWithImgRegex.exec(input)) !== null) {
    const href = match[1].trim();
    const imgSrc = match[2].trim();
    const altMatch = match[0].match(/alt=["']([^"']*)["']/i);
    const altText = altMatch?.[1]?.trim() || '';
    matchedImgSrcs.add(imgSrc);
    const chosen = isLikelyImageUrl(href) ? href : imgSrc;
    candidateUrls.push({ url: chosen, alt: altText });
  }

  // 2. Parse standalone <img ...> tags not already captured inside <a>
  const imgTagRegex = /<img\b[^>]*>/gi;
  while ((match = imgTagRegex.exec(input)) !== null) {
    const tag = match[0];
    const srcMatch = tag.match(/src=["']([^"']+)["']/i);
    if (!srcMatch) continue;
    const src = srcMatch[1].trim();
    if (matchedImgSrcs.has(src)) continue;
    const altMatch = tag.match(/alt=["']([^"']*)["']/i);
    candidateUrls.push({ url: src, alt: altMatch?.[1]?.trim() || '' });
  }

  // 3. Fallback: plain URLs (e.g., pasted line-by-line)
  if (candidateUrls.length === 0) {
    const urlRegex = /(https?:\/\/[^\s"'<>]+|\/(?:src\/)?assets\/[^\s"'<>]+)/gi;
    while ((match = urlRegex.exec(input)) !== null) {
      const url = match[1].trim();
      if (isLikelyImageUrl(url)) {
        candidateUrls.push({ url, alt: '' });
      }
    }
  }

  const seen = new Set<string>();
  const images: PhoneImage[] = [];
  let upgradedCount = 0;

  candidateUrls.forEach((item) => {
    const { url, upgraded } = upgradeBloggerImageUrl(item.url, targetSize);
    if (!url || seen.has(url)) return;
    seen.add(url);
    if (upgraded) upgradedCount += 1;
    const idx = images.length + 1;
    images.push({
      id: `img-${idx}-${Math.abs(hashCode(url))}`,
      url,
      alt: item.alt || `${phoneName} View ${idx}`,
    });
  });

  return { images, strippedJunkCount, upgradedCount };
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

export const SCORE_CATEGORIES: Array<{
  key: keyof PhoneScores;
  label: string;
  labelBn: string;
}> = [
  { key: 'design', label: 'Design', labelBn: 'ডিজাইন' },
  { key: 'display', label: 'Display', labelBn: 'ডিসপ্লে' },
  { key: 'performance', label: 'Performance', labelBn: 'পারফরম্যান্স' },
  { key: 'camera', label: 'Camera', labelBn: 'ক্যামেরা' },
  { key: 'connectivity', label: 'Connectivity', labelBn: 'কানেক্টিভিটি' },
  { key: 'features', label: 'Features', labelBn: 'ফিচার্স' },
  { key: 'battery', label: 'Battery', labelBn: 'ব্যাটারি' },
  { key: 'usability', label: 'Usability', labelBn: 'ব্যবহারযোগ্যতা' },
];

export function calculateOverallScore(scores: PhoneScores): number {
  const values = SCORE_CATEGORIES.map((c) => {
    const val = Number(scores[c.key]);
    if (Number.isNaN(val)) return 0;
    return Math.min(10, Math.max(0, val));
  });
  const total = values.reduce((acc, n) => acc + n, 0);
  return Math.round((total / values.length) * 10) / 10;
}

export function getScoreColorClass(
  score: number
): 'bar-green' | 'bar-amber' | 'bar-red' {
  if (score >= 7) return 'bar-green';
  if (score >= 5) return 'bar-amber';
  return 'bar-red';
}

export function getOverallBadgeColor(score: number): string {
  if (score >= 7) return '#047857';
  if (score >= 5) return '#b45309';
  return '#b91c1c';
}

export function syncScoreNote(note: string, newOverall: number): string {
  const formatted = newOverall.toFixed(1);
  if (/\(\s*\d+(?:\.\d+)?\s*\/\s*10\s*\)/.test(note)) {
    return note.replace(/\(\s*\d+(?:\.\d+)?\s*\/\s*10\s*\)/g, `(${formatted}/10)`);
  }
  return note;
}

const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  imageSizeUpgrade: 's800',
  includeDots: true,
  includeThumbs: true,
};

export function extractNumericPriceValue(rawPrice: string): number | null {
  const cleaned = rawPrice.replace(/,/g, '');
  const match = cleaned.match(/\d{3,}(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function pickFeaturedPriceVariants(
  variants: PhonePriceVariant[] | undefined,
  maxItems = 3
): PhonePriceVariant[] {
  if (!variants || variants.length === 0) return [];
  const prioritized: PhonePriceVariant[] = [];
  const seenIds = new Set<string>();

  const pushIfNew = (item: PhonePriceVariant | undefined) => {
    if (!item || seenIds.has(item.id) || prioritized.length >= maxItems) return;
    seenIds.add(item.id);
    prioritized.push(item);
  };

  // 1. Discounted featured variants first
  variants
    .filter((v) => Boolean(v.discountBadge || v.originalPrice))
    .forEach(pushIfNew);
  // 2. Official variants next
  variants
    .filter((v) => /official/i.test(v.status) && !/unofficial/i.test(v.status))
    .forEach(pushIfNew);
  // 3. First unofficial / remaining variants
  variants.forEach(pushIfNew);

  return prioritized;
}

function getStatusBadgeClass(status: string): 'pr-st-official' | 'pr-st-unofficial' | 'pr-st-expected' {
  const lower = status.toLowerCase();
  if (lower.includes('unofficial')) return 'pr-st-unofficial';
  if (lower.includes('official')) return 'pr-st-official';
  return 'pr-st-expected';
}

export function generateBloggerPostHtml(
  phone: PhoneReviewData,
  options: ExportOptions = DEFAULT_EXPORT_OPTIONS
): string {
  const overall = calculateOverallScore(phone.scores);
  const overallPercent = Math.round(overall * 10);
  const overallBarClass = getScoreColorClass(overall);
  const overallBadgeHex = getOverallBadgeColor(overall);
  const seo = ensurePhoneSeoMetadata(phone);
  const enrichedScoreNote = buildKeywordRichScoreNote(
    phone.scoreNote,
    seo.focusKeyword,
    overall
  );

  const normalizedImages = phone.images.map((img, i) => ({
    ...img,
    url: upgradeBloggerImageUrl(img.url, options.imageSizeUpgrade).url,
    rawAlt: img.alt,
    alt: ensureKeywordInAlt(img.alt, phone.name, i),
  }));

  const isMultiImage = normalizedImages.length > 1;
  const firstImage = normalizedImages[0];

  const imageBlockHtml = isMultiImage
    ? renderMultiImageSliderHtml(normalizedImages, options, phone.name)
    : renderSingleImageBoxHtml(firstImage, phone.name);

  const lightboxHtml = renderLightboxHtml(
    normalizedImages,
    phone.name,
    options.imageSizeUpgrade
  );

  const multiImageCss = isMultiImage
    ? `
  /* ব্লগার-প্রুফ ইমেজ স্লাইডার (:target পদ্ধতি — স্ক্রিপ্ট ছাড়াই কাজ করবে) */
  .pr-anchor-slider {
    position: relative;
    width: 100%;
    text-align: center;
    user-select: none;
  }
  .pr-slides-box {
    position: relative;
    overflow: hidden;
    border-radius: 10px;
    background: #f9fafb;
    padding: 12px;
    border: 1px solid #e5e7eb;
    height: 260px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .pr-slide {
    display: none;
    width: 100%;
    height: 100%;
    align-items: center;
    justify-content: center;
    position: relative;
  }
  .pr-slide img {
    width: auto;
    height: auto;
    max-width: 100%;
    max-height: 235px;
    object-fit: contain;
    display: block;
    margin: 0 auto;
  }
  .pr-slide:first-child { display: flex; }
  .pr-slide:target { display: flex !important; }
  .pr-slides-box:has(.pr-slide:target) .pr-slide:first-child:not(:target) {
    display: none !important;
  }
  .pr-arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    background: rgba(17, 24, 39, 0.82);
    color: #ffffff !important;
    text-decoration: none !important;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    font-size: 20px;
    line-height: 32px;
    text-align: center;
    cursor: pointer;
    touch-action: manipulation;
    z-index: 5;
  }
  .pr-arrow:hover { background: #111827; }
  .pr-prev { left: 6px; }
  .pr-next { right: 6px; }
  .pr-dots {
    display: flex;
    justify-content: center;
    gap: 6px;
    margin-top: 8px;
  }
  .pr-dots a {
    width: 10px;
    height: 10px;
    padding: 9px;
    box-sizing: content-box;
    background-clip: content-box;
    border-radius: 50%;
    background-color: #6b7280;
    display: inline-block;
    touch-action: manipulation;
    text-decoration: none !important;
  }
  .pr-dots a:hover { background-color: #b45309; }
  .pr-thumbs {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: 8px;
    flex-wrap: wrap;
  }
  .pr-thumbs a {
    width: 86px;
    border: 2px solid #e5e7eb;
    border-radius: 6px;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    align-items: center;
    overflow: hidden;
    touch-action: manipulation;
    text-decoration: none !important;
    transition: border-color 0.2s, transform 0.15s;
  }
  .pr-thumbs a:hover,
  .pr-thumbs a:focus {
    border-color: #0369a1;
    transform: translateY(-1px);
  }
  .pr-thumbs a img {
    width: auto;
    height: auto;
    max-width: 44px;
    max-height: 44px;
    margin: 3px auto;
    object-fit: contain;
    display: block;
  }
  .pr-thumb-cap {
    width: 100%;
    background: #334155;
    color: #ffffff;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.35;
    padding: 3px 4px;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    box-sizing: border-box;
  }
  .pr-anchor-slider:not(:has(.pr-slide:target)) .pr-thumbs a:first-child,
${normalizedImages
  .map(
    (_, i) =>
      `  .pr-anchor-slider:has(#pr-img-${i + 1}:target) .pr-thumbs a:nth-child(${i + 1})`
  )
  .join(',\n')} {
    border-color: #0369a1;
  }
  .pr-anchor-slider:not(:has(.pr-slide:target)) .pr-thumbs a:first-child .pr-thumb-cap,
${normalizedImages
  .map(
    (_, i) =>
      `  .pr-anchor-slider:has(#pr-img-${i + 1}:target) .pr-thumbs a:nth-child(${i + 1}) .pr-thumb-cap`
  )
  .join(',\n')} {
    background: #0369a1;
  }`
    : `
  /* সিঙ্গেল ইমেজ বক্স (ডাবল ছবি ছাড়াই পরিষ্কার ভিউ) */
  .pr-img-box {
    position: relative;
    border-radius: 10px;
    background: #f9fafb;
    padding: 12px;
    border: 1px solid #e5e7eb;
    text-align: center;
  }
  .pr-img-box img {
    width: auto;
    height: auto;
    max-width: 100%;
    max-height: 260px;
    object-fit: contain;
    display: block;
    margin: 0 auto;
  }`;

  const lightboxCss = `
  /* মাঝখানে ক্লিক করলে ছবি বড় হওয়ার ব্লগার-প্রুফ লাইটবক্স (:target — স্ক্রিপ্ট ছাড়াই) */
  .pr-zoom-link {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    cursor: zoom-in;
    text-decoration: none !important;
    position: relative;
  }
  .pr-zoom-hint {
    position: absolute;
    right: 8px;
    bottom: 8px;
    width: 26px;
    height: 26px;
    border-radius: 999px;
    background: rgba(17, 24, 39, 0.82);
    color: #ffffff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }
  .pr-zoom-hint svg {
    width: 14px;
    height: 14px;
    stroke: #ffffff;
    fill: none;
    stroke-width: 2;
  }
  .pr-lightbox {
    display: none;
    position: fixed;
    inset: 0;
    z-index: 99999;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }
  .pr-lightbox:target {
    display: flex !important;
  }
  .pr-lb-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.88);
    cursor: zoom-out;
    text-decoration: none !important;
  }
  .pr-lb-dialog {
    position: relative;
    z-index: 2;
    max-width: min(92vw, 820px);
    max-height: 90vh;
    background: #ffffff;
    border-radius: 12px;
    padding: 16px 42px 14px 42px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    text-align: center;
  }
  .pr-lb-dialog img {
    max-width: 100%;
    max-height: 75vh;
    width: auto;
    height: auto;
    object-fit: contain;
    display: block;
    margin: 0 auto;
  }
  .pr-lb-close {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #111827;
    color: #ffffff !important;
    font-size: 20px;
    line-height: 32px;
    text-align: center;
    text-decoration: none !important;
    font-weight: 700;
  }
  .pr-lb-arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: rgba(17, 24, 39, 0.78);
    color: #ffffff !important;
    font-size: 22px;
    line-height: 30px;
    text-align: center;
    text-decoration: none !important;
  }
  .pr-lb-arrow:hover,
  .pr-lb-close:hover { background: #000000; }
  .pr-lb-prev { left: 8px; }
  .pr-lb-next { right: 8px; }
  .pr-lb-caption {
    margin-top: 10px;
    font-size: 13px;
    font-weight: 600;
    color: #374151;
  }`;

  const scoreItemsHtml = SCORE_CATEGORIES.map((cat) => {
    const val = Math.min(10, Math.max(0, Number(phone.scores[cat.key]) || 0));
    const widthPct = Math.round(val * 10);
    const barClass = getScoreColorClass(val);
    return `      <div class="pr-sub-item">
        <div class="pr-sub-item-head"><span>${escapeHtml(cat.label)}</span><b>${val} / 10</b></div>
        <div class="pr-sub-bar"><span class="${barClass}" style="width: ${widthPct}%;"></span></div>
      </div>`;
  }).join('\n');

  const priceVariants = (phone.priceVariants || []).filter(
    (v) => v.variant.trim() && v.price.trim()
  );
  const hasPriceVariants = priceVariants.length > 0;
  const featuredVariants = pickFeaturedPriceVariants(priceVariants, 3);

  const prosList = (phone.pros || []).map((item) => item.trim()).filter(Boolean);
  const consList = (phone.cons || []).map((item) => item.trim()).filter(Boolean);
  const hasProsCons = prosList.length > 0 || consList.length > 0;

  const navLinksHtml = [
    ...(hasPriceVariants ? ['<a href="#pr-prices">Prices</a>'] : []),
    ...phone.sections.map(
      (sec) => `<a href="#${escapeHtml(sec.id)}">${escapeHtml(sec.title)}</a>`
    ),
    ...(hasProsCons ? ['<a href="#pr-pros-cons">Pros &amp; Cons</a>'] : []),
    ...(seo.faqItems && seo.faqItems.length > 0 ? ['<a href="#pr-faq">FAQ</a>'] : []),
  ].join('');

  const pricesSectionHtml = hasPriceVariants
    ? `\n  <section class="pr-section" id="pr-prices">\n    <h3 class="pr-section-title">${escapeHtml(phone.name)} Official &amp; Unofficial Price in Bangladesh</h3>\n    <div class="pr-price-grid">\n${priceVariants
        .map((v) => {
          const stClass = getStatusBadgeClass(v.status);
          const oldHtml = v.originalPrice?.trim()
            ? `<del class="pr-old-price">${escapeHtml(v.originalPrice.trim())}</del> `
            : '';
          const discHtml = v.discountBadge?.trim()
            ? `<span class="pr-disc-pill">${escapeHtml(v.discountBadge.trim())}</span>`
            : '';
          return `      <div class="pr-price-card">\n        <div class="pr-price-card-top"><span class="pr-v-name">${escapeHtml(v.variant)}</span><span class="pr-st-pill ${stClass}">${escapeHtml(v.status || 'Official')}</span></div>\n        <div class="pr-price-card-val">${oldHtml}<strong>${escapeHtml(v.price)}</strong>${discHtml}</div>\n      </div>`;
        })
        .join('\n')}\n    </div>\n  </section>\n`
    : '';

  const sectionsHtml = phone.sections
    .map((sec) => {
      const rowsHtml = sec.rows
        .map(
          (row) =>
            `<tr><th scope="row">${escapeHtml(row.label)}</th><td>${escapeHtml(row.value)}</td></tr>`
        )
        .join('');
      return `  <section class="pr-section" id="${escapeHtml(sec.id)}">
    <h3 class="pr-section-title">${escapeHtml(sec.title)}</h3>
    <table class="pr-spec-table"><tbody>${rowsHtml}</tbody></table>
  </section>`;
    })
    .join('\n');

  const prosConsSectionHtml = hasProsCons
    ? `\n  <section class="pr-section" id="pr-pros-cons">\n    <h3 class="pr-section-title">${escapeHtml(phone.name)} Pros &amp; Cons</h3>\n    <div class="pr-pc-grid">${
        prosList.length > 0
          ? `\n      <div class="pr-pc-card pr-pc-pros" itemprop="positiveNotes" itemscope itemtype="https://schema.org/ItemList">\n        <div class="pr-pc-head">Pros</div>\n        <ul class="pr-pc-list">\n${prosList
              .map(
                (item, idx) =>
                  `          <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem"><meta itemprop="position" content="${idx + 1}"><span itemprop="name">${escapeHtml(item)}</span></li>`
              )
              .join('\n')}\n        </ul>\n      </div>`
          : ''
      }${
        consList.length > 0
          ? `\n      <div class="pr-pc-card pr-pc-cons" itemprop="negativeNotes" itemscope itemtype="https://schema.org/ItemList">\n        <div class="pr-pc-head">Cons</div>\n        <ul class="pr-pc-list">\n${consList
              .map(
                (item, idx) =>
                  `          <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem"><meta itemprop="position" content="${idx + 1}"><span itemprop="name">${escapeHtml(item)}</span></li>`
              )
              .join('\n')}\n        </ul>\n      </div>`
          : ''
      }\n    </div>\n  </section>`
    : '';

  const faqRowsHtml = (seo.faqItems || [])
    .map(
      (item) =>
        `<div class="pr-faq-item" itemscope itemprop="mainEntity" itemtype="https://schema.org/Question"><h4 itemprop="name">${escapeHtml(item.question)}</h4><div itemscope itemprop="acceptedAnswer" itemtype="https://schema.org/Answer"><p itemprop="text">${escapeHtml(item.answer)}</p></div></div>`
    )
    .join('');

  const faqSectionHtml =
    faqRowsHtml.length > 0
      ? `\n  <section class="pr-section" id="pr-faq" itemscope itemtype="https://schema.org/FAQPage">\n    <h3 class="pr-section-title">${escapeHtml(seo.focusKeyword)} — Key Questions &amp; Review</h3>\n    <div class="pr-faq-list">${faqRowsHtml}</div>\n  </section>`
      : '';

  const disclaimerText =
    phone.disclaimerText?.trim() || DEFAULT_DISCLAIMER_TEXT;
  const rawDisclaimerUrl =
    phone.disclaimerUrl?.trim() || DEFAULT_DISCLAIMER_URL;
  const safeDisclaimerUrl = /^https?:\/\//i.test(rawDisclaimerUrl)
    ? rawDisclaimerUrl
    : DEFAULT_DISCLAIMER_URL;
  const disclaimerSectionHtml = `\n  <aside class="pr-disclaimer" aria-label="${escapeHtml(DEFAULT_DISCLAIMER_TITLE)}">\n    <strong class="pr-disclaimer-title">${escapeHtml(DEFAULT_DISCLAIMER_TITLE)}</strong>\n    <p class="pr-disclaimer-text"><em class="pr-disclaimer-em">${escapeHtml(disclaimerText)}</em> <a class="pr-disclaimer-link" href="${escapeHtml(safeDisclaimerUrl)}" target="_blank" rel="noopener">Read more<span class="pr-sr-only"> about our disclaimer</span></a></p>\n  </aside>`;

  const variantNumericPrices = priceVariants
    .map((v) => extractNumericPriceValue(v.price))
    .filter((n): n is number => n !== null);
  const fallbackOfferValue = extractNumericPriceValue(phone.price);
  const offerCurrency =
    phone.price.includes('$') || priceVariants.some((v) => v.price.includes('$'))
      ? 'USD'
      : 'BDT';
  const isPreOrder = /coming\s*soon|কামিং সুন|শীঘ্রই|rumor|expected/i.test(
    `${phone.price} ${phone.badge}`
  );

  let microdataOfferHtml = '';
  if (variantNumericPrices.length >= 2) {
    const lowPrice = Math.min(...variantNumericPrices);
    const highPrice = Math.max(...variantNumericPrices);
    microdataOfferHtml = `<span itemprop="offers" itemscope itemtype="https://schema.org/AggregateOffer"><meta itemprop="priceCurrency" content="${offerCurrency}"><meta itemprop="lowPrice" content="${lowPrice}"><meta itemprop="highPrice" content="${highPrice}"><meta itemprop="offerCount" content="${variantNumericPrices.length}"><meta itemprop="availability" content="https://schema.org/${isPreOrder ? 'PreOrder' : 'InStock'}"></span>`;
  } else {
    const singleVal = variantNumericPrices[0] ?? fallbackOfferValue;
    if (singleVal) {
      microdataOfferHtml = `<span itemprop="offers" itemscope itemtype="https://schema.org/Offer"><meta itemprop="priceCurrency" content="${offerCurrency}"><meta itemprop="price" content="${singleVal}"><meta itemprop="availability" content="https://schema.org/${isPreOrder ? 'PreOrder' : 'InStock'}"></span>`;
    }
  }

  const ctaHref = hasPriceVariants
    ? '#pr-prices'
    : phone.sections.some((s) => s.id === 'pr-more')
      ? '#pr-more'
      : `#${phone.sections[0]?.id || 'pr-faq'}`;

  const heroPricingHtml = hasPriceVariants
    ? `\n      <div class="pr-hero-variants">\n${featuredVariants
        .map((v) => {
          const stClass = getStatusBadgeClass(v.status);
          const oldHtml = v.originalPrice?.trim()
            ? `<del class="pr-old-price">${escapeHtml(v.originalPrice.trim())}</del> `
            : '';
          const discHtml = v.discountBadge?.trim()
            ? `<span class="pr-disc-pill">${escapeHtml(v.discountBadge.trim())}</span>`
            : '';
          return `        <div class="pr-hero-var-row">\n          <span class="pr-st-pill ${stClass}">${escapeHtml(v.status || 'Official')}</span>\n          <span class="pr-v-name">${escapeHtml(v.variant)}</span>\n          <span class="pr-hero-var-price">${oldHtml}<strong>${escapeHtml(v.price)}</strong>${discHtml}</span>\n        </div>`;
        })
        .join('\n')}\n      </div>${microdataOfferHtml}`
    : phone.price.trim()
      ? `\n      <div class="pr-price">${escapeHtml(phone.price)}</div>${microdataOfferHtml}`
      : '';

  return `<style>
  .phone-review picture { display: contents; }
  /* লেআউট: বাম পাশে ছবি ও ডান পাশে দাম */
  .pr-overview {
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    justify-content: flex-start !important;
    gap: 28px !important;
    flex-wrap: wrap !important;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    padding: 20px;
    margin-bottom: 16px;
    contain: layout style;
  }
  .pr-overview .pr-image {
    flex: 0 0 290px !important;
    max-width: 290px !important;
    margin: 0 !important;
  }
  .pr-overview .pr-info {
    flex: 1 1 260px !important;
    text-align: left !important;
  }
  @media (max-width: 650px) {
    .pr-overview {
      flex-direction: column !important;
      text-align: center !important;
    }
    .pr-overview .pr-image {
      max-width: 100% !important;
      flex: 1 1 100% !important;
    }
    .pr-overview .pr-info {
      text-align: center !important;
    }
  }
${multiImageCss}${lightboxCss}

  .pr-seo-box {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 14px 18px;
    margin: 0 0 18px 0;
  }
  .pr-seo-intro {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.6;
    color: #374151;
  }
  .pr-faq-list {
    padding: 10px 14px;
  }
  .pr-faq-item {
    padding: 8px 0;
    border-bottom: 1px solid #f3f4f6;
  }
  .pr-faq-item:last-child { border-bottom: none; }
  .pr-faq-item h4 {
    margin: 0 0 4px 0;
    font-size: 13.5px;
    font-weight: 700;
    color: #111827;
  }
  .pr-faq-item p {
    margin: 0;
    font-size: 13px;
    line-height: 1.55;
    color: #374151;
  }

  /* ১০-এর স্কেলে স্কোর ও কালার বার */
  .pr-score-custom {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 18px;
    margin: 20px 0;
  }
  .pr-score-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }
  .pr-score-top strong { font-size: 18px; color: #111827; }
  .pr-overall-badge {
    background: ${overallBadgeHex};
    color: #ffffff;
    font-weight: 700;
    font-size: 16px;
    padding: 4px 12px;
    border-radius: 6px;
  }
  .pr-main-bar {
    width: 100%;
    height: 10px;
    background: #e5e7eb;
    border-radius: 99px;
    overflow: hidden;
    margin-bottom: 18px;
  }
  .pr-main-bar span { display: block; height: 100%; border-radius: 99px; }
  .pr-sub-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14px 20px;
  }
  @media (max-width: 600px) {
    .pr-sub-grid { grid-template-columns: 1fr; }
  }
  .pr-sub-item-head {
    display: flex;
    justify-content: space-between;
    font-size: 14px;
    margin-bottom: 5px;
    color: #374151;
  }
  .pr-sub-bar {
    width: 100%;
    height: 7px;
    background: #e5e7eb;
    border-radius: 99px;
    overflow: hidden;
  }
  .pr-sub-bar span { display: block; height: 100%; border-radius: 99px; }
  .bar-green { background-color: #10b981; }
  .bar-amber { background-color: #f59e0b; }
  .bar-red   { background-color: #ef4444; }

  /* তথ্য, কুইক হাইলাইটস, নেভিগেশন ও স্পেক টেবিলের ডিফল্ট স্টাইল */
  .pr-badge {
    display: inline-block;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: #b45309;
    margin-bottom: 6px;
  }
  .pr-info h2 {
    margin: 0 0 6px 0;
    font-size: 24px;
    line-height: 1.25;
    color: #111827;
  }
  .pr-meta {
    font-size: 13px;
    color: #374151;
    margin: 4px 0;
  }
  .pr-price {
    font-size: 24px;
    font-weight: 800;
    color: #111827;
    margin: 8px 0 4px 0;
  }
  .pr-price-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    margin-top: 10px;
    background: #111827;
    color: #ffffff !important;
    text-decoration: none !important;
    font-size: 13px;
    font-weight: 600;
    padding: 8px 18px;
    border-radius: 8px;
    touch-action: manipulation;
  }
  .pr-quick {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin: 18px 0;
  }
  @media (max-width: 650px) {
    .pr-quick { grid-template-columns: repeat(2, 1fr); }
  }
  .pr-quick-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 10px 12px;
  }
  .pr-icon svg {
    width: 18px;
    height: 18px;
    stroke: #b45309;
    fill: none;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    display: block;
    margin-top: 2px;
  }
  .pr-q-label { display: block; font-size: 12px; color: #4b5563; }
  .pr-q-value { display: block; font-size: 13px; font-weight: 600; color: #111827; }
  .pr-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 8px 12px;
    margin: 16px 0;
  }
  .pr-nav a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 28px;
    min-height: 28px;
    padding: 2px 4px;
    font-size: 13px;
    font-weight: 600;
    color: #374151;
    touch-action: manipulation;
    text-decoration: none;
  }
  .pr-nav a:hover { color: #b45309; text-decoration: underline; }
  .pr-section {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    margin-bottom: 14px;
    overflow: hidden;
    contain: layout style;
    content-visibility: auto;
    contain-intrinsic-size: auto 220px;
  }
  .pr-section-title {
    margin: 0;
    padding: 10px 14px;
    background: #f9fafb;
    border-bottom: 1px solid #e5e7eb;
    font-size: 14px;
    font-weight: 700;
    color: #111827;
  }
  .pr-spec-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  .pr-spec-table th,
  .pr-spec-table td {
    padding: 9px 14px;
    border-bottom: 1px solid #f3f4f6;
    text-align: left;
    vertical-align: top;
  }
  .pr-spec-table th {
    width: 34%;
    color: #374151;
    font-weight: 600;
  }
  .pr-spec-table td { color: #111827; }
  /* মেমোরি ভ্যারিয়েন্ট ও Official/Unofficial দাম */
  .pr-hero-variants {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 10px 0 6px 0;
  }
  .pr-hero-var-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 7px 10px;
    font-size: 13px;
  }
  .pr-hero-var-price {
    margin-left: auto;
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    color: #0f172a;
    font-size: 14px;
  }
  .pr-st-pill {
    display: inline-block;
    font-size: 12px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 6px;
    line-height: 1.3;
  }
  .pr-st-official { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
  .pr-st-unofficial { background: #fff7ed; color: #9a3412; border: 1px solid #fed7aa; }
  .pr-st-expected { background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; }
  .pr-v-name { font-weight: 700; color: #111827; font-size: 13px; }
  .pr-old-price { color: #64748b; font-size: 12.5px; text-decoration: line-through; }
  .pr-disc-pill {
    display: inline-block;
    font-size: 12px;
    font-weight: 700;
    color: #b91c1c;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 5px;
    padding: 1px 6px;
  }
  .pr-price-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 10px;
    padding: 12px 14px;
  }
  .pr-price-card {
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background: #f9fafb;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .pr-price-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .pr-price-card-val {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 15px;
    color: #111827;
  }
  /* ভালো ও খারাপ দিক (Pros & Cons) */
  .pr-pc-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    padding: 12px 14px;
  }
  @media (max-width: 600px) {
    .pr-pc-grid { grid-template-columns: 1fr; }
    .pr-hero-var-row { justify-content: center; }
    .pr-hero-var-price { margin-left: 0; }
  }
  .pr-pc-card {
    border-radius: 8px;
    padding: 12px 14px;
  }
  .pr-pc-pros { background: #ecfdf5; border: 1px solid #a7f3d0; }
  .pr-pc-cons { background: #fff1f2; border: 1px solid #fecdd3; }
  .pr-pc-head {
    font-size: 14px;
    font-weight: 700;
    margin-bottom: 8px;
  }
  .pr-pc-pros .pr-pc-head { color: #065f46; }
  .pr-pc-cons .pr-pc-head { color: #9f1239; }
  .pr-pc-list {
    margin: 0;
    padding-left: 18px;
    font-size: 13px;
    line-height: 1.55;
    color: #1f2937;
  }
  .pr-pc-list li { margin-bottom: 4px; }
  /* ডিসক্লেইমার বক্স */
  .pr-disclaimer {
    background: #fff7ed;
    border: 1px solid #fdba74;
    border-radius: 10px;
    padding: 16px 20px;
    margin-top: 16px;
    box-shadow: 0 1px 4px rgba(180, 83, 9, 0.08);
    contain: layout style;
  }
  .pr-disclaimer-title {
    display: block;
    font-size: 20px;
    font-weight: 800;
    line-height: 1.25;
    color: #7c2d12;
    margin-bottom: 6px;
  }
  .pr-disclaimer-text {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    color: #7c2d12;
  }
  .pr-disclaimer-em {
    font-style: italic;
    color: #7c2d12;
  }
  .pr-disclaimer-link {
    display: inline-block;
    font-style: normal;
    color: #1e293b !important;
    font-weight: 600;
    text-decoration: underline !important;
    text-underline-offset: 2px;
    padding: 3px 2px;
    touch-action: manipulation;
  }
  .pr-disclaimer-link:hover { color: #b45309 !important; }
  .pr-sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  @media (max-width: 480px) {
    .pr-overview { padding: 14px; gap: 16px !important; }
    .pr-slides-box { height: 225px; }
    .pr-quick { gap: 8px; }
    .pr-quick-item { padding: 9px 10px; gap: 8px; }
    .pr-spec-table th,
    .pr-spec-table td { padding: 8px 10px; font-size: 12.5px; }
  }
</style>

<article class="phone-review" itemscope itemtype="https://schema.org/Product">
  <span itemprop="brand" itemscope itemtype="https://schema.org/Brand"><meta itemprop="name" content="${escapeHtml(phone.brand)}"></span>
${
  options.photoPlacement === 'featured-only' && normalizedImages[0]
    ? `  <div class="separator" style="display:none"><img src="${escapeHtml(
        normalizedImages[0].url
      )}" alt="${escapeHtml(
        normalizedImages[0].alt
      )}" width="300" height="300" loading="eager" decoding="async" fetchpriority="high" itemprop="image"></div>\n`
    : ''
}
  <!-- বাম পাশে ছবি ও ডান পাশে নাম ও দাম -->
  <div class="pr-overview" id="pr-overview-box">
${
  options.photoPlacement === 'featured-only'
    ? ''
    : `    <div class="pr-image">\n${imageBlockHtml}\n    </div>`
}

    <div class="pr-info">
      <span class="pr-badge">${escapeHtml(phone.badge)}</span>
      <h2 itemprop="name">${escapeHtml(phone.name)}</h2>
      <div class="pr-meta">${escapeHtml(phone.variantsMeta)}</div>${heroPricingHtml}
      <div class="pr-meta">Updated: ${escapeHtml(phone.updatedDate)}</div>
      <a class="pr-price-btn" href="${escapeHtml(ctaHref)}" aria-label="${escapeHtml(seo.focusKeyword)} — ${escapeHtml(phone.ctaLabel || 'View Prices')}">${escapeHtml(phone.ctaLabel || 'View Prices')}</a>
    </div>
  </div>

  <!-- এসইও কিওয়ার্ডসমৃদ্ধ সংক্ষিপ্ত পরিচিতি -->
  <div class="pr-seo-box">
    <p class="pr-seo-intro" itemprop="description">${escapeHtml(seo.seoIntro)}</p>
  </div>

  <!-- কুইক হাইলাইটস -->
  <div class="pr-quick">
    <div class="pr-quick-item">
      <span class="pr-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></span>
      <span><span class="pr-q-label">Release Date</span><span class="pr-q-value">${escapeHtml(phone.quick.releaseDate)}</span></span>
    </div>
    <div class="pr-quick-item">
      <span class="pr-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 8h14v12H5zM8 5 6 2M16 5l2-3M9 11v4M15 11v4"/></svg></span>
      <span><span class="pr-q-label">Operating System</span><span class="pr-q-value">${escapeHtml(phone.quick.os)}</span></span>
    </div>
    <div class="pr-quick-item">
      <span class="pr-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M10 18h4"/></svg></span>
      <span><span class="pr-q-label">Display</span><span class="pr-q-value">${escapeHtml(phone.quick.display)}</span></span>
    </div>
    <div class="pr-quick-item">
      <span class="pr-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3"/><path d="M8 6l1-2h6l1 2"/></svg></span>
      <span><span class="pr-q-label">Main Camera</span><span class="pr-q-value">${escapeHtml(phone.quick.mainCamera)}</span></span>
    </div>
    <div class="pr-quick-item">
      <span class="pr-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="1"/><path d="M6 9v6M10 9v6M14 9v6M18 9v6"/></svg></span>
      <span><span class="pr-q-label">RAM</span><span class="pr-q-value">${escapeHtml(phone.quick.ram)}</span></span>
    </div>
    <div class="pr-quick-item">
      <span class="pr-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10v4M5 10h5v4H5z"/></svg></span>
      <span><span class="pr-q-label">Battery</span><span class="pr-q-value">${escapeHtml(phone.quick.battery)}</span></span>
    </div>
  </div>

  <!-- ১০-এর স্কেলে স্পেসিফিকেশন স্কোর ও কালার বার -->
  <div class="pr-score pr-score-custom" itemprop="aggregateRating" itemscope itemtype="https://schema.org/AggregateRating">
    <meta itemprop="ratingValue" content="${overall.toFixed(1)}">
    <meta itemprop="bestRating" content="10">
    <meta itemprop="worstRating" content="1">
    <meta itemprop="ratingCount" content="1">
    <div class="pr-score-top">
      <strong>${escapeHtml(phone.name)} Specification Score</strong>
      <span class="pr-overall-badge">${overall.toFixed(1)} / 10</span>
    </div>
    <div class="pr-main-bar">
      <span class="${overallBarClass}" style="width: ${overallPercent}%;"></span>
    </div>

    <div class="pr-sub-grid">
${scoreItemsHtml}
    </div>

    <p class="pr-note" style="margin-top: 14px; font-size: 12px; color: #4b5563;">${escapeHtml(enrichedScoreNote)}</p>
  </div>

  <!-- নেভিগেশন মেনু -->
  <nav class="pr-nav" aria-label="Phone specifications">
    ${navLinksHtml}
  </nav>

  <!-- সম্পূর্ণ স্পেসিফিকেশন টেবিল -->
${pricesSectionHtml}${sectionsHtml}${prosConsSectionHtml}${faqSectionHtml}${disclaimerSectionHtml}${lightboxHtml}
</article>`;
}

const ZOOM_HINT_SVG =
  '<span class="pr-zoom-hint" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/></svg></span>';

export function ensureKeywordInAlt(
  alt: string,
  phoneName: string,
  index: number
): string {
  const cleanAlt = alt.trim();
  const cleanName = phoneName.trim() || 'Smartphone';
  if (!cleanAlt) {
    return `${cleanName} View ${index + 1}`;
  }
  if (cleanAlt.toLowerCase().includes(cleanName.toLowerCase())) {
    return cleanAlt;
  }
  return `${cleanName} ${cleanAlt}`;
}

function renderSingleImageBoxHtml(
  image: (PhoneImage & { rawAlt?: string }) | undefined,
  phoneName: string
): string {
  if (!image) {
    return `      <div class="pr-img-box">
        <div style="padding: 40px 12px; color: #374151; font-size: 14px;">${escapeHtml(phoneName)}</div>
      </div>`;
  }
  const altText = image.alt || phoneName;
  const srcSetAttr = buildBloggerSrcSetAttr(image.url, '(max-width: 650px) 235px, 260px');
  const imgTag = `<img itemprop="image" src="${escapeHtml(image.url)}"${srcSetAttr} alt="${escapeHtml(altText)}" width="235" height="235" loading="eager" fetchpriority="high" decoding="async">`;
  const pictureHtml = buildBloggerWebpPicture(imgTag, image.url, '(max-width: 650px) 235px, 260px');
  return `      <div class="pr-img-box">
        <a href="#pr-zoom-1" class="pr-zoom-link" title="Click to enlarge image" aria-label="Enlarge ${escapeHtml(altText)}">
          ${pictureHtml}
          ${ZOOM_HINT_SVG}
        </a>
      </div>`;
}

export function formatThumbLabel(alt: string, phoneName: string, index: number): string {
  const cleanAlt = alt.trim();
  const cleanName = phoneName.trim();
  if (!cleanAlt) return `View ${index + 1}`;
  if (cleanName && cleanAlt.toLowerCase().startsWith(cleanName.toLowerCase())) {
    const rest = cleanAlt.slice(cleanName.length).replace(/^[\s\-–|:]+/, '').trim();
    if (rest) return rest;
  }
  return cleanAlt;
}

function renderMultiImageSliderHtml(
  images: Array<PhoneImage & { rawAlt?: string }>,
  options: ExportOptions,
  phoneName: string
): string {
  const total = images.length;
  const slides = images
    .map((img, i) => {
      const idx = i + 1;
      const prevIdx = i === 0 ? total : i;
      const nextIdx = i === total - 1 ? 1 : idx + 1;
      const loadAttrs =
        i === 0
          ? 'itemprop="image" loading="eager" fetchpriority="high" decoding="async"'
          : 'loading="lazy" decoding="async"';
      const srcSetAttr = buildBloggerSrcSetAttr(img.url, '(max-width: 650px) 235px, 260px');
      const imgTag = `<img src="${escapeHtml(img.url)}"${srcSetAttr} alt="${escapeHtml(img.alt)}" width="235" height="235" ${loadAttrs}>`;
      const pictureHtml = buildBloggerWebpPicture(imgTag, img.url, '(max-width: 650px) 235px, 260px');
      return `          <div class="pr-slide" id="pr-img-${idx}">
            <a href="#pr-img-${prevIdx}" class="pr-arrow pr-prev" title="Previous" aria-label="Previous image">&#8249;</a>
            <a href="#pr-zoom-${idx}" class="pr-zoom-link" title="Click to enlarge image" aria-label="Enlarge ${escapeHtml(img.alt)}">
              ${pictureHtml}
              ${ZOOM_HINT_SVG}
            </a>
            <a href="#pr-img-${nextIdx}" class="pr-arrow pr-next" title="Next" aria-label="Next image">&#8250;</a>
          </div>`;
    })
    .join('\n');

  const dotsBlock = options.includeDots
    ? `
        <div class="pr-dots">
${images
  .map((_, i) => `          <a href="#pr-img-${i + 1}" aria-label="Slide ${i + 1}"></a>`)
  .join('\n')}
        </div>`
    : '';

  const thumbsBlock = options.includeThumbs
    ? `
        <div class="pr-thumbs">
${images
  .map((img, i) => {
    const thumbLabel = formatThumbLabel(img.rawAlt ?? img.alt, phoneName, i);
    const thumbUrl = resizeBloggerImageToSize(img.url, 's120');
    const thumbImgTag = `<img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(img.alt)}" width="44" height="44" loading="lazy" decoding="async">`;
    const thumbPicture = buildBloggerWebpPicture(thumbImgTag, img.url);
    return `          <a href="#pr-img-${i + 1}" title="${escapeHtml(img.alt || thumbLabel)}">${thumbPicture}<span class="pr-thumb-cap">${escapeHtml(thumbLabel)}</span></a>`;
  })
  .join('\n')}
        </div>`
    : '';

  return `      <div class="pr-anchor-slider">
        <div class="pr-slides-box">
${slides}
        </div>${dotsBlock}${thumbsBlock}
      </div>`;
}

function renderLightboxHtml(
  images: Array<PhoneImage & { rawAlt?: string }>,
  phoneName: string,
  imageSizeUpgrade: ExportOptions['imageSizeUpgrade']
): string {
  if (images.length === 0) return '';
  const total = images.length;
  const zoomTargetSize = imageSizeUpgrade === 'original' ? 'original' : 's1600';

  const modals = images
    .map((img, i) => {
      const idx = i + 1;
      const closeTarget = total > 1 ? `#pr-img-${idx}` : '#pr-overview-box';
      const prevIdx = i === 0 ? total : i;
      const nextIdx = i === total - 1 ? 1 : idx + 1;
      const highResUrl = upgradeBloggerImageUrl(img.url, zoomTargetSize).url;
      const lbImgTag = `<img src="${escapeHtml(highResUrl)}" alt="${escapeHtml(img.alt || phoneName)}" width="600" height="600" loading="lazy" decoding="async">`;
      const lbPicture = buildBloggerWebpPicture(lbImgTag, highResUrl, '(max-width: 720px) 92vw, 600px');
      const arrows =
        total > 1
          ? `\n      <a href="#pr-zoom-${prevIdx}" class="pr-lb-arrow pr-lb-prev" title="Previous" aria-label="Previous zoomed image">&#8249;</a>\n      <a href="#pr-zoom-${nextIdx}" class="pr-lb-arrow pr-lb-next" title="Next" aria-label="Next zoomed image">&#8250;</a>`
          : '';
      const counter = total > 1 ? ` (${idx} / ${total})` : '';
      return `  <div class="pr-lightbox" id="pr-zoom-${idx}" role="dialog" aria-modal="true" aria-label="${escapeHtml(img.alt || phoneName)}">
    <a href="${closeTarget}" class="pr-lb-backdrop" aria-label="Close zoom"></a>
    <div class="pr-lb-dialog">
      <a href="${closeTarget}" class="pr-lb-close" title="Close" aria-label="Close">&times;</a>${arrows}
      ${lbPicture}
      <div class="pr-lb-caption">${escapeHtml(img.alt || phoneName)}${counter}</div>
    </div>
  </div>`;
    })
    .join('\n');

  return `\n\n  <!-- ক্লিক করলে ছবি বড় হওয়ার লাইটবক্স -->\n${modals}`;
}
