import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPublicClient, createWalletClient, http, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet as viemBscTestnet } from 'viem/chains';
import { ZamaSDK, bscTestnet as zamaBscTestnet, memoryStorage } from '@zama-fhe/sdk';
import { createConfig } from '@zama-fhe/sdk/viem';
import { node as nodeRelayer } from '@zama-fhe/sdk/node';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const env = {};
for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const t = line.trim();
  if (!t || t.startsWith('#') || !t.includes('=')) continue;
  const idx = t.indexOf('=');
  env[t.slice(0, idx).trim()] = t.slice(idx + 1).trim();
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'deployments/97.json'), 'utf8'));
const rpcUrl = env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet.bnbchain.org';
const account = privateKeyToAccount(env.FOGLAUNCH_PRIVATE_KEY);
const publicClient = createPublicClient({ chain: viemBscTestnet, transport: http(rpcUrl) });
const walletClient = createWalletClient({ account, chain: viemBscTestnet, transport: http(rpcUrl) });

const chainId = await publicClient.getChainId();
if (Number(chainId) !== 97) throw new Error(`Expected chain 97, got ${chainId}`);

const FHE_ABI = parseAbi([
  'function submitBid(bytes32 bidPercent, bytes32 faction, bytes inputProof)',
  'function hasSubmitted(address) view returns (bool)',
  'function participantCount() view returns (uint256)',
  'function encryptedTotalBid() view returns (bytes32)',
  'function encryptedRedScore() view returns (bytes32)',
]);

const config = createConfig({
  chains: [zamaBscTestnet],
  publicClient,
  walletClient,
  storage: memoryStorage,
  relayers: { [zamaBscTestnet.id]: nodeRelayer({ timeout: 60_000 }) },
});

const sdk = new ZamaSDK(config);
const t0 = Date.now();
try {
  const enc = await sdk.encrypt({
    values: [
      { value: 75n, type: 'euint64' },
      { value: 0n, type: 'euint64' },
    ],
    contractAddress: manifest.proxies.fhe,
    userAddress: account.address,
  });
  const encryptMs = Date.now() - t0;

  const toHex32 = (v) =>
    typeof v === 'string'
      ? v.startsWith('0x')
        ? v
        : `0x${v}`
      : `0x${Buffer.from(v).toString('hex').padStart(64, '0')}`;
  const toHex = (v) =>
    typeof v === 'string' ? (v.startsWith('0x') ? v : `0x${v}`) : `0x${Buffer.from(v).toString('hex')}`;

  const h0 = toHex32(enc.encryptedValues[0]);
  const h1 = toHex32(enc.encryptedValues[1]);
  const proof = toHex(enc.inputProof);

  const txStart = Date.now();
  const hash = await walletClient.writeContract({
    address: manifest.proxies.fhe,
    abi: FHE_ABI,
    functionName: 'submitBid',
    args: [h0, h1, proof],
    gasPrice: 150_000_000n,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const txMs = Date.now() - txStart;

  const [submitted, count, totalHandle, redHandle] = await Promise.all([
    publicClient.readContract({ address: manifest.proxies.fhe, abi: FHE_ABI, functionName: 'hasSubmitted', args: [account.address] }),
    publicClient.readContract({ address: manifest.proxies.fhe, abi: FHE_ABI, functionName: 'participantCount' }),
    publicClient.readContract({ address: manifest.proxies.fhe, abi: FHE_ABI, functionName: 'encryptedTotalBid' }),
    publicClient.readContract({ address: manifest.proxies.fhe, abi: FHE_ABI, functionName: 'encryptedRedScore' }),
  ]);

  const out = {
    status: receipt.status === 'success' ? 'pass' : 'reverted',
    chainId: 97,
    fheProxy: manifest.proxies.fhe,
    participant: account.address,
    encryptMs,
    txMs,
    hash,
    blockNumber: receipt.blockNumber.toString(),
    gasUsed: receipt.gasUsed.toString(),
    explorerUrl: `https://testnet.bscscan.com/tx/${hash}`,
    onChainState: {
      hasSubmitted: submitted,
      participantCount: count.toString(),
      encryptedTotalBidHandle: totalHandle,
      encryptedRedScoreHandle: redHandle,
    },
  };

  fs.mkdirSync(path.join(ROOT, 'evidence/phase-2'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'evidence/phase-2/zama-live-97.json'), JSON.stringify(out, null, 2) + '\n');
  console.log(JSON.stringify(out, null, 2));
} finally {
  sdk.dispose();
}
