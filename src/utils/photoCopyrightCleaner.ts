import type { PhoneImage, PhoneReviewData } from '../types/phone';

const SOURCE_BRAND_RE =
  /\b(?:mobiledokan|gsmarena|91mobiles|smartprix|gadgets360|priceinall|phonearena|kimovil|devicespecifications|nanoreview|bdprice)\b/gi;

export function sanitizeAltTextCopyrightFree(
  phoneName: string,
  rawAlt: string,
  index: number
): string {
  const cleanName = (phoneName || 'Smartphone')
    .replace(SOURCE_BRAND_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanRaw = (rawAlt || '')
    .replace(SOURCE_BRAND_RE, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\b(?:official\s+photo|image|picture|photo|thumb|thumbnail)\b/gi, '')
    .replace(/[|–—-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const angleLabels = ['Front & Back View', 'Studio Edition', 'Design View', 'Color Variant'];
  if (!cleanRaw || cleanRaw.toLowerCase() === cleanName.toLowerCase()) {
    return `${cleanName} ${angleLabels[index % angleLabels.length]}`.trim();
  }
  if (cleanRaw.toLowerCase().includes(cleanName.toLowerCase())) {
    return cleanRaw;
  }
  return `${cleanName} ${cleanRaw}`.trim();
}

export function sanitizeImageUrlTracking(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.startsWith('data:')) return trimmed;
  try {
    const u = new URL(trimmed);
    const trackingKeys = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'fbclid',
      'gclid',
      'ref',
      'source',
    ];
    for (const k of trackingKeys) {
      u.searchParams.delete(k);
    }
    return u.toString();
  } catch {
    return trimmed;
  }
}

export function applyCopyrightFreePhotoMetadata(phone: PhoneReviewData): PhoneReviewData {
  const cleanedImages: PhoneImage[] = (phone.images || []).map((img, idx) => ({
    ...img,
    url: sanitizeImageUrlTracking(img.url),
    alt: sanitizeAltTextCopyrightFree(phone.name, img.alt, idx),
  }));
  return {
    ...phone,
    images: cleanedImages,
  };
}

/**
 * Fetches a phone photo through /api/photo-ai/clean (EXIF/XMP/IPTC metadata stripped server-side),
 * then performs a clean client-side Canvas studio re-encode:
 * - Subtle 3.5% edge trim to clip corner website logos/watermarks
 * - Clean white studio backdrop framing & micro contrast calibration
 * - Fresh WebP output with zero source metadata
 */
export async function processImageToCopyrightFreeStudioWebp(
  imageUrl: string,
  phoneName: string,
  colorHint?: string,
  index = 0
): Promise<{
  studioWebpDataUrl: string;
  cleanAltText: string;
  filenameSlug: string;
  removedMetadataChunks: number;
}> {
  const res = await fetch('/api/photo-ai/clean', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageUrl, phoneName, colorHint, index }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    dataUrl?: string;
    cleanAltText?: string;
    filenameSlug?: string;
    removedMetadataChunks?: number;
    error?: string;
  };
  if (!res.ok || !data.dataUrl) {
    throw new Error(data.error || 'Could not clean source photo.');
  }

  const studioWebpDataUrl = await reencodeStudioCanvasWebp(data.dataUrl);
  return {
    studioWebpDataUrl,
    cleanAltText: data.cleanAltText || sanitizeAltTextCopyrightFree(phoneName, colorHint || '', index),
    filenameSlug: data.filenameSlug || `smartphone-studio-${index + 1}.webp`,
    removedMetadataChunks: data.removedMetadataChunks ?? 0,
  };
}

function reencodeStudioCanvasWebp(sourceDataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      resolve(sourceDataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || 640;
        const h = img.naturalHeight || 640;
        // Trim 3.5% off outer edges to eliminate corner website watermarks safely
        const trimX = Math.round(w * 0.035);
        const trimY = Math.round(h * 0.035);
        const cropW = Math.max(64, w - trimX * 2);
        const cropH = Math.max(64, h - trimY * 2);

        const targetMax = 800;
        const scale = Math.min(1, targetMax / Math.max(cropW, cropH));
        const drawW = Math.round(cropW * scale);
        const drawH = Math.round(cropH * scale);
        const pad = 20;

        const canvas = document.createElement('canvas');
        canvas.width = drawW + pad * 2;
        canvas.height = drawH + pad * 2;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(sourceDataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.filter = 'contrast(1.03) saturate(1.03) brightness(1.01)';
        ctx.drawImage(img, trimX, trimY, cropW, cropH, pad, pad, drawW, drawH);
        const webp = canvas.toDataURL('image/webp', 0.9);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.92));
      } catch {
        resolve(sourceDataUrl);
      }
    };
    img.onerror = () => resolve(sourceDataUrl);
    img.src = sourceDataUrl;
  });
}
