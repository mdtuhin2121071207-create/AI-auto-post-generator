import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPhoneReviewFromParsedPage,
  extractJsonFromModelText,
  extractStructuredPageData,
  rephraseForOriginality,
  validateExternalHttpUrl,
} from './urlImporter';

const SAMPLE_PRODUCT_HTML = `
<!doctype html>
<html>
  <head>
    <title>Samsung Galaxy M16 5G Price in Bangladesh - MobileDokan</title>
    <meta property="og:image" content="https://example.com/images/galaxy-m16-front.webp" />
  </head>
  <body>
    <h1>Samsung Galaxy M16 5G</h1>
    <div class="price">৳21,999 Official</div>
    <p>Expected / Unofficial variants: 6GB RAM / 128GB Storage</p>
    <img src="https://example.com/images/galaxy-m16-back.webp" alt="Back" />
    <img src="https://example.com/static/site-logo.png" alt="Logo" />
    <h2>General</h2>
    <table>
      <tr><th>Brand</th><td>Samsung</td></tr>
      <tr><th>Model</th><td>Galaxy M16 5G</td></tr>
    </table>
    <h2>Display</h2>
    <table>
      <tr><th>Type</th><td>Super AMOLED, 90Hz</td></tr>
      <tr><th>Size</th><td>6.7 inches</td></tr>
    </table>
    <h2>Platform</h2>
    <table>
      <tr><th>OS</th><td>Android 15</td></tr>
      <tr><th>Chipset</th><td>MediaTek Dimensity 6300 (6 nm)</td></tr>
    </table>
    <h2>Performance</h2>
    <table>
      <tr><th>Gaming</th><td>Suitable for casual &amp; everyday gaming</td></tr>
    </table>
    <h2>Memory</h2>
    <table>
      <tr><th>RAM</th><td>6 GB</td></tr>
      <tr><th>Internal Storage</th><td>128 GB</td></tr>
    </table>
    <h2>Camera</h2>
    <table>
      <tr><th>Main Camera</th><td>50 MP, f/1.8 (wide), AF</td></tr>
    </table>
    <h2>Battery</h2>
    <table>
      <tr><th>Type</th><td>Non-removable Li-Po</td></tr>
      <tr><th>Capacity</th><td>5000 mAh</td></tr>
      <tr><th>Charging</th><td>25W wired</td></tr>
    </table>
  </body>
</html>
`;

test('validateExternalHttpUrl accepts https URLs and blocks private/local SSRF targets', () => {
  const ok = validateExternalHttpUrl('https://www.mobiledokan.co/product/infinix-smart-20-hd/');
  assert.equal(ok.valid, true);

  const bareDomain = validateExternalHttpUrl('mobiledokan.co/product/test');
  assert.equal(bareDomain.valid, true);
  assert.equal(bareDomain.normalizedUrl, 'https://mobiledokan.co/product/test');

  assert.equal(validateExternalHttpUrl('http://127.0.0.1:3000').valid, false);
  assert.equal(validateExternalHttpUrl('http://localhost/admin').valid, false);
  assert.equal(validateExternalHttpUrl('http://192.168.1.10').valid, false);
  assert.equal(validateExternalHttpUrl('javascript:alert(1)').valid, false);
});

test('extractStructuredPageData extracts title, price, product images, and spec pairs while filtering logos', () => {
  const extracted = extractStructuredPageData(
    SAMPLE_PRODUCT_HTML,
    'https://example.com/product/galaxy-m16'
  );
  assert.equal(extracted.title, 'Samsung Galaxy M16 5G');
  assert.equal(extracted.price, '৳21,999');
  assert.equal(extracted.images.length, 2);
  assert.equal(
    extracted.images.some((u) => u.includes('site-logo.png')),
    false
  );
  assert.ok(extracted.pairs.some((p) => p.label === 'Chipset' && p.value.includes('Dimensity 6300')));
});

