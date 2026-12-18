const ALLOWED_READ_PATHS = new Set(['/health', '/api/state', '/api/routing-report', '/api/evidence', '/api/health']);
const UPSTREAM_TIMEOUT_MS = 5000;
const MAX_UPSTREAM_RESPONSE_BYTES = 1_048_576;

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const upstream = (process.env.FOGLAUNCH_UPSTREAM_API || '').trim().replace(/\/$/, '');
  if (!upstream) {
    res.status(503).json({ ok: false, error: 'UPSTREAM_UNCONFIGURED' });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  const path = (req.url || '').split('?', 1)[0];
  if (!ALLOWED_READ_PATHS.has(path)) {
    res.status(403).json({ ok: false, error: 'PATH_NOT_ALLOWED' });
    return;
  }

  const upstreamPath = path === '/api/health' ? '/health' : path;
  const target = upstream + upstreamPath + req.url.slice(path.length);
  const signal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);

  try {
    const upstreamRes = await fetch(target, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal,
      redirect: 'manual',
    });
    if (upstreamRes.status >= 300 && upstreamRes.status < 400) {
      await upstreamRes.body?.cancel();
      res.status(502).json({ ok: false, error: 'UPSTREAM_REDIRECT_REJECTED' });
      return;
    }
    if (!upstreamRes.ok) {
      await upstreamRes.body?.cancel();
      const status = upstreamRes.status >= 500 ? 502 : upstreamRes.status;
      if (req.method === 'HEAD') {
        res.status(status).end();
        return;
      }
      res.status(status).json({
        ok: false,
        error: upstreamRes.status >= 500 ? 'UPSTREAM_UNAVAILABLE' : 'UPSTREAM_REQUEST_REJECTED',
      });
      return;
    }
    if (req.method === 'HEAD') {
      await upstreamRes.body?.cancel();
      res.status(upstreamRes.status).end();
      return;
    }
    const contentType = upstreamRes.headers.get('content-type') || '';
    if (!/^application\/(?:json|[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(contentType)) {
      await upstreamRes.body?.cancel();
      res.status(502).json({ ok: false, error: 'UPSTREAM_INVALID_RESPONSE' });
      return;
    }
    const declaredLength = Number(upstreamRes.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_UPSTREAM_RESPONSE_BYTES) {
      await upstreamRes.body?.cancel();
      res.status(502).json({ ok: false, error: 'UPSTREAM_RESPONSE_TOO_LARGE' });
      return;
    }
    const chunks = [];
    let responseBytes = 0;
    if (upstreamRes.body) {
      const reader = upstreamRes.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        responseBytes += value.byteLength;
        if (responseBytes > MAX_UPSTREAM_RESPONSE_BYTES) {
          await reader.cancel();
          res.status(502).json({ ok: false, error: 'UPSTREAM_RESPONSE_TOO_LARGE' });
          return;
        }
        chunks.push(Buffer.from(value));
      }
    }
    const text = Buffer.concat(chunks).toString('utf8');
    try {
      JSON.parse(text);
    } catch {
      res.status(502).json({ ok: false, error: 'UPSTREAM_INVALID_RESPONSE' });
      return;
    }
    const cc = upstreamRes.headers.get('cache-control');
    if (cc) res.setHeader('cache-control', cc);
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.status(200).send(text);
  } catch {
    res.status(502).json({ ok: false, error: 'UPSTREAM_UNAVAILABLE' });
  }
}
