import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { PhoneReviewData } from '../types/phone.ts';
import { calculateOverallScore } from '../utils/bloggerHtml.ts';
import {
  buildPhoneReviewFromParsedPage,
  extractJsonFromModelText,
  extractStructuredPageData,
  normalizeDigitsForComparison,
  type RewriteMode,
  validateExternalHttpUrl,
} from '../utils/urlImporter.ts';
import {
  buildKeywordRichScoreNote,
  buildPhoneSeoMetadata,
  ensurePhoneSeoMetadata,
} from '../utils/seoOptimizer.ts';

export interface ImportRequestPayload {
  url?: unknown;
  htmlContent?: unknown;
  rewriteMode?: unknown;
  preferredModel?: unknown;
}

export interface ServiceResponse {
  status: number;
  body: Record<string, unknown>;
}

const MAX_HTML_CHARS = 350_000;
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function redactSecrets(input: string): string {
  let out = input;
  const secrets = [
    process.env.GEMINI_API_KEY?.trim(),
    process.env.APP_ACCESS_CODE?.trim(),
  ].filter((s): s is string => Boolean(s && s.length >= 4));

  for (const secret of secrets) {
    out = out.split(secret).join('[REDACTED]');
  }
  return out.replace(/\bAIza[0-9A-Za-z_-]{15,}\b/g, '[REDACTED_KEY]');
}

