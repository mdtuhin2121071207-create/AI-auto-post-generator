import type {
  PhoneImage,
  PhonePriceVariant,
  PhoneReviewData,
  PhoneScores,
  SpecSection,
} from '../types/phone.ts';
import { calculateOverallScore } from './bloggerHtml.ts';
import { buildKeywordRichScoreNote, buildPhoneSeoMetadata } from './seoOptimizer.ts';

export type RewriteMode = 'balanced' | 'distinct';

export interface ExtractedSpecPair {
  sectionHint: string;
  label: string;
  value: string;
}

export type PriceKind = 'official' | 'general' | 'unofficial' | 'coming-soon' | 'none';

export interface ExtractedImageItem {
  url: string;
  alt: string;
}

export interface ExtractedPageData {
  title: string;
  price: string;
  priceKind: PriceKind;
  priceVariants?: PhonePriceVariant[];
  pros?: string[];
  cons?: string[];
  badge: string;
  variantsMeta: string;
  images: string[];
  imageItems?: ExtractedImageItem[];
  pairs: ExtractedSpecPair[];
  plainTextSummary: string;
}

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /\.local$/i,
  /\.internal$/i,
];

export function validateExternalHttpUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a website URL.' };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return {
        valid: false,
        error: 'URL must start with https:// or http://.',
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, error: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http and https URLs are allowed.' };
  }

  if (PRIVATE_IP_PATTERNS.some((pattern) => pattern.test(parsed.hostname))) {
    return {
      valid: false,
      error: 'Local or private network URLs are not permitted.',
    };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

export function stripHtmlTags(input: string): string {
  return decodeHtmlTagsWhitespace(
    decodeHtmlEntities(
      input
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    )
  );
}

function decodeHtmlTagsWhitespace(str: string): string {
  return str.replace(/\s+/g, ' ').trim();
}

function resolveMaybeRelativeUrl(raw: string, baseUrl: string): string {
  const cleaned = decodeHtmlEntities(raw.trim());
  if (!cleaned || cleaned.startsWith('data:')) return '';
  try {
    return new URL(cleaned, baseUrl).toString();
  } catch {
    return '';
  }
}

function stripChromeSections(html: string): string {
  return html
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<header\b[^>]*>(?![\s\S]*?<h1\b)[\s\S]*?<\/header>/gi, ' ');
}

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeDigitsForComparison(input: string): string {
  return input.replace(/[০-৯]/g, (d) => BANGLA_DIGIT_MAP[d] ?? d);
}

function extractMoneyToken(raw: string): string {
  const sanitized = raw.replace(
    /\b(?:under|below|above|over|around|between|starting from|starts at)\s+(?:৳|BDT|Tk\.?|\$|₹|€)?\s?[\d,০-৯]+(?:\.\d+)?/gi,
    ' '
  );
  const match =
    sanitized.match(/৳\s?[\d,০-৯]+(?:\.\d+)?/) ||
    sanitized.match(/(?:BDT|Tk\.?)\s?[\d,০-৯]+(?:\.\d+)?/i) ||
    sanitized.match(/[\d,০-৯]+(?:\.\d+)?\s?(?:টাকা|Taka|BDT|Tk)\b/i) ||
    sanitized.match(/\$\s?[\d,]+(?:\.\d+)?/);
  if (!match) return '';

  const token = match[0].replace(/\s+/g, ' ').trim();
  const numericVal = Number(normalizeDigitsForComparison(token).replace(/[^\d.]/g, ''));
  if (!numericVal || Number.isNaN(numericVal) || numericVal <= 0) return '';
  return token;
}

function isUnavailablePriceText(val: string): boolean {
  return /^(?:-|—|–|0|n\/a|na|none|null|not available|unavailable|not specified|unlisted|unknown|no price|নেই|উল্লেখ নেই)$/i.test(
    val.trim()
  );
}

