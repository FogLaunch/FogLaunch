import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createPublicClient, http as viemHttp, isAddress, keccak256, parseAbi, zeroAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const EXPECTED_CHAIN_ID = 97;
const MAX_BODY_BYTES = 16 * 1024;
const CACHE_TTL_MS = 2000;
const RPC_BUDGET_MS = 4200;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 60;
const MAX_VOUCHER_TTL_SEC = 86_400; // 24 hours max voucher lifetime
const MAX_NONCE_CACHE = 10_000;
const MAX_RATE_BUCKETS = 1_000;

const RPC_URLS = (
  process.env.BSC_TESTNET_RPC_URLS ||
  [
    process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet.bnbchain.org',
    'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
    'https://data-seed-prebsc-2-s1.bnbchain.org:8545',
  ].join(',')
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
  .slice(0, 3);

const LAUNCHER_ABI = parseAbi([
  'function getCampaignState() view returns ((uint8 phase,uint256 participantCount,uint256 totalDeposits,uint256 biddingDeadline,uint256 launchDeadline,address launchedToken,address launchedPool,bytes32 launchBlockHash,uint64 disclosedTotalBid,uint64 disclosedRedScore,uint64 disclosedBlueScore,uint64 disclosedFairRate,uint8 disclosedWinningFaction,address vaultAddress,uint256 vaultBalance,uint256 vaultClaimed,uint256 vaultClaimBudget,address fheAddress,address announcerAddress))',
  'function tokenName() view returns (string)',
  'function tokenSymbol() view returns (string)',
  'function metadataCid() view returns (string)',
  'function buyTaxBps() view returns (uint16)',
  'function sellTaxBps() view returns (uint16)',
]);

const PHASE_NAMES = ['Bidding', 'Settled', 'Launched', 'Refunding'];

const configJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/testnet-97.json'), 'utf8'));

function parseNymRoutingReport() {
  const reportPath = path.join(ROOT, 'evidence/phase-0/nym-routing-report.json');
  if (!fs.existsSync(reportPath)) return null;
  const raw = fs.readFileSync(reportPath, 'utf8');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  return JSON.parse(raw.slice(start, end + 1));
}

function readJsonSafe(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  try {
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    return null;
  }
}

const stateCache = { value: null, expiresAt: 0, pending: null };
const rateBuckets = new Map();
const usedNonces = new Map();

function getRelayerAccount() {
  const pk = (process.env.FOGLAUNCH_RELAYER_PRIVATE_KEY || '').trim();
  if (!pk) return null;
  if (!/^0x[0-9a-fA-F]{64}$/.test(pk)) return null;
  return privateKeyToAccount(pk);
}

function checkRateLimit(clientKey) {
  const now = Date.now();
  const bucket = rateBuckets.get(clientKey);
  if (!bucket || now > bucket.resetAt) {
    if (!bucket && rateBuckets.size >= MAX_RATE_BUCKETS) {
      for (const [key, entry] of rateBuckets) {
        if (now > entry.resetAt) rateBuckets.delete(key);
      }
      if (rateBuckets.size >= MAX_RATE_BUCKETS) {
        const oldest = rateBuckets.keys().next().value;
        if (oldest !== undefined) rateBuckets.delete(oldest);
      }
    }
    rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_MAX_REQ) return false;
  bucket.count += 1;
  return true;
}

function pruneUsedNonces(nowSec) {
  for (const [claimId, deadline] of usedNonces) {
    if (deadline < nowSec) usedNonces.delete(claimId);
  }
}

function isAuthorizedVoucherRequest(req) {
  const expected = (process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN || '').trim();
  if (!expected) return false;
  const auth = String(req.headers.authorization || '').trim();
  if (!auth.startsWith('Bearer ')) return false;
  const provided = auth.slice(7).trim();
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

async function readChainState() {
  if (stateCache.value && Date.now() < stateCache.expiresAt) {
    return { ...stateCache.value, cached: true };
  }
  if (!stateCache.pending) {
    stateCache.pending = fetchChainStateWithFailover().finally(() => {
      stateCache.pending = null;
    });
  }
  return stateCache.pending;
}

async function fetchChainStateWithFailover() {
  const launcherAddress = (process.env.FOGLAUNCH_LAUNCHER_ADDRESS || '').trim();
  const end = Date.now() + RPC_BUDGET_MS;
  for (const [index, rpcUrl] of RPC_URLS.entries()) {
    const remaining = end - Date.now();
    if (remaining <= 0) break;
    const timeout = Math.ceil(remaining / (RPC_URLS.length - index));
    const signal = AbortSignal.timeout(timeout);
    try {
      const client = createPublicClient({
        chain: bscTestnet,
        transport: viemHttp(rpcUrl, { timeout, retryCount: 0, fetchOptions: { signal } }),
      });

      const [chainId, blockNumber] = await Promise.all([client.getChainId(), client.getBlockNumber()]);
      if (Number(chainId) !== EXPECTED_CHAIN_ID) {
        throw new Error(`Unexpected chainId ${chainId}, expected ${EXPECTED_CHAIN_ID}`);
      }

      let campaign = null;
      let chainStatus = 'awaiting_deployment';

      if (launcherAddress && isAddress(launcherAddress)) {
        const [snapshot, name, symbol, metadataCid, buyTaxBps, sellTaxBps] = await Promise.all([
          client.readContract({ address: launcherAddress, blockNumber, abi: LAUNCHER_ABI, functionName: 'getCampaignState' }),
          client.readContract({ address: launcherAddress, blockNumber, abi: LAUNCHER_ABI, functionName: 'tokenName' }),
          client.readContract({ address: launcherAddress, blockNumber, abi: LAUNCHER_ABI, functionName: 'tokenSymbol' }),
          client.readContract({ address: launcherAddress, blockNumber, abi: LAUNCHER_ABI, functionName: 'metadataCid' }),
          client.readContract({ address: launcherAddress, blockNumber, abi: LAUNCHER_ABI, functionName: 'buyTaxBps' }),
          client.readContract({ address: launcherAddress, blockNumber, abi: LAUNCHER_ABI, functionName: 'sellTaxBps' }),
        ]);

        const launchedToken = snapshot.launchedToken === zeroAddress ? null : snapshot.launchedToken;
        const launchedPool = snapshot.launchedPool === zeroAddress ? null : snapshot.launchedPool;
        chainStatus = launchedToken ? 'launched' : 'deployed';

        campaign = {
          launcherAddress,
          phase: PHASE_NAMES[Number(snapshot.phase)] || 'Unknown',
          phaseCode: Number(snapshot.phase),
          tokenName: name,
          tokenSymbol: symbol,
          metadataCid,
          buyTaxBps: Number(buyTaxBps),
          sellTaxBps: Number(sellTaxBps),
          participantCount: Number(snapshot.participantCount),
          totalDepositsWei: snapshot.totalDeposits.toString(),
          biddingDeadline: Number(snapshot.biddingDeadline),
          launchDeadline: Number(snapshot.launchDeadline),
          launchedToken,
          launchedPool,
          launchBlockHash: snapshot.launchBlockHash,
          disclosedTotalBid: Number(snapshot.disclosedTotalBid),
          disclosedRedScore: Number(snapshot.disclosedRedScore),
          disclosedBlueScore: Number(snapshot.disclosedBlueScore),
          disclosedFairRate: Number(snapshot.disclosedFairRate),
          disclosedWinningFaction:
            Number(snapshot.phase) === 1 || Number(snapshot.phase) === 2
              ? (Number(snapshot.disclosedWinningFaction) === 1 ? 'BLUE' : 'RED')
              : null,
          vaultAddress: snapshot.vaultAddress,
          vaultBalanceWei: snapshot.vaultBalance.toString(),
          vaultClaimedWei: snapshot.vaultClaimed.toString(),
          vaultClaimBudgetWei: snapshot.vaultClaimBudget.toString(),
          fheAddress: snapshot.fheAddress,
          announcerAddress: snapshot.announcerAddress,
        };
      }

      const payload = {
        ok: true,
        chainId: EXPECTED_CHAIN_ID,
        chainStatus,
        blockNumber: blockNumber.toString(),
        rpcUsed: null,
        syncedAt: new Date().toISOString(),
        config: {
          flapPortal: configJson.flap.poolLaunchPortal,
          tokenDockRouter: configJson.flap.tokenDockRouter,
          zamaCusdMock: configJson.zama.cUSDCMock,
          zamaAcl: configJson.zama.aclContract,
          zamaExecutor: configJson.zama.fhevmExecutorContract,
          zamaKms: configJson.zama.kmsVerifierContract,
          metadataCid: configJson.flapMetadata.verifiedMetadataCid,
          imageCid: configJson.flapMetadata.verifiedImageCid,
        },
        campaign,
        cached: false,
      };

      stateCache.value = payload;
      stateCache.expiresAt = Date.now() + CACHE_TTL_MS;
      return payload;
    } catch {
      // Try the next configured testnet endpoint without returning provider details.
      continue;
    }
  }

  return {
    ok: false,
    chainId: EXPECTED_CHAIN_ID,
    chainStatus: 'rpc_unavailable',
    blockNumber: null,
    rpcUsed: null,
    syncedAt: new Date().toISOString(),
    error: 'All BSC Testnet 97 RPC nodes failed',
    campaign: null,
  };
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': process.env.FOGLAUNCH_CORS_ORIGIN || '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization, x-foglaunch-route',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    ...extraHeaders,
  });
  res.end(body);
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];
    req.on('data', (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        resolve(parsed);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

export function createServer(options = {}) {
  const startedAt = Date.now();
  const nymReport = parseNymRoutingReport();
  const relayerAccount = options.relayerAccount ?? getRelayerAccount();

  return http.createServer({
    headersTimeout: 10_000,
    requestTimeout: 15_000,
    keepAliveTimeout: 5_000,
  }, async (req, res) => {
    const pathname = (req.url || '/').split('?', 1)[0];

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': process.env.FOGLAUNCH_CORS_ORIGIN || '*',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'content-type, authorization, x-foglaunch-route',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
      });
      res.end();
      return;
    }

    if (req.method === 'GET' && (pathname === '/health' || pathname === '/api/health')) {
      sendJson(
        res,
        200,
        {
          ok: true,
          service: 'foglaunch-relayer',
          chainId: EXPECTED_CHAIN_ID,
          uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
          rpcCount: RPC_URLS.length,
          launcherConfigured: Boolean((process.env.FOGLAUNCH_LAUNCHER_ADDRESS || '').trim()),
          relayerSignerConfigured: Boolean(relayerAccount),
          voucherAuthConfigured: Boolean((process.env.FOGLAUNCH_VOUCHER_AUTH_TOKEN || '').trim()),
          nymReportAvailable: Boolean(nymReport),
          timestamp: new Date().toISOString(),
        },
        { 'cache-control': 'no-store' },
      );
      return;
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      const state = await readChainState();
      const cacheHeader = state.ok ? 'public, s-maxage=1, stale-while-revalidate=2' : 'no-store';
      sendJson(res, state.ok ? 200 : 503, state, { 'cache-control': cacheHeader });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/routing-report') {
      if (!nymReport) {
        sendJson(res, 404, { ok: false, error: 'ROUTING_REPORT_UNAVAILABLE' });
        return;
      }
      sendJson(res, 200, nymReport, { 'cache-control': 'public, max-age=60' });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/evidence') {
      sendJson(
        res,
        200,
        {
          ok: true,
          chainId: EXPECTED_CHAIN_ID,
          bscRead: readJsonSafe('evidence/phase-0/bsc-read.json'),
          flapGateway: readJsonSafe('evidence/phase-0/flap-gateway.json'),
          nymRoutingReport: nymReport,
        },
        { 'cache-control': 'public, max-age=60' },
      );
      return;
    }

    if (req.method === 'POST' && pathname === '/api/relayer/voucher') {
      res.setHeader('cache-control', 'no-store');
      const clientKey = String(req.socket.remoteAddress || 'unknown');
      if (!checkRateLimit(clientKey)) {
        sendJson(res, 429, { ok: false, error: 'RATE_LIMITED' }, { 'cache-control': 'no-store' });
        return;
      }
      if (!isAuthorizedVoucherRequest(req)) {
        sendJson(res, 401, { ok: false, error: 'UNAUTHORIZED_VOUCHER_REQUEST' }, { 'cache-control': 'no-store' });
        return;
      }
      if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))) {
        sendJson(res, 415, { ok: false, error: 'UNSUPPORTED_MEDIA_TYPE' }, { 'cache-control': 'no-store' });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        const tooLarge = err.message === 'PAYLOAD_TOO_LARGE';
        sendJson(res, tooLarge ? 413 : 400, { ok: false, error: tooLarge ? 'PAYLOAD_TOO_LARGE' : 'INVALID_JSON' });
        return;
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        sendJson(res, 400, { ok: false, error: 'INVALID_JSON' });
        return;
      }

      const allowedFields = new Set([
        'claimType',
        'claimId',
        'stealthRecipient',
        'amountWei',
        'vaultAddress',
        'deadline',
        'ephemeralPubKey',
        'stealthMetadata',
      ]);
      if (Object.keys(body).some((field) => !allowedFields.has(field))) {
        sendJson(res, 400, { ok: false, error: 'INVALID_SCHEMA' }, { 'cache-control': 'no-store' });
        return;
      }

      const {
        claimType,
        claimId,
        stealthRecipient,
        amountWei,
        vaultAddress,
        deadline,
        ephemeralPubKey = '0x',
        stealthMetadata = '0x',
      } = body;
      if (claimType !== 'tax' && claimType !== 'reserve') {
        sendJson(res, 400, { ok: false, error: 'INVALID_CLAIM_TYPE' });
        return;
      }
      if (typeof claimId !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(claimId)) {
        sendJson(res, 400, { ok: false, error: 'INVALID_CLAIM_ID' });
        return;
      }
      if (typeof stealthRecipient !== 'string' || typeof vaultAddress !== 'string' ||
          !isAddress(stealthRecipient) || !isAddress(vaultAddress) || vaultAddress === zeroAddress ||
          stealthRecipient === zeroAddress || stealthRecipient.toLowerCase() === vaultAddress.toLowerCase()) {
        sendJson(res, 400, { ok: false, error: 'INVALID_ADDRESS' });
        return;
      }
      const configuredVault = (process.env.FOGLAUNCH_VAULT_ADDRESS || '').trim();
      if (!configuredVault || configuredVault.toLowerCase() !== vaultAddress.toLowerCase()) {
        sendJson(res, 400, { ok: false, error: 'VAULT_NOT_CONFIGURED' }, { 'cache-control': 'no-store' });
        return;
      }
      const isIntegerAmount = Number.isSafeInteger(amountWei) ||
        (typeof amountWei === 'string' && /^[0-9]{1,78}$/.test(amountWei));
      const amountBig = isIntegerAmount ? BigInt(amountWei) : 0n;
      if (amountBig <= 0n || amountBig > (1n << 256n) - 1n) {
        sendJson(res, 400, { ok: false, error: 'INVALID_AMOUNT' });
        return;
      }
      const nowSec = Math.floor(Date.now() / 1000);
      const deadlineNum = typeof deadline === 'string' && /^\d+$/.test(deadline) ? Number(deadline) : deadline;
      if (!Number.isInteger(deadlineNum) || deadlineNum <= nowSec || deadlineNum > nowSec + MAX_VOUCHER_TTL_SEC) {
        sendJson(res, 400, { ok: false, error: 'INVALID_DEADLINE' }, { 'cache-control': 'no-store' });
        return;
      }
      if (usedNonces.size >= MAX_NONCE_CACHE) pruneUsedNonces(nowSec);
      const normalizedClaimId = claimId.toLowerCase();
      if (usedNonces.has(normalizedClaimId)) {
        sendJson(res, 409, { ok: false, error: 'CLAIM_ID_REPLAY' });
        return;
      }
      if (usedNonces.size >= MAX_NONCE_CACHE) {
        sendJson(res, 503, { ok: false, error: 'NONCE_CAPACITY_REACHED' }, { 'cache-control': 'no-store' });
        return;
      }
      if (!relayerAccount) {
        sendJson(res, 503, {
          ok: false,
          error: 'RELAYER_SIGNER_UNCONFIGURED',
        });
        return;
      }

      if (
        typeof ephemeralPubKey !== 'string' ||
        typeof stealthMetadata !== 'string' ||
        !/^0x(?:[0-9a-fA-F]{2})*$/.test(ephemeralPubKey) ||
        !/^0x(?:[0-9a-fA-F]{2})*$/.test(stealthMetadata) ||
        ephemeralPubKey.length > 514 ||
        stealthMetadata.length > 514
      ) {
        sendJson(res, 400, { ok: false, error: 'INVALID_STEALTH_DATA' }, { 'cache-control': 'no-store' });
        return;
      }
      const ephemeralPubKeyHash = keccak256(ephemeralPubKey);
      const stealthMetadataHash = keccak256(stealthMetadata);

      const primaryType = claimType === 'tax' ? 'TaxClaim' : 'ReserveClaim';
      usedNonces.set(normalizedClaimId, deadlineNum);
      let signature;
      try {
        signature = await relayerAccount.signTypedData({
          domain: {
            name: 'FogVault',
            version: '1',
            chainId: EXPECTED_CHAIN_ID,
            verifyingContract: vaultAddress,
          },
          types: {
            [primaryType]: [
              { name: 'claimId', type: 'bytes32' },
              { name: 'recipient', type: 'address' },
              { name: 'amount', type: 'uint256' },
              { name: 'deadline', type: 'uint256' },
              { name: 'ephemeralPubKeyHash', type: 'bytes32' },
              { name: 'stealthMetadataHash', type: 'bytes32' },
            ],
          },
          primaryType,
          message: {
            claimId,
            recipient: stealthRecipient,
            amount: amountBig,
            deadline: BigInt(deadlineNum),
            ephemeralPubKeyHash,
            stealthMetadataHash,
          },
        });
      } catch {
        usedNonces.delete(normalizedClaimId);
        sendJson(res, 503, { ok: false, error: 'RELAYER_SIGNING_FAILED' }, { 'cache-control': 'no-store' });
        return;
      }
      sendJson(
        res,
        200,
        {
          ok: true,
          chainId: EXPECTED_CHAIN_ID,
          claimType,
          claimId,
          stealthRecipient,
          amountWei: amountBig.toString(),
          deadline: deadlineNum,
          ephemeralPubKeyHash,
          stealthMetadataHash,
          signer: relayerAccount.address,
          signature,
        },
        { 'cache-control': 'no-store' },
      );
      return;
    }

    sendJson(res, 404, { ok: false, error: 'NOT_FOUND' });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(
      JSON.stringify({
        event: 'foglaunch_relayer_started',
        host: HOST,
        port: PORT,
        chainId: EXPECTED_CHAIN_ID,
        rpcCount: RPC_URLS.length,
      }),
    );
  });
}