test('rephraseForOriginality rewrites descriptive text while preserving hardware numbers', () => {
  const rewritten = rephraseForOriginality(
    'Suitable for casual & everyday gaming',
    'distinct'
  );
  assert.notEqual(rewritten, 'Suitable for casual & everyday gaming');
  assert.ok(rewritten.includes('everyday'));

  const drop = rephraseForOriginality('Drop resistant up to 1.5m', 'balanced');
  assert.ok(drop.includes('1.5m'));
  assert.notEqual(drop, 'Drop resistant up to 1.5m');
});

test('buildPhoneReviewFromParsedPage generates complete PhoneReviewData with original wording', () => {
  const extracted = extractStructuredPageData(
    SAMPLE_PRODUCT_HTML,
    'https://example.com/product/galaxy-m16'
  );
  const phone = buildPhoneReviewFromParsedPage(
    extracted,
    'https://example.com/product/galaxy-m16',
    'distinct'
  );

  assert.equal(phone.name, 'Samsung Galaxy M16 5G');
  assert.equal(phone.price, '৳21,999');
  assert.equal(phone.ctaLabel, 'Check Latest Price');
  assert.ok(phone.sections.some((s) => s.id === 'pr-battery'));
  assert.ok(phone.scoreNote.includes('original wording'));
  assert.equal(phone.images.length, 2);
});

test('extractJsonFromModelText parses fenced and raw JSON objects cleanly', () => {
  const obj = extractJsonFromModelText<{ name: string }>(
    '```json\n{"name": "Honor X9c"}\n```'
  );
  assert.deepEqual(obj, { name: 'Honor X9c' });
  assert.equal(extractJsonFromModelText('not json'), null);
});

test('extractStructuredPageData returns empty price when none exists and preserves Coming Soon / কামিং সুন', () => {
  const noPriceHtml = `
    <html><body>
      <nav><a>Best Phones Under ৳15,000</a></nav>
      <h1>Nothing Phone 4a</h1>
      <p>6GB RAM / 128GB Storage</p>
      <h2>Display</h2><table><tr><th>Type</th><td>AMOLED, 120Hz</td></tr></table>
      <footer>Top picks under ৳20,000</footer>
    </body></html>
  `;
  const noPrice = extractStructuredPageData(noPriceHtml, 'https://example.com/nothing-4a');
  assert.equal(noPrice.price, '');
  const noPricePhone = buildPhoneReviewFromParsedPage(noPrice, 'https://example.com/nothing-4a', 'distinct');
  assert.equal(noPricePhone.price, '');

  const comingSoonHtml = `
    <html><body>
      <nav><a>Under ৳15,000</a></nav>
      <h1>Poco F8 Pro</h1>
      <h2>More</h2><table><tr><th>Price</th><td>Coming Soon</td></tr></table>
    </body></html>
  `;
  const comingSoon = extractStructuredPageData(comingSoonHtml, 'https://example.com/poco-f8');
  assert.equal(comingSoon.price, 'Coming Soon');
  assert.equal(comingSoon.badge, 'COMING SOON');

  const banglaComingSoonHtml = `
    <html><body>
      <h1>Tecno Spark 40</h1>
      <h2>More</h2><table><tr><th>Price</th><td>কামিং সুন</td></tr></table>
    </body></html>
  `;
  const bnSoon = extractStructuredPageData(banglaComingSoonHtml, 'https://example.com/tecno-40');
  assert.equal(bnSoon.price, 'কামিং সুন');
  const bnPhone = buildPhoneReviewFromParsedPage(bnSoon, 'https://example.com/tecno-40', 'distinct');
  assert.equal(bnPhone.price, 'কামিং সুন');
});

