import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOverallScore,
  generateBloggerPostHtml,
  getScoreColorClass,
  parseBloggerImageHtml,
  syncScoreNote,
  upgradeBloggerImageUrl,
} from './bloggerHtml';
import { evaluatePostSeoScore } from './seoOptimizer';
import { PhoneReviewData } from '../types/phone';

const SAMPLE_PHONE: PhoneReviewData = {
  id: 'test-phone',
  name: 'GDL GigaX Y32',
  brand: 'GDL',
  badge: 'OFFICIAL',
  variantsMeta: '4GB RAM / 64GB Storage',
  price: '৳16,999',
  updatedDate: 'November 16, 2026',
  ctaLabel: 'View Prices',
  images: [
    {
      id: 'img-1',
      url: 'https://blogger.googleusercontent.com/img/b/test/s320/GDL-GigaX.webp',
      alt: 'GDL GigaX Y32',
    },
  ],
  quick: {
    releaseDate: 'November 15, 2026',
    os: 'Android 16',
    display: '6.67" IPS LCD, 120Hz',
    mainCamera: '50 MP Triple (1080p)',
    ram: '4 GB',
    battery: '5000 mAh · 18W Wired',
  },
  scores: {
    design: 8,
    display: 7,
    performance: 5,
    camera: 5,
    connectivity: 6,
    features: 8,
    battery: 8,
    usability: 6,
  },
  scoreNote: 'Editorial estimate.',
  sections: [
    {
      id: 'pr-general',
      title: 'General',
      rows: [
        { id: 'r1', label: 'Brand', value: 'GDL' },
        { id: 'r2', label: 'Model', value: 'GDL GigaX Y32' },
      ],
    },
    {
      id: 'pr-more',
      title: 'More',
      rows: [{ id: 'r3', label: 'Price', value: '৳16,999 Official' }],
    },
  ],
};

test('upgradeBloggerImageUrl upgrades s120 and s320 Blogger URLs to s800 or s1600', () => {
  const res = upgradeBloggerImageUrl(
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/abc/s320/Honor.webp',
    's800'
  );
  assert.equal(res.upgraded, true);
  assert.equal(
    res.url,
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/abc/s800/Honor.webp'
  );

  const nonBlogger = upgradeBloggerImageUrl('/src/assets/images/phone.jpg', 's800');
  assert.equal(nonBlogger.upgraded, false);
  assert.equal(nonBlogger.url, '/src/assets/images/phone.jpg');
});

test('parseBloggerImageHtml strips separator junk and extracts unique upgraded URLs', () => {
  const messyBloggerSnippet = `
    <div class="separator" style="clear: both; text-align: center;">
      <a href="https://blogger.googleusercontent.com/img/b/R29vZ2xl/xyz/s2400/Phone1.webp" imageanchor="1" style="clear: left; float: left; margin-bottom: 1em; margin-right: 1em;">
        <img border="0" height="320" src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/xyz/s320/Phone1.webp" width="239" />
      </a>
    </div>
    <div class="separator" style="clear: both; text-align: center;">
      <a href="https://blogger.googleusercontent.com/img/b/R29vZ2xl/xyz2/s120/Phone2.webp">
        <img src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/xyz2/s120/Phone2.webp" />
      </a>
    </div>
  `;

  const parsed = parseBloggerImageHtml(messyBloggerSnippet, 'Infinix Smart 20 HD', 's1600');
  assert.equal(parsed.images.length, 2);
  assert.ok(parsed.strippedJunkCount >= 4);
  assert.equal(parsed.upgradedCount, 2);
  assert.equal(
    parsed.images[0].url,
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/xyz/s1600/Phone1.webp'
  );
  assert.equal(
    parsed.images[1].url,
    'https://blogger.googleusercontent.com/img/b/R29vZ2xl/xyz2/s1600/Phone2.webp'
  );
});

test('calculateOverallScore averages 8 categories and classifies bar colors', () => {
  const avg = calculateOverallScore(SAMPLE_PHONE.scores);
  assert.equal(avg, 6.6);
  assert.equal(getScoreColorClass(8), 'bar-green');
  assert.equal(getScoreColorClass(5), 'bar-amber');
  assert.equal(getScoreColorClass(4), 'bar-red');
});

test('generateBloggerPostHtml renders single clean image box without double thumbnails for 1 image', () => {
  const html = generateBloggerPostHtml(SAMPLE_PHONE);
  assert.ok(html.includes('pr-overview'));
  assert.ok(html.includes('display: flex !important;'));
  assert.ok(html.includes('pr-img-box'));
  assert.equal(html.includes('pr-anchor-slider'), false);
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('type="radio"'), false);
  assert.ok(html.includes('6.6 / 10'));
  assert.ok(html.includes('/s800/GDL-GigaX.webp'));
});

