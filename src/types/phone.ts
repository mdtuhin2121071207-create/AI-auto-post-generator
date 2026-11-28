export interface PhoneImage {
  id: string;
  url: string;
  alt: string;
}

export interface PhoneScores {
  design: number;
  display: number;
  performance: number;
  camera: number;
  connectivity: number;
  features: number;
  battery: number;
  usability: number;
}

export interface PhoneQuickSpec {
  releaseDate: string;
  os: string;
  display: string;
  mainCamera: string;
  ram: string;
  battery: string;
}

export interface SpecRow {
  id: string;
  label: string;
  value: string;
}

export interface SpecSection {
  id: string;
  title: string;
  rows: SpecRow[];
}

export interface PhonePriceVariant {
  id: string;
  variant: string;
  price: string;
  originalPrice?: string;
  discountBadge?: string;
  status: string;
}

export interface PhoneSeoMetadata {
  focusKeyword: string;
  secondaryKeywords: string[];
  metaDescription: string;
  seoIntro: string;
  faqItems?: Array<{ question: string; answer: string }>;
}

export interface PhoneReviewData {
  id: string;
  name: string;
  brand: string;
  badge: string;
  variantsMeta: string;
  price: string;
  priceVariants?: PhonePriceVariant[];
  pros?: string[];
  cons?: string[];
  updatedDate: string;
  ctaLabel: string;
  images: PhoneImage[];
  quick: PhoneQuickSpec;
  scores: PhoneScores;
  scoreNote: string;
  disclaimerText?: string;
  disclaimerUrl?: string;
  seo?: PhoneSeoMetadata;
  sections: SpecSection[];
}

export interface SeoAuditCheck {
  id: string;
  category: 'seo' | 'performance' | 'best-practices';
  label: string;
  labelBn: string;
  passed: boolean;
}

export interface SeoAuditResult {
  seoScore: number;
  performanceScore: number;
  bestPracticesScore: number;
  keywordCount: number;
  focusKeyword: string;
  checks: SeoAuditCheck[];
}

export interface ExportOptions {
  imageSizeUpgrade: 's800' | 's1600' | 'original';
  includeDots: boolean;
  includeThumbs: boolean;
  photoPlacement?: 'post-start' | 'featured-only';
}

export interface ParsedImageResult {
  images: PhoneImage[];
  strippedJunkCount: number;
  upgradedCount: number;
}

export type UILanguage = 'bn' | 'en';