function extractOfficialSegmentMoney(text: string): string {
  // Match "Official Price: ৳24,999" or "অফিশিয়াল: ৳২৪,৯৯৯" (avoiding "Unofficial")
  const prefixRegex =
    /(?:^|[\s|(/,;•])(un)?(?:official(?:\s*price)?|অফিশি?য়াল(?:\s*দাম)?|অফিসিয়াল(?:\s*দাম)?)\s*[:-]?\s*((?:৳|BDT|Tk\.?|\$)\s?[\d,০-৯]+(?:\.\d+)?|[\d,০-৯]+(?:\.\d+)?\s?(?:টাকা|Taka|BDT|Tk)\b)/gi;
  let m: RegExpExecArray | null;
  while ((m = prefixRegex.exec(text)) !== null) {
    if (m[1]) continue; // skip "unofficial"
    const token = extractMoneyToken(m[2]);
    if (token) return token;
  }

  // Match "৳24,999 (Official)" or "৳24,999 Official" (avoiding "Unofficial")
  const suffixRegex =
    /((?:৳|BDT|Tk\.?|\$)\s?[\d,০-৯]+(?:\.\d+)?|[\d,০-৯]+(?:\.\d+)?\s?(?:টাকা|Taka|BDT|Tk)\b)\s*\(?\s*(un)?(?:official|অফিশি?য়াল|অফিসিয়াল)\b/gi;
  while ((m = suffixRegex.exec(text)) !== null) {
    if (m[2]) continue; // skip "unofficial"
    const token = extractMoneyToken(m[1]);
    if (token) return token;
  }

  return '';
}

function getMainProductHeroText(html: string): string {
  const cleaned = stripChromeSections(html);
  const h1Index = cleaned.search(/<h1\b[^>]*>/i);
  const startSlice = h1Index >= 0 ? cleaned.slice(h1Index) : cleaned;
  const rawText = stripHtmlTags(startSlice.slice(0, 12000));
  const stopIdx = rawText.search(
    /\b(?:related phones|similar phones|popular phones|you may also like|recommended phones|more from|compare with|user reviews|leave a reply)\b|সম্পর্কিত ফোন|জনপ্রিয় ফোন/i
  );
  const scoped = stopIdx > 80 ? rawText.slice(0, stopIdx) : rawText;
  return scoped.slice(0, 1800);
}

function extractPriceFromPairsOrHtml(
  html: string,
  pairs: ExtractedSpecPair[]
): { price: string; priceKind: PriceKind } {
  const heroSlice = getMainProductHeroText(html);

  // 1. Priority 1: Explicit Official Price row in specification table
  const officialRow = pairs.find((p) =>
    /^(?:official\s*price|price\s*\(official\)|official|অফিশি?য়াল(?:\s*দাম)?|অফিসিয়াল(?:\s*দাম)?)$/i.test(
      p.label.trim()
    )
  );
  if (officialRow) {
    const val = officialRow.value.trim();
    if (!isUnavailablePriceText(val)) {
      const money = extractMoneyToken(val);
      if (money) {
        return { price: money, priceKind: 'official' };
      }
    }
  }

  // Check combined Price rows that mention Official explicitly (e.g. "Official: ৳24,999 | Unofficial: ৳21,000")
  for (const p of pairs) {
    if (!/price|দাম|মূল্য/i.test(p.label)) continue;
    const officialMoney = extractOfficialSegmentMoney(p.value);
    if (officialMoney) {
      return { price: officialMoney, priceKind: 'official' };
    }
  }

  // Check hero section near H1 for explicit Official price (e.g. "৳24,999 Official" or "Official Price: ৳24,999")
  const heroOfficialMoney = extractOfficialSegmentMoney(heroSlice);
  if (heroOfficialMoney) {
    return { price: heroOfficialMoney, priceKind: 'official' };
  }

  // 2. Priority 2: Explicit general Price row in specification table
  const generalPriceRow = pairs.find((p) =>
    /^(?:price|market price|price in bangladesh|দাম|মূল্য)$/i.test(p.label.trim())
  );
  if (generalPriceRow) {
    const val = generalPriceRow.value.trim();
    if (/কামিং সুন|শীঘ্রই আসছে/i.test(val)) {
      return {
        price: val.match(/কামিং সুন|শীঘ্রই আসছে/i)?.[0] ?? val,
        priceKind: 'coming-soon',
      };
    }
    if (/\bcoming\s*soon\b/i.test(val)) {
      return { price: 'Coming Soon', priceKind: 'coming-soon' };
    }
    if (/\b(tba|to be announced|not announced|price not announced)\b/i.test(val)) {
      return { price: val, priceKind: 'coming-soon' };
    }
    if (!isUnavailablePriceText(val)) {
      const pairMoney = extractMoneyToken(val);
      if (pairMoney) {
        const isUnofficial = /\b(unofficial|expected|rumored)\b/i.test(val);
        return {
          price: pairMoney,
          priceKind: isUnofficial ? 'unofficial' : 'general',
        };
      }
    }
  }

  // Check Unofficial / Expected price row if no official/general price row existed
  const unofficialRow = pairs.find((p) =>
    /^(?:unofficial\s*price|expected\s*price|unofficial|আনঅফিশি?য়াল(?:\s*দাম)?)$/i.test(
      p.label.trim()
    )
  );
  if (unofficialRow && !isUnavailablePriceText(unofficialRow.value)) {
    const money = extractMoneyToken(unofficialRow.value);
    if (money) {
      return { price: money, priceKind: 'unofficial' };
    }
  }

  // 3. Check Product-scoped JSON-LD Offer price (ignore ItemList / zero prices)
  const ldBlocks = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const block of ldBlocks) {
    const jsonText = block[1];
    if (!/"@type"\s*:\s*"Product"/i.test(jsonText) || /"@type"\s*:\s*"ItemList"/i.test(jsonText)) {
      continue;
    }
    const jsonLdPrice = jsonText.match(/"price"\s*:\s*"?([\d.,]+)"?/i);
    const jsonLdCurr = jsonText.match(/"priceCurrency"\s*:\s*"([A-Z]{3})"/i);
    if (jsonLdPrice && Number(jsonLdPrice[1].replace(/,/g, '')) > 0) {
      const curr = jsonLdCurr?.[1]?.toUpperCase();
      const num = jsonLdPrice[1];
      if (curr === 'BDT') return { price: `৳${num}`, priceKind: 'general' };
      if (curr === 'USD') return { price: `$${num}`, priceKind: 'general' };
      if (curr) return { price: `${curr} ${num}`, priceKind: 'general' };
    }
  }

  // 4. Scan main product area after H1 (ignoring "under ৳15,000" filter links and Coming Soon text)
  if (/কামিং সুন/i.test(heroSlice)) {
    return { price: 'কামিং সুন', priceKind: 'coming-soon' };
  }
  if (/শীঘ্রই আসছে/i.test(heroSlice)) {
    return { price: 'শীঘ্রই আসছে', priceKind: 'coming-soon' };
  }
  if (/\bcoming\s*soon\b/i.test(heroSlice)) {
    return { price: 'Coming Soon', priceKind: 'coming-soon' };
  }
  if (/\b(price not announced|not announced|tba)\b/i.test(heroSlice)) {
    return {
      price: heroSlice.match(/\b(price not announced|not announced|tba)\b/i)?.[0] ?? 'Coming Soon',
      priceKind: 'coming-soon',
    };
  }

  const heroMoney = extractMoneyToken(heroSlice);
  if (heroMoney) {
    const isUnofficial = /\b(unofficial|expected|rumored)\b/i.test(heroSlice);
    return {
      price: heroMoney,
      priceKind: isUnofficial ? 'unofficial' : 'general',
    };
  }

  return { price: '', priceKind: 'none' };
}

function normalizePriceVariantStatus(raw: string): string {
  const clean = stripHtmlTags(raw).trim();
  if (/unofficial|আনঅফিশি?য়াল/i.test(clean)) return 'Unofficial';
  if (/official|অফিশি?য়াল|অফিসিয়াল/i.test(clean)) return 'Official';
  if (/coming\s*soon|কামিং সুন/i.test(clean)) return 'Coming Soon';
  if (/expected|rumor/i.test(clean)) return 'Expected';
  return clean || 'Official';
}

function normalizeVariantDigitsKey(variant: string, price: string, status: string): string {
  const normStatus = normalizePriceVariantStatus(status).toLowerCase();
  const normVar = variant.toLowerCase().replace(/\s+/g, '');
  const normDigits = normalizeDigitsForComparison(price).replace(/[^\d]/g, '');
  return `${normStatus}::${normVar}::${normDigits}`;
}

function extractBalancedDivBlocks(html: string, startRegex: RegExp): string[] {
  const blocks: string[] = [];
  const flags = startRegex.flags.includes('g') ? startRegex.flags : `${startRegex.flags}g`;
  const re = new RegExp(startRegex.source, flags);
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const startIdx = match.index;
    const openEnd = html.indexOf('>', startIdx);
    if (openEnd === -1) break;
    let depth = 1;
    const tagRe = /<\/?div\b[^>]*>/gi;
    tagRe.lastIndex = openEnd + 1;
    let tagMatch: RegExpExecArray | null;
    let endIdx = -1;
    while ((tagMatch = tagRe.exec(html)) !== null) {
      if (tagMatch[0].startsWith('</')) {
        depth -= 1;
        if (depth === 0) {
          endIdx = tagMatch.index;
          break;
        }
      } else {
        depth += 1;
      }
    }
    if (endIdx !== -1) {
      blocks.push(html.slice(openEnd + 1, endIdx));
      re.lastIndex = endIdx + 6;
    } else {
      blocks.push(html.slice(openEnd + 1, openEnd + 2500));
    }
  }
  return blocks;
}

