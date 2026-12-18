import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from './index.mjs';

let server;
let baseUrl;

test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /health reports BSC 97 relayer status', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.chainId, 97);
  assert.equal(body.nymReportAvailable, true);
});

test('GET /api/routing-report returns valid Nym routing report JSON', async () => {
  const res = await fetch(`${baseUrl}/api/routing-report`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.report, 'nym-routing-report');
  assert.equal(body.status, 'pass');
  assert.equal(body.sourceIpCheck.differ, true);
});

test('GET /api/state queries BSC 97 with cache-control headers', async () => {
  const res = await fetch(`${baseUrl}/api/state`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control') || '', /s-maxage=1/);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.chainId, 97);
  assert.ok(BigInt(body.blockNumber) > 100_000_000n);
});

test('POST /api/relayer/voucher rejects unauthenticated callers and validates inputs when authorized', async () => {
  const unauthRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ claimType: 'tax' }),
  });
  assert.equal(unauthRes.status, 401);

  process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN = 'test-audit-bearer-token';
  try {
    const badRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer test-audit-bearer-token',
      },
      body: JSON.stringify({ claimType: 'invalid' }),
    });
    assert.equal(badRes.status, 400);

    const farFutureRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer test-audit-bearer-token',
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'22'.repeat(32)}`,
        stealthRecipient: '0x1111111111111111111111111111111111111111',
        vaultAddress: '0x2222222222222222222222222222222222222222',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 86_400 * 10,
      }),
    });
    assert.equal(farFutureRes.status, 400);

    const honestRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer test-audit-bearer-token',
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'11'.repeat(32)}`,
        stealthRecipient: '0x1111111111111111111111111111111111111111',
        vaultAddress: '0x2222222222222222222222222222222222222222',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 600,
      }),
    });
    assert.equal(honestRes.status, 503);
    const honestBody = await honestRes.json();
    assert.equal(honestBody.error, 'RELAYER_SIGNER_UNCONFIGURED');
  } finally {
    delete process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN;
  }
});
