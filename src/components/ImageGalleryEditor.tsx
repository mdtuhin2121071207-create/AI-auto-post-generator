import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Loader2,
  Plus,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wand2,
} from 'lucide-react';
import { SAMPLE_BLOGGER_HTML_SNIPPET } from '../data/presets';
import { ExportOptions, PhoneImage, UILanguage } from '../types/phone';
import { parseBloggerImageHtml } from '../utils/bloggerHtml';
import {
  processImageToCopyrightFreeStudioWebp,
  sanitizeAltTextCopyrightFree,
} from '../utils/photoCopyrightCleaner';

interface ImageGalleryEditorProps {
  phoneName: string;
  images: PhoneImage[];
  exportOptions: ExportOptions;
  onChangeImages: (next: PhoneImage[]) => void;
  onChangeOptions: (next: ExportOptions) => void;
  lang: UILanguage;
  accessCode?: string;
  getIdToken?: () => Promise<string | null>;
}

export function ImageGalleryEditor({
  phoneName,
  images,
  exportOptions,
  onChangeImages,
  onChangeOptions,
  lang,
  accessCode,
  getIdToken,
}: ImageGalleryEditorProps) {
  const [pasteBox, setPasteBox] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [manualAlt, setManualAlt] = useState('');
  const [extractFeedback, setExtractFeedback] = useState<string | null>(null);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const [cleaningId, setCleaningId] = useState<string | null>(null);
  const [cleanedDownloads, setCleanedDownloads] = useState<
    Record<string, { dataUrl: string; fileName: string; summary: string }>
  >({});

  const handleCleanSinglePhoto = async (img: PhoneImage, idx: number) => {
    setCleaningId(img.id);
    setExtractFeedback(null);
    try {
      const result = await processImageToCopyrightFreeStudioWebp(
        img.url,
        phoneName,
        img.alt,
        idx
      );
      const summary = `${result.removedMetadataChunks} metadata chunk(s) stripped · clean WebP ready`;

      setCleanedDownloads((prev) => ({
        ...prev,
        [img.id]: {
          dataUrl: result.studioWebpDataUrl,
          fileName: result.filenameSlug,
          summary,
        },
      }));

      // Update alt label to guaranteed copyright-free SEO text
      const nextAlt =
        result.cleanAltText || sanitizeAltTextCopyrightFree(phoneName, img.alt, idx);
      onChangeImages(
        images.map((item) => (item.id === img.id ? { ...item, alt: nextAlt } : item))
      );

      setExtractFeedback(
        lang === 'bn'
          ? `ছবি #${idx + 1} কপিরাইট-মুক্ত WebP স্টুডিও ফরম্যাটে ক্লিন হয়েছে (${summary})। ডাউনলোড করে ব্লগারে আপলোড করতে পারবেন।`
          : `Image #${idx + 1} cleaned to copyright-free Studio WebP (${summary}). Ready to download.`
      );
    } catch (err) {
      setExtractFeedback(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'ছবিটি ক্লিন করা যায়নি — অন্য লিংক দিয়ে চেষ্টা করুন।'
            : 'Could not clean this image URL.'
      );
    } finally {
      setCleaningId(null);
    }
  };

  const handleExtractBloggerHtml = (mode: 'replace' | 'append') => {
    const result = parseBloggerImageHtml(
      pasteBox,
      phoneName,
      exportOptions.imageSizeUpgrade
    );

    if (result.images.length === 0) {
      setExtractFeedback(
        lang === 'bn'
          ? 'কোনো valid ছবির লিংক পাওয়া যায়নি। ব্লগারের HTML কোড বা ছবির URL দিন।'
          : 'No valid image URLs found. Paste Blogger image HTML or direct image URLs.'
      );
      return;
    }

    const nextImages =
      mode === 'replace'
        ? result.images
        : [
            ...images,
            ...result.images.filter(
              (item) => !images.some((existing) => existing.url === item.url)
            ),
          ];

    onChangeImages(nextImages);
    setBrokenIds({});
    setExtractFeedback(
      lang === 'bn'
        ? `${result.images.length}টি পরিষ্কার ছবি যুক্ত হয়েছে (${result.strippedJunkCount}টি clear/float ট্যাগ বাদ ও ${result.upgradedCount}টি লিংক হাই-রেজোলিউশনে আপগ্রেড করা হয়েছে)।`
        : `Extracted ${result.images.length} clean image(s) — stripped ${result.strippedJunkCount} clear/float layout tags and upgraded ${result.upgradedCount} URL(s).`
    );
  };

  const handleAddManual = () => {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    const next: PhoneImage = {
      id: `manual-${Date.now()}`,
      url: trimmed,
      alt: manualAlt.trim() || `${phoneName} View ${images.length + 1}`,
    };
    onChangeImages([...images, next]);
    setManualUrl('');
    setManualAlt('');
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    onChangeImages(next);
  };

  const updateAlt = (id: string, alt: string) => {
    onChangeImages(images.map((img) => (img.id === id ? { ...img, alt } : img)));
  };

  const removeImage = (id: string) => {
    onChangeImages(images.filter((img) => img.id !== id));
  };

  const isMulti = images.length > 1;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-slate-900">
            {lang === 'bn'
              ? '১. ব্লগার ইমেজ ক্লিনার ও গ্যালারি স্লাইডার'
              : '1. Blogger Image Cleaner & Gallery Slider'}
          </h2>
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            {isMulti
              ? lang === 'bn'
                ? `${images.length}টি ছবি · পিওর CSS স্লাইডার চালু`
                : `${images.length} images · Pure-CSS Slider Active`
              : lang === 'bn'
                ? `${images.length}টি ছবি · ডাবল-ছবি ছাড়া সিঙ্গেল বক্স`
                : `${images.length} image · Single Clean Box`}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          {lang === 'bn'
            ? 'ব্লগারে ছবি আপলোড করে তার HTML কোড এখানে পেস্ট করলে clear: both ও float: left ট্যাগ বাদ দিয়ে স্লাইডার ও বাম-পাশের বক্সে নিখুঁতভাবে বসিয়ে দেবে।'
            : 'Paste Blogger Compose image HTML below to strip layout-breaking clear:both / float:left tags and upgrade thumbnails to high-res URLs.'}
        </p>
      </div>

      {/* Blogger Image HTML Paste Cleaner */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="blogger-paste-input"
            className="text-xs font-semibold text-slate-800"
          >
            {lang === 'bn'
              ? 'ব্লগার ইমেজ HTML কোড পেস্ট করুন'
              : 'Paste Blogger Image HTML Snippet'}
          </label>
          <button
            type="button"
            onClick={() => setPasteBox(SAMPLE_BLOGGER_HTML_SNIPPET)}
            className="min-h-[24px] py-1 text-xs font-medium text-amber-700 hover:text-amber-800 underline underline-offset-2 cursor-pointer"
          >
            {lang === 'bn' ? 'নমুনা ব্লগার কোড বসান' : 'Load sample Blogger HTML'}
          </button>
        </div>

        <textarea
          id="blogger-paste-input"
          rows={4}
          value={pasteBox}
          onChange={(e) => setPasteBox(e.target.value)}
          placeholder='<div class="separator" style="clear: both;"><a href="..."><img src=".../s320/phone.webp" /></a></div>'
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="size-upgrade-select"
              className="text-xs font-medium text-slate-700"
            >
              {lang === 'bn' ? 'ছবির সাইজ:' : 'Image resolution:'}
            </label>
            <select
              id="size-upgrade-select"
              value={exportOptions.imageSizeUpgrade}
              onChange={(e) =>
                onChangeOptions({
                  ...exportOptions,
                  imageSizeUpgrade: e.target.value as ExportOptions['imageSizeUpgrade'],
                })
              }
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-amber-500 focus:outline-none"
            >
              <option value="s800">s800 (Recommended)</option>
              <option value="s1600">s1600 (Ultra HD)</option>
              <option value="original">Original URL</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExtractBloggerHtml('append')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'আগের ছবির সাথে যোগ করুন' : 'Append to Gallery'}
            </button>
            <button
              type="button"
              onClick={() => handleExtractBloggerHtml('replace')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'bn' ? 'পরিষ্কার করে বসান' : 'Extract & Clean'}
              </span>
            </button>
          </div>
        </div>

        {extractFeedback && (
          <p className="text-xs font-medium text-emerald-700" role="status">
            {extractFeedback}
          </p>
        )}
      </div>

      {/* Manual Image URL Adder */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
        <input
          type="url"
          value={manualUrl}
          onChange={(e) => setManualUrl(e.target.value)}
          placeholder={
            lang === 'bn'
              ? 'সরাসরি ছবির লিংক (https://blogger.googleusercontent.com/...)'
              : 'Direct image URL (https://...)'
          }
          aria-label="Direct image URL"
          className="sm:col-span-6 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
        />
        <input
          type="text"
          value={manualAlt}
          onChange={(e) => setManualAlt(e.target.value)}
          placeholder={lang === 'bn' ? 'ছবির নাম / কালার (Alt)' : 'Color / View name'}
          aria-label="Image alt label"
          className="sm:col-span-4 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleAddManual}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
        </button>
      </div>

      {/* Image List */}
      {images.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <Smartphone className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-xs font-medium text-slate-700">
            {lang === 'bn'
              ? 'এখনো কোনো ছবি যোগ করা হয়নি'
              : 'No phone images added yet'}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {lang === 'bn'
              ? 'ওপরের বক্সে ব্লগারের HTML কোড পেস্ট করুন অথবা সরাসরি ছবির লিংক দিন।'
              : 'Paste Blogger HTML above or add a direct image URL to populate the gallery.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {images.map((img, index) => (
            <div
              key={img.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-2.5 sm:flex-nowrap"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                {brokenIds[img.id] ? (
                  <Smartphone className="h-5 w-5 text-slate-400" aria-hidden="true" />
                ) : (
                  <img
                    src={img.url}
                    alt={img.alt}
                    width={48}
                    height={48}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenIds((prev) => ({ ...prev, [img.id]: true }))
                    }
                    className="h-auto w-auto max-h-full max-w-full object-contain"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <input
                  type="text"
                  value={img.alt}
                  onChange={(e) => updateAlt(img.id, e.target.value)}
                  aria-label={`Image ${index + 1} label`}
                  className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-900 focus:border-amber-500 focus:outline-none"
                />
                <p className="truncate font-mono text-xs text-slate-600">
                  {img.url}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {/^https?:\/\//i.test(img.url) && (
                  <button
                    type="button"
                    onClick={() => void handleCleanSinglePhoto(img, index)}
                    disabled={cleaningId === img.id}
                    title={
                      lang === 'bn'
                        ? 'EXIF ও ওয়াটারমার্ক মুছে কপিরাইট-মুক্ত WebP তৈরি করুন'
                        : 'Strip EXIF & trim watermarks to clean Studio WebP'
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {cleaningId === img.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{lang === 'bn' ? 'ক্লিন WebP' : 'Clean WebP'}</span>
                  </button>
                )}
                {cleanedDownloads[img.id] && (
                  <a
                    href={cleanedDownloads[img.id].dataUrl}
                    download={cleanedDownloads[img.id].fileName}
                    title={lang === 'bn' ? 'কপিরাইট-মুক্ত WebP ডাউনলোড' : 'Download clean WebP'}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'ডাউনলোড' : 'Save'}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => moveImage(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move image ${index + 1} up`}
                  className="rounded p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveImage(index, 1)}
                  disabled={index === images.length - 1}
                  aria-label={`Move image ${index + 1} down`}
                  className="rounded p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeImage(img.id)}
                  aria-label={`Delete image ${index + 1}`}
                  className="rounded p-2 text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slider Controls Toggle when Multi-Image */}
      {isMulti && (
        <div className="flex flex-wrap items-center gap-5 border-t border-slate-200 pt-3 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={exportOptions.includeDots}
              onChange={(e) =>
                onChangeOptions({ ...exportOptions, includeDots: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 accent-amber-600"
            />
            <span>{lang === 'bn' ? 'নিচের ডট ইন্ডিকেটর দেখান' : 'Show slider dots'}</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={exportOptions.includeThumbs}
              onChange={(e) =>
                onChangeOptions({ ...exportOptions, includeThumbs: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 accent-amber-600"
            />
            <span>
              {lang === 'bn'
                ? 'ক্লিকেবল ছোট থাম্বনেইল দেখান'
                : 'Show clickable thumbnails'}
            </span>
          </label>
        </div>
      )}
    </div>
  );
}