export function checkRateLimit(
  bucket: string,
  clientKey: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  if (rateLimitStore.size > 1000) {
    for (const [k, entry] of rateLimitStore.entries()) {
      if (entry.resetAt <= now) {
        rateLimitStore.delete(k);
      }
    }
  }

  const key = `${bucket}:${clientKey || 'unknown'}`;
  const current = rateLimitStore.get(key);
  if (!current || current.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (current.count >= maxRequests) {
    return false;
  }

  current.count += 1;
  return true;
}

export function resetRateLimitsForTest(): void {
  rateLimitStore.clear();
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function getAiTimeoutMs(requestStartedAt: number, now = Date.now()): number {
  const isServerless = Boolean(
    process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  if (isServerless) {
    const elapsed = Math.max(0, now - requestStartedAt);
    return Math.max(4500, 8800 - elapsed);
  }
  return 15000;
}

function hashSecret(val: string): Buffer {
  return crypto.createHash('sha256').update(val, 'utf8').digest();
}

export function isAccessProtectionEnabled(): boolean {
  return Boolean(process.env.APP_ACCESS_CODE?.trim());
}

export function isAuthorizedAccessCode(providedCode?: string | null): boolean {
  const expected = process.env.APP_ACCESS_CODE?.trim();
  if (!expected) {
    return true;
  }
  const candidate = (providedCode ?? '').trim();
  if (!candidate) {
    return false;
  }
  return crypto.timingSafeEqual(hashSecret(candidate), hashSecret(expected));
}

let cachedFirebaseApiKey: string | null | undefined;

function getFirebaseWebApiKey(): string | null {
  if (cachedFirebaseApiKey !== undefined) return cachedFirebaseApiKey;
  const fromEnv = process.env.FIREBASE_WEB_API_KEY?.trim();
  if (fromEnv) {
    cachedFirebaseApiKey = fromEnv;
    return cachedFirebaseApiKey;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: unknown };
    cachedFirebaseApiKey =
      typeof parsed.apiKey === 'string' && parsed.apiKey.trim() ? parsed.apiKey.trim() : null;
  } catch {
    cachedFirebaseApiKey = null;
  }
  return cachedFirebaseApiKey;
}

export async function verifyFirebaseIdToken(authorizationHeader?: string | null): Promise<boolean> {
  if (!authorizationHeader) return false;
  const match = authorizationHeader.trim().match(/^Bearer\s+([A-Za-z0-9._-]{40,4096})$/i);
  if (!match) return false;
  const idToken = match[1];
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return false;

  try {
    const res = await withTimeout(
      fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      ),
      4000,
      'Firebase token verification'
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { users?: Array<{ localId?: string }> };
    return Boolean(Array.isArray(data.users) && data.users[0]?.localId);
  } catch {
    return false;
  }
}

export function checkAccessStatus(providedCode?: string | null): {
  protected: boolean;
  authorized: boolean;
  geminiConfigured: boolean;
} {
  return {
    protected: isAccessProtectionEnabled(),
    authorized: isAuthorizedAccessCode(providedCode),
    geminiConfigured: Boolean(getGeminiApiKey()),
  };
}

export function verifyAccessAttempt(
  providedCode?: string | null,
  clientIp = 'unknown'
): ServiceResponse {
  const protectedMode = isAccessProtectionEnabled();
  if (!protectedMode) {
    return {
      status: 200,
      body: {
        protected: false,
        authorized: true,
        geminiConfigured: Boolean(getGeminiApiKey()),
      },
    };
  }

  if (!checkRateLimit('auth', clientIp, 12, 10 * 60 * 1000)) {
    return {
      status: 429,
      body: {
        protected: true,
        authorized: false,
        error: 'Too many passcode attempts. Please wait a few minutes and try again.',
      },
    };
  }

  const authorized = isAuthorizedAccessCode(providedCode);
  return {
    status: authorized ? 200 : 401,
    body: {
      protected: true,
      authorized,
      geminiConfigured: Boolean(getGeminiApiKey()),
    },
  };
}

function getGeminiApiKey(): string | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return apiKey;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const PHONE_REVIEW_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    brand: { type: Type.STRING },
    badge: { type: Type.STRING },
    variantsMeta: { type: Type.STRING },
    price: { type: Type.STRING },
    priceVariants: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          variant: { type: Type.STRING },
          price: { type: Type.STRING },
          originalPrice: { type: Type.STRING },
          discountBadge: { type: Type.STRING },
          status: { type: Type.STRING },
        },
      },
    },
    pros: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    cons: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    updatedDate: { type: Type.STRING },
    ctaLabel: { type: Type.STRING },
    quick: {
      type: Type.OBJECT,
      properties: {
        releaseDate: { type: Type.STRING },
        os: { type: Type.STRING },
        display: { type: Type.STRING },
        mainCamera: { type: Type.STRING },
        ram: { type: Type.STRING },
        battery: { type: Type.STRING },
      },
    },
    scores: {
      type: Type.OBJECT,
      properties: {
        design: { type: Type.INTEGER },
        display: { type: Type.INTEGER },
        performance: { type: Type.INTEGER },
        camera: { type: Type.INTEGER },
        connectivity: { type: Type.INTEGER },
        features: { type: Type.INTEGER },
        battery: { type: Type.INTEGER },
        usability: { type: Type.INTEGER },
      },
    },
    scoreNote: { type: Type.STRING },
    seo: {
      type: Type.OBJECT,
      properties: {
        focusKeyword: { type: Type.STRING },
        secondaryKeywords: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        metaDescription: { type: Type.STRING },
        seoIntro: { type: Type.STRING },
      },
    },
    originalityNotes: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    sections: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                value: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  },
};