test('extractStructuredPageData prioritizes Official price over Unofficial and ignores header/related-phone prices', () => {
  const mixedPriceHtml = `
    <html><body>
      <header><a href="/a55">Galaxy A55 ৳45,000</a></header>
      <h1>Redmi Note 14 Pro</h1>
      <p>Expected / Unofficial deals start at ৳21,500</p>
      <h2>More</h2>
      <table>
        <tr><th>Unofficial Price</th><td>৳21,500</td></tr>
        <tr><th>Official Price</th><td>৳24,999</td></tr>
      </table>
    </body></html>
  `;
  const mixed = extractStructuredPageData(mixedPriceHtml, 'https://example.com/redmi-note-14-pro');
  assert.equal(mixed.price, '৳24,999');
  assert.equal(mixed.priceKind, 'official');
  assert.equal(mixed.badge, 'OFFICIAL');

  const combinedRowHtml = `
    <html><body>
      <h1>Honor X8c</h1>
      <table><tr><th>Price</th><td>Unofficial: ৳22,000 | Official: ৳26,999</td></tr></table>
    </body></html>
  `;
  const combined = extractStructuredPageData(combinedRowHtml, 'https://example.com/honor-x8c');
  assert.equal(combined.price, '৳26,999');
  assert.equal(combined.priceKind, 'official');
  const combinedPhone = buildPhoneReviewFromParsedPage(combined, 'https://example.com/honor-x8c', 'distinct');
  assert.equal(combinedPhone.price, '৳26,999');
  assert.equal(combinedPhone.badge, 'OFFICIAL');

  const noPriceWithHeaderAndRelatedHtml = `
    <html><body>
      <header><div>Hot: Pixel 9 ৳85,000</div></header>
      <h1>Realme C75</h1>
      <p>6GB RAM / 128GB Storage · IP69 protection</p>
      <h2>More</h2>
      <table>
        <tr><th>Official Price</th><td>Not Available</td></tr>
        <tr><th>Colors</th><td>Gold, Black</td></tr>
      </table>
      <h2>Related Phones</h2>
      <div>Samsung Galaxy A16 ৳22,999</div>
    </body></html>
  `;
  const noPrice = extractStructuredPageData(
    noPriceWithHeaderAndRelatedHtml,
    'https://example.com/realme-c75'
  );
  assert.equal(noPrice.price, '');
  assert.equal(noPrice.priceKind, 'none');
  const noPricePhone = buildPhoneReviewFromParsedPage(
    noPrice,
    'https://example.com/realme-c75',
    'distinct'
  );
  assert.equal(noPricePhone.price, '');
  const moreSec = noPricePhone.sections.find((s) => s.id === 'pr-more');
  assert.equal(moreSec?.rows.some((r) => /price/i.test(r.label)), false);
});

test('extractStructuredPageData captures all 3 distinct gallery photos, prefers full-res over thumbs, and skips related phones', () => {
  const galleryHtml = `
    <html><body>
      <header><img src="https://example.com/header-promo.webp" alt="Promo"></header>
      <h1>Samsung Galaxy A56 5G</h1>
      <div class="woocommerce-product-gallery">
        <a href="https://example.com/uploads/a56-black.webp">
          <img src="https://example.com/uploads/a56-black-150x150.webp" alt="Black" />
        </a>
        <a href="https://example.com/uploads/a56-pink.webp">
          <img src="https://example.com/uploads/a56-pink-150x150.webp" alt="Pink" />
        </a>
        <img data-large_image="https://example.com/uploads/a56-green.webp" src="https://example.com/uploads/a56-green-300x300.webp" alt="Green" />
      </div>
      <h2>Related Phones</h2>
      <div><img src="https://example.com/uploads/other-phone.webp" alt="Other Phone" /></div>
    </body></html>
  `;
  const extracted = extractStructuredPageData(galleryHtml, 'https://example.com/product/galaxy-a56');
  assert.equal(extracted.images.length, 3);
  assert.ok(extracted.images.includes('https://example.com/uploads/a56-black.webp'));
  assert.ok(extracted.images.includes('https://example.com/uploads/a56-pink.webp'));
  assert.ok(extracted.images.includes('https://example.com/uploads/a56-green.webp'));
  assert.equal(
    extracted.images.some((u) => u.includes('other-phone.webp') || u.includes('header-promo.webp')),
    false
  );
});

