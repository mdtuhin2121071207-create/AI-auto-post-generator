import crypto from 'crypto';
import type { ConnectedBlog, SearchConsoleIndexResult } from '../types/automation.ts';
import { validateExternalHttpUrl } from '../utils/urlImporter.ts';

export interface ServiceResponse<T = Record<string, unknown>> {
  status: number;
  body: T;
}

export function extractBearerToken(authHeader?: string | null): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9._\-~+/]+=*)$/i);
  return match ? match[1] : null;
}

export function sanitizeBloggerBlogId(blogId: unknown): string | null {
  if (typeof blogId !== 'string') return null;
  const trimmed = blogId.trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(trimmed)) return null;
  return trimmed;
}

export async function listUserBloggerBlogs(
  authHeader: string | null | undefined,
  fetchImpl: typeof fetch = fetch
): Promise<ServiceResponse> {
  const token = extractBearerToken(authHeader);
  if (!token) {
    return {
      status: 401,
      body: {
        error: 'Google Blogger access token is required. Please connect Google Blogger first.',
        requiresGoogleConnect: true,
      },
    };
  }

  try {
    const res = await fetchImpl('https://www.googleapis.com/blogger/v3/users/self/blogs', {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
    const raw = (await res.json().catch(() => ({}))) as {
      items?: Array<{ id?: string; name?: string; url?: string }>;
      error?: { message?: string; status?: string };
    };

    if (!res.ok) {
      const msg = raw?.error?.message || `Blogger API returned HTTP ${res.status}.`;
      return {
        status: res.status === 401 ? 401 : 400,
        body: {
          error: msg,
          requiresGoogleConnect: res.status === 401 || res.status === 403,
        },
      };
    }

    const blogs: ConnectedBlog[] = (raw.items || [])
      .filter((b) => typeof b.id === 'string' && typeof b.url === 'string')
      .slice(0, 25)
      .map((b) => ({
        id: String(b.id),
        name: String(b.name || b.url || 'Blogger Blog').slice(0, 180),
        url: String(b.url).slice(0, 480),
      }));

    return {
      status: 200,
      body: { blogs },
    };
  } catch (err) {
    return {
      status: 502,
      body: {
        error: err instanceof Error ? err.message : 'Failed to connect to Blogger API.',
      },
    };
  }
}

export async function publishPostToBlogger(
  authHeader: string | null | undefined,
  payload: {
    blogId?: unknown;
    title?: unknown;
    contentHtml?: unknown;
    labels?: unknown;
    isDraft?: unknown;
  },
  fetchImpl: typeof fetch = fetch
): Promise<ServiceResponse> {
  const token = extractBearerToken(authHeader);
  if (!token) {
    return {
      status: 401,
      body: {
        error: 'Google Blogger access token is required. Please connect Google Blogger first.',
        requiresGoogleConnect: true,
      },
    };
  }

  const blogId = sanitizeBloggerBlogId(payload.blogId);
  if (!blogId) {
    return { status: 400, body: { error: 'Valid Blogger blogId is required.' } };
  }

  const title = typeof payload.title === 'string' ? payload.title.trim().slice(0, 280) : '';
  const contentHtml =
    typeof payload.contentHtml === 'string' ? payload.contentHtml.trim() : '';

  if (!title || contentHtml.length < 30) {
    return {
      status: 400,
      body: { error: 'Both post title and generated HTML content are required.' },
    };
  }

  const labels = Array.isArray(payload.labels)
    ? payload.labels
        .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
        .map((l) => l.trim().slice(0, 60))
        .slice(0, 15)
    : [];

  const isDraft = Boolean(payload.isDraft);
  const endpoint = `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts?isDraft=${isDraft ? 'true' : 'false'}`;

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        kind: 'blogger#post',
        title,
        content: contentHtml,
        ...(labels.length > 0 ? { labels } : {}),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      url?: string;
      title?: string;
      status?: string;
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        status: res.status === 401 ? 401 : 400,
        body: {
          error: data?.error?.message || `Blogger publish failed with HTTP ${res.status}.`,
          requiresGoogleConnect: res.status === 401 || res.status === 403,
        },
      };
    }

    return {
      status: 200,
      body: {
        bloggerPostId: String(data.id || ''),
        postUrl: String(data.url || ''),
        title: String(data.title || title),
        status: isDraft ? 'draft' : 'published',
      },
    };
  } catch (err) {
    return {
      status: 502,
      body: {
        error: err instanceof Error ? err.message : 'Failed to publish to Blogger.',
      },
    };
  }
}

