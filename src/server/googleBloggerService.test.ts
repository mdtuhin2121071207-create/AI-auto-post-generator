import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBearerToken,
  listUserBloggerBlogs,
  publishPostToBlogger,
  requestSearchConsoleIndexing,
  sanitizeBloggerBlogId,
} from './googleBloggerService';

test('extractBearerToken and sanitizeBloggerBlogId validate formats strictly', () => {
  assert.equal(extractBearerToken('Bearer ya29.a0Abc_123-xyz'), 'ya29.a0Abc_123-xyz');
  assert.equal(extractBearerToken('Basic abc'), null);
  assert.equal(sanitizeBloggerBlogId('1234567890123456'), '1234567890123456');
  assert.equal(sanitizeBloggerBlogId('../etc/passwd'), null);
});

test('listUserBloggerBlogs requires bearer token and maps blogs cleanly', async () => {
  const unauth = await listUserBloggerBlogs(null);
  assert.equal(unauth.status, 401);

  const mockFetch = (async () =>
    new Response(
      JSON.stringify({
        items: [
          {
            id: '987654321',
            name: 'Mobile Dokanas',
            url: 'https://mobiledokanas.blogspot.com/',
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )) as unknown as typeof fetch;

  const ok = await listUserBloggerBlogs('Bearer valid-token-123', mockFetch);
  assert.equal(ok.status, 200);
  const blogs = ok.body.blogs as Array<{ id: string; name: string; url: string }>;
  assert.equal(blogs.length, 1);
  assert.equal(blogs[0].name, 'Mobile Dokanas');
});

test('publishPostToBlogger validates payload and posts HTML with draft flag', async () => {
  let capturedUrl = '';
  const mockFetch = (async (input: string | URL | Request) => {
    capturedUrl = String(input);
    return new Response(
      JSON.stringify({
        id: 'post-555',
        url: 'https://mobiledokanas.blogspot.com/2026/11/iphone-18-pro-max.html',
        title: 'Apple iPhone 18 Pro Max Price in Bangladesh',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const res = await publishPostToBlogger(
    'Bearer valid-token-123',
    {
      blogId: '987654321',
      title: 'Apple iPhone 18 Pro Max Price in Bangladesh',
      contentHtml: '<article><h1>Apple iPhone 18 Pro Max</h1><p>Full specs and price in BD.</p></article>',
      labels: ['Apple', 'iPhone'],
      isDraft: true,
    },
    mockFetch
  );

  assert.equal(res.status, 200);
  assert.match(capturedUrl, /isDraft=true/);
  assert.equal(res.body.status, 'draft');
  assert.equal(res.body.bloggerPostId, 'post-555');
});

test('requestSearchConsoleIndexing blocks SSRF URLs and submits sitemap + inspection', async () => {
  const blocked = await requestSearchConsoleIndexing('Bearer valid-token', {
    siteUrl: 'http://127.0.0.1:8080/',
    postUrl: 'https://mobiledokanas.blogspot.com/p/test.html',
  });
  assert.equal(blocked.status, 400);

  const calls: string[] = [];
  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('/sitemaps/')) {
      return new Response(null, { status: 204 });
    }
    return new Response(
      JSON.stringify({
        inspectionResult: {
          indexStatusResult: {
            verdict: 'NEUTRAL',
            coverageState: 'Discovered - currently not indexed',
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as unknown as typeof fetch;

  const res = await requestSearchConsoleIndexing(
    'Bearer valid-token',
    {
      siteUrl: 'https://mobiledokanas.blogspot.com/',
      postUrl: 'https://mobiledokanas.blogspot.com/2026/11/iphone-18.html',
    },
    mockFetch
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  assert.equal('indexingStatus' in res.body && res.body.indexingStatus, 'submitted');
  assert.equal('sitemapSubmitted' in res.body && res.body.sitemapSubmitted, true);
});