test('extractStructuredPageData extracts 3 color swatch variants before H1 with color labels and query params', () => {
  const colorSwatchHtml = `
    <html><body>
      <div class="product-gallery">
        <div class="main-view">
          <img src="https://example.com/img.php?id=101" alt="GDL GigaX Y32" />
        </div>
        <div class="color-thumbs">
          <button data-image="https://example.com/img.php?id=101" data-color="Autumn Orange">
            <img src="https://example.com/img.php?id=101&w=100" alt="Autumn Orange" />
            <span>Autumn Orange</span>
          </button>
          <button data-image="https://example.com/img.php?id=102" data-color="Sleek Black">
            <img src="https://example.com/img.php?id=102&w=100" alt="Sleek Black" />
            <span>Sleek Black</span>
          </button>
          <button data-image="https://example.com/img.php?id=103" data-color="Sapphire Blue">
            <img src="https://example.com/img.php?id=103&w=100" alt="Sapphire Blue" />
            <span>Sapphire Blue</span>
          </button>
        </div>
      </div>
      <div class="product-info">
        <h1>GDL GigaX Y32</h1>
        <p>৳16,999 Official</p>
      </div>
    </body></html>
  `;
  const extracted = extractStructuredPageData(colorSwatchHtml, 'https://example.com/gdl-y32');
  assert.equal(extracted.images.length, 3);
  const built = buildPhoneReviewFromParsedPage(extracted, 'https://example.com/gdl-y32', 'distinct');
  assert.equal(built.images.length, 3);
  assert.deepEqual(
    built.images.map((i) => i.alt),
    ['Autumn Orange', 'Sleek Black', 'Sapphire Blue']
  );
});