test('generateBloggerPostHtml renders Blogger-safe :target slider when 2+ images exist', () => {
  const multiPhone: PhoneReviewData = {
    ...SAMPLE_PHONE,
    images: [
      { id: '1', url: 'https://blogger.googleusercontent.com/img/b/a/s120/1.webp', alt: 'View 1' },
      { id: '2', url: 'https://blogger.googleusercontent.com/img/b/a/s120/2.webp', alt: 'View 2' },
      { id: '3', url: 'https://blogger.googleusercontent.com/img/b/a/s120/3.webp', alt: 'View 3' },
    ],
  };

  const html = generateBloggerPostHtml(multiPhone, {
    imageSizeUpgrade: 's1600',
    includeDots: true,
    includeThumbs: true,
  });

  assert.ok(html.includes('pr-anchor-slider'));
  assert.ok(html.includes('id="pr-img-1"'));
  assert.ok(html.includes('id="pr-img-2"'));
  assert.ok(html.includes('id="pr-img-3"'));
  assert.ok(html.includes('href="#pr-img-2"'));
  assert.ok(html.includes('.pr-thumbs'));
  assert.ok(html.includes('.pr-dots'));
  assert.ok(html.includes('/s1600/1.webp'));
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('type="radio"'), false);
  assert.ok(html.includes('.pr-quick'));
  assert.ok(html.includes('.pr-spec-table'));
});

test('syncScoreNote keeps embedded (X.X/10) score aligned with slider changes', () => {
  const updated = syncScoreNote(
    'Note: Overall score (6.6/10) is an editorial estimate.',
    7.4
  );
  assert.equal(
    updated,
    'Note: Overall score (7.4/10) is an editorial estimate.'
  );
});

test('generateBloggerPostHtml omits .pr-price div when price is empty and preserves Coming Soon text', () => {
  const noPriceHtml = generateBloggerPostHtml({ ...SAMPLE_PHONE, price: '' });
  assert.equal(noPriceHtml.includes('<div class="pr-price">'), false);

  const comingSoonBnHtml = generateBloggerPostHtml({
    ...SAMPLE_PHONE,
    price: 'কামিং সুন',
  });
  assert.ok(comingSoonBnHtml.includes('<div class="pr-price">কামিং সুন</div>'));

  const comingSoonEnHtml = generateBloggerPostHtml({
    ...SAMPLE_PHONE,
    price: 'Coming Soon',
  });
  assert.ok(comingSoonEnHtml.includes('<div class="pr-price">Coming Soon</div>'));
});

test('generateBloggerPostHtml renders Blogger-safe pure-CSS click-to-enlarge lightbox and color-labeled thumbnails for 3-image galleries', () => {
  const threeImagePhone: PhoneReviewData = {
    ...SAMPLE_PHONE,
    images: [
      { id: '1', url: 'https://blogger.googleusercontent.com/img/b/a/s320/1.webp', alt: 'GDL GigaX Y32 Autumn Orange' },
      { id: '2', url: 'https://blogger.googleusercontent.com/img/b/a/s320/2.webp', alt: 'Sleek Black' },
      { id: '3', url: 'https://blogger.googleusercontent.com/img/b/a/s320/3.webp', alt: 'Sapphire Blue' },
    ],
  };

  const html = generateBloggerPostHtml(threeImagePhone);
  assert.ok(html.includes('href="#pr-zoom-1"'));
  assert.ok(html.includes('href="#pr-zoom-2"'));
  assert.ok(html.includes('href="#pr-zoom-3"'));
  assert.ok(html.includes('id="pr-zoom-1"'));
  assert.ok(html.includes('id="pr-zoom-2"'));
  assert.ok(html.includes('id="pr-zoom-3"'));
  assert.ok(html.includes('.pr-lightbox:target'));
  assert.ok(html.includes('<span class="pr-thumb-cap">Autumn Orange</span>'));
  assert.ok(html.includes('<span class="pr-thumb-cap">Sleek Black</span>'));
  assert.ok(html.includes('<span class="pr-thumb-cap">Sapphire Blue</span>'));
  assert.ok(html.includes('#pr-img-2:target'));
  assert.ok(html.includes('/s1600/1.webp'));
  assert.ok(html.includes('/s120/1.webp'));
  assert.ok(html.includes('<picture><source type="image/webp"'));
  assert.ok(html.includes('-rw'));
  assert.ok(html.includes('srcset='));
  assert.ok(html.includes('scope="row"'));
  assert.ok(html.includes('content-visibility: auto'));
  assert.equal(html.includes('font-size: 11px'), false);
  assert.equal(html.includes('<script'), false);
});

