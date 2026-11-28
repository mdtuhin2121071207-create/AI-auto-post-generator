import {
  checkAccessStatus,
  verifyAccessAttempt,
} from '../../src/server/phoneImportService';

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const clientIp =
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';

  if (req.method === 'POST') {
    let providedCode = req.headers.get('x-access-code');
    try {
      const body = (await req.json()) as { accessCode?: unknown };
      if (typeof body?.accessCode === 'string') {
        providedCode = body.accessCode;
      }
    } catch {
      // ignore empty JSON body
    }
    const result = verifyAccessAttempt(providedCode, clientIp);
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: {
        'Content-Type': 'application/json',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  const status = checkAccessStatus(req.headers.get('x-access-code'));
  return new Response(JSON.stringify(status), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
};
