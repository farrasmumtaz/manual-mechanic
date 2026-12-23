import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error Vercel serverless .mjs module has no .d.ts file
import handler, { buildForwardHeaders, resolveUpstreamUrl } from '../api/[...path].mjs';

const vercelConfigPath = resolve(import.meta.dirname, '..', 'vercel.json');

function mockRes() {
  const headers = new Map<string, string | string[]>();
  return {
    statusCode: 200,
    headers,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    setHeader(key: string, value: string | string[]) {
      headers.set(key.toLowerCase(), value);
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    send(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
}

describe('Preview API proxy & routing', () => {
  const origUpstream = process.env.API_UPSTREAM_URL;
  const origBypass = process.env.API_UPSTREAM_BYPASS_SECRET;
  const origReservedBypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

  afterEach(() => {
    if (origUpstream === undefined) delete process.env.API_UPSTREAM_URL;
    else process.env.API_UPSTREAM_URL = origUpstream;
    if (origBypass === undefined) delete process.env.API_UPSTREAM_BYPASS_SECRET;
    else process.env.API_UPSTREAM_BYPASS_SECRET = origBypass;
    if (origReservedBypass === undefined) delete process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    else process.env.VERCEL_AUTOMATION_BYPASS_SECRET = origReservedBypass;
    vi.restoreAllMocks();
  });

  it('scopes Production rewrite strictly to manualmechanic.vercel.app in vercel.json', () => {
    const config = JSON.parse(readFileSync(vercelConfigPath, 'utf8'));
    const apiRewrite = config.rewrites.find((r: { source: string }) => r.source === '/api/:path*');
    expect(apiRewrite).toBeDefined();
    expect(apiRewrite.destination).toBe('https://manualmechanic-api.vercel.app/api/:path*');
    expect(apiRewrite.has).toEqual([{ type: 'host', value: 'manualmechanic.vercel.app' }]);

    const headersBlock = config.headers.find((h: { source: string }) => h.source === '/(.*)');
    const coop = headersBlock.headers.find((h: { key: string }) => h.key === 'Cross-Origin-Opener-Policy');
    expect(coop?.value).toBe('same-origin');
  });

  it('resolves valid upstream URLs and rejects invalid/missing/traversal paths', () => {
    expect(resolveUpstreamUrl('/api/health?verbose=1', 'https://preview-api.vercel.app'))
      .toBe('https://preview-api.vercel.app/api/health?verbose=1');
    expect(resolveUpstreamUrl('/api/overview', 'http://127.0.0.1:8000'))
      .toBe('http://127.0.0.1:8000/api/overview');
    expect(() => resolveUpstreamUrl('/api/health', '')).toThrow('MISSING_UPSTREAM');
    expect(() => resolveUpstreamUrl('/api/health', 'http://evil.example.com')).toThrow('INVALID_UPSTREAM');
    expect(() => resolveUpstreamUrl('/api/../secret', 'https://preview-api.vercel.app')).toThrow('INVALID_PATH');
    expect(() => resolveUpstreamUrl('/other/path', 'https://preview-api.vercel.app')).toThrow('INVALID_PATH');
  });

  it('strips hop-by-hop headers and injects server-only bypass secret', () => {
    const out = buildForwardHeaders(
      {
        host: 'preview-ui.vercel.app',
        connection: 'keep-alive',
        'transfer-encoding': 'chunked',
        'content-length': '12',
        cookie: 'mm_session=abc',
        'x-mm-client': 'web',
      },
      'secret-bypass-value',
    );
    expect(out.host).toBeUndefined();
    expect(out.connection).toBeUndefined();
    expect(out['transfer-encoding']).toBeUndefined();
    expect(out['content-length']).toBeUndefined();
    expect(out.cookie).toBe('mm_session=abc');
    expect(out['x-mm-client']).toBe('web');
    expect(out['x-vercel-protection-bypass']).toBe('secret-bypass-value');
  });

  it('forwards method, query, body, status, Set-Cookie, and uses redirect: manual', async () => {
    process.env.API_UPSTREAM_URL = 'https://preview-api.vercel.app';
    process.env.API_UPSTREAM_BYPASS_SECRET = 'super-secret-bypass';
    // Simulate Vercel injecting the frontend project's own reserved bypass secret.
    process.env.VERCEL_AUTOMATION_BYPASS_SECRET = 'wrong-frontend-secret';

    const upstreamHeaders = new Headers({
      'content-type': 'application/json',
      'x-custom': 'ok',
    });
    upstreamHeaders.append('set-cookie', 'mm_access=1; HttpOnly; SameSite=Lax');
    upstreamHeaders.append('set-cookie', 'mm_refresh=2; HttpOnly; SameSite=Lax');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, engine: 'typescript-c3' }), {
        status: 201,
        headers: upstreamHeaders,
      }),
    );

    const res = mockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/auth/login?from=preview',
        headers: { 'content-type': 'application/json', host: 'preview.vercel.app' },
        body: { username: 'demo' },
      },
      res,
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://preview-api.vercel.app/api/auth/login?from=preview');
    expect(init?.method).toBe('POST');
    expect(init?.redirect).toBe('manual');
    expect((init?.headers as Record<string, string>)['x-vercel-protection-bypass']).toBe('super-secret-bypass');
    expect(res.statusCode).toBe(201);
    expect(res.headers.get('set-cookie')).toEqual([
      'mm_access=1; HttpOnly; SameSite=Lax',
      'mm_refresh=2; HttpOnly; SameSite=Lax',
    ]);
    expect(res.headers.get('x-vercel-protection-bypass')).toBeUndefined();
    expect(Buffer.from(res.body as Buffer).toString('utf8')).toContain('typescript-c3');
  });

  it('returns 503 when API_UPSTREAM_URL is missing and 502 without leaking secrets on upstream failure', async () => {
    delete process.env.API_UPSTREAM_URL;
    const res503 = mockRes();
    await handler({ method: 'GET', url: '/api/health', headers: {} }, res503);
    expect(res503.statusCode).toBe(503);

    process.env.API_UPSTREAM_URL = 'https://secret-upstream.vercel.app';
    process.env.API_UPSTREAM_BYPASS_SECRET = 'never-leak-this';
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network error https://secret-upstream.vercel.app never-leak-this'));

    const res502 = mockRes();
    await handler({ method: 'GET', url: '/api/health', headers: {} }, res502);
    expect(res502.statusCode).toBe(502);
    const serialized = JSON.stringify(res502.body);
    expect(serialized).not.toContain('secret-upstream.vercel.app');
    expect(serialized).not.toContain('never-leak-this');
  });
});
