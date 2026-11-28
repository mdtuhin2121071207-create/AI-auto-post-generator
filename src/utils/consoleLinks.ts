export const CONSOLE_URLS = {
  bloggerDashboard: 'https://www.blogger.com/',
  googleSearchConsole: 'https://search.google.com/search-console',
  googleCloudCreateProject: 'https://console.cloud.google.com/projectcreate',
  googleCloudDashboard: 'https://console.cloud.google.com/',
  bloggerApiLibrary:
    'https://console.cloud.google.com/apis/library/blogger.googleapis.com',
  searchConsoleApiLibrary:
    'https://console.cloud.google.com/apis/library/searchconsole.googleapis.com',
  indexingApiLibrary:
    'https://console.cloud.google.com/apis/library/indexing.googleapis.com',
  oauthConsentBranding: 'https://console.cloud.google.com/auth/branding',
  oauthConsentAudience: 'https://console.cloud.google.com/auth/audience',
  oauthConsentScopes: 'https://console.cloud.google.com/auth/scopes',
  oauthCredentials: 'https://console.cloud.google.com/apis/credentials',
  googleAiStudioApiKey: 'https://aistudio.google.com/apikey',
  firebaseConsole: 'https://console.firebase.google.com/',
  netlifyDashboard: 'https://app.netlify.com/',
} as const;

export const GOOGLE_OAUTH_SCOPES = {
  blogger: 'https://www.googleapis.com/auth/blogger',
  webmasters: 'https://www.googleapis.com/auth/webmasters',
} as const;

export function normalizeSitePropertyUrl(siteUrl?: string): string {
  const raw = (siteUrl || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return `${parsed.origin}/`;
  } catch {
    return '';
  }
}

export function buildSearchConsolePropertyUrl(siteUrl?: string): string {
  const normalized = normalizeSitePropertyUrl(siteUrl);
  if (!normalized) return CONSOLE_URLS.googleSearchConsole;
  return `https://search.google.com/search-console?resource_id=${encodeURIComponent(normalized)}`;
}

export function buildSearchConsoleInspectUrl(siteUrl?: string, postUrl?: string): string {
  const normalizedSite = normalizeSitePropertyUrl(siteUrl || postUrl);
  if (!normalizedSite) return CONSOLE_URLS.googleSearchConsole;
  const params = new URLSearchParams({ resource_id: normalizedSite });
  if (postUrl && /^https?:\/\//i.test(postUrl.trim())) {
    params.set('id', postUrl.trim());
  }
  return `https://search.google.com/search-console/inspect?${params.toString()}`;
}

export function buildSearchConsoleSitemapsUrl(siteUrl?: string): string {
  const normalizedSite = normalizeSitePropertyUrl(siteUrl);
  if (!normalizedSite) return CONSOLE_URLS.googleSearchConsole;
  return `https://search.google.com/search-console/sitemaps?resource_id=${encodeURIComponent(normalizedSite)}`;
}
