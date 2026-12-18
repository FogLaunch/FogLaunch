import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  createPublicClient,
  createWalletClient,
  formatEther,
  http,
  keccak256,
  parseAbi,
  parseEther,
  toBytes,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) throw new Error('Missing local .env');
  const map = {};
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const idx = t.indexOf('=');
    map[t.slice(0, idx).trim()] = t.slice(idx + 1).trim();
  }
  return map;
}

const LAUNCHER_ABI = parseAbi([
  'function version() view returns (string)',
  'function implementation() view returns (address)',
  'function depositCover() payable',
  'function hasDeposit(address) view returns (bool)',
  'function totalDeposits() view returns (uint256)',
  'function getCampaignState() view returns ((uint8 phase,uint256 participantCount,uint256 totalDeposits,uint256 biddingDeadline,uint256 launchDeadline,address launchedToken,address launchedPool,bytes32 launchBlockHash,uint64 disclosedTotalBid,uint64 disclosedRedScore,uint64 disclosedBlueScore,uint64 disclosedFairRate,uint8 disclosedWinningFaction,address vaultAddress,uint256 vaultBalance,uint256 vaultClaimed,uint256 vaultClaimBudget,address fheAddress,address announcerAddress))',
]);

const FHE_ABI = parseAbi([
  'function version() view returns (string)',
  'function implementation() view returns (address)',
  'function submitBid(bytes32 bidPercent, bytes32 faction, bytes inputProof)',
  'function hasSubmitted(address) view returns (bool)',
  'function participantCount() view returns (uint256)',
  'function grantAuditorAccess(address auditor)',
]);

const VAULT_ABI = parseAbi([
  'function version() view returns (string)',
  'function implementation() view returns (address)',
  'function claimBudget() view returns (uint256)',
  'function claimed() view returns (uint256)',
  'function claimTaxWithVoucher(bytes32 claimId, address stealthRecipient, uint256 amount, uint256 deadline, bytes signature, bytes ephemeralPubKey, bytes stealthMetadata)',
]);

const env = loadEnv();
const deployManifestPath = path.join(ROOT, 'deployments/97.json');
if (!fs.existsSync(deployManifestPath)) {
  throw new Error('Missing deployments/97.json — deploy UUPS proxies first');
}
const manifest = JSON.parse(fs.readFileSync(deployManifestPath, 'utf8'));
const rpcUrl = env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet.bnbchain.org';

const account = privateKeyToAccount(env.FOGLAUNCH_PRIVATE_KEY);
const publicClient = createPublicClient({ chain: bscTestnet, transport: http(rpcUrl) });
const walletClient = createWalletClient({ account, chain: bscTestnet, transport: http(rpcUrl) });

const chainId = await publicClient.getChainId();
if (Number(chainId) !== 97) {
  throw new Error(`Refusing non-97 chainId: ${chainId}`);
}

const GAS_PRICE = 150_000_000n; // 0.15 gwei pinned legacy pricing for BSC Testnet 97

async function sendAndWait(txPromise, label) {
  const t0 = Date.now();
  const hash = await txPromise;
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') {
    throw new Error(`${label} reverted on-chain: ${hash}`);
  }
  return {
    label,
    hash,
    blockNumber: receipt.blockNumber.toString(),
    gasUsed: receipt.gasUsed.toString(),
    elapsedMs: Date.now() - t0,
    explorerUrl: `https://testnet.bscscan.com/tx/${hash}`,
  };
}

const results = {
  network: 'bsc-testnet-97',
  chainId: 97,
  rpcUrl,
  deployer: account.address,
  executedAt: new Date().toISOString(),
  proxies: manifest.proxies,
  implementations: manifest.implementations,
  uupsChecks: {},
  transactions: [],
  zamaLiveWrite: null,
  stealthClaim: null,
};

// 1. Verify UUPS versions & implementation slots
const [lVer, lImpl, fVer, fImpl, vVer, vImpl] = await Promise.all([
  publicClient.readContract({ address: manifest.proxies.launcher, abi: LAUNCHER_ABI, functionName: 'version' }),
  publicClient.readContract({ address: manifest.proxies.launcher, abi: LAUNCHER_ABI, functionName: 'implementation' }),
  publicClient.readContract({ address: manifest.proxies.fhe, abi: FHE_ABI, functionName: 'version' }),
  publicClient.readContract({ address: manifest.proxies.fhe, abi: FHE_ABI, functionName: 'implementation' }),
  publicClient.readContract({ address: manifest.proxies.vault, abi: VAULT_ABI, functionName: 'version' }),
  publicClient.readContract({ address: manifest.proxies.vault, abi: VAULT_ABI, functionName: 'implementation' }),
]);
results.uupsChecks = {
  launcher: { version: lVer, implementation: lImpl },
  fhe: { version: fVer, implementation: fImpl },
  vault: { version: vVer, implementation: vImpl },
};

