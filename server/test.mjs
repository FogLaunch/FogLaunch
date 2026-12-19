import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeAbiParameters, hashStruct, keccak256, parseAbiParameters, recoverTypedDataAddress, stringToHex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { createServer } from './index.mjs';

let server;
let baseUrl;
const signedVouchers = [];
let failNextSignature = false;
const testRelayerAccount = privateKeyToAccount(generatePrivateKey());
const voucherToken = crypto.randomUUID();
const testRelayer = {
  address: testRelayerAccount.address,
  async signTypedData(payload) {
    signedVouchers.push(payload);
    await new Promise((resolve) => setTimeout(resolve, 10));
    if (failNextSignature) {
      failNextSignature = false;
      throw new Error('test signing failure');
    }
    return testRelayerAccount.signTypedData(payload);
  },
};

test.before(async () => {
  server = createServer({ relayerAccount: testRelayer });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /health reports BSC 97 relayer status', async () => {
  assert.equal(server.headersTimeout, 10_000);
  assert.equal(server.requestTimeout, 15_000);
  assert.equal(server.keepAliveTimeout, 5_000);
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
  assert.equal(body.bypassCheck.appBypassCount, 0);
  assert.deepEqual(body.bypassCheck.appBypassHostSha256, []);
  assert.equal('setupHosts' in body.bypassCheck, false);
  assert.equal('appBypassHosts' in body.bypassCheck, false);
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

  process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN = voucherToken;
  process.env.FOGLAUNCH_VAULT_ADDRESS = '0x3333333333333333333333333333333333333333';
  try {
    const wrongContentTypeRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: { authorization: `Bearer ${voucherToken}`, 'content-type': 'text/plain' },
      body: JSON.stringify({ claimType: 'tax' }),
    });
    assert.equal(wrongContentTypeRes.status, 415);
    assert.equal((await wrongContentTypeRes.json()).error, 'UNSUPPORTED_MEDIA_TYPE');

    const extraFieldRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${voucherToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ claimType: 'invalid', ignoredField: 'unexpected' }),
    });
    assert.equal(extraFieldRes.status, 400);
    assert.equal((await extraFieldRes.json()).error, 'INVALID_SCHEMA');

    const badRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({ claimType: 'invalid' }),
    });
    assert.equal(badRes.status, 400);

    const unconfiguredVaultRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'33'.repeat(32)}`,
        stealthRecipient: '0x1111111111111111111111111111111111111111',
        vaultAddress: '0x2222222222222222222222222222222222222222',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 600,
      }),
    });
    assert.equal(unconfiguredVaultRes.status, 400);
    assert.equal((await unconfiguredVaultRes.json()).error, 'VAULT_NOT_CONFIGURED');

    const invalidRecipientRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'88'.repeat(32)}`,
        stealthRecipient: '0x0000000000000000000000000000000000000000',
        vaultAddress: '0x3333333333333333333333333333333333333333',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 600,
      }),
    });
    assert.equal(invalidRecipientRes.status, 400);
    assert.equal((await invalidRecipientRes.json()).error, 'INVALID_ADDRESS');

    const sameRecipientRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'89'.repeat(32)}`,
        stealthRecipient: '0x3333333333333333333333333333333333333333',
        vaultAddress: '0x3333333333333333333333333333333333333333',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 600,
      }),
    });
    assert.equal(sameRecipientRes.status, 400);
    assert.equal((await sameRecipientRes.json()).error, 'INVALID_ADDRESS');

    const farFutureRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'22'.repeat(32)}`,
        stealthRecipient: '0x1111111111111111111111111111111111111111',
        vaultAddress: '0x3333333333333333333333333333333333333333',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 86_400 * 10,
      }),
    });
    assert.equal(farFutureRes.status, 400);
    assert.equal((await farFutureRes.json()).error, 'INVALID_DEADLINE');

    const badStealthRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'12'.repeat(32)}`,
        stealthRecipient: '0x1111111111111111111111111111111111111111',
        vaultAddress: '0x3333333333333333333333333333333333333333',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 600,
        ephemeralPubKey: 'not-hex',
      }),
    });
    assert.equal(badStealthRes.status, 400);
    assert.equal((await badStealthRes.json()).error, 'INVALID_STEALTH_DATA');

    const honestRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'11'.repeat(32)}`,
        stealthRecipient: '0x1111111111111111111111111111111111111111',
        vaultAddress: '0x3333333333333333333333333333333333333333',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 600,
        ephemeralPubKey: '0x02abcd',
        stealthMetadata: '0x01',
      }),
    });
    assert.equal(honestRes.status, 200);
    const honestBody = await honestRes.json();
    assert.equal(honestBody.ok, true);
    assert.equal(honestBody.signer, testRelayer.address);
    assert.equal(honestBody.ephemeralPubKeyHash, keccak256('0x02abcd'));
    assert.equal(honestBody.stealthMetadataHash, keccak256('0x01'));
    assert.equal(
      await recoverTypedDataAddress({ ...signedVouchers[0], signature: honestBody.signature }),
      testRelayer.address,
    );
    assertVoucherHash(signedVouchers[0]);
    assert.deepEqual(signedVouchers[0], {
      domain: {
        name: 'FogVault',
        version: '1',
        chainId: 97,
        verifyingContract: '0x3333333333333333333333333333333333333333',
      },
      types: {
        TaxClaim: [
          { name: 'claimId', type: 'bytes32' },
          { name: 'recipient', type: 'address' },
          { name: 'amount', type: 'uint256' },
          { name: 'deadline', type: 'uint256' },
          { name: 'ephemeralPubKeyHash', type: 'bytes32' },
          { name: 'stealthMetadataHash', type: 'bytes32' },
        ],
      },
      primaryType: 'TaxClaim',
      message: {
        claimId: `0x${'11'.repeat(32)}`,
        recipient: '0x1111111111111111111111111111111111111111',
        amount: 100000000000000000n,
        deadline: BigInt(honestBody.deadline),
        ephemeralPubKeyHash: keccak256('0x02abcd'),
        stealthMetadataHash: keccak256('0x01'),
      },
    });

    const replayRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'11'.repeat(32)}`,
        stealthRecipient: '0x1111111111111111111111111111111111111111',
        vaultAddress: '0x3333333333333333333333333333333333333333',
        amountWei: '100000000000000000',
        deadline: Math.floor(Date.now() / 1000) + 600,
      }),
    });
    assert.equal(replayRes.status, 409);
    assert.equal((await replayRes.json()).error, 'CLAIM_ID_REPLAY');
    assert.equal(signedVouchers.length, 1);

    const amountOutOfRangeRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({
        claimType: 'tax',
        claimId: `0x${'44'.repeat(32)}`,
        stealthRecipient: '0x1111111111111111111111111111111111111111',
        vaultAddress: '0x3333333333333333333333333333333333333333',
        amountWei: (1n << 256n).toString(),
        deadline: Math.floor(Date.now() / 1000) + 600,
      }),
    });
    assert.equal(amountOutOfRangeRes.status, 400);
    assert.equal((await amountOutOfRangeRes.json()).error, 'INVALID_AMOUNT');

    const oversizedRes = await fetch(`${baseUrl}/api/relayer/voucher`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${voucherToken}`,
      },
      body: JSON.stringify({ padding: 'x'.repeat(17_000) }),
    });
    assert.equal(oversizedRes.status, 413);
    assert.equal((await oversizedRes.json()).error, 'PAYLOAD_TOO_LARGE');
  } finally {
    delete process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN;
    delete process.env.FOGLAUNCH_VAULT_ADDRESS;
  }
});

