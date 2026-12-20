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
]);

const RESPONSE_SKIP = new Set([
  ...HOP_BY_HOP,
  'set-cookie',
  'content-encoding',
]);

/** Resolve and validate the trusted upstream URL from server-only env (never user input). */
export function resolveUpstreamUrl(reqUrl, envUpstream) {
  if (!envUpstream || typeof envUpstream !== 'string') {
    throw new Error('MISSING_UPSTREAM');
  }
  let base;
  try {
    base = new URL(envUpstream.trim());
  } catch {
    throw new Error('INVALID_UPSTREAM');
  }
  const isLocalHttp =
    base.protocol === 'http:' &&
    (base.hostname === 'localhost' || base.hostname === '127.0.0.1');
  if (base.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('INVALID_UPSTREAM');
  }

  let parsedReq;
  try {
    parsedReq = new URL(reqUrl || '/', 'http://placeholder.local');
  } catch {
    throw new Error('INVALID_PATH');
  }
  if (!parsedReq.pathname.startsWith('/api')) {
    throw new Error('INVALID_PATH');
  }
  if (parsedReq.pathname.includes('..') || parsedReq.pathname.includes('//')) {
    throw new Error('INVALID_PATH');
  }

  const target = new URL(base.origin);
  target.pathname = parsedReq.pathname;
  target.search = parsedReq.search;
  return target.toString();
}

export function buildForwardHeaders(incomingHeaders = {}, bypassSecret = '') {
  const out = {};
  for (const [k, v] of Object.entries(incomingHeaders)) {
    if (v === undefined) continue;
    const key = k.toLowerCase();
    if (HOP_BY_HOP.has(key)) continue;
    out[key] = Array.isArray(v) ? v.join(', ') : String(v);
  }
  if (bypassSecret && typeof bypassSecret === 'string' && bypassSecret.trim()) {
    out['x-vercel-protection-bypass'] = bypassSecret.trim();
  }
  return out;
}

async function readBody(req) {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return undefined;
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  if (req.body && typeof req.body === 'object') return Buffer.from(JSON.stringify(req.body));
  if (typeof req[Symbol.asyncIterator] !== 'function') return undefined;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

export default async function handler(req, res) {
  let targetUrl;
  try {
    targetUrl = resolveUpstreamUrl(req.url, process.env.API_UPSTREAM_URL);
  } catch (err) {
    const code = err instanceof Error ? err.message : 'INVALID_UPSTREAM';
    if (code === 'INVALID_PATH') {
      res.status(400).json({ detail: 'Path API tidak valid.' });
      return;
    }
    res.status(503).json({ detail: 'Upstream backend preview belum dikonfigurasi dengan benar.' });
    return;
  }

  try {
    // Use non-reserved env name so Vercel's built-in VERCEL_AUTOMATION_BYPASS_SECRET never shadows the upstream secret.
    const headers = buildForwardHeaders(req.headers, process.env.API_UPSTREAM_BYPASS_SECRET);
    const body = await readBody(req);
    const upstreamRes = await fetch(targetUrl, {
      method: (req.method || 'GET').toUpperCase(),
      headers,
      body,
      redirect: 'manual',
    });

    res.status(upstreamRes.status);
    upstreamRes.headers.forEach((value, key) => {
      if (!RESPONSE_SKIP.has(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });
    const setCookies =
      typeof upstreamRes.headers.getSetCookie === 'function'
        ? upstreamRes.headers.getSetCookie()
        : upstreamRes.headers.get('set-cookie')
          ? [upstreamRes.headers.get('set-cookie')]
          : [];
    if (setCookies.length) {
      res.setHeader('set-cookie', setCookies);
    }

    const buf = Buffer.from(await upstreamRes.arrayBuffer());
    res.send(buf);
  } catch {
    res.status(502).json({ detail: 'Backend preview tidak dapat dijangkau.' });
  }
}
