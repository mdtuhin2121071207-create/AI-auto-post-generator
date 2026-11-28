import type {
  PhoneReviewData,
  PhoneScores,
  PhoneSeoMetadata,
  SeoAuditCheck,
  SeoAuditResult,
} from '../types/phone.ts';

function computeAvgScore(scores: PhoneScores): number {
  const vals = [
    scores.design,
    scores.display,
    scores.performance,
    scores.camera,
    scores.connectivity,
    scores.features,
    scores.battery,
    scores.usability,
  ].map((n) => {
    const num = Number(n);
    if (Number.isNaN(num)) return 0;
    return Math.min(10, Math.max(0, num));
  });
  const total = vals.reduce((acc, n) => acc + n, 0);
  return Math.round((total / vals.length) * 10) / 10;
}

function getSpecValue(phone: PhoneReviewData, regex: RegExp): string {
  for (const sec of phone.sections) {
    for (const row of sec.rows) {
      if (regex.test(row.label)) {
        return row.value.trim();
      }
    }
  }
  return '';
}

function clampMetaDescription(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 160) return cleaned;
  const sliced = cleaned.slice(0, 157);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 110 ? sliced.slice(0, lastSpace) : sliced).replace(/[.,;:\s]+$/, '')}...`;
}

export function buildPhoneSeoMetadata(
  phone: Pick<
    PhoneReviewData,
    'name' | 'brand' | 'badge' | 'variantsMeta' | 'price' | 'quick' | 'scores' | 'sections'
  >
): PhoneSeoMetadata {
  const cleanName = (phone.name || 'Smartphone').trim();
  const cleanBrand = (phone.brand || cleanName.split(/\s+/)[0] || 'Smartphone').trim();
  const cleanPrice = (phone.price || '').trim();
  const isComingSoon = /কামিং সুন|শীঘ্রই আসছে|coming\s*soon|tba|not announced/i.test(
    cleanPrice
  );
  const hasPrice = cleanPrice.length > 0;

  const focusKeyword = hasPrice
    ? `${cleanName} Price in Bangladesh`
    : `${cleanName} Full Specifications`;

  const secondaryKeywords = Array.from(
    new Set(
      [
        focusKeyword,
        `${cleanName} Full Specifications`,
        `${cleanName} Review`,
        hasPrice ? `${cleanName} Price` : `${cleanName} Specs`,
        `${cleanName} Camera`,
        `${cleanName} Battery`,
        `${cleanBrand} Mobile Price in Bangladesh`,
      ].filter(Boolean)
    )
  ).slice(0, 6);

  const chipset =
    getSpecValue(phone as PhoneReviewData, /^chipset$/i) ||
    getSpecValue(phone as PhoneReviewData, /^processor$/i) ||
    'efficient octa-core hardware';
  const displaySpec = phone.quick.display || 'crisp full-view display';
  const cameraSpec = phone.quick.mainCamera || 'high-resolution main camera';
  const batterySpec = phone.quick.battery || 'long-lasting battery';
  const ramSpec = phone.quick.ram || phone.variantsMeta || 'ample RAM';
  const osSpec = phone.quick.os || 'modern Android';
  const overall = computeAvgScore(phone.scores).toFixed(1);

  const priceLeadSentence = hasPrice
    ? isComingSoon
      ? `${focusKeyword} is currently listed as ${cleanPrice} (${phone.badge}), featuring ${phone.variantsMeta}.`
      : `${focusKeyword} stands at ${cleanPrice} (${phone.badge}) for the ${phone.variantsMeta} variant.`
    : `${focusKeyword} covers complete verified hardware details, design highlights, and the ${phone.variantsMeta} configuration.`;

  const seoIntro = `${priceLeadSentence} Powered by ${chipset} on ${osSpec}, this device pairs a ${displaySpec} screen with a ${cameraSpec} setup and a ${batterySpec} battery—earning an independent ${overall}/10 rating in our ${focusKeyword} review.`;

  const metaDescription = clampMetaDescription(
    hasPrice
      ? isComingSoon
        ? `${focusKeyword} (${cleanPrice}): Explore full specs, ${displaySpec} screen, ${cameraSpec} camera, ${ramSpec} RAM, and ${batterySpec} battery review.`
        : `${focusKeyword} is ${cleanPrice}. Check full specs, ${displaySpec} display, ${cameraSpec} camera, ${ramSpec} RAM & ${batterySpec} battery review.`
      : `${focusKeyword}: Explore ${displaySpec} display, ${cameraSpec} camera, ${chipset}, ${ramSpec} RAM, and ${batterySpec} battery benchmark details.`
  );

  const faqItems: Array<{ question: string; answer: string }> = [
    hasPrice
      ? {
          question: `What is the ${focusKeyword}?`,
          answer: isComingSoon
            ? `The ${focusKeyword} status is currently ${cleanPrice} for the ${phone.variantsMeta} edition.`
            : `The ${focusKeyword} is ${cleanPrice} (${phone.badge}) for the ${phone.variantsMeta} configuration.`,
        }
      : {
          question: `What are the main highlights in ${focusKeyword}?`,
          answer: `${cleanName} combines a ${displaySpec} panel, ${chipset}, ${ramSpec} memory, and a ${batterySpec} battery.`,
        },
    {
      question: `How good are the display, camera, and performance of ${cleanName}?`,
      answer: `In our ${focusKeyword} breakdown, it pairs ${displaySpec} visuals and ${chipset} performance with a ${cameraSpec} camera system, scoring ${overall} out of 10 overall.`,
    },
    {
      question: `What is the battery capacity and charging speed on ${cleanName}?`,
      answer: `${cleanName} packs ${batterySpec} alongside ${osSpec}, delivering dependable daily endurance for streaming, calls, and everyday multitasking.`,
    },
  ];

  return {
    focusKeyword,
    secondaryKeywords,
    metaDescription,
    seoIntro,
    faqItems,
  };
}

export function ensurePhoneSeoMetadata(phone: PhoneReviewData): PhoneSeoMetadata {
  const generated = buildPhoneSeoMetadata(phone);
  if (!phone.seo) {
    return generated;
  }

  const focusKeyword = phone.seo.focusKeyword?.trim() || generated.focusKeyword;
  const secondaryKeywords =
    Array.isArray(phone.seo.secondaryKeywords) && phone.seo.secondaryKeywords.length > 0
      ? phone.seo.secondaryKeywords.filter((k) => k.trim().length > 0)
      : generated.secondaryKeywords;
  const metaDescription = clampMetaDescription(
    phone.seo.metaDescription?.trim() || generated.metaDescription
  );
  const seoIntro = phone.seo.seoIntro?.trim() || generated.seoIntro;
  const faqItems =
    Array.isArray(phone.seo.faqItems) && phone.seo.faqItems.length > 0
      ? phone.seo.faqItems
      : generated.faqItems;

  return {
    focusKeyword,
    secondaryKeywords,
    metaDescription,
    seoIntro,
    faqItems,
  };
}

export interface BloggerPublishKit {
  postTitle: string;
  permalinkSlug: string;
  primaryLink: string;
  permanentLink: string;
  searchDescription: string;
  labels: string[];
}

function resolveBloggerYearMonth(updatedDate: string): { year: string; month: string } {
  const parsed = new Date(updatedDate);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 2000) {
    return {
      year: String(parsed.getFullYear()),
      month: String(parsed.getMonth() + 1).padStart(2, '0'),
    };
  }
  const now = new Date();
  return {
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1).padStart(2, '0'),
  };
}

function normalizeBlogOrigin(rawDomain?: string): string {
  const trimmed = (rawDomain || '').trim();
  if (!trimmed) return 'https://yourblog.blogspot.com';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return 'https://yourblog.blogspot.com';
  }
}

export function buildBloggerPublishKit(
  phone: PhoneReviewData,
  blogDomain?: string
): BloggerPublishKit {
  const seo = ensurePhoneSeoMetadata(phone);
  const cleanBrand = (phone.brand || phone.name.split(/\s+/)[0] || 'Mobile').trim();
  const cleanPrice = (phone.price || '').trim();
  const hasPrice = cleanPrice.length > 0;

  const baseTitle = hasPrice
    ? `${seo.focusKeyword} (${cleanPrice})`
    : `${seo.focusKeyword} & Review`;
  const postTitle =
    baseTitle.length <= 68
      ? `${baseTitle} – Specs`.slice(0, 68).trim()
      : `${seo.focusKeyword} & Full Specs`.slice(0, 68).trim();

  const permalinkSlug =
    seo.focusKeyword
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'smartphone-full-specifications';

  const { year, month } = resolveBloggerYearMonth(phone.updatedDate);
  const origin = normalizeBlogOrigin(blogDomain);
  const primaryLink = `${origin}/${permalinkSlug}`;
  const permanentLink = `${origin}/${year}/${month}/${permalinkSlug}.html`;

  const labels = Array.from(
    new Set(
      [
        cleanBrand,
        `${cleanBrand} Mobile`,
        'Smartphones',
        hasPrice ? 'Price in Bangladesh' : 'Full Specifications',
      ].filter((tag) => tag.length > 0)
    )
  );

  return {
    postTitle,
    permalinkSlug,
    primaryLink,
    permanentLink,
    searchDescription: seo.metaDescription,
    labels,
  };
}

export function buildKeywordRichScoreNote(
  rawNote: string,
  focusKeyword: string,
  overallScore: number
): string {
  const formatted = overallScore.toFixed(1);
  const trimmed = rawNote.trim();
  if (!trimmed) {
    return `${focusKeyword} editorial score (${formatted}/10) is evaluated independently across display, chipset, camera, battery, and everyday usability.`;
  }
  const hasKeyword = trimmed.toLowerCase().includes(focusKeyword.toLowerCase());
  const syncedScore = /\(\s*\d+(?:\.\d+)?\s*\/\s*10\s*\)/.test(trimmed)
    ? trimmed.replace(/\(\s*\d+(?:\.\d+)?\s*\/\s*10\s*\)/g, `(${formatted}/10)`)
    : `${trimmed} (${formatted}/10)`;

  if (hasKeyword) {
    return syncedScore;
  }
  return `${focusKeyword}: ${syncedScore}`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function countKeywordOccurrences(text: string, keyword: string): number {
  const cleanKw = keyword.trim();
  if (!cleanKw) return 0;
  const plain = text
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
  const matches = plain.match(new RegExp(escapeRegExp(cleanKw), 'gi'));
  return matches ? matches.length : 0;
}

export function evaluatePostSeoScore(
  phone: PhoneReviewData,
  generatedHtml: string
): SeoAuditResult {
  const seo = ensurePhoneSeoMetadata(phone);
  const kwLower = seo.focusKeyword.toLowerCase();
  const modelLower = (phone.name || '').trim().toLowerCase();
  const keywordCount = countKeywordOccurrences(generatedHtml, seo.focusKeyword);

  const hasHeadingKeyword =
    new RegExp(`<h[23][^>]*>[^<]*${escapeRegExp(kwLower)}`, 'i').test(generatedHtml) ||
    new RegExp(`<h[23][^>]*>[^<]*${escapeRegExp(modelLower)}`, 'i').test(generatedHtml);

  const firstParagraphMatch = generatedHtml.match(/<p\b[^>]*class=["'][^"']*pr-seo-intro[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
  const hasIntroKeyword = Boolean(
    firstParagraphMatch &&
      firstParagraphMatch[1].toLowerCase().includes(kwLower)
  );

  const imgTags = Array.from(generatedHtml.matchAll(/<img\b[^>]*>/gi)).map((m) => m[0]);
  const allImgsHaveKeywordAlt =
    imgTags.length === 0 ||
    imgTags.every((tag) => {
      const altMatch = tag.match(/alt=["']([^"']*)["']/i);
      const altVal = (altMatch?.[1] || '').toLowerCase();
      return Boolean(altVal && (altVal.includes(modelLower) || altVal.includes(kwLower)));
    });

  const hasStructuredMicrodata =
    generatedHtml.includes('itemtype="https://schema.org/Product"') &&
    generatedHtml.includes('itemtype="https://schema.org/Brand"') &&
    generatedHtml.includes('itemprop="aggregateRating"') &&
    generatedHtml.includes('itemtype="https://schema.org/FAQPage"');

  const hasValidMetaDesc =
    seo.metaDescription.length >= 100 && seo.metaDescription.length <= 165;

  const hasNoScripts = !/<script\b/i.test(generatedHtml);
  const hasFastImgLoading =
    imgTags.length === 0 ||
    (imgTags[0].includes('decoding="async"') &&
      (imgTags[0].includes('fetchpriority="high"') || imgTags[0].includes('loading="eager"')));
  const isCompactHtml = generatedHtml.length > 500 && generatedHtml.length < 95_000;
  const hasExplicitImgBoxSizing =
    imgTags.length === 0 || imgTags.every((t) => /\bwidth=["']\d+["']/i.test(t) && /\bheight=["']\d+["']/i.test(t));

  const hasSafeAnchors = !/<a\b[^>]*href=["']\s*javascript:/i.test(generatedHtml);
  const hasAriaAccessibility =
    generatedHtml.includes('aria-label=') &&
    generatedHtml.includes('<nav class="pr-nav"');

  const checks: SeoAuditCheck[] = [
    {
      id: 'seo-heading',
      category: 'seo',
      label: 'Focus keyword in post headings (H2/H3)',
      labelBn: 'শিরোনামে (H2/H3) ফোকাস কিওয়ার্ড যুক্ত',
      passed: hasHeadingKeyword,
    },
    {
      id: 'seo-intro',
      category: 'seo',
      label: 'Focus keyword in opening summary paragraph',
      labelBn: 'শুরুর প্যারাগ্রাফে ফোকাস কিওয়ার্ড উপস্থিত',
      passed: hasIntroKeyword,
    },
    {
      id: 'seo-density',
      category: 'seo',
      label: `Natural focus keyword usage (${keywordCount}x across sections & FAQ)`,
      labelBn: `সুষম কিওয়ার্ড ঘনত্ব (মোট ${keywordCount} বার ব্যবহৃত)`,
      passed: keywordCount >= 4,
    },
    {
      id: 'seo-images-alt',
      category: 'seo',
      label: 'Descriptive keyword alt text on all images',
      labelBn: 'সব ছবিতে কিওয়ার্ডসহ Alt টেক্সট যুক্ত',
      passed: allImgsHaveKeywordAlt,
    },
    {
      id: 'seo-schema',
      category: 'seo',
      label: 'Schema.org Product & Rating microdata + meta description',
      labelBn: 'Schema.org Product/Rating ডাটা ও মেটা ডেসক্রিপশন',
      passed: hasStructuredMicrodata && hasValidMetaDesc,
    },
    {
      id: 'perf-noscript',
      category: 'performance',
      label: 'Zero JavaScript overhead (pure CSS slider & lightbox)',
      labelBn: 'স্ক্রিপ্টমুক্ত (Zero-JS) দ্রুতগতির স্লাইডার ও লাইটবক্স',
      passed: hasNoScripts,
    },
    {
      id: 'perf-img-hints',
      category: 'performance',
      label: 'Priority eager hero + async/lazy media loading',
      labelBn: 'হাই-প্রায়োরিটি ছবি ও এসিঙ্ক/লেজি লোডিং',
      passed: hasFastImgLoading && hasExplicitImgBoxSizing,
    },
    {
      id: 'perf-size',
      category: 'performance',
      label: 'Lightweight inline HTML payload (< 95 KB)',
      labelBn: 'হালকা ও অপ্টিমাইজড HTML সাইজ',
      passed: isCompactHtml,
    },
    {
      id: 'bp-aria',
      category: 'best-practices',
      label: 'Semantic HTML5 landmarks & ARIA accessibility labels',
      labelBn: 'সিমান্টিক HTML5 ও অ্যাক্সেসিবিলিটি লেবেল',
      passed: hasAriaAccessibility,
    },
    {
      id: 'bp-safe-links',
      category: 'best-practices',
      label: 'Blogger-safe clean links & zero Compose conflicts',
      labelBn: 'নিরাপদ লিংক ও ব্লগার-কম্প্যাটিবল মার্কআপ',
      passed: hasSafeAnchors && hasNoScripts,
    },
  ];

  const calcPct = (cat: SeoAuditCheck['category']) => {
    const group = checks.filter((c) => c.category === cat);
    if (group.length === 0) return 100;
    const passedCount = group.filter((c) => c.passed).length;
    return Math.round((passedCount / group.length) * 100);
  };

  return {
    seoScore: calcPct('seo'),
    performanceScore: calcPct('performance'),
    bestPracticesScore: calcPct('best-practices'),
    keywordCount,
    focusKeyword: seo.focusKeyword,
    checks,
  };
}