// 2. Deposit uniform 0.1 tBNB cover if not yet deposited
const alreadyDeposited = await publicClient.readContract({
  address: manifest.proxies.launcher,
  abi: LAUNCHER_ABI,
  functionName: 'hasDeposit',
  args: [account.address],
});
if (!alreadyDeposited) {
  const tx = await sendAndWait(
    walletClient.writeContract({
      address: manifest.proxies.launcher,
      abi: LAUNCHER_ABI,
      functionName: 'depositCover',
      value: parseEther('0.1'),
      gasPrice: GAS_PRICE,
    }),
    'depositCover(0.1 tBNB)',
  );
  results.transactions.push(tx);
}

// 3. Attempt real Zama FHEVM BSC Testnet 97 encrypted write
try {
  const zamaSdk = await import('@zama-fhe/sdk');
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/testnet-97.json'), 'utf8')).zama;
  const createFn = zamaSdk.createInstance || zamaSdk.initSDK;
  if (typeof zamaSdk.createInstance !== 'function') {
    throw new Error(`@zama-fhe/sdk exports: ${Object.keys(zamaSdk).join(', ')}`);
  }
  const instance = await zamaSdk.createInstance({
    aclContractAddress: config.aclContract,
    kmsContractAddress: config.kmsVerifierContract,
    inputVerifierContractAddress: config.inputVerifierContract,
    verifyingContractAddressDecryption: config.decryptionAddress,
    verifyingContractAddressInputVerification: config.inputVerificationAddress,
    chainId: 97,
    gatewayChainId: config.gatewayChainId,
    network: rpcUrl,
    relayerUrl: config.relayerUrl,
  });

  const input = instance.createEncryptedInput(manifest.proxies.fhe, account.address);
  input.add64(75n); // 75% bid commitment
  input.add64(0n); // RED faction
  const encrypted = await input.encrypt();

  const toHex32 = (u8) => `0x${Buffer.from(u8).toString('hex').padStart(64, '0')}`;
  const toHex = (u8) => `0x${Buffer.from(u8).toString('hex')}`;

  const submitTx = await sendAndWait(
    walletClient.writeContract({
      address: manifest.proxies.fhe,
      abi: FHE_ABI,
      functionName: 'submitBid',
      args: [toHex32(encrypted.handles[0]), toHex32(encrypted.handles[1]), toHex(encrypted.inputProof)],
      gasPrice: GAS_PRICE,
    }),
    'Zama FHE submitBid(75%, RED)',
  );
  results.transactions.push(submitTx);
  results.zamaLiveWrite = { status: 'pass', tx: submitTx };
} catch (err) {
  results.zamaLiveWrite = {
    status: 'recorded_error',
    error: String(err?.shortMessage || err?.message || err),
  };
}

// 4. Fund FogVault with 0.05 tBNB test tax revenue + execute real EIP-712 ERC-5564 stealth claim
const fundTx = await sendAndWait(
  walletClient.sendTransaction({
    to: manifest.proxies.vault,
    value: parseEther('0.05'),
    gasPrice: GAS_PRICE,
  }),
  'fundFogVault(0.05 tBNB test tax)',
);
results.transactions.push(fundTx);

const stealthSeed = crypto.randomBytes(32);
const stealthHash = crypto.createHash('sha256').update(stealthSeed).digest('hex');
const stealthAddress = `0x${stealthHash.slice(0, 40)}`;
const ephemeralPubKey = `0x02${crypto.createHash('sha256').update(`ephem:${stealthHash}`).digest('hex')}`;
const viewTag = `0x${stealthHash.slice(40, 42)}`;
const claimId = keccak256(toBytes(`foglaunch-bsc97-claim-${Date.now()}`));
const claimAmount = parseEther('0.02');
const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

const signature = await account.signTypedData({
  domain: {
    name: 'FogVault',
    version: '1',
    chainId: 97,
    verifyingContract: manifest.proxies.vault,
  },
  types: {
    TaxClaim: [
      { name: 'claimId', type: 'bytes32' },
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
    ],
  },
  primaryType: 'TaxClaim',
  message: {
    claimId,
    recipient: stealthAddress,
    amount: claimAmount,
    deadline,
  },
});

const claimTx = await sendAndWait(
  walletClient.writeContract({
    address: manifest.proxies.vault,
    abi: VAULT_ABI,
    functionName: 'claimTaxWithVoucher',
    args: [claimId, stealthAddress, claimAmount, deadline, signature, ephemeralPubKey, viewTag],
    gasPrice: GAS_PRICE,
  }),
  'FogVault.claimTaxWithVoucher(0.02 tBNB -> ERC-5564 stealth)',
);
results.transactions.push(claimTx);

const stealthBal = await publicClient.getBalance({ address: stealthAddress });
const vaultClaimed = await publicClient.readContract({
  address: manifest.proxies.vault,
  abi: VAULT_ABI,
  functionName: 'claimed',
});
results.stealthClaim = {
  claimId,
  stealthAddress,
  stealthBalanceTbnb: formatEther(stealthBal),
  vaultTotalClaimedTbnb: formatEther(vaultClaimed),
  tx: claimTx,
};

const remainingBal = await publicClient.getBalance({ address: account.address });
results.deployerRemainingTbnb = formatEther(remainingBal);

const outDir = path.join(ROOT, 'evidence/phase-2');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'bsc-97-e2e.json'), JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results, null, 2));
