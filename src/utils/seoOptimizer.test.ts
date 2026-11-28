import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBloggerPublishKit,
  buildPhoneSeoMetadata,
  evaluatePostSeoScore,
} from './seoOptimizer';
import { generateBloggerPostHtml } from './bloggerHtml';
import { buildPhoneReviewFromParsedPage, extractStructuredPageData } from './urlImporter';
import { mergeAiPhoneData } from '../server/phoneImportService';
import { PhoneReviewData } from '../types/phone';

const SAMPLE_HTML = `
  <html>
    <body>
      <h1>Xiaomi Redmi Note 15 4G</h1>
      <p>Official Price: ৳22,999 · 8GB RAM / 256GB Storage</p>
      <div class="gallery">
        <a href="https://example.com/redmi-blue.webp"><img src="https://example.com/redmi-blue-thumb.webp" alt="Glacier Blue" /></a>
        <a href="https://example.com/redmi-black.webp"><img src="https://example.com/redmi-black-thumb.webp" alt="Midnight Black" /></a>
      </div>
      <h2>Display</h2>
      <table><tr><th>Type</th><td>AMOLED, 120Hz</td></tr><tr><th>Size</th><td>6.67 inches</td></tr></table>
      <h2>Platform</h2>
      <table><tr><th>OS</th><td>Android 16</td></tr><tr><th>Chipset</th><td>MediaTek Helio G100</td></tr></table>
      <h2>Camera</h2>
      <table><tr><th>Main Camera</th><td>108 MP, AF</td></tr></table>
      <h2>Battery</h2>
      <table><tr><th>Capacity</th><td>5500 mAh</td></tr><tr><th>Charging</th><td>33W wired</td></tr></table>
    </body>
  </html>
`;

test('imported phone automatically generates focus keywords and achieves 100% SEO, Performance & Best Practices', () => {
  const extracted = extractStructuredPageData(
    SAMPLE_HTML,
    'https://www.mobiledokan.co/product/xiaomi-redmi-note-15-4g/'
  );
  const phone = buildPhoneReviewFromParsedPage(
    extracted,
    'https://www.mobiledokan.co/product/xiaomi-redmi-note-15-4g/',
    'distinct'
  );

  assert.equal(phone.seo?.focusKeyword, 'Xiaomi Redmi Note 15 4G Price in Bangladesh');
  assert.ok(phone.seo && phone.seo.metaDescription.length <= 160);
  assert.ok(phone.seo?.seoIntro.includes('Xiaomi Redmi Note 15 4G Price in Bangladesh'));

  const html = generateBloggerPostHtml(phone);
  const audit = evaluatePostSeoScore(phone, html);

  assert.equal(audit.seoScore, 100);
  assert.equal(audit.performanceScore, 100);
  assert.equal(audit.bestPracticesScore, 100);
  assert.ok(audit.keywordCount >= 4);
  assert.equal(html.includes('<script'), false);
  assert.ok(html.includes('alt="Xiaomi Redmi Note 15 4G Glacier Blue"'));
  assert.ok(html.includes('alt="Xiaomi Redmi Note 15 4G Midnight Black"'));
  assert.ok(html.includes('fetchpriority="high"'));
  assert.ok(html.includes('decoding="async"'));
});

test('unpriced phone uses Full Specifications focus keyword without inventing any price', () => {
  const noPricePhone: PhoneReviewData = {
    id: 'np-1',
    name: 'Samsung Galaxy A99',
    brand: 'Samsung',
    badge: 'SPECIFICATIONS',
    variantsMeta: '8GB RAM / 256GB Storage',
    price: '',
    updatedDate: 'November 16, 2026',
    ctaLabel: 'View Specs',
    images: [
      {
        id: '1',
        url: 'https://blogger.googleusercontent.com/img/b/test/s800/a99.webp',
        alt: 'Phantom Black',
      },
    ],
    quick: {
      releaseDate: 'November 2026',
      os: 'Android 16',
      display: '6.7" AMOLED, 120Hz',
      mainCamera: '50 MP, OIS',
      ram: '8 GB',
      battery: '5000 mAh · 45W',
    },
    scores: {
      design: 8,
      display: 9,
      performance: 8,
      camera: 8,
      connectivity: 8,
      features: 8,
      battery: 8,
      usability: 8,
    },
    scoreNote: 'Editorial assessment.',
    sections: [
      {
        id: 'pr-general',
        title: 'General',
        rows: [{ id: 'r1', label: 'Brand', value: 'Samsung' }],
      },
    ],
  };

  const seo = buildPhoneSeoMetadata(noPricePhone);
  assert.equal(seo.focusKeyword, 'Samsung Galaxy A99 Full Specifications');
  assert.equal(/[৳$\d]+.*(?:taka|bdt)/i.test(seo.metaDescription), false);

  const html = generateBloggerPostHtml({ ...noPricePhone, seo });
  const audit = evaluatePostSeoScore({ ...noPricePhone, seo }, html);
  assert.equal(audit.seoScore, 100);
  assert.equal(audit.performanceScore, 100);
  assert.equal(audit.bestPracticesScore, 100);
  assert.equal(html.includes('<div class="pr-price">'), false);
  assert.equal(html.includes('itemprop="offers"'), false);

  // Also test AI merge rejects hallucinated price inside AI seo metadata
  const merged = mergeAiPhoneData(
    {
      name: 'Samsung Galaxy A99',
      price: '৳55,000',
      seo: {
        focusKeyword: 'Samsung Galaxy A99 Price in Bangladesh',
        metaDescription: 'Samsung Galaxy A99 Price in Bangladesh is ৳55,000.',
        seoIntro: 'Samsung Galaxy A99 Price in Bangladesh is ৳55,000.',
      },
    },
    noPricePhone,
    {
      extractedPrice: '',
      sourceText: 'Samsung Galaxy A99 8GB RAM 256GB Storage 5000 mAh',
    }
  );
  assert.equal(merged.phone.price, '');
  assert.equal(merged.phone.seo?.focusKeyword, 'Samsung Galaxy A99 Full Specifications');
  assert.equal(merged.phone.seo?.seoIntro.includes('৳55,000'), false);

  const kit = buildBloggerPublishKit({ ...noPricePhone, seo }, 'mytechblog.blogspot.com');
  assert.equal(kit.permalinkSlug, 'samsung-galaxy-a99-full-specifications');
  assert.equal(
    kit.primaryLink,
    'https://mytechblog.blogspot.com/samsung-galaxy-a99-full-specifications'
  );
  assert.equal(
    kit.permanentLink,
    'https://mytechblog.blogspot.com/2026/11/samsung-galaxy-a99-full-specifications.html'
  );
  assert.ok(kit.postTitle.includes('Samsung Galaxy A99 Full Specifications'));
  assert.ok(kit.labels.includes('Samsung'));
  assert.ok(html.includes('itemtype="https://schema.org/Brand"'));
  assert.ok(html.includes('href="#pr-general"'));
  assert.equal(html.includes('rel="nofollow"'), false);
});