async function getServiceAccountIndexingToken(
  serviceAccountJson: string,
  fetchImpl: typeof fetch
): Promise<string | null> {
  try {
    const sa = JSON.parse(serviceAccountJson) as {
      client_email?: string;
      private_key?: string;
      token_uri?: string;
    };
    if (!sa.client_email || !sa.private_key) return null;

    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString(
      'base64url'
    );
    const claimSet = Buffer.from(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/indexing',
        aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now,
      })
    ).toString('base64url');

    const signingInput = `${header}.${claimSet}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signingInput);
    const signature = signer.sign(sa.private_key, 'base64url');
    const assertion = `${signingInput}.${signature}`;

    const tokenRes = await fetchImpl(sa.token_uri || 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!tokenRes.ok) return null;
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    return tokenJson.access_token || null;
  } catch {
    return null;
  }
}

export async function requestSearchConsoleIndexing(
  authHeader: string | null | undefined,
  payload: {
    siteUrl?: unknown;
    postUrl?: unknown;
  },
  fetchImpl: typeof fetch = fetch
): Promise<ServiceResponse<SearchConsoleIndexResult | { error: string }>> {
  const token = extractBearerToken(authHeader);

  const rawSiteUrl = typeof payload.siteUrl === 'string' ? payload.siteUrl.trim() : '';
  const rawPostUrl = typeof payload.postUrl === 'string' ? payload.postUrl.trim() : '';

  const siteCheck = validateExternalHttpUrl(rawSiteUrl);
  const postCheck = rawPostUrl ? validateExternalHttpUrl(rawPostUrl) : null;

  if (!siteCheck.valid || !siteCheck.normalizedUrl) {
    return {
      status: 400,
      body: { error: 'Valid public blog siteUrl (https://...) is required for Search Console.' },
    };
  }
  if (postCheck && !postCheck.valid) {
    return {
      status: 400,
      body: { error: 'Valid public postUrl (https://...) is required.' },
    };
  }

  const normalizedSite = siteCheck.normalizedUrl.endsWith('/')
    ? siteCheck.normalizedUrl
    : `${siteCheck.normalizedUrl}/`;
  const sitemapUrl = `${normalizedSite}sitemap.xml`;
  const notes: string[] = [];
  let sitemapSubmitted = false;
  let inspectionVerdict: string | undefined;
  let indexingApiNotified = false;

  // 1. User OAuth Google Search Console Sitemap Submit + URL Inspection
  if (token) {
    try {
      const sitemapEndpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(
        normalizedSite
      )}/sitemaps/${encodeURIComponent(sitemapUrl)}`;
      const smRes = await fetchImpl(sitemapEndpoint, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      });
      if (smRes.ok || smRes.status === 204) {
        sitemapSubmitted = true;
        notes.push('Sitemap submitted to Google Search Console');
      } else {
        const errBody = (await smRes.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        if (errBody?.error?.message) {
          notes.push(`Search Console sitemap: ${errBody.error.message}`);
        }
      }
    } catch {
      notes.push('Could not reach Search Console sitemap endpoint');
    }

    if (postCheck?.normalizedUrl) {
      try {
        const inspectRes = await fetchImpl(
          'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              inspectionUrl: postCheck.normalizedUrl,
              siteUrl: normalizedSite,
            }),
          }
        );
        if (inspectRes.ok) {
          const inspectJson = (await inspectRes.json().catch(() => ({}))) as {
            inspectionResult?: { indexStatusResult?: { verdict?: string; coverageState?: string } };
          };
          const verdict = inspectJson?.inspectionResult?.indexStatusResult?.verdict;
          const coverage = inspectJson?.inspectionResult?.indexStatusResult?.coverageState;
          if (verdict) {
            inspectionVerdict = verdict;
            notes.push(coverage ? `URL Inspection: ${coverage}` : `URL Inspection: ${verdict}`);
          }
        }
      } catch {
        // Inspection is supplementary to sitemap submission
      }
    }
  }

  // 2. Optional Server-Side Google Indexing API (if GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON env var is set)
  const saJson = process.env.GOOGLE_INDEXING_SERVICE_ACCOUNT_JSON?.trim();
  if (saJson && postCheck?.normalizedUrl) {
    const saToken = await getServiceAccountIndexingToken(saJson, fetchImpl);
    if (saToken) {
      try {
        const idxRes = await fetchImpl(
          'https://indexing.googleapis.com/v3/urlNotifications:publish',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${saToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              url: postCheck.normalizedUrl,
              type: 'URL_UPDATED',
            }),
          }
        );
        if (idxRes.ok) {
          indexingApiNotified = true;
          notes.push('Google Indexing API URL_UPDATED notified');
        }
      } catch {
        // ignore optional indexing api failure
      }
    }
  }

  if (!token && !indexingApiNotified) {
    return {
      status: 401,
      body: {
        error:
          'Connect your Google account in Settings to enable automatic Search Console indexing.',
      },
    };
  }

  const indexingStatus: SearchConsoleIndexResult['indexingStatus'] =
    inspectionVerdict === 'PASS'
      ? 'indexed'
      : sitemapSubmitted || indexingApiNotified
        ? 'submitted'
        : 'failed';

  return {
    status: 200,
    body: {
      indexingStatus,
      indexingNote:
        notes.join(' · ').slice(0, 480) ||
        (indexingStatus === 'submitted'
          ? 'Submitted to Google Search Console.'
          : 'Verify this blog property in Google Search Console and reconnect Google.'),
      sitemapSubmitted,
      inspectionVerdict,
      indexingApiNotified,
    },
  };
}

