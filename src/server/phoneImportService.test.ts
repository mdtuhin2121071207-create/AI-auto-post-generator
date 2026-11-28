import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkAccessStatus,
  getAiTimeoutMs,
  isAuthorizedAccessCode,
  mergeAiPhoneData,
  processPhoneImportRequest,
  redactSecrets,
  resetRateLimitsForTest,
  verifyAccessAttempt,
} from './phoneImportService';
import accessCheckHandler from '../../netlify/functions/access-check';
import importPhoneUrlHandler from '../../netlify/functions/import-phone-url';

test('access protection is open when APP_ACCESS_CODE is unset and enforces code when set', () => {
  const previous = process.env.APP_ACCESS_CODE;
  try {
    delete process.env.APP_ACCESS_CODE;
    assert.equal(isAuthorizedAccessCode(undefined), true);
    assert.equal(checkAccessStatus(undefined).protected, false);

    process.env.APP_ACCESS_CODE = 'my-secret-pin-2026';
    assert.equal(checkAccessStatus(undefined).protected, true);
    assert.equal(checkAccessStatus(undefined).authorized, false);
    assert.equal(isAuthorizedAccessCode('wrong-pin'), false);
    assert.equal(isAuthorizedAccessCode('my-secret-pin-2026'), true);
  } finally {
    if (previous === undefined) {
      delete process.env.APP_ACCESS_CODE;
    } else {
      process.env.APP_ACCESS_CODE = previous;
    }
  }
});

test('processPhoneImportRequest returns 401 when protected and rejects SSRF URLs', async () => {
  const previousCode = process.env.APP_ACCESS_CODE;
  try {
    process.env.APP_ACCESS_CODE = 'locked-code';
    const unauthRes = await processPhoneImportRequest(
      { url: 'https://example.com/phone' },
      'bad-code'
    );
    assert.equal(unauthRes.status, 401);

    const ssrfRes = await processPhoneImportRequest(
      { url: 'http://127.0.0.1:8080/internal' },
      'locked-code'
    );
    assert.equal(ssrfRes.status, 400);

    const okRes = await processPhoneImportRequest(
      {
        url: 'https://example.com/galaxy-a57',
        htmlContent: `
          <html><body>
            <h1>Samsung Galaxy A57</h1>
            <p>৳42,999 8GB RAM / 256GB Storage</p>
            <h2>Display</h2><table><tr><th>Type</th><td>Super AMOLED, 120Hz</td></tr></table>
            <h2>Battery</h2><table><tr><th>Capacity</th><td>5000 mAh</td></tr></table>
          </body></html>
        `,
        rewriteMode: 'distinct',
      },
      'locked-code'
    );
    assert.equal(okRes.status, 200);
    const phone = okRes.body.phone as { name: string; price: string };
    assert.equal(phone.name, 'Samsung Galaxy A57');
    assert.equal(phone.price, '৳42,999');
  } finally {
    if (previousCode === undefined) {
      delete process.env.APP_ACCESS_CODE;
    } else {
      process.env.APP_ACCESS_CODE = previousCode;
    }
  }
});

test('Netlify functions handle access-check and import-phone-url requests cleanly', async () => {
  const previousCode = process.env.APP_ACCESS_CODE;
  try {
    process.env.APP_ACCESS_CODE = 'netlify-pin';

    const deniedRes = await accessCheckHandler(
      new Request('https://example.netlify.app/api/access-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: 'wrong' }),
      })
    );
    assert.equal(deniedRes.status, 401);

    const allowedRes = await accessCheckHandler(
      new Request('https://example.netlify.app/api/access-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: 'netlify-pin' }),
      })
    );
    assert.equal(allowedRes.status, 200);
    const allowedBody = (await allowedRes.json()) as { authorized: boolean };
    assert.equal(allowedBody.authorized, true);

    const importRes = await importPhoneUrlHandler(
      new Request('https://example.netlify.app/api/import-phone-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-access-code': 'netlify-pin',
        },
        body: JSON.stringify({
          url: 'https://example.com/vivo-v50',
          htmlContent: '<html><body><h1>Vivo V50</h1><p>৳49,999 8GB RAM / 256GB Storage</p></body></html>',
          rewriteMode: 'distinct',
        }),
      })
    );
    assert.equal(importRes.status, 200);
    const importBody = (await importRes.json()) as { phone: { name: string } };
    assert.equal(importBody.phone.name, 'Vivo V50');
  } finally {
    if (previousCode === undefined) {
      delete process.env.APP_ACCESS_CODE;
    } else {
      process.env.APP_ACCESS_CODE = previousCode;
    }
  }
});

