import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSearchConsoleInspectUrl,
  buildSearchConsolePropertyUrl,
  buildSearchConsoleSitemapsUrl,
  CONSOLE_URLS,
  GOOGLE_OAUTH_SCOPES,
  normalizeSitePropertyUrl,
} from './consoleLinks';

test('normalizeSitePropertyUrl returns trailing-slash origin for valid http/https URLs', () => {
  assert.equal(
    normalizeSitePropertyUrl('https://mobiledokanas.blogspot.com/2026/11/redmi.html'),
    'https://mobiledokanas.blogspot.com/'
  );
  assert.equal(normalizeSitePropertyUrl('javascript:alert(1)'), '');
  assert.equal(normalizeSitePropertyUrl(''), '');
});

test('buildSearchConsoleInspectUrl encodes resource_id and post id cleanly', () => {
  const url = buildSearchConsoleInspectUrl(
    'https://mobiledokanas.blogspot.com/',
    'https://mobiledokanas.blogspot.com/2026/11/infinix-smart-20.html'
  );
  assert.ok(url.startsWith('https://search.google.com/search-console/inspect?'));
  assert.ok(url.includes('resource_id=https%3A%2F%2Fmobiledokanas.blogspot.com%2F'));
  assert.ok(
    url.includes(
      'id=https%3A%2F%2Fmobiledokanas.blogspot.com%2F2026%2F11%2Finfinix-smart-20.html'
    )
  );
});

test('buildSearchConsolePropertyUrl and buildSearchConsoleSitemapsUrl fall back safely', () => {
  assert.equal(buildSearchConsolePropertyUrl(''), CONSOLE_URLS.googleSearchConsole);
  assert.equal(
    buildSearchConsoleSitemapsUrl('https://mobiledokanas.blogspot.com'),
    'https://search.google.com/search-console/sitemaps?resource_id=https%3A%2F%2Fmobiledokanas.blogspot.com%2F'
  );
  assert.equal(GOOGLE_OAUTH_SCOPES.blogger, 'https://www.googleapis.com/auth/blogger');
  assert.equal(GOOGLE_OAUTH_SCOPES.webmasters, 'https://www.googleapis.com/auth/webmasters');
});
