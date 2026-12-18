export default async function handler(req, res) {
  const upstream = (process.env.FOGLAUNCH_UPSTREAM_API || '').trim().replace(/\/$/, '');
  if (!upstream) {
    res.status(503).json({ ok: false, error: 'UPSTREAM_UNCONFIGURED' });
    return;
  }

  const url = new URL(req.url || '/api/state', 'https://foglaunchpad.tech');
  const upstreamPath = url.pathname === '/api/health' ? '/health' : url.pathname;
  const target = `${upstream}${upstreamPath}${url.search}`;

  const headers = { 'content-type': req.headers['content-type'] || 'application/json' };
  const init = {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : JSON.stringify(req.body ?? {}),
  };

  try {
    const upstreamRes = await fetch(target, init);
    const text = await upstreamRes.text();
    const cc = upstreamRes.headers.get('cache-control');
    if (cc) res.setHeader('cache-control', cc);
    res.setHeader('content-type', upstreamRes.headers.get('content-type') || 'application/json; charset=utf-8');
    res.status(upstreamRes.status).send(text);
  } catch {
    res.status(502).json({ ok: false, error: 'UPSTREAM_UNAVAILABLE' });
  }
}