test('GET /api/state never exposes the selected RPC endpoint or provider errors', async () => {
  const res = await fetch(`${baseUrl}/api/state`);
  const body = await res.text();
  assert.doesNotMatch(body, /bsc-testnet|data-seed-prebsc|Unexpected chainId|fetch failed/i);
});

test('concurrent voucher requests consume a claim ID atomically', async () => {
  process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN = voucherToken;
  process.env.FOGLAUNCH_VAULT_ADDRESS = '0x3333333333333333333333333333333333333333';
  const request = () => fetch(`${baseUrl}/api/relayer/voucher`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${voucherToken}`,
    },
    body: JSON.stringify({
      claimType: 'reserve',
      claimId: `0x${'55'.repeat(32)}`,
      stealthRecipient: '0x1111111111111111111111111111111111111111',
      vaultAddress: '0x3333333333333333333333333333333333333333',
      amountWei: '100000000000000000',
      deadline: Math.floor(Date.now() / 1000) + 600,
    }),
  });

  try {
    const responses = await Promise.all([request(), request()]);
    assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
    assert.equal(signedVouchers.filter((voucher) => voucher.primaryType === 'ReserveClaim').length, 1);
    const voucher = signedVouchers.find((item) => item.primaryType === 'ReserveClaim');
    const body = await responses.find((response) => response.ok).json();
    assert.equal(await recoverTypedDataAddress({ ...voucher, signature: body.signature }), testRelayer.address);
    assertVoucherHash(voucher);
  } finally {
    delete process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN;
    delete process.env.FOGLAUNCH_VAULT_ADDRESS;
  }
});

function assertVoucherHash({ message, primaryType, types }) {
  const typeHash = keccak256(stringToHex(
    `${primaryType}(bytes32 claimId,address recipient,uint256 amount,uint256 deadline,bytes32 ephemeralPubKeyHash,bytes32 stealthMetadataHash)`,
  ));
  const encoded = encodeAbiParameters(
    parseAbiParameters('bytes32, bytes32, address, uint256, uint256, bytes32, bytes32'),
    [
      typeHash,
      message.claimId,
      message.recipient,
      message.amount,
      message.deadline,
      message.ephemeralPubKeyHash,
      message.stealthMetadataHash,
    ],
  );
  assert.equal(hashStruct({ data: message, primaryType, types }), keccak256(encoded));
}

test('failed voucher signing releases its claim ID reservation', async () => {
  process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN = voucherToken;
  process.env.FOGLAUNCH_VAULT_ADDRESS = '0x3333333333333333333333333333333333333333';
  const request = () => fetch(`${baseUrl}/api/relayer/voucher`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${voucherToken}`,
    },
    body: JSON.stringify({
      claimType: 'tax',
      claimId: `0x${'66'.repeat(32)}`,
      stealthRecipient: '0x1111111111111111111111111111111111111111',
      vaultAddress: '0x3333333333333333333333333333333333333333',
      amountWei: '100000000000000000',
      deadline: Math.floor(Date.now() / 1000) + 600,
    }),
  });

  try {
    failNextSignature = true;
    const failed = await request();
    assert.equal(failed.status, 503);
    assert.deepEqual(await failed.json(), { ok: false, error: 'RELAYER_SIGNING_FAILED' });

    const retried = await request();
    assert.equal(retried.status, 200);
  } finally {
    delete process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN;
    delete process.env.FOGLAUNCH_VAULT_ADDRESS;
    failNextSignature = false;
  }
});