function readTagAttr(tag: string, attrName: string): string {
  const re = new RegExp(
    `(?:^|\\s)${attrName}=(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    'i'
  );
  const hit = tag.match(re);
  return hit ? (hit[1] ?? hit[2] ?? hit[3] ?? '').trim() : '';
}

export function extractPriceVariants(
  html: string,
  pairs: ExtractedSpecPair[] = []
): PhonePriceVariant[] {
  const variants: PhonePriceVariant[] = [];
  const heroDiscounts: Array<{
    variant: string;
    status: string;
    digits: string;
    originalPrice?: string;
    discountBadge?: string;
  }> = [];

  // 1. MobileDokan hero price items (.aps-feature-price-item)
  const heroBlocks = extractBalancedDivBlocks(
    html,
    /<div\b[^>]*class=(?:["'][^"']*\baps-feature-price-item\b[^"']*["']|aps-feature-price-item(?=[\s>]))[^>]*>/gi
  );
  for (const block of heroBlocks) {
    const statusRaw =
      block.match(
        /<span\b[^>]*class=(?:["'][^"']*\baps-status-badge\b[^"']*["']|aps-status-badge(?=[\s>]))[^>]*>([\s\S]*?)<\/span>/i
      )?.[1] || 'Official';
    const status = normalizePriceVariantStatus(statusRaw);
    const variantRaw =
      block.match(
        /<span\b[^>]*class=(?:["'][^"']*\baps-feature-price-variant\b[^"']*["']|aps-feature-price-variant(?=[\s>]))[^>]*>([\s\S]*?)<\/span>/i
      )?.[1] || '';
    const variantLabel = stripHtmlTags(variantRaw).replace(/\s+/g, ' ').trim();

    const priceContainer =
      block.match(
        /<span\b[^>]*class=(?:["'][^"']*\baps-feature-price\b(?![\w-])[^"']*["']|aps-feature-price(?=[\s>]))[^>]*>([\s\S]*?)<\/span>/i
      )?.[1] || '';
    const delRaw = priceContainer.match(/<del\b[^>]*>([\s\S]*?)<\/del>/i)?.[1] || '';
    const originalPrice = extractMoneyToken(stripHtmlTags(delRaw)) || undefined;
    const withoutDel = priceContainer.replace(/<del\b[^>]*>[\s\S]*?<\/del>/gi, ' ');
    const currentPrice = extractMoneyToken(stripHtmlTags(withoutDel));

    const discountRaw =
      block.match(
        /<span\b[^>]*class=(?:["'][^"']*\baps-feature-price-discount\b[^"']*["']|aps-feature-price-discount(?=[\s>]))[^>]*>([\s\S]*?)<\/span>/i
      )?.[1] || '';
    const discountBadge = stripHtmlTags(discountRaw).trim() || undefined;

    if (currentPrice) {
      heroDiscounts.push({
        variant: variantLabel || 'Standard',
        status,
        digits: normalizeDigitsForComparison(currentPrice).replace(/[^\d]/g, ''),
        originalPrice,
        discountBadge,
      });
    }
  }

  // 2. Full #aps-price-list cards (.aps-price-card)
  let m: RegExpExecArray | null;
  const priceCardRegex =
    /<li\b[^>]*class=(?:["'][^"']*\baps-price-card\b[^"']*["']|aps-price-card(?=[\s>]))[^>]*>([\s\S]*?)<\/li>/gi;
  while ((m = priceCardRegex.exec(html)) !== null) {
    const card = m[1];
    const titleRaw =
      card.match(
        /<div\b[^>]*class=(?:["'][^"']*\baps-price-title\b[^"']*["']|aps-price-title(?=[\s>]))[^>]*>([\s\S]*?)<\/div>/i
      )?.[1] || '';
    const amountRaw =
      card.match(
        /<div\b[^>]*class=(?:["'][^"']*\baps-price-amount\b[^"']*["']|aps-price-amount(?=[\s>]))[^>]*>([\s\S]*?)<\/div>/i
      )?.[1] || '';
    const statusRaw =
      card.match(
        /<span\b[^>]*class=(?:["'][^"']*\baps-status-badge\b[^"']*["']|aps-status-badge(?=[\s>]))[^>]*>([\s\S]*?)<\/span>/i
      )?.[1] || 'Official';

    const variantLabel = stripHtmlTags(titleRaw).replace(/\s+/g, ' ').trim();
    const amountText = stripHtmlTags(amountRaw).replace(/\s+/g, ' ').trim();
    const money = extractMoneyToken(amountText);
    if (!money) continue;

    const hasVat = /\+\s*vat\b/i.test(amountText);
    const fullPrice = hasVat && !/\bvat\b/i.test(money) ? `${money} +VAT` : money;
    const status = normalizePriceVariantStatus(statusRaw);
    const digits = normalizeDigitsForComparison(money).replace(/[^\d]/g, '');

    const matchingHero = heroDiscounts.find(
      (h) =>
        h.status.toLowerCase() === status.toLowerCase() &&
        h.digits === digits &&
        h.variant.toLowerCase().replace(/\s+/g, '') ===
          variantLabel.toLowerCase().replace(/\s+/g, '')
    );

    variants.push({
      id: `pv-${variants.length + 1}`,
      variant: variantLabel || 'Standard',
      price: fullPrice,
      originalPrice: matchingHero?.originalPrice,
      discountBadge: matchingHero?.discountBadge,
      status,
    });
  }

  // If no #aps-price-list cards were found, promote any hero discounts
  if (variants.length === 0 && heroDiscounts.length > 0) {
    heroDiscounts.forEach((h) => {
      const token =
        html
          .match(new RegExp(`(?:৳|BDT|Tk\\.?|\\$)\\s?${h.digits.replace(/(\d)/g, '$1[,]?')}`))?.[0] ||
        `৳${h.digits}`;
      variants.push({
        id: `pv-${variants.length + 1}`,
        variant: h.variant,
        price: token,
        originalPrice: h.originalPrice,
        discountBadge: h.discountBadge,
        status: h.status,
      });
    });
  }

  // 3. Fallback generic table multi-variant rows (only when 2+ price rows with memory/status exist)
  if (variants.length === 0 && pairs.length > 0) {
    const candidateRows: PhonePriceVariant[] = [];
    for (const p of pairs) {
      const label = p.label.trim();
      const val = p.value.trim();
      if (isUnavailablePriceText(val)) continue;
      const isMemoryLabel =
        /\b\d{1,2}\s*GB\b|\b\d{2,4}\s*GB\b|\b[12]\s*TB\b/i.test(label) ||
        /official|unofficial|expected/i.test(label);
      if (!isMemoryLabel && !/price|দাম/i.test(p.sectionHint)) continue;
      const money = extractMoneyToken(val);
      if (!money) continue;
      const memMatch =
        label.match(/\b\d{1,2}\s?GB\s*[\/|+ ]\s*\d{2,4}\s?(?:GB|TB)\b/i) ||
        label.match(/\b(?:\d{2,4}\s?GB|[12]\s?TB)\b/i) ||
        val.match(/\b\d{1,2}\s?GB\s*[\/|+ ]\s*\d{2,4}\s?(?:GB|TB)\b/i) ||
        val.match(/\b(?:\d{2,4}\s?GB|[12]\s?TB)\b/i);
      const status = normalizePriceVariantStatus(`${label} ${val}`);
      candidateRows.push({
        id: `pv-${candidateRows.length + 1}`,
        variant: memMatch ? memMatch[0].replace(/\s+/g, '') : label,
        price: money,
        status,
      });
    }
    if (candidateRows.length >= 2) {
      variants.push(...candidateRows);
    }
  }

  // Deduplicate keeping first occurrence (preserves discount badges from Hero merge)
  const seen = new Set<string>();
  return variants
    .filter((v) => {
      const k = normalizeVariantDigitsKey(v.variant, v.price, v.status);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((v, idx) => ({ ...v, id: `pv-${idx + 1}` }));
}

export function extractProsAndCons(html: string): { pros: string[]; cons: string[] } {
  const pros: string[] = [];
  const cons: string[] = [];

  const pushUnique = (target: string[], raw: string) => {
    const clean = decodeHtmlTagsWhitespace(decodeHtmlEntities(raw))
      .replace(/^[✓✔✕✖•\-\s]+/, '')
      .trim();
    if (!clean || clean.length < 3 || clean.length > 180) return;
    if (!target.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      target.push(clean);
    }
  };

  const extractNotesFromBlocks = (blocks: string[], target: string[]) => {
    for (const block of blocks) {
      for (const meta of block.matchAll(/<meta\b[^>]*>/gi)) {
        const itemprop = readTagAttr(meta[0], 'itemprop');
        if (itemprop.toLowerCase() !== 'name') continue;
        const content = readTagAttr(meta[0], 'content');
        if (content) pushUnique(target, content);
      }
      if (target.length === 0) {
        for (const li of block.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
          pushUnique(target, stripHtmlTags(li[1]));
        }
      }
    }
  };

  // 1. Schema.org positiveNotes / negativeNotes (MobileDokan & Rich Results review cards)
  extractNotesFromBlocks(
    extractBalancedDivBlocks(
      html,
      /<div\b[^>]*itemprop=(?:["']?positiveNotes["']?)[^>]*>/gi
    ),
    pros
  );
  extractNotesFromBlocks(
    extractBalancedDivBlocks(
      html,
      /<div\b[^>]*itemprop=(?:["']?negativeNotes["']?)[^>]*>/gi
    ),
    cons
  );

  // 2. Fallback: visible <ul> lists under Pros / Cons headings or .pros / .cons containers
  if (pros.length === 0) {
    const prosListMatch = html.match(
      /(?:<div\b[^>]*class=(?:["'][^"']*\b(?:aps-pros|pros)\b[^"']*["']|(?:aps-pros|pros)\b)[^>]*>|<h[2-4][^>]*>\s*(?:Pros|Advantages|Strengths|ভালো দিক)[^<]*<\/h[2-4]>)\s*([\s\S]*?)<\/ul>/i
    );
    if (prosListMatch) {
      for (const li of prosListMatch[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        pushUnique(pros, stripHtmlTags(li[1]));
      }
    }
  }

  if (cons.length === 0) {
    const consListMatch = html.match(
      /(?:<div\b[^>]*class=(?:["'][^"']*\b(?:aps-cons|cons)\b[^"']*["']|(?:aps-cons|cons)\b)[^>]*>|<h[2-4][^>]*>\s*(?:Cons|Disadvantages|Limitations|দুর্বল দিক)[^<]*<\/h[2-4]>)\s*([\s\S]*?)<\/ul>/i
    );
    if (consListMatch) {
      for (const li of consListMatch[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        pushUnique(cons, stripHtmlTags(li[1]));
      }
    }
  }

  return {
    pros: pros.slice(0, 8),
    cons: cons.slice(0, 8),
  };
}

export function extractStructuredPageData(
  html: string,
  sourceUrl: string
): ExtractedPageData {
  const titleMatch =
    html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
    html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ||
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);

  let rawTitle = titleMatch ? stripHtmlTags(titleMatch[1]) : 'Smartphone';
  rawTitle = rawTitle
    .replace(/\s*[-|–—]\s*(Price in Bangladesh|MobileDokan|GSMArena|Full Specifications).*$/i, '')
    .replace(/\s+Price in Bangladesh.*$/i, '')
    .trim();

  const textBody = stripHtmlTags(stripChromeSections(html));
  const heroText = getMainProductHeroText(html);

  // Variants detection (e.g., 4GB 64GB, 6GB/128GB, 8/128GB)
  const variantMatches = textBody.match(
    /\b(?:\d{1,2}\s?GB\s*(?:RAM)?\s*[\/|+ ]\s*\d{2,4}\s?GB(?:\s*Storage)?)\b/gi
  );
  const variantsMeta = variantMatches
    ? Array.from(new Set(variantMatches.slice(0, 3))).join(' / ')
    : 'Check Specifications';

  // Extract candidate product images (preserve left-column or above-H1 galleries; exclude nav/footer/aside/related phones)
  const scopedHtmlForImages = (() => {
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, ' ')
      .replace(/<header\b[^>]*>([\s\S]*?)<\/header>/gi, (full, inner: string) =>
        /<h1\b|gallery|slider|product-img|thumb/i.test(inner) ? full : ' '
      );
    const stopRelated = cleaned.search(
      /<(?:section|div|h[2-4])[^>]*>(?:[^<]*\b(?:related phones|similar phones|popular phones|you may also like|recommended phones|compare with|comments|leave a reply)\b|[^<]*(?:সম্পর্কিত ফোন|জনপ্রিয় ফোন))/i
    );
    return stopRelated > 250 ? cleaned.slice(0, stopRelated) : cleaned;
  })();

  const isValidProductImageUrl = (resolved: string): boolean => {
    if (!resolved) return false;
    if (
      /logo|icon|avatar|favicon|banner-ad|pixel|sprite|1x1|\.svg(\?|$)|emoji|gravatar|whatsapp|facebook|twitter|instagram|youtube|share|spinner|loader|placeholder|badge|qr-code|rating|stars?/i.test(
        resolved
      )
    ) {
      return false;
    }
    return true;
  };

  const getImageDedupeKey = (url: string): string => {
    try {
      const u = new URL(url);
      const cleanPath = u.pathname
        .replace(/\/(?:s\d+(?:-c)?|w\d+-h\d+(?:-[a-z0-9-]+)?)\//gi, '/')
        .replace(/-\d{2,4}x\d{2,4}(?=\.[a-z0-9]+$)/i, '')
        .replace(/-scaled(?=\.[a-z0-9]+$)/i, '');
      const keptParams = new URLSearchParams();
      u.searchParams.forEach((v, k) => {
        if (!/^(w|width|h|height|resize|fit|quality|q|ssl|crop|auto|format)$/i.test(k)) {
          keptParams.set(k, v);
        }
      });
      const qs = keptParams.toString();
      return `${u.origin}${cleanPath}${qs ? `?${qs}` : ''}`.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  };

  const cleanColorLabel = (rawLabel: string): string => {
    const cleaned = decodeHtmlTagsWhitespace(decodeHtmlEntities(rawLabel))
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || cleaned.length > 40) return '';
    if (/^(image|photo|pic|thumb|thumbnail|view|zoom|prev|next|close|product)$/i.test(cleaned)) {
      return '';
    }
    return cleaned;
  };

  const imageByKey = new Map<string, ExtractedImageItem>();
  const addCandidateImage = (rawUrl: string, rawAlt = '') => {
    const resolved = resolveMaybeRelativeUrl(rawUrl, sourceUrl);
    if (!isValidProductImageUrl(resolved)) return;
    const key = getImageDedupeKey(resolved);
    const cleanedAlt = cleanColorLabel(rawAlt);
    const existing = imageByKey.get(key);

    if (!existing) {
      imageByKey.set(key, { url: resolved, alt: cleanedAlt });
    } else {
      const existingLooksThumb = /-\d{2,3}x\d{2,3}\.|\/s(?:72|120|150|200|320)(?:-c)?\//i.test(
        existing.url
      );
      const nextLooksThumb = /-\d{2,3}x\d{2,3}\.|\/s(?:72|120|150|200|320)(?:-c)?\//i.test(
        resolved
      );
      imageByKey.set(key, {
        url: existingLooksThumb && !nextLooksThumb ? resolved : existing.url,
        alt: existing.alt || cleanedAlt,
      });
    }
  };

  const pickHighestSrcset = (srcset: string): string => {
    let bestUrl = '';
    let bestWidth = -1;
    srcset.split(',').forEach((entry) => {
      const parts = entry.trim().split(/\s+/);
      if (!parts[0]) return;
      const width = parseInt(parts[1] || '0', 10) || 0;
      if (width >= bestWidth) {
        bestWidth = width;
        bestUrl = parts[0];
      }
    });
    return bestUrl;
  };

  let m: RegExpExecArray | null;
  const extractAttr = (tag: string, attrName: string): string => {
    const re = new RegExp(
      `(?:^|\\s)${attrName}=(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
      'i'
    );
    const hit = tag.match(re);
    return hit ? (hit[1] ?? hit[2] ?? hit[3] ?? '').trim() : '';
  };

  // 0. MobileDokan color gallery items (.aps-thumb-item with <img data-src> + <span class="aps-image-color">)
  const apsThumbRegex =
    /<div\b[^>]*class=(?:["'][^"']*\baps-thumb-item\b[^"']*["']|aps-thumb-item(?=[\s>]))[^>]*>([\s\S]*?)<\/div>/gi;
  while ((m = apsThumbRegex.exec(scopedHtmlForImages)) !== null) {
    const inner = m[1];
    const imgTag = inner.match(/<img\b[^>]*>/i)?.[0];
    if (!imgTag) continue;
    const picked =
      extractAttr(imgTag, 'data-src') ||
      extractAttr(imgTag, 'content') ||
      extractAttr(imgTag, 'src');
    const colorSpan =
      inner.match(
        /<span\b[^>]*class=(?:["'][^"']*\baps-image-color\b[^"']*["']|aps-image-color(?=[\s>]))[^>]*>([\s\S]*?)<\/span>/i
      )?.[1] || '';
    const alt = stripHtmlTags(colorSpan) || extractAttr(imgTag, 'alt');
    if (picked) addCandidateImage(picked, alt);
    if (imageByKey.size >= 8) break;
  }

  // 1. Linked gallery anchors or swatch containers with image URLs + color labels
  const anchorImgRegex =
    /<a\b([^>]*)href=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))([^>]*)>([\s\S]*?)<\/a>/gi;
  while ((m = anchorImgRegex.exec(scopedHtmlForImages)) !== null) {
    const attrs = `${m[1]} ${m[5]}`;
    const href = (m[2] ?? m[3] ?? m[4] ?? '').trim();
    const inner = m[6];
    if (!/<img\b/i.test(inner)) continue;
    const imgInAnchor = inner.match(/<img\b[^>]*>/i)?.[0];
    const innerImgAlt = imgInAnchor ? extractAttr(imgInAnchor, 'alt') : '';
    const innerText = stripHtmlTags(inner);
    const attrLabel =
      attrs.match(/data-color=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i)?.[1] ||
      attrs.match(/title=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i)?.[1] ||
      '';
    const label = innerText || attrLabel || innerImgAlt;

    if (/\.(webp|jpe?g|png|avif|gif)(\?|$)/i.test(href) || href.includes('googleusercontent.com')) {
      addCandidateImage(href, label);
    } else if (imgInAnchor) {
      const innerSrc =
        extractAttr(imgInAnchor, 'data-large_image') ||
        extractAttr(imgInAnchor, 'data-full') ||
        extractAttr(imgInAnchor, 'data-full-url') ||
        extractAttr(imgInAnchor, 'data-full-image') ||
        extractAttr(imgInAnchor, 'data-src') ||
        extractAttr(imgInAnchor, 'src');
      if (innerSrc) addCandidateImage(innerSrc, label);
    }
    if (imageByKey.size >= 8) break;
  }

  // 2. Color-swatch buttons/cards with data-image / data-img / onclick image URLs
  const swatchRegex =
    /<(button|div|li|span|figure)\b([^>]*(?:data-(?:image|img|large_image|full|zoom-image)|onclick)=["'][^"']+["'][^>]*)>([\s\S]*?)<\/\1>/gi;
  while ((m = swatchRegex.exec(scopedHtmlForImages)) !== null) {
    const attrs = m[2];
    const inner = m[3];
    const attrUrl =
      attrs.match(/data-(?:large_image|full(?:-url|-image)?|zoom-image|image|img)=["']([^"']+)["']/i)?.[1] ||
      attrs.match(/onclick=["'][^"']*?(https?:\/\/[^"'\s)]+\.(?:webp|jpe?g|png|avif|gif)(?:\?[^"'\s)]*)?)/i)?.[1] ||
      '';
    if (!attrUrl) continue;
    const innerImgAlt = inner.match(/<img\b[^>]*alt=["']([^"']*)["']/i)?.[1] || '';
    const attrLabel =
      attrs.match(/data-color=["']([^"']+)["']/i)?.[1] ||
      attrs.match(/title=["']([^"']+)["']/i)?.[1] ||
      '';
    const innerText = stripHtmlTags(inner);
    addCandidateImage(attrUrl, innerText || attrLabel || innerImgAlt);
    if (imageByKey.size >= 8) break;
  }

  // 3. Product <img> tags (with optional adjacent <figcaption> or alt/title, handles quoted & unquoted attrs)
  const figureRegex = /<figure\b[^>]*>([\s\S]*?)<\/figure>/gi;
  while ((m = figureRegex.exec(scopedHtmlForImages)) !== null) {
    const figHtml = m[1];
    const imgTag = figHtml.match(/<img\b[^>]*>/i)?.[0];
    if (!imgTag) continue;
    const cap = figHtml.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1] || '';
    const srcsetVal = extractAttr(imgTag, 'srcset');
    const picked =
      extractAttr(imgTag, 'data-large_image') ||
      extractAttr(imgTag, 'data-full') ||
      extractAttr(imgTag, 'data-full-url') ||
      extractAttr(imgTag, 'data-full-image') ||
      extractAttr(imgTag, 'data-zoom-image') ||
      extractAttr(imgTag, 'data-lazy-src') ||
      extractAttr(imgTag, 'data-original') ||
      extractAttr(imgTag, 'data-src') ||
      (srcsetVal ? pickHighestSrcset(srcsetVal) : '') ||
      extractAttr(imgTag, 'src');
    if (picked) addCandidateImage(picked, stripHtmlTags(cap) || extractAttr(imgTag, 'alt'));
    if (imageByKey.size >= 8) break;
  }

  const imgRegex = /<img\b[^>]*>/gi;
  while ((m = imgRegex.exec(scopedHtmlForImages)) !== null) {
    const tag = m[0];
    const srcsetVal = extractAttr(tag, 'srcset');
    const picked =
      extractAttr(tag, 'data-large_image') ||
      extractAttr(tag, 'data-full') ||
      extractAttr(tag, 'data-full-url') ||
      extractAttr(tag, 'data-full-image') ||
      extractAttr(tag, 'data-zoom-image') ||
      extractAttr(tag, 'data-lazy-src') ||
      extractAttr(tag, 'data-original') ||
      extractAttr(tag, 'data-src') ||
      (srcsetVal ? pickHighestSrcset(srcsetVal) : '') ||
      extractAttr(tag, 'src');
    const altVal =
      extractAttr(tag, 'data-color') ||
      extractAttr(tag, 'alt') ||
      extractAttr(tag, 'title');

    if (picked) {
      addCandidateImage(picked, altVal);
    }
    if (imageByKey.size >= 8) break;
  }

  // 4. Fallback to og:image if no body product images were found (or add if unique)
  const ogImgRegex =
    /<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/gi;
  while ((m = ogImgRegex.exec(html)) !== null) {
    addCandidateImage(m[1], '');
    if (imageByKey.size >= 8) break;
  }

  const imageItems = Array.from(imageByKey.values()).map((item, idx) => ({
    url: item.url,
    alt: item.alt || `${rawTitle || 'Smartphone'} View ${idx + 1}`,
  }));

  // Extract specification table rows (supports section headings preceding tables)
  const pairs: ExtractedSpecPair[] = [];
  const blockRegex =
    /<h([2-4])[^>]*>([\s\S]*?)<\/h\1>|<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let currentHeading = 'General';

  while ((m = blockRegex.exec(html)) !== null) {
    if (m[2]) {
      const headingText = stripHtmlTags(m[2]);
      if (headingText && headingText.length <= 40) {
        currentHeading = headingText;
      }
      continue;
    }

    if (m[3]) {
      const rowHtml = m[3];
      const cellMatches = Array.from(
        rowHtml.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)
      ).map((cell) => stripHtmlTags(cell[1]));

      if (cellMatches.length >= 2) {
        const label = cellMatches[0].replace(/:$/, '').trim();
        const value = cellMatches.slice(1).join(' · ').trim();
        if (label && value && label.length <= 50 && value.length <= 350) {
          pairs.push({ sectionHint: currentHeading, label, value });
        }
      }
    }
  }

  const priceVariants = extractPriceVariants(html, pairs);
  const { pros, cons } = extractProsAndCons(html);

  let { price, priceKind } = extractPriceFromPairsOrHtml(html, pairs);
  if (priceVariants.length > 0) {
    const firstOfficial = priceVariants.find(
      (v) => v.status.toLowerCase() === 'official'
    );
    const chosen = firstOfficial || priceVariants[0];
    const cleanChosenMoney = extractMoneyToken(chosen.price) || chosen.price;
    if (cleanChosenMoney) {
      price = cleanChosenMoney;
      priceKind = firstOfficial
        ? 'official'
        : chosen.status.toLowerCase() === 'unofficial'
          ? 'unofficial'
          : chosen.status.toLowerCase() === 'coming soon'
            ? 'coming-soon'
            : 'general';
    }
  }

  let resolvedVariantsMeta = variantsMeta;
  if (priceVariants.length > 0) {
    const uniqueStorageTokens = Array.from(
      new Set(
        priceVariants
          .map((v) => v.variant.replace(/\s*\([^)]*\)\s*/g, '').replace(/\s+/g, ' ').trim())
          .filter(Boolean)
      )
    ).slice(0, 4);
    const ramMatch = pairs.find((p) => /^ram$/i.test(p.label))?.value.match(/\d{1,2}\s?GB/i)?.[0];
    if (uniqueStorageTokens.length > 0) {
      resolvedVariantsMeta = ramMatch
        ? `${ramMatch} RAM · ${uniqueStorageTokens.join(' / ')}`
        : uniqueStorageTokens.join(' / ');
    }
  }

  // Status badge detection (Official price always wins over page mentions of unofficial/expected)
  let badge = 'OFFICIAL';
  if (priceKind === 'official') {
    badge = 'OFFICIAL';
  } else if (priceKind === 'coming-soon' || /কামিং সুন|coming\s*soon/i.test(heroText)) {
    badge = 'COMING SOON';
  } else if (priceKind === 'unofficial' || /expected|unofficial/i.test(heroText)) {
    badge = 'EXPECTED / UNOFFICIAL';
  } else if (priceKind === 'none') {
    badge = /rumor|upcoming/i.test(heroText) ? 'UPCOMING / RUMORED' : 'SPECIFICATIONS';
  }

  return {
    title: rawTitle || 'Smartphone',
    price,
    priceKind,
    priceVariants: priceVariants.length > 0 ? priceVariants : undefined,
    pros: pros.length > 0 ? pros : undefined,
    cons: cons.length > 0 ? cons : undefined,
    badge,
    variantsMeta: resolvedVariantsMeta,
    images: imageItems.map((i) => i.url),
    imageItems,
    pairs,
    plainTextSummary: textBody.slice(0, 12000),
  };
}

const PHRASE_REWRITES: Array<[RegExp, string]> = [
  [
    /Suitable for light\s*(&|and)\s*casual games/gi,
    'Handles daily apps and light casual gaming reliably',
  ],
  [
    /Suitable for casual\s*(&|and)\s*everyday gaming/gi,
    'Tuned for smooth everyday tasks and casual mobile titles',
  ],
  [
    /Drop resistant up to ([\d.]+\s*m)/gi,
    'Reinforced frame built to withstand drops up to $1',
  ],
  [
    /IP64 dust tight\s*(&|and)\s*splash resistant/gi,
    'IP64-rated sealed chassis against dust ingress and water splashes',
  ],
  [
    /IP64 dust and water resistant/gi,
    'IP64-certified protection against dust and everyday splashes',
  ],
  [
    /Expected in Bangladesh/gi,
    'Estimated Bangladesh Market Price',
  ],
  [
    /Not Specified/gi,
    'Unlisted by manufacturer',
  ],
  [
    /Not Supported/gi,
    'Not available on this variant',
  ],
  [
    /Standard Budget Sensors/gi,
    'Essential proximity, accelerometer & ambient sensors',
  ],
  [
    /Standard Glass/gi,
    'Tempered standard display glass',
  ],
  [
    /Non-removable Li-Po/gi,
    'Sealed Lithium-Polymer cell',
  ],
  [
    /Editorial estimate based on hardware specifications/gi,
    'Independent hardware evaluation relative to competing devices',
  ],
];

export function rephraseForOriginality(
  value: string,
  mode: RewriteMode = 'balanced'
): string {
  let result = value.trim();
  if (!result) return result;

  for (const [pattern, replacement] of PHRASE_REWRITES) {
    result = result.replace(pattern, replacement);
  }

  if (mode === 'distinct') {
    result = result
      .replace(/\bAvailable\b/g, 'In Market')
      .replace(/\bYes, with\b/gi, 'Included with')
      .replace(/\bYes\b/g, 'Supported')
      .replace(/\bNo\b/g, 'Not included');
  }

  return result;
}

const STANDARD_SECTION_ORDER: Array<{ id: string; title: string; keywords: RegExp }> = [
  { id: 'pr-general', title: 'General', keywords: /general|overview|basic/i },
  { id: 'pr-launch', title: 'Launch', keywords: /launch|release|announce|status/i },
  { id: 'pr-network', title: 'Network', keywords: /network|cellular|bands|5g|4g|3g|2g/i },
  { id: 'pr-body', title: 'Body', keywords: /body|build|design|dimension|weight|sim/i },
  { id: 'pr-display', title: 'Display', keywords: /display|screen|panel|refresh/i },
  { id: 'pr-platform', title: 'Platform', keywords: /platform|hardware|chipset|cpu|gpu|os/i },
  { id: 'pr-performance', title: 'Performance', keywords: /performance|benchmark|gaming/i },
  { id: 'pr-memory', title: 'Memory', keywords: /memory|storage|ram|card slot/i },
  { id: 'pr-camera', title: 'Camera', keywords: /camera|selfie|video|rear|front/i },
  { id: 'pr-sound', title: 'Sound', keywords: /sound|audio|speaker|jack/i },
  { id: 'pr-connectivity', title: 'Connectivity', keywords: /connectivity|comms|wlan|wifi|bluetooth|usb|nfc|gps/i },
  { id: 'pr-features', title: 'Features', keywords: /feature|sensor|fingerprint/i },
  { id: 'pr-battery', title: 'Battery', keywords: /battery|charging|power/i },
  { id: 'pr-more', title: 'More', keywords: /more|misc|color|price/i },
];

function classifySection(sectionHint: string, label: string): string {
  for (const sec of STANDARD_SECTION_ORDER) {
    if (sec.keywords.test(sectionHint)) return sec.id;
  }
  if (/brand|model|device/i.test(label)) return 'pr-general';
  if (/announced|status|release/i.test(label)) return 'pr-launch';
  if (/technology|band|speed|5g|4g|3g|2g/i.test(label)) return 'pr-network';
  if (/dimension|weight|sim|protection|build/i.test(label)) return 'pr-body';
  if (/size|resolution|refresh|display|ppi|type/i.test(label)) return 'pr-display';
  if (/os|chipset|cpu|gpu/i.test(label)) return 'pr-platform';
  if (/benchmark|gaming|antutu|score/i.test(label)) return 'pr-performance';
  if (/ram|storage|internal|card slot/i.test(label)) return 'pr-memory';
  if (/camera|selfie|video|flash/i.test(label)) return 'pr-camera';
  if (/speaker|jack|audio/i.test(label)) return 'pr-sound';
  if (/wlan|wi-fi|bluetooth|gps|nfc|usb|radio|infrared/i.test(label)) return 'pr-connectivity';
  if (/sensor|fingerprint/i.test(label)) return 'pr-features';
  if (/battery|capacity|charging/i.test(label)) return 'pr-battery';
  return 'pr-more';
}

function findPairValue(pairs: ExtractedSpecPair[], regex: RegExp): string {
  const hit = pairs.find((p) => regex.test(p.label));
  return hit ? hit.value : '';
}

function estimateScoresFromSpecs(pairs: ExtractedSpecPair[]): PhoneScores {
  const allText = pairs.map((p) => `${p.label} ${p.value}`).join(' ');
  const displayHz = Number(allText.match(/(\d{2,3})\s*Hz/i)?.[1] ?? 60);
  const isAmoled = /amoled|oled/i.test(allText);
  const mainMp = Number(allText.match(/(\d{2,3})\s*MP/i)?.[1] ?? 13);
  const batteryMah = Number(allText.match(/(\d{4})\s*mAh/i)?.[1] ?? 5000);
  const chargingW = Number(allText.match(/(\d{2,3})\s*W/i)?.[1] ?? 15);
  const has5g = /5g\s*(?:bands?|supported|yes)/i.test(allText) && !/5g[^\n]*not/i.test(allText);

  return {
    design: /ip6[4578]|glass/i.test(allText) ? 8 : 7,
    display: isAmoled ? (displayHz >= 120 ? 9 : 8) : displayHz >= 120 ? 7 : 6,
    performance: /snapdragon\s*[78]|dimensity\s*[789]/i.test(allText) ? 8 : 5,
    camera: mainMp >= 50 ? 6 : mainMp >= 32 ? 5 : 4,
    connectivity: has5g ? 9 : /nfc|dual-band/i.test(allText) ? 7 : 6,
    features: /fingerprint/i.test(allText) ? 7 : 6,
    battery: batteryMah >= 5000 ? (chargingW >= 33 ? 9 : 8) : 7,
    usability: 7,
  };
}

export function buildPhoneReviewFromParsedPage(
  extracted: ExtractedPageData,
  sourceUrl: string,
  mode: RewriteMode = 'balanced'
): PhoneReviewData {
  const buckets = new Map<string, Array<{ id: string; label: string; value: string }>>();
  STANDARD_SECTION_ORDER.forEach((sec) => buckets.set(sec.id, []));

  extracted.pairs.forEach((pair, idx) => {
    if (
      /^(?:price|market price|official price|unofficial price|expected price|price in bangladesh)$/i.test(
        pair.label.trim()
      ) &&
      isUnavailablePriceText(pair.value)
    ) {
      return;
    }
    const targetId = classifySection(pair.sectionHint, pair.label);
    const list = buckets.get(targetId) ?? [];
    list.push({
      id: `${targetId}-${idx + 1}`,
      label: pair.label,
      value: rephraseForOriginality(pair.value, mode),
    });
    buckets.set(targetId, list);
  });

  const brandGuess =
    findPairValue(extracted.pairs, /^brand$/i) ||
    extracted.title.split(/\s+/)[0] ||
    'Smartphone';

  // Ensure General & More have baseline rows
  const generalRows = buckets.get('pr-general') ?? [];
  if (generalRows.length === 0) {
    generalRows.push(
      { id: 'g-1', label: 'Brand', value: brandGuess },
      { id: 'g-2', label: 'Model', value: extracted.title },
      { id: 'g-3', label: 'Category', value: 'Smartphone' }
    );
  }

  const moreRows = buckets.get('pr-more') ?? [];
  if (extracted.price && !moreRows.some((r) => /price/i.test(r.label))) {
    const isNumericPrice = /[৳$\d০-৯]/.test(extracted.price);
    moreRows.push({
      id: 'm-price',
      label: extracted.priceKind === 'official' ? 'Official Price' : 'Market Price',
      value:
        extracted.priceKind === 'official'
          ? `${extracted.price} (Official)`
          : isNumericPrice
            ? rephraseForOriginality(`${extracted.price} (Estimated Bangladesh Market Price)`, mode)
            : extracted.price,
    });
  }

  const sections: SpecSection[] = STANDARD_SECTION_ORDER.map((sec) => ({
    id: sec.id,
    title: sec.title,
    rows: buckets.get(sec.id) ?? [],
  })).filter((sec) => sec.rows.length > 0);

  const scores = estimateScoresFromSpecs(extracted.pairs);
  const overall = calculateOverallScore(scores);

  const releaseDate =
    findPairValue(extracted.pairs, /announced|release/i) || 'November 2026';
  const os = findPairValue(extracted.pairs, /^os$|operating system/i) || 'Android';
  const displaySize = findPairValue(extracted.pairs, /^size$/i);
  const displayType = findPairValue(extracted.pairs, /^type$/i);
  const refresh = findPairValue(extracted.pairs, /refresh/i);
  const displayQuick =
    [displaySize.split(',')[0], displayType.split(',')[0], refresh]
      .filter(Boolean)
      .join(' · ') || 'Full-View Display';
  const mainCamera =
    findPairValue(extracted.pairs, /main camera|primary|rear/i).split(',')[0] ||
    'AI Camera';
  const ram = findPairValue(extracted.pairs, /^ram$/i) || extracted.variantsMeta;
  const batteryCap = findPairValue(extracted.pairs, /capacity/i) || '5000 mAh';
  const charging = findPairValue(extracted.pairs, /charging/i);
  const batteryQuick = charging
    ? `${batteryCap} · ${charging.split(',')[0]}`
    : batteryCap;

  const sourceImageItems =
    extracted.imageItems && extracted.imageItems.length > 0
      ? extracted.imageItems
      : extracted.images.map((url, idx) => ({
          url,
          alt: `${extracted.title} View ${idx + 1}`,
        }));

  const images: PhoneImage[] = sourceImageItems.map((item, idx) => ({
    id: `imported-img-${idx + 1}`,
    url: item.url,
    alt: item.alt || `${extracted.title} View ${idx + 1}`,
  }));

  const hostname = (() => {
    try {
      return new URL(sourceUrl).hostname.replace(/^www\./, '');
    } catch {
      return 'source';
    }
  })();

  const formattedDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const rephrasedPros = (extracted.pros || []).map((item) =>
    rephraseForOriginality(item, mode)
  );
  const rephrasedCons = (extracted.cons || []).map((item) =>
    rephraseForOriginality(item, mode)
  );

  const basePhone: PhoneReviewData = {
    id: `imported-${Date.now()}`,
    name: extracted.title,
    brand: brandGuess,
    badge:
      mode === 'distinct' && extracted.badge === 'EXPECTED / UNOFFICIAL'
        ? 'UNOFFICIAL / ESTIMATED'
        : extracted.badge,
    variantsMeta: extracted.variantsMeta,
    price: extracted.price,
    ...(extracted.priceVariants && extracted.priceVariants.length > 0
      ? { priceVariants: extracted.priceVariants }
      : {}),
    ...(rephrasedPros.length > 0 ? { pros: rephrasedPros } : {}),
    ...(rephrasedCons.length > 0 ? { cons: rephrasedCons } : {}),
    updatedDate: formattedDate,
    ctaLabel: mode === 'distinct' ? 'Check Latest Price' : 'View Prices',
    images,
    quick: {
      releaseDate,
      os,
      display: displayQuick,
      mainCamera,
      ram,
      battery: batteryQuick,
    },
    scores,
    scoreNote: `Independent assessment (${overall.toFixed(1)}/10) synthesized from verified hardware specs (${hostname} reference, original wording).`,
    sections,
  };

  const seo = buildPhoneSeoMetadata(basePhone);
  return {
    ...basePhone,
    scoreNote: buildKeywordRichScoreNote(basePhone.scoreNote, seo.focusKeyword, overall),
    seo,
  };
}

export function extractJsonFromModelText<T = unknown>(rawText: string): T | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}
