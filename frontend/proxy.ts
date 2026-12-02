import { NextRequest, NextResponse } from 'next/server';

// The website is served from this project, but its API lives in the backend project. Requests to /api/* and
// /.well-known/* are passed on to the backend, so the browser sees one origin (cookies stay first-party, and
// claude.ai's OAuth discovery works on this domain). The phone app does not use this proxy: it calls the
// backend directly (NEXT_PUBLIC_API_BASE_URL).

// Connection-level headers that must not be passed on. Host is replaced by the backend's own host.
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
  'content-encoding',
]);

// Responses that cannot carry a body.
const NO_BODY_STATUS = new Set([101, 204, 205, 304]);

// The production backend. BACKEND_URL overrides it (for example, a preview backend).
const DEFAULT_BACKEND_URL = 'https://todo-app-tan-zeta-61.vercel.app';

function backendUrl(): string | null {
  const raw = (process.env.BACKEND_URL?.trim() || DEFAULT_BACKEND_URL).replace(/\/+$/, '');
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost') return null;
    return url.origin;
  } catch {
    return null;
  }
}

async function forwardToBackend(request: NextRequest): Promise<NextResponse> {
  const base = backendUrl();
  if (!base) {
    return NextResponse.json({ error: 'Backend URL is invalid (BACKEND_URL)' }, { status: 500 });
  }

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP.has(key.toLowerCase()) && !key.toLowerCase().startsWith('x-middleware-')) {
      headers.set(key, value);
    }
  });
  // The backend builds its public links (OAuth discovery, the consent page) from these.
  headers.set('x-forwarded-host', request.nextUrl.host);
  headers.set('x-forwarded-proto', request.nextUrl.protocol.replace(':', ''));

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const upstream = await fetch(`${base}${request.nextUrl.pathname}${request.nextUrl.search}`, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
    // Needed by Node's fetch when the request body is a stream.
    duplex: 'half',
  } as RequestInit);

  // Pass the response through as it came. Each Set-Cookie is kept separately (joining them would break
  // cookies), and the body streams without being read into memory.
  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'set-cookie' && !HOP_BY_HOP.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append('set-cookie', cookie);
  }

  const body = NO_BODY_STATUS.has(upstream.status) ? null : upstream.body;
  return new NextResponse(body, { status: upstream.status, headers: responseHeaders });
}

export function proxy(request: NextRequest) {
  return forwardToBackend(request);
}

export const config = {
  matcher: ['/api/:path*', '/.well-known/:path*'],
};