export async function importLabelsFromBloggerBlogs(
  authHeader: string | null | undefined,
  payload: { blogIds?: unknown },
  fetchImpl: typeof fetch = fetch
): Promise<ServiceResponse<{ labels: string[]; blogsScanned: number } | { error: string }>> {
  const token = extractBearerToken(authHeader);
  if (!token) {
    return {
      status: 401,
      body: { error: 'Please connect Google Blogger first to import labels from your blogs.' },
    };
  }

  const rawIds = Array.isArray(payload.blogIds) ? payload.blogIds : [];
  const blogIds = rawIds
    .filter((id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(id.trim()))
    .map((id) => id.trim())
    .slice(0, 8);

  if (blogIds.length === 0) {
    return {
      status: 400,
      body: { error: 'No connected Blogger blogs found to scan for labels.' },
    };
  }

  const collected = new Set<string>();
  let blogsScanned = 0;

  for (const blogId of blogIds) {
    try {
      const res = await fetchImpl(
        `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(
          blogId
        )}/posts?maxResults=50&fields=items(labels)`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
        }
      );
      if (!res.ok) continue;
      blogsScanned += 1;
      const data = (await res.json()) as {
        items?: Array<{ labels?: string[] }>;
      };
      for (const item of data.items || []) {
        for (const label of item.labels || []) {
          const clean = String(label || '').trim().slice(0, 60);
          if (clean) collected.add(clean);
        }
      }
    } catch {
      // skip failing blog and continue scanning remaining blogs
    }
  }

  return {
    status: 200,
    body: {
      labels: Array.from(collected).slice(0, 30),
      blogsScanned,
    },
  };
}

