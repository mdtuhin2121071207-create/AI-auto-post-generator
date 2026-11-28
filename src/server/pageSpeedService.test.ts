import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePageSpeedApiResponse,
  processPageSpeedRequest,
} from './pageSpeedService';
import { resetRateLimitsForTest } from './phoneImportService';

test('parsePageSpeedApiResponse extracts 4 Lighthouse category percentages, metrics, and failing audits', () => {
  const sampleApi = {
    id: 'https://example.com/phone',
    lighthouseResult: {
      finalDisplayedUrl: 'https://example.com/phone',
      categories: {
        performance: { score: 0.96 },
        accessibility: { score: 1 },
        'best-practices': { score: 0.92 },
        seo: { score: 1 },
      },
      audits: {
        'first-contentful-paint': { displayValue: '0.9 s', score: 0.99 },
        'largest-contentful-paint': { displayValue: '1.4 s', score: 0.98 },
        'cumulative-layout-shift': { displayValue: '0', score: 1 },
        'total-blocking-time': { displayValue: '20 ms', score: 1 },
        'modern-image-formats': {
          title: 'Serve images in next-gen formats',
          displayValue: 'Potential savings of 45 KiB',
          score: 0.5,
        },
        'color-contrast': {
          title: 'Background and foreground colors do not have a sufficient contrast ratio',
          score: 1,
        },
      },
    },
  };

  const report = parsePageSpeedApiResponse(sampleApi, 'mobile', 'https://example.com/phone');
  assert.equal(report.strategy, 'mobile');
  assert.equal(report.scores.performance, 96);
  assert.equal(report.scores.accessibility, 100);
  assert.equal(report.scores.bestPractices, 92);
  assert.equal(report.scores.seo, 100);
  assert.equal(report.metrics.lcp, '1.4 s');
  assert.equal(report.opportunities.length, 1);
  assert.equal(report.opportunities[0].id, 'modern-image-formats');
});

test('processPageSpeedRequest enforces auth/SSRF and returns parsed PageSpeed report without exposing API keys', async () => {
  resetRateLimitsForTest();
  const prevAccess = process.env.APP_ACCESS_CODE;
  const prevPsKey = process.env.PAGESPEED_API_KEY;

  try {
    process.env.APP_ACCESS_CODE = 'topsecret123';
    const unauth = await processPageSpeedRequest(
      { url: 'https://example.com', strategy: 'mobile' },
      'wrong',
      '1.2.3.4'
    );
    assert.equal(unauth.status, 401);

    const ssrf = await processPageSpeedRequest(
      { url: 'http://127.0.0.1:3000', strategy: 'mobile' },
      'topsecret123',
      '1.2.3.4'
    );
    assert.equal(ssrf.status, 400);

    process.env.PAGESPEED_API_KEY = 'AIzaSyFakeSecretPageSpeedKey12345';
    let capturedUrl = '';
    const mockFetch: typeof fetch = async (input) => {
      capturedUrl = String(input);
      return new Response(
        JSON.stringify({
          lighthouseResult: {
            finalDisplayedUrl: 'https://example.com/',
            categories: {
              performance: { score: 0.99 },
              accessibility: { score: 1 },
              'best-practices': { score: 1 },
              seo: { score: 1 },
            },
            audits: {},
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const okRes = await processPageSpeedRequest(
      { url: 'https://example.com', strategy: 'desktop' },
      'topsecret123',
      '1.2.3.4',
      mockFetch
    );
    assert.equal(okRes.status, 200);
    assert.ok(capturedUrl.includes('key=AIzaSyFakeSecretPageSpeedKey12345'));
    assert.ok(capturedUrl.includes('strategy=desktop'));
    const report = okRes.body.report as { scores: { performance: number; seo: number } };
    assert.equal(report.scores.performance, 99);
    assert.equal(report.scores.seo, 100);
  } finally {
    if (prevAccess === undefined) delete process.env.APP_ACCESS_CODE;
    else process.env.APP_ACCESS_CODE = prevAccess;
    if (prevPsKey === undefined) delete process.env.PAGESPEED_API_KEY;
    else process.env.PAGESPEED_API_KEY = prevPsKey;
  }
});