test('extractStructuredPageData extracts MobileDokan multi-variant memory prices, discounts, gallery colors, and Pros & Cons', () => {
  const mobileDokanFixture = `
    <!doctype html>
    <html>
      <head>
        <title>Apple iPhone 18 Pro Max Price in Bangladesh 2026, Full Specs | MobileDokan</title>
      </head>
      <body>
        <div class=aps-product-gallery>
          <div class=aps-thumb-item>
            <img data-src="https://www.mobiledokan.co/media/iphone-18-pro-max-burgundy.webp" alt="Apple iPhone 18 Pro Max">
            <span class=aps-image-color>Burgundy</span>
          </div>
          <div class=aps-thumb-item>
            <img data-src="https://www.mobiledokan.co/media/iphone-18-pro-max-glacier.webp" alt="Apple iPhone 18 Pro Max">
            <span class=aps-image-color>Glacier</span>
          </div>
          <div class=aps-thumb-item>
            <img data-src="https://www.mobiledokan.co/media/iphone-18-pro-max-black.webp" alt="Apple iPhone 18 Pro Max">
            <span class=aps-image-color>Black</span>
          </div>
        </div>
        <h1>Apple iPhone 18 Pro Max</h1>
        <div class=aps-feature-price-list>
          <div class=aps-feature-price-item>
            <span class="aps-status-badge aps-badge-ofl">Official</span>
            <span class=aps-feature-price-variant>256GB</span>
            <span class=aps-feature-price><del>&#2547;299,999</del> &#2547;264,999</span>
            <span class="aps-feature-price-discount aps-decrease">Save &#2547;35,000 -12%</span>
          </div>
          <div class=aps-feature-price-item>
            <span class="aps-status-badge aps-badge-un">Unofficial</span>
            <span class=aps-feature-price-variant>256GB (JAP)</span>
            <span class=aps-feature-price>&#2547;187,000</span>
          </div>
        </div>
        <ul class=aps-product-price-card id=aps-price-list>
          <li class=aps-price-card>
            <div class=aps-price-title>256GB</div>
            <div class=aps-price-amount>&#2547;264,999 +VAT</div>
            <span class="aps-status-badge aps-badge-ofl">Official</span>
          </li>
          <li class=aps-price-card>
            <div class=aps-price-title>512GB</div>
            <div class=aps-price-amount>&#2547;304,999 +VAT</div>
            <span class="aps-status-badge aps-badge-ofl">Official</span>
          </li>
          <li class=aps-price-card>
            <div class=aps-price-title>1TB</div>
            <div class=aps-price-amount>&#2547;394,999 +VAT</div>
            <span class="aps-status-badge aps-badge-ofl">Official</span>
          </li>
          <li class=aps-price-card>
            <div class=aps-price-title>256GB (JAP)</div>
            <div class=aps-price-amount>&#2547;187,000</div>
            <span class="aps-status-badge aps-badge-un">Unofficial</span>
          </li>
          <li class=aps-price-card>
            <div class=aps-price-title>256GB</div>
            <div class=aps-price-amount>&#2547;201,000</div>
            <span class="aps-status-badge aps-badge-un">Unofficial</span>
          </li>
        </ul>
        <div itemprop=review>
          <div itemprop=positiveNotes>
            <div itemprop=itemListElement itemscope itemtype="https://schema.org/ListItem">
              <meta itemprop=position content="1">
              <meta itemprop=name content="Bright 6.9-inch LTPO Super Retina XDR OLED display">
            </div>
            <div itemprop=itemListElement itemscope itemtype="https://schema.org/ListItem">
              <meta itemprop=position content="2">
              <meta itemprop=name content="Next-gen Apple A20 Pro flagship performance">
            </div>
          </div>
          <div itemprop=negativeNotes>
            <div itemprop=itemListElement itemscope itemtype="https://schema.org/ListItem">
              <meta itemprop=position content="1">
              <meta itemprop=name content="Very expensive official pricing in Bangladesh">
            </div>
            <div itemprop=itemListElement itemscope itemtype="https://schema.org/ListItem">
              <meta itemprop=position content="2">
              <meta itemprop=name content="No 3.5mm audio jack or expandable storage">
            </div>
          </div>
        </div>
        <h2>Platform</h2>
        <table>
          <tr><th>OS</th><td>iOS 20</td></tr>
          <tr><th>Chipset</th><td>Apple A20 Pro (2 nm)</td></tr>
        </table>
      </body>
    </html>
  `;

  const extracted = extractStructuredPageData(
    mobileDokanFixture,
    'https://www.mobiledokan.co/product/apple-iphone-18-pro-max/'
  );
  const variants = extracted.priceVariants ?? [];
  const pros = extracted.pros ?? [];
  const cons = extracted.cons ?? [];
  const imageItems = extracted.imageItems ?? [];

  assert.equal(extracted.title, 'Apple iPhone 18 Pro Max');
  assert.equal(variants.length, 5);
  assert.equal(variants[0].variant, '256GB');
  assert.equal(variants[0].status, 'Official');
  assert.equal(variants[0].price, '৳264,999 +VAT');
  assert.equal(variants[0].originalPrice, '৳299,999');
  assert.equal(variants[0].discountBadge, 'Save ৳35,000 -12%');
  assert.equal(variants[3].variant, '256GB (JAP)');
  assert.equal(variants[3].status, 'Unofficial');
  assert.equal(variants[3].price, '৳187,000');

  assert.equal(pros.length, 2);
  assert.equal(cons.length, 2);
  assert.equal(imageItems.length, 3);
  assert.deepEqual(
    imageItems.map((i) => i.alt),
    ['Burgundy', 'Glacier', 'Black']
  );

  const built = buildPhoneReviewFromParsedPage(
    extracted,
    'https://www.mobiledokan.co/product/apple-iphone-18-pro-max/',
    'distinct'
  );
  assert.equal(built.priceVariants?.length, 5);
  assert.equal(built.priceVariants?.[0].price, '৳264,999 +VAT');
  assert.equal(built.pros?.length, 2);
  assert.equal(built.cons?.length, 2);
  assert.equal(built.price, '৳264,999');
});