test('generateBloggerPostHtml upgrades modern Blogger =s1600 URLs and lightbox images to WebP -rw', () => {
  const modernPhone: PhoneReviewData = {
    ...SAMPLE_PHONE,
    images: [
      {
        id: '1',
        url: 'https://blogger.googleusercontent.com/img/a/AVvXsEiSamplePhoto=s320',
        alt: 'Modern Black',
      },
    ],
  };

  const upgraded = upgradeBloggerImageUrl(modernPhone.images[0].url, 's800');
  assert.equal(upgraded.upgraded, true);
  assert.equal(
    upgraded.url,
    'https://blogger.googleusercontent.com/img/a/AVvXsEiSamplePhoto=s800'
  );

  const html = generateBloggerPostHtml(modernPhone);
  assert.ok(html.includes('=s320-rw 320w'));
  assert.ok(html.includes('=s480-rw 480w'));
  assert.ok(html.includes('=s800-rw 800w'));
  assert.ok(html.includes('id="pr-zoom-1"'));
  assert.ok(
    html.includes(
      '<div class="pr-lb-dialog">\n      <a href="#pr-overview-box" class="pr-lb-close" title="Close" aria-label="Close">&times;</a>\n      <picture><source type="image/webp"'
    )
  );
});

test('generateBloggerPostHtml renders multi-variant memory prices, AggregateOffer, and Pros & Cons with 100% SEO & Performance scores', () => {
  const iphonePhone: PhoneReviewData = {
    ...SAMPLE_PHONE,
    id: 'iphone-18-pro-max',
    name: 'Apple iPhone 18 Pro Max',
    brand: 'Apple',
    badge: 'OFFICIAL',
    variantsMeta: '256GB / 512GB / 1TB / 2TB',
    price: '৳2,64,999 +VAT',
    priceVariants: [
      {
        id: 'pv-1',
        variant: '256GB',
        price: '৳2,64,999 +VAT',
        originalPrice: '৳2,99,999',
        discountBadge: 'Save ৳35,000 -12%',
        status: 'Official',
      },
      {
        id: 'pv-2',
        variant: '512GB',
        price: '৳3,04,999 +VAT',
        status: 'Official',
      },
      {
        id: 'pv-3',
        variant: '256GB (JAP)',
        price: '৳1,87,000',
        status: 'Unofficial',
      },
    ],
    pros: [
      'Bright 6.9-inch LTPO OLED ProMotion display',
      'Flagship Apple A20 Pro performance',
    ],
    cons: [
      'High official pricing with VAT in Bangladesh',
      'No 3.5mm audio jack',
    ],
  };

  const html = generateBloggerPostHtml(iphonePhone);
  assert.ok(html.includes('class="pr-hero-variants"'));
  assert.ok(html.includes('id="pr-prices"'));
  assert.ok(html.includes('href="#pr-prices"'));
  assert.ok(html.includes('Save ৳35,000 -12%'));
  assert.ok(html.includes('<del class="pr-old-price">৳2,99,999</del>'));
  assert.ok(html.includes('256GB (JAP)'));
  assert.ok(html.includes('pr-st-official'));
  assert.ok(html.includes('pr-st-unofficial'));
  assert.ok(html.includes('https://schema.org/AggregateOffer'));
  assert.ok(html.includes('<meta itemprop="lowPrice" content="187000">'));
  assert.ok(html.includes('<meta itemprop="highPrice" content="304999">'));
  assert.ok(html.includes('id="pr-pros-cons"'));
  assert.ok(html.includes('itemprop="positiveNotes"'));
  assert.ok(html.includes('itemprop="negativeNotes"'));
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('font-size: 11px'), false);

  const audit = evaluatePostSeoScore(iphonePhone, html);
  assert.equal(audit.seoScore, 100);
  assert.equal(audit.performanceScore, 100);
  assert.equal(audit.bestPracticesScore, 100);
});

test('generateBloggerPostHtml automatically includes Disclaimer box with Read more link on every post', () => {
  const html = generateBloggerPostHtml(SAMPLE_PHONE);
  assert.ok(html.includes('class="pr-disclaimer"'));
  assert.ok(html.includes('<strong class="pr-disclaimer-title">Disclaimer</strong>'));
  assert.ok(
    html.includes(
      'We do not guarantee that the information on this page is 100% accurate or up to date.'
    )
  );
  assert.ok(
    html.includes('href="https://mobiledokanas.blogspot.com/p/disclaimer.html"')
  );
  assert.ok(html.includes('>Read more<span class="pr-sr-only"> about our disclaimer</span></a>'));

  const audit = evaluatePostSeoScore(SAMPLE_PHONE, html);
  assert.equal(audit.seoScore, 100);
  assert.equal(audit.performanceScore, 100);
  assert.equal(audit.bestPracticesScore, 100);
});

test('generateBloggerPostHtml supports photoPlacement featured-only (hidden cover thumbnail without duplicate gallery)', () => {
  const html = generateBloggerPostHtml(SAMPLE_PHONE, {
    imageSizeUpgrade: 's800',
    includeDots: true,
    includeThumbs: true,
    photoPlacement: 'featured-only',
  });
  assert.ok(html.includes('<div class="separator" style="display:none"><img src='));
  assert.ok(html.includes('/s800/GDL-GigaX.webp'));
  assert.equal(html.includes('<div class="pr-image">'), false);
  assert.equal(html.includes('<script'), false);
});