test('redactSecrets masks keys and verifyAccessAttempt rate-limits repeated failed guesses', () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevCode = process.env.APP_ACCESS_CODE;
  try {
    resetRateLimitsForTest();
    process.env.GEMINI_API_KEY = 'AIzaSyDummySecretValue1234567890';
    process.env.APP_ACCESS_CODE = 'SecretPass99';

    const sanitized = redactSecrets(
      'Failed with key AIzaSyDummySecretValue1234567890 and pass SecretPass99'
    );
    assert.equal(sanitized.includes('AIzaSyDummySecretValue1234567890'), false);
    assert.equal(sanitized.includes('SecretPass99'), false);

    for (let i = 0; i < 12; i++) {
      const attempt = verifyAccessAttempt('wrong', '198.51.100.1');
      assert.equal(attempt.status, 401);
    }
    const blocked = verifyAccessAttempt('SecretPass99', '198.51.100.1');
    assert.equal(blocked.status, 429);
  } finally {
    resetRateLimitsForTest();
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    if (prevCode === undefined) delete process.env.APP_ACCESS_CODE;
    else process.env.APP_ACCESS_CODE = prevCode;
  }
});

test('mergeAiPhoneData locks Official price and rejects hallucinated AI prices when source has none', () => {
  const baseline = {
    id: 'b-1',
    name: 'Test Phone',
    brand: 'Test',
    badge: 'OFFICIAL',
    variantsMeta: '8GB / 256GB',
    price: '৳24,999',
    updatedDate: 'November 16, 2026',
    ctaLabel: 'Check Latest Price',
    images: [],
    quick: {
      releaseDate: 'November 2026',
      os: 'Android 16',
      display: '6.7" AMOLED',
      mainCamera: '50 MP',
      ram: '8 GB',
      battery: '5000 mAh',
    },
    scores: {
      design: 8,
      display: 8,
      performance: 7,
      camera: 7,
      connectivity: 7,
      features: 7,
      battery: 8,
      usability: 7,
    },
    scoreNote: 'Note',
    sections: [],
  };

  // Official lock overrides AI returning unofficial price
  const locked = mergeAiPhoneData(
    { name: 'Test Phone', price: '৳21,500', badge: 'UNOFFICIAL' },
    baseline,
    { lockedOfficialPrice: '৳24,999' }
  );
  assert.equal(locked.phone.price, '৳24,999');
  assert.equal(locked.phone.badge, 'OFFICIAL');

  // Anti-hallucination strips AI-invented price & pr-more Price row when source has no price
  const hallucinated = mergeAiPhoneData(
    {
      name: 'Test Phone',
      price: '৳18,999',
      sections: [
        {
          id: 'pr-more',
          title: 'More',
          rows: [
            { label: 'Market Price', value: '৳18,999' },
            { label: 'Colors', value: 'Black, Blue' },
          ],
        },
      ],
    },
    { ...baseline, price: '', badge: 'SPECIFICATIONS' },
    {
      extractedPrice: '',
      sourceText: 'Test Phone 8GB RAM 256GB Storage 5000 mAh Best under ৳18,999',
    }
  );
  assert.equal(hallucinated.phone.price, '');
  const moreSec = hallucinated.phone.sections.find((s) => s.id === 'pr-more');
  assert.equal(moreSec?.rows.some((r) => /price/i.test(r.label)), false);
  assert.equal(moreSec?.rows.some((r) => r.label === 'Colors'), true);
});

test('getAiTimeoutMs grants 15s on Express and stays within Netlify 10s limit on serverless', () => {
  const prevNetlify = process.env.NETLIFY;
  const prevLambda = process.env.AWS_LAMBDA_FUNCTION_NAME;
  try {
    delete process.env.NETLIFY;
    delete process.env.AWS_LAMBDA_FUNCTION_NAME;
    assert.equal(getAiTimeoutMs(1000, 1200), 15000);

    process.env.NETLIFY = 'true';
    assert.equal(getAiTimeoutMs(1000, 1000), 8800);
    assert.equal(getAiTimeoutMs(1000, 3500), 6300);
    assert.equal(getAiTimeoutMs(1000, 7000), 4500);
  } finally {
    if (prevNetlify === undefined) delete process.env.NETLIFY;
    else process.env.NETLIFY = prevNetlify;
    if (prevLambda === undefined) delete process.env.AWS_LAMBDA_FUNCTION_NAME;
    else process.env.AWS_LAMBDA_FUNCTION_NAME = prevLambda;
  }
});