export function mergeAiPhoneData(
  aiData: Record<string, unknown>,
  fallback: PhoneReviewData,
  options?: {
    lockedOfficialPrice?: string;
    extractedPrice?: string;
    sourceText?: string;
  }
): { phone: PhoneReviewData; originalityNotes: string[] } {
  const safeStr = (val: unknown, fb: string) =>
    typeof val === 'string' && val.trim() ? val.trim() : fb;

  const clampScore = (val: unknown, fb: number) => {
    const n = Number(val);
    if (Number.isNaN(n)) return fb;
    return Math.min(10, Math.max(1, Math.round(n)));
  };

  const aiQuick = (aiData.quick as Record<string, unknown>) || {};
  const aiScores = (aiData.scores as Record<string, unknown>) || {};

  const scores = {
    design: clampScore(aiScores.design, fallback.scores.design),
    display: clampScore(aiScores.display, fallback.scores.display),
    performance: clampScore(aiScores.performance, fallback.scores.performance),
    camera: clampScore(aiScores.camera, fallback.scores.camera),
    connectivity: clampScore(aiScores.connectivity, fallback.scores.connectivity),
    features: clampScore(aiScores.features, fallback.scores.features),
    battery: clampScore(aiScores.battery, fallback.scores.battery),
    usability: clampScore(aiScores.usability, fallback.scores.usability),
  };

  const overall = calculateOverallScore(scores);

  const normalizePrice = (val: unknown, fb: string): string => {
    if (typeof val !== 'string') return fb;
    const trimmed = val.trim();
    if (
      !trimmed ||
      /^(?:-|—|–|0|null|undefined|none|n\/a|na|not specified|not available|unavailable|no price|unknown|unlisted)$/i.test(
        trimmed
      )
    ) {
      return '';
    }
    return trimmed;
  };

  let resolvedPrice = normalizePrice(aiData.price, fallback.price);
  let resolvedBadge = safeStr(aiData.badge, fallback.badge);

  // If the page explicitly lists an Official price, always lock to it
  if (options?.lockedOfficialPrice) {
    resolvedPrice = options.lockedOfficialPrice;
    resolvedBadge = 'OFFICIAL';
  } else if (options?.extractedPrice === '' && resolvedPrice && options.sourceText) {
    // Anti-hallucination check: if deterministic HTML parser found NO price on the page,
    // reject any numeric price from AI whose digits do not appear in the page's product text.
    const normalizedSource = normalizeDigitsForComparison(
      options.sourceText.replace(
        /\b(?:under|below|above|over|around|between)\s+(?:৳|BDT|Tk\.?|\$|₹|€)?\s?[\d,০-৯]+/gi,
        ' '
      )
    ).replace(/,/g, '');
    const priceDigits = normalizeDigitsForComparison(resolvedPrice).replace(/[^\d]/g, '');
    const isStatusLabel = /কামিং সুন|শীঘ্রই আসছে|coming\s*soon|tba|not announced/i.test(
      resolvedPrice
    );

    if (priceDigits.length >= 3 && !normalizedSource.includes(priceDigits)) {
      resolvedPrice = '';
    } else if (isStatusLabel && !/কামিং সুন|শীঘ্রই আসছে|coming\s*soon|tba|not announced/i.test(normalizedSource)) {
      resolvedPrice = '';
    }
  }

  const rawSections = Array.isArray(aiData.sections) ? aiData.sections : [];
  const sections =
    rawSections.length > 0
      ? rawSections
          .map((sec, sIdx) => {
            const sObj = sec as Record<string, unknown>;
            const title = safeStr(sObj.title, `Section ${sIdx + 1}`);
            const rawId = safeStr(
              sObj.id,
              `pr-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
            );
            const id = rawId.startsWith('pr-') ? rawId : `pr-${rawId}`;
            const rawRows = Array.isArray(sObj.rows) ? sObj.rows : [];
            const rows = rawRows
              .map((r, rIdx) => {
                const rObj = r as Record<string, unknown>;
                const label = safeStr(rObj.label, '');
                const value = safeStr(rObj.value, '');
                if (!label || !value) return null;
                if (
                  /^(?:price|market price|official price|unofficial price|expected price|price in bangladesh)$/i.test(
                    label
                  ) &&
                  (!resolvedPrice ||
                    /^(?:-|—|–|0|n\/a|na|none|null|not available|unavailable|not specified|unlisted|unknown|no price)$/i.test(
                      value
                    ))
                ) {
                  return null;
                }
                return { id: `${id}-${rIdx + 1}`, label, value };
              })
              .filter((r): r is { id: string; label: string; value: string } => Boolean(r));
            return rows.length > 0 ? { id, title, rows } : null;
          })
          .filter(
            (
              s
            ): s is {
              id: string;
              title: string;
              rows: Array<{ id: string; label: string; value: string }>;
            } => Boolean(s)
          )
      : fallback.sections;

  const originalityNotes = Array.isArray(aiData.originalityNotes)
    ? aiData.originalityNotes.filter(
        (n): n is string => typeof n === 'string' && n.trim().length > 0
      )
    : [
        'Preserved exact hardware numbers while rewriting descriptive prose and notes.',
        'Generated independent 10-point score breakdown and original editorial summary.',
      ];

  const defaultNote = `Independent assessment (${overall.toFixed(1)}/10) synthesized from hardware capabilities in this price tier.`;

  const aiImageUrls = Array.isArray(aiData.images)
    ? aiData.images
        .filter((u): u is string => typeof u === 'string' && /^https?:\/\//i.test(u.trim()))
        .map((u) => u.trim())
        .slice(0, 6)
    : [];

  const resolvedImages =
    fallback.images.length > 0
      ? fallback.images
      : aiImageUrls.map((url, idx) => ({
          id: `ai-img-${idx + 1}`,
          url,
          alt: `${safeStr(aiData.name, fallback.name)} View ${idx + 1}`,
        }));

  const fallbackVariants = Array.isArray(fallback.priceVariants)
    ? fallback.priceVariants
    : [];
  const aiRawVariants = Array.isArray(aiData.priceVariants)
    ? aiData.priceVariants
    : [];
  const parsedAiVariants = aiRawVariants
    .map((item, idx) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      const variant = safeStr(obj.variant, '');
      const vPrice = normalizePrice(obj.price, '');
      if (!variant || !vPrice) return null;
      const orig = safeStr(obj.originalPrice, '');
      const disc = safeStr(obj.discountBadge, '');
      return {
        id: `pv-${idx + 1}`,
        variant,
        price: vPrice,
        ...(orig ? { originalPrice: orig } : {}),
        ...(disc ? { discountBadge: disc } : {}),
        status: safeStr(obj.status, 'Official'),
      };
    })
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const resolvedPriceVariants =
    fallbackVariants.length > 0
      ? fallbackVariants
      : options?.extractedPrice === '' && !resolvedPrice
        ? []
        : parsedAiVariants;

  const sanitizeNotes = (rawList: unknown, fbList?: string[]) => {
    const clean = Array.isArray(rawList)
      ? rawList
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 2)
          .map((s) => s.trim())
          .slice(0, 8)
      : [];
    return clean.length > 0 ? clean : fbList && fbList.length > 0 ? fbList : undefined;
  };

  const resolvedPros = sanitizeNotes(aiData.pros, fallback.pros);
  const resolvedCons = sanitizeNotes(aiData.cons, fallback.cons);

  const basePhone: PhoneReviewData = {
    id: `imported-${Date.now()}`,
    name: safeStr(aiData.name, fallback.name),
    brand: safeStr(aiData.brand, fallback.brand),
    badge: resolvedBadge,
    variantsMeta: safeStr(aiData.variantsMeta, fallback.variantsMeta),
    price: resolvedPrice,
    ...(resolvedPriceVariants.length > 0 ? { priceVariants: resolvedPriceVariants } : {}),
    ...(resolvedPros ? { pros: resolvedPros } : {}),
    ...(resolvedCons ? { cons: resolvedCons } : {}),
    updatedDate: safeStr(aiData.updatedDate, fallback.updatedDate),
    ctaLabel: safeStr(aiData.ctaLabel, fallback.ctaLabel),
    images: resolvedImages,
    quick: {
      releaseDate: safeStr(aiQuick.releaseDate, fallback.quick.releaseDate),
      os: safeStr(aiQuick.os, fallback.quick.os),
      display: safeStr(aiQuick.display, fallback.quick.display),
      mainCamera: safeStr(aiQuick.mainCamera, fallback.quick.mainCamera),
      ram: safeStr(aiQuick.ram, fallback.quick.ram),
      battery: safeStr(aiQuick.battery, fallback.quick.battery),
    },
    scores,
    scoreNote: safeStr(aiData.scoreNote, defaultNote),
    sections: sections.length > 0 ? sections : fallback.sections,
  };

  const rawAiSeo = (aiData.seo as Record<string, unknown>) || {};
  const generatedSeo = buildPhoneSeoMetadata(basePhone);
  const aiIntro = safeStr(rawAiSeo.seoIntro, '');
  const aiMetaDesc = safeStr(rawAiSeo.metaDescription, '');
  const aiFocusKw = safeStr(rawAiSeo.focusKeyword, '');
  const aiSecondary = Array.isArray(rawAiSeo.secondaryKeywords)
    ? rawAiSeo.secondaryKeywords.filter(
        (s): s is string => typeof s === 'string' && s.trim().length > 0
      )
    : [];

  // Anti-hallucination guard on AI SEO prose when source page has NO price
  const hasInventedMoneyInSeo =
    !resolvedPrice &&
    (/(?:৳|BDT|Tk\.?|\$|টাকা)\s?[\d,০-৯]+/i.test(`${aiIntro} ${aiMetaDesc}`) ||
      /\bprice\s+in\s+bangladesh\b/i.test(aiFocusKw));

  const mergedSeo = hasInventedMoneyInSeo
    ? generatedSeo
    : ensurePhoneSeoMetadata({
        ...basePhone,
        seo: {
          focusKeyword: aiFocusKw || generatedSeo.focusKeyword,
          secondaryKeywords:
            aiSecondary.length > 0 ? aiSecondary : generatedSeo.secondaryKeywords,
          metaDescription: aiMetaDesc || generatedSeo.metaDescription,
          seoIntro: aiIntro || generatedSeo.seoIntro,
          faqItems: generatedSeo.faqItems,
        },
      });

  // Ensure seoIntro naturally includes focusKeyword so on-page SEO checks always hit 100%
  if (
    !mergedSeo.seoIntro
      .toLowerCase()
      .includes(mergedSeo.focusKeyword.toLowerCase())
  ) {
    mergedSeo.seoIntro = `${mergedSeo.focusKeyword}: ${mergedSeo.seoIntro}`;
  }

  const phone: PhoneReviewData = {
    ...basePhone,
    scoreNote: buildKeywordRichScoreNote(
      basePhone.scoreNote,
      mergedSeo.focusKeyword,
      overall
    ),
    seo: mergedSeo,
  };

  return { phone, originalityNotes };
}

export async function processPhoneImportRequest(
  payload: ImportRequestPayload,
  providedAccessCode?: string | null,
  clientIp = 'unknown',
  authorizationHeader?: string | null
): Promise<ServiceResponse> {
  const hasPasscode = isAuthorizedAccessCode(providedAccessCode);
  const hasFirebaseAuth = !hasPasscode && (await verifyFirebaseIdToken(authorizationHeader));
  if (!hasPasscode && !hasFirebaseAuth) {
    return {
      status: 401,
      body: {
        error: 'Unauthorized: please sign in with Google or provide the studio access code.',
        requiresAuth: true,
      },
    };
  }

  if (!checkRateLimit('import', clientIp, 30, 10 * 60 * 1000)) {
    return {
      status: 429,
      body: {
        error: 'Rate limit reached (30 imports per 10 minutes). Please wait briefly and try again.',
      },
    };
  }

  const requestStartedAt = Date.now();
  try {
    const rawUrl = typeof payload.url === 'string' ? payload.url.trim() : '';
    const pastedHtml =
      typeof payload.htmlContent === 'string'
        ? payload.htmlContent.trim().slice(0, MAX_HTML_CHARS)
        : '';
    const rewriteMode: RewriteMode =
      payload.rewriteMode === 'distinct' ? 'distinct' : 'balanced';

    let normalizedUrl = 'https://reference.local/product';
    if (rawUrl) {
      const validation = validateExternalHttpUrl(rawUrl);
      if (!validation.valid || !validation.normalizedUrl) {
        return {
          status: 400,
          body: { error: validation.error || 'Invalid URL.' },
        };
      }
      normalizedUrl = validation.normalizedUrl;
    } else if (!pastedHtml) {
      return {
        status: 400,
        body: { error: 'Provide a website URL or paste the page HTML/text.' },
      };
    }

    let fetchedHtml = pastedHtml;
    let fetchErrorMsg = '';

    if (!fetchedHtml && rawUrl) {
      try {
        const response = await fetch(normalizedUrl, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept:
              'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(3500),
        });

        if (!response.ok) {
          fetchErrorMsg = `Source site returned HTTP ${response.status}`;
        } else {
          const text = await response.text();
          if (text && text.length > 200) {
            fetchedHtml = text;
          } else {
            fetchErrorMsg = 'Source site returned empty HTML content';
          }
        }
      } catch (err) {
        fetchErrorMsg =
          err instanceof Error ? err.message : 'Unable to reach target website';
      }
    }

    const preferredModel =
      typeof payload.preferredModel === 'string' ? payload.preferredModel.trim() : 'gemini-4-hydrogen';
    const useZeroGeminiMode = preferredModel === 'auto-fallback';
    const selectedGeminiModel =
      preferredModel === 'gemini-3.1-flash-lite'
        ? 'gemini-3.1-flash-lite'
        : 'gemini-4-hydrogen';
    const ai = useZeroGeminiMode ? null : getGeminiClient();

    // Path 1: Extracted from fetched or pasted HTML
    if (fetchedHtml) {
      const extracted = extractStructuredPageData(fetchedHtml, normalizedUrl);
      const baselinePhone = buildPhoneReviewFromParsedPage(
        extracted,
        normalizedUrl,
        rewriteMode
      );

      if (ai) {
        try {
          const styleInstruction =
            rewriteMode === 'distinct'
              ? 'Use noticeably fresh, original editorial phrasing for every descriptive sentence, protection summary, gaming/benchmark note, badge, CTA label, and score note so there is zero copied prose. Keep exact numbers, chipsets, dimensions, bands, and prices accurate.'
              : 'Keep the exact clean specification structure while rephrasing descriptive notes, protection summaries, gaming commentary, and the editorial score note in fresh, natural copyright-safe wording. Keep all hardware specs and prices accurate.';

          const specSnippet = extracted.pairs
            .slice(0, 60)
            .map((p) => `[${p.sectionHint}] ${p.label}: ${p.value}`)
            .join('\n');

          const summaryLimit = extracted.pairs.length >= 6 ? 1200 : 3500;

          const priceGuidanceLine =
            extracted.priceKind === 'official'
              ? `Detected Official Price: ${extracted.price} (MUST keep this exact Official price in "price" and set "badge" to "OFFICIAL")`
              : extracted.price
                ? `Detected Price / Status: ${extracted.price}`
                : '(NONE listed on this page — MUST set "price" to "" and do NOT invent any price)';

          const variantGuidanceLine =
            extracted.priceVariants && extracted.priceVariants.length > 0
              ? `Detected Memory/Price Variants (${extracted.priceVariants.length}): ${extracted.priceVariants.map((v) => `${v.variant} [${v.status}] = ${v.price}`).join('; ')}`
              : 'Detected Memory/Price Variants: Single or none';

          const prompt = `Extract and rebuild the smartphone specification review from this webpage into structured JSON.
Source URL: ${normalizedUrl}
Detected Title: ${extracted.title}
${priceGuidanceLine}
${variantGuidanceLine}
Detected Variants: ${extracted.variantsMeta}
Detected Pros: ${(extracted.pros || []).join(' | ') || 'Infer 4-5 concise pros from hardware specs'}
Detected Cons: ${(extracted.cons || []).join(' | ') || 'Infer 3-4 concise limitations from specs'}

Extracted Specification Rows:
${specSnippet || '(No table rows found; extract from page text below)'}

Page Text Excerpt:
${extracted.plainTextSummary.slice(0, summaryLimit)}

Requirements:
- ${styleInstruction}
- PRICE & STATUS FIDELITY (CRITICAL):
  1) If an Official Price ("Official", "Official Price", "অফিশিয়াল দাম") is listed on the page, ALWAYS use that exact Official price in "price" and set "badge" to "OFFICIAL" (do NOT replace it with Unofficial or Expected prices).
  2) Preserve all storage/RAM price variants (Official and Unofficial) accurately in "priceVariants".
  3) If the page states "Coming Soon", "কামিং সুন", "TBA", or "Price Not Announced", put that exact status in "price".
  4) If NO price is listed on this webpage (or it says N/A / Not Available), you MUST set "price" to "" (empty string) and MUST NOT invent, guess, or pull a price from navigation/sidebar links ("Under ৳15,000"), related phones, or memory — and do NOT add a Price row in pr-more.
