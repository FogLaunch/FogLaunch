const ALLOWED_READ_PATHS = new Set(['/health', '/api/state', '/api/routing-report', '/api/evidence', '/api/health']);

export default async function handler(req, res) {
  const upstream = (process.env.FOGLAUNCH_UPSTREAM_API || '').trim().replace(/\/$/, '');
  if (!upstream) {
    res.status(503).json({ ok: false, error: 'UPSTREAM_UNCONFIGURED' });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  const url = new URL(req.url || '/api/state', 'https://foglaunchpad.tech');
  if (!ALLOWED_READ_PATHS.has(url.pathname)) {
    res.status(403).json({ ok: false, error: 'PATH_NOT_ALLOWED' });
    return;
  }

  const upstreamPath = url.pathname === '/api/health' || url.pathname === '/health' ? '/health' : url.pathname;
  const target = `${upstream}${upstreamPath}${url.search}`;

  try {
    const upstreamRes = await fetch(target, { method: req.method });
    const text = await upstreamRes.text();
    const cc = upstreamRes.headers.get('cache-control');
    if (cc) res.setHeader('cache-control', cc);
    res.setHeader('content-type', upstreamRes.headers.get('content-type') || 'application/json; charset=utf-8');
    res.status(upstreamRes.status).send(text);
  } catch {
    res.status(502).json({ ok: false, error: 'UPSTREAM_UNAVAILABLE' });
  }
}
