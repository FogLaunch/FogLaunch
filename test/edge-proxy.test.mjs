import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import handler from '../web/api/[...path].js';

function invoke(pathname, method = 'GET') {
  return new Promise((resolve) => {
    const headers = {};
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      setHeader(key, value) {
        headers[key.toLowerCase()] = value;
      },
      json(body) {
        resolve({ status: this.statusCode, headers, body });
      },
      send(body) {
        resolve({ status: this.statusCode, headers, body });
      },
      end() {
        resolve({ status: this.statusCode, headers, body: null });
      },
    };
    handler({ method, url: pathname }, res);
  });
}

test('edge proxy rejects non-JSON and upstream failure bodies without disclosure', async () => {
  const upstream = http.createServer((req, res) => {
    if (req.url === '/api/state') {
      res.writeHead(500, { 'content-type': 'text/html' });
      res.end('<html>internal provider host</html>');
      return;
    }
    if (req.url === '/api/evidence') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.write('{"ok":');
      const delayedBody = setTimeout(() => res.end('true}'), 5500);
      res.on('close', () => clearTimeout(delayedBody));
      return;
    }
    if (req.url === '/api/evidence?large=1') {
      const body = JSON.stringify({ payload: 'x'.repeat(1_048_577) });
      res.writeHead(200, {
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body),
      });
      res.end(body);
      return;
    }
    if (req.url === '/api/evidence?redirect=1') {
      res.writeHead(302, { location: 'http://private-upstream.invalid/internal' });
      res.end();
      return;
    }
    if (req.url === '/api/routing-report') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('{"ok":true}');
      return;
    }
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('not json');
  });
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve));
  const { port } = upstream.address();
  process.env.FOGLAUNCH_UPSTREAM_API = `http://127.0.0.1:${port}`;
  try {
    const failed = await invoke('/api/state');
    assert.equal(failed.status, 502);
    assert.deepEqual(failed.body, { ok: false, error: 'UPSTREAM_UNAVAILABLE' });
    assert.doesNotMatch(JSON.stringify(failed.body), /provider host|127\.0\.0\.1/i);

    const blocked = await invoke('/api/%2e%2e/state');
    assert.equal(blocked.status, 403);
    assert.deepEqual(blocked.body, { ok: false, error: 'PATH_NOT_ALLOWED' });

    const startedAt = Date.now();
    const slowBody = await invoke('/api/evidence');
    assert.ok(Date.now() - startedAt < 5400, 'upstream body must be covered by the timeout');
    assert.equal(slowBody.status, 502);
    assert.deepEqual(slowBody.body, { ok: false, error: 'UPSTREAM_UNAVAILABLE' });

    const oversized = await invoke('/api/evidence?large=1');
    assert.equal(oversized.status, 502);
    assert.deepEqual(oversized.body, { ok: false, error: 'UPSTREAM_RESPONSE_TOO_LARGE' });

    const invalidType = await invoke('/api/routing-report');
    assert.equal(invalidType.status, 502);
    assert.deepEqual(invalidType.body, { ok: false, error: 'UPSTREAM_INVALID_RESPONSE' });

    const redirect = await invoke('/api/evidence?redirect=1');
    assert.equal(redirect.status, 502);
    assert.deepEqual(redirect.body, { ok: false, error: 'UPSTREAM_REDIRECT_REJECTED' });

    const head = await invoke('/health', 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.body, null);
  } finally {
    delete process.env.FOGLAUNCH_UPSTREAM_API;
    await new Promise((resolve) => upstream.close(resolve));
  }
});