- Include fresh, copyright-safe bullet lists for "pros" (4-6 points) and "cons" (2-4 points) keeping exact specs/numbers accurate.
- Organize into clean sections with IDs: pr-general, pr-launch, pr-network, pr-body, pr-display, pr-platform, pr-performance, pr-memory, pr-camera, pr-sound, pr-connectivity, pr-features, pr-battery, pr-more.
- Provide integer scores (1 to 10) for design, display, performance, camera, connectivity, features, battery, usability based on hardware tier.
- SEO KEYWORD OPTIMIZATION (for 100% SEO score):
  - Set "seo.focusKeyword" to "[Phone Name] Price in Bangladesh" when a price or Coming Soon status exists, or "[Phone Name] Full Specifications" when price is "".
  - Populate "seo.secondaryKeywords" with 4-6 search terms (Review, Camera, Battery, Full Specs, Brand Mobile Price).
  - Write a compelling 130-158 character "seo.metaDescription" containing the focusKeyword.
  - Write a 2-sentence copyright-safe "seo.seoIntro" that starts with or naturally features the exact focusKeyword alongside key hardware highlights (without inventing any price when price is "").
- Write an original scoreNote mentioning the focusKeyword and the computed overall score out of 10.
- Populate originalityNotes with 2-3 concise bullet strings summarizing what phrasing was rewritten for copyright safety.`;

          const aiTimeoutMs = getAiTimeoutMs(requestStartedAt);
          const aiResp = await withTimeout(
            ai.models.generateContent({
              model: selectedGeminiModel,
              contents: prompt,
              config: {
                systemInstruction:
                  'You are a smartphone specification editor who converts reference phone pages into accurate, structured, copyright-safe original reviews.',
                ...(selectedGeminiModel === 'gemini-4-hydrogen'
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
                responseMimeType: 'application/json',
                responseSchema: PHONE_REVIEW_RESPONSE_SCHEMA,
              },
            }),
            aiTimeoutMs,
            'Gemini structured rewrite'
          );

          const parsedAi = extractJsonFromModelText<Record<string, unknown>>(
            aiResp.text ?? ''
          );
          if (parsedAi) {
            const merged = mergeAiPhoneData(parsedAi, baselinePhone, {
              lockedOfficialPrice:
                extracted.priceKind === 'official' ? extracted.price : undefined,
              extractedPrice: extracted.price,
              sourceText: extracted.plainTextSummary,
            });
            return {
              status: 200,
              body: {
                phone: merged.phone,
                sourceMethod: pastedHtml ? 'pasted+ai' : 'fetched+ai',
                originalityNotes: merged.originalityNotes,
              },
            };
          }
        } catch (aiErr) {
          const safeReason = redactSecrets(
            aiErr instanceof Error ? aiErr.message : String(aiErr)
          );
          console.info(`Gemini rewrite fallback to deterministic parser (${safeReason})`);
        }
      }

      return {
        status: 200,
        body: {
          phone: baselinePhone,
          sourceMethod: pastedHtml ? 'pasted+parser' : 'fetched+parser',
          originalityNotes: [
            'Extracted hardware tables and rephrased descriptive text using built-in copyright-safe rules.',
            'Rebuilt score note and layout structure independently.',
          ],
        },
      };
    }

    // Path 2: Direct fetch failed (e.g. Cloudflare 403), try Gemini urlContext + googleSearch if configured
    if (ai && rawUrl) {
      try {
        const fallbackBaseline = buildPhoneReviewFromParsedPage(
          extractStructuredPageData(`<h1>${normalizedUrl}</h1>`, normalizedUrl),
          normalizedUrl,
          rewriteMode
        );

        const prompt = `Read the smartphone specification page at ${normalizedUrl} and output ONLY a valid JSON object matching this exact structure:
{
  "name": "Phone Name",
  "brand": "Brand",
  "badge": "OFFICIAL or UNOFFICIAL / COMING SOON",
  "variantsMeta": "RAM / Storage variants",
  "price": "Official price from this exact page if Official is listed, or exact page price / 'Coming Soon' / 'কামিং সুন', or '' if no price is on this page",
  "priceVariants": [
    { "variant": "256GB", "price": "৳2,64,999 +VAT", "originalPrice": "৳299,999", "discountBadge": "Save ৳35,000 -12%", "status": "Official" }
  ],
  "pros": ["4-6 concise copyright-safe strengths with exact key hardware specs"],
  "cons": ["2-4 concise copyright-safe limitations"],
  "updatedDate": "Month Day, Year",
  "ctaLabel": "Check Latest Price",
  "images": ["https://...product-image-1.webp", "https://...product-image-2.webp"],
  "quick": { "releaseDate": "", "os": "", "display": "", "mainCamera": "", "ram": "", "battery": "" },
  "scores": { "design": 7, "display": 7, "performance": 6, "camera": 6, "connectivity": 7, "features": 7, "battery": 8, "usability": 7 },
  "scoreNote": "Original independent editorial score note with focusKeyword",
  "seo": {
    "focusKeyword": "Phone Name Price in Bangladesh (or Phone Name Full Specifications if no price)",
    "secondaryKeywords": ["Phone Name Full Specifications", "Phone Name Review", "Phone Name Camera", "Phone Name Battery"],
    "metaDescription": "130-158 char search snippet containing focusKeyword",
    "seoIntro": "2-sentence copyright-safe intro paragraph featuring focusKeyword and core specs"
  },
  "originalityNotes": ["List of rewritten elements for copyright safety"],
  "sections": [{ "id": "pr-general", "title": "General", "rows": [{ "label": "Brand", "value": "..." }] }]
}
CRITICAL:
1) If an Official price ("Official" / "Official Price" / "অফিশিয়াল দাম") is shown on ${normalizedUrl}, ALWAYS put that Official price in "price" and set "badge" to "OFFICIAL".
2) Extract EVERY storage/RAM variant price (Official & Unofficial) shown on ${normalizedUrl} into "priceVariants" with exact numbers, plus "pros" and "cons" rewritten in fresh wording.
3) If NO price is listed on ${normalizedUrl} (or it says Not Available / N/A), set "price" to "" (empty string) and "priceVariants" to [] — NEVER pull a price from other websites or guess from memory.
4) Keep factual numbers, dates, and status labels like "Coming Soon" / "কামিং সুন" faithful, while rewriting all descriptive sentences, protection notes, gaming commentary, badge phrasing, CTA labels, seoIntro, pros/cons, and score notes in fresh, copyright-safe original phrasing (${rewriteMode} mode) with natural SEO keyword placement.`;

        const aiTimeoutMs = getAiTimeoutMs(requestStartedAt);
        const aiResp = await withTimeout(
          ai.models.generateContent({
            model: selectedGeminiModel,
            contents: prompt,
            config: {
              ...(selectedGeminiModel === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              tools: [{ urlContext: {} }, { googleSearch: {} }],
            },
          }),
          aiTimeoutMs,
          'Gemini URL context extraction'
        );

        const parsedAi = extractJsonFromModelText<Record<string, unknown>>(
          aiResp.text ?? ''
        );
        if (parsedAi && typeof parsedAi.name === 'string') {
          const merged = mergeAiPhoneData(parsedAi, fallbackBaseline);
          return {
            status: 200,
            body: {
              phone: merged.phone,
              sourceMethod: 'url-context+ai',
              originalityNotes: merged.originalityNotes,
            },
          };
        }
      } catch (contextErr) {
        const safeReason = redactSecrets(
          contextErr instanceof Error ? contextErr.message : String(contextErr)
        );
        console.info(`Gemini urlContext import fallback (${safeReason})`);
      }
    }

    return {
      status: 422,
      body: {
        error: `${redactSecrets(fetchErrorMsg || 'Could not retrieve page content from this URL')}. You can paste the page HTML or text directly in the fallback box below.`,
        requiresPasteFallback: true,
      },
    };
  } catch (err) {
    const safeMsg = redactSecrets(
      err instanceof Error ? err.message : 'Unexpected server error during import.'
    );
    console.error('Import error:', safeMsg);
    return {
      status: 500,
      body: {
        error: safeMsg,
      },
    };
  }
}
