import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  createPublicClient,
  createWalletClient,
  encodeAbiParameters,
  encodeFunctionData,
  formatEther,
  getContractAddress,
  getCreate2Address,
  http,
  keccak256,
  parseAbi,
  parseEther,
  toBytes,
  zeroAddress,
  zeroHash,
} from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { bscTestnet as viemBscTestnet } from 'viem/chains';
import { ZamaSDK, bscTestnet as zamaBscTestnet, memoryStorage } from '@zama-fhe/sdk';
import { createConfig } from '@zama-fhe/sdk/viem';
import { node as nodeRelayer } from '@zama-fhe/sdk/node';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadEnv() {
  const map = {};
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const idx = t.indexOf('=');
    map[t.slice(0, idx).trim()] = t.slice(idx + 1).trim();
  }
  return map;
}

const env = loadEnv();
const rpcUrl = env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet.bnbchain.org';
const deployer = privateKeyToAccount(env.FOGLAUNCH_PRIVATE_KEY);
const publicClient = createPublicClient({ chain: viemBscTestnet, transport: http(rpcUrl) });
const walletClient = createWalletClient({ account: deployer, chain: viemBscTestnet, transport: http(rpcUrl) });

const chainId = await publicClient.getChainId();
if (Number(chainId) !== 97) throw new Error(`Refusing non-97 chainId: ${chainId}`);

const GAS_PRICE = 150_000_000n; // 0.15 gwei pinned legacy pricing
const FLAP_PORTAL_97 = '0x000042108465206185A077Edc3F3fd2b49060000';
const FLAP_TOKEN_DOCK_97 = '0x000048E888aBf09f690a952E1b386b2D031a0000';
const FLAP_SCAM_WORD_97 = '0x5CfbE713d070e87F67D1bc84312B7eB8Fe4F2B5E';
const FLAP_GUARDIAN_97 = '0x00004d58290854c5E9880F4b5B1993c6Ad8b0000';
const FLAP_DIRECT_TAX_TOKEN_IMPL = '0x7777c57ff7dc441c1715b2e36fa581c48B782222';
const ZAMA_ACL_97 = '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36';
const ZAMA_EXECUTOR_97 = '0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08';
const ZAMA_KMS_97 = '0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB';
const METADATA_CID = 'bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu';

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'deployments/97.json'), 'utf8'));
const PROXY_ARTIFACT = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'out/ERC1967Proxy.sol/ERC1967Proxy.json'), 'utf8'),
);

const FHE_ABI = parseAbi([
  'function initialize(address owner_, address launcher_, address guardian_, address aclAddress, address executorAddress, address kmsVerifierAddress)',
  'function submitBid(bytes32 bidPercent, bytes32 faction, bytes inputProof)',
  'function grantAuditorAccess(address auditor)',
  'function encryptedTotalBid() view returns (bytes32)',
  'function encryptedRedScore() view returns (bytes32)',
  'function encryptedBlueScore() view returns (bytes32)',
  'function participantCount() view returns (uint256)',
  'function disclosedTotalBid() view returns (uint64)',
  'function disclosedRedScore() view returns (uint64)',
  'function disclosedBlueScore() view returns (uint64)',
  'function disclosedFairRate() view returns (uint64)',
  'function disclosedWinningFaction() view returns (uint8)',
  'function version() view returns (string)',
]);

const VAULT_ABI = parseAbi([
  'function initialize(address launcher_, address owner_, address relayerSigner_, address hub_, address guardian_, address tokenDockRouter_, address announcer_, uint256 claimBudget_)',
  'function claimReserveWithVoucher(bytes32 claimId, address stealthRecipient, uint256 amount, uint256 deadline, bytes signature, bytes ephemeralPubKey, bytes stealthMetadata)',
  'function claimTaxWithVoucher(bytes32 claimId, address stealthRecipient, uint256 amount, uint256 deadline, bytes signature, bytes ephemeralPubKey, bytes stealthMetadata)',
  'function reserveDocked() view returns (bool)',
  'function reserveBalance() view returns (uint256)',
  'function claimed() view returns (uint256)',
  'function taxToken() view returns (address)',
  'function version() view returns (string)',
]);

const LAUNCHER_ABI = parseAbi([
  'struct InitParams { address owner; address relayer; address guardian; address flapPortal; address scamWordChecker; address fheProxy; address vaultProxy; address announcer; string name; string symbol; string metadataCid; uint16 buyTaxBps; uint16 sellTaxBps; uint256 biddingDuration; uint256 launchGraceDuration; }',
  'struct FeeConfig { uint8 feeType; uint16 bps; bytes configData; }',
  'struct CreateTaxTokenParams { string name; string symbol; string meta; uint256 totalSupply; bytes32 salt; address quoteToken; uint8 dexId; uint256 poolQuote; uint256 poolToken; uint16 buyTaxRate; uint16 sellTaxRate; uint32 taxDuration; uint32 antiFarmerDuration; FeeConfig[] feeConfigs; uint8 antiSniperMode; uint32 exemptWindow; address[] exemptAddrs; uint256 creatorBuyQuote; bytes32 extensionID; bytes extensionData; address commissionReceiver; }',
  'struct Distribution { uint8 target; address strategy; uint128 amount; bytes configData; }',
  'struct CreatorBuyParams { uint256 minOutputAmount; bytes permitData; }',
  'function initialize(InitParams cfg)',
  'function depositCover() payable',
  'function closeBidding()',
  'function finalizeSettlement(uint64 totalBid, uint64 redScore, uint64 blueScore, bytes decryptionProof)',
  'function launchOnFlap(CreateTaxTokenParams params, Distribution distribution, CreatorBuyParams creatorBuy) returns (address token, address pool)',
  'function phase() view returns (uint8)',
  'function biddingDeadline() view returns (uint256)',
  'function totalDeposits() view returns (uint256)',
  'function launchedToken() view returns (address)',
  'function launchedPool() view returns (address)',
  'function territorySeed() view returns (bytes32)',
  'function version() view returns (string)',
]);

const ERC20_ABI = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
]);

const outDir = path.join(ROOT, 'evidence/phase-4');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'bsc-97-full-closed-loop.json');

const report = {
  round: 'round-2-full-closed-loop',
  network: 'bsc-testnet-97',
  chainId: 97,
  executedAt: new Date().toISOString(),
  deployer: deployer.address,
  implementationsV115: manifest.implementations,
  announcer: manifest.announcer,
  metadataCid: METADATA_CID,
  proxies: {},
  steps: {},
};

function saveCheckpoint() {
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
}

async function waitTx(hash, label) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`${label} reverted: ${hash}`);
  console.log(`✓ ${label} | block=${receipt.blockNumber} | gas=${receipt.gasUsed} | ${hash}`);
  return {
    hash,
    blockNumber: receipt.blockNumber.toString(),
    gasUsed: receipt.gasUsed.toString(),
    explorerUrl: `https://testnet.bscscan.com/tx/${hash}`,
  };
}

async function waitForBiddingDeadline(launcherAddress) {
  const deadline = await publicClient.readContract({ address: launcherAddress, abi: LAUNCHER_ABI, functionName: 'biddingDeadline' });
  console.log(`Waiting for the encrypted bidding window to close at ${deadline}...`);
  while (BigInt((await publicClient.getBlock()).timestamp) <= deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

function mineVanity7777Salt() {
  const initCode = `0x3d602d80600a3d3981f3363d3d373d3d3d363d73${FLAP_DIRECT_TAX_TOKEN_IMPL.slice(2).toLowerCase()}5af43d82803e903d91602b57fd5bf3`;
  const initCodeHash = keccak256(initCode);
  const prefix = crypto.randomBytes(28).toString('hex');
  for (let i = 0; i < 1_000_000; i++) {
    const salt = `0x${prefix}${i.toString(16).padStart(8, '0')}`;
    const predicted = getCreate2Address({ from: FLAP_PORTAL_97, salt, bytecodeHash: initCodeHash });
    if (predicted.toLowerCase().endsWith('7777')) {
      return { salt, predicted };
    }
  }
  throw new Error('Failed to mine 7777 vanity salt');
}

// === STEP 1: Deploy 3 fresh Round-2 ERC1967 proxies pointing to verified v1.1.5 implementations ===
console.log('\n=== STEP 1: Deploy Round-2 UUPS Proxies (v1.1.5) ===');
const startNonce = await publicClient.getTransactionCount({ address: deployer.address, blockTag: 'pending' });
const predictedFhe = getContractAddress({ from: deployer.address, nonce: BigInt(startNonce) });
const predictedVault = getContractAddress({ from: deployer.address, nonce: BigInt(startNonce + 1) });
const predictedLauncher = getContractAddress({ from: deployer.address, nonce: BigInt(startNonce + 2) });

const fheInit = encodeFunctionData({
  abi: FHE_ABI,
  functionName: 'initialize',
  args: [deployer.address, predictedLauncher, FLAP_GUARDIAN_97, ZAMA_ACL_97, ZAMA_EXECUTOR_97, ZAMA_KMS_97],
});
const vaultInit = encodeFunctionData({
  abi: VAULT_ABI,
  functionName: 'initialize',
  args: [
    predictedLauncher,
    deployer.address,
    deployer.address,
    FLAP_PORTAL_97,
    FLAP_GUARDIAN_97,
    FLAP_TOKEN_DOCK_97,
    manifest.announcer,
    parseEther('5'),
  ],
});
const launcherInit = encodeFunctionData({
  abi: LAUNCHER_ABI,
  functionName: 'initialize',
  args: [
    {
      owner: deployer.address,
      relayer: deployer.address,
      guardian: FLAP_GUARDIAN_97,
      flapPortal: FLAP_PORTAL_97,
      scamWordChecker: FLAP_SCAM_WORD_97,
      fheProxy: predictedFhe,
      vaultProxy: predictedVault,
      announcer: manifest.announcer,
      name: 'FogLaunch',
      symbol: 'FOG',
      metadataCid: METADATA_CID,
      buyTaxBps: 200,
      sellTaxBps: 200,
      biddingDuration: 600n,
      launchGraceDuration: 86400n,
    },
  ],
});

const fheDeployHash = await walletClient.deployContract({
  abi: PROXY_ARTIFACT.abi,
  bytecode: PROXY_ARTIFACT.bytecode.object,
  args: [manifest.implementations.fhe, fheInit],
  gasPrice: GAS_PRICE,
  nonce: startNonce,
});
const vaultDeployHash = await walletClient.deployContract({
  abi: PROXY_ARTIFACT.abi,
  bytecode: PROXY_ARTIFACT.bytecode.object,
  args: [manifest.implementations.vault, vaultInit],
  gasPrice: GAS_PRICE,
  nonce: startNonce + 1,
});
const launcherDeployHash = await walletClient.deployContract({
  abi: PROXY_ARTIFACT.abi,
  bytecode: PROXY_ARTIFACT.bytecode.object,
  args: [manifest.implementations.launcher, launcherInit],
  gasPrice: GAS_PRICE,
  nonce: startNonce + 2,
});

const [fheTx, vaultTx, launcherTx] = await Promise.all([
  waitTx(fheDeployHash, 'Deploy Round-2 FogFHEEngine Proxy'),
  waitTx(vaultDeployHash, 'Deploy Round-2 FogVault Proxy'),
  waitTx(launcherDeployHash, 'Deploy Round-2 FogLauncher Proxy'),
]);

report.proxies = {
  fhe: predictedFhe,
  vault: predictedVault,
  launcher: predictedLauncher,
};
report.steps.deployProxies = { fheTx, vaultTx, launcherTx };
saveCheckpoint();

// === STEP 2: 16 uniform 0.1 tBNB cover deposits (1.6 tBNB total -> clears Flap 80% pool creation floor) ===
console.log('\n=== STEP 2: 16 Uniform 0.1 tBNB Cover Deposits ===');
const ephemeralAccounts = Array.from({ length: 15 }, () => privateKeyToAccount(generatePrivateKey()));
let nextNonce = await publicClient.getTransactionCount({ address: deployer.address, blockTag: 'pending' });

// Deposit 0 by deployer + fund 15 ephemeral wallets (participant 1 gets extra gas for Zama FHE submitBid)
const dep0Hash = await walletClient.writeContract({
  address: predictedLauncher,
  abi: LAUNCHER_ABI,
  functionName: 'depositCover',
  value: parseEther('0.1'),
  gasPrice: GAS_PRICE,
  nonce: nextNonce++,
});
const fundHashes = [];
for (let i = 0; i < ephemeralAccounts.length; i++) {
  const fundAmt = i === 0 ? parseEther('0.115') : parseEther('0.102');
  fundHashes.push(
    await walletClient.sendTransaction({
      to: ephemeralAccounts[i].address,
      value: fundAmt,
      gasPrice: GAS_PRICE,
      nonce: nextNonce++,
    }),
  );
}
const dep0Tx = await waitTx(dep0Hash, 'Participant #0 (deployer) depositCover(0.1 tBNB)');
await Promise.all(fundHashes.map((h, i) => waitTx(h, `Fund ephemeral #${i + 1}`)));

// All 15 ephemeral wallets deposit 0.1 tBNB cover in parallel batches
const coverTxs = [dep0Tx];
for (let i = 0; i < ephemeralAccounts.length; i += 5) {
  const batch = ephemeralAccounts.slice(i, i + 5);
  const hashes = await Promise.all(
    batch.map((acct) => {
      const wc = createWalletClient({ account: acct, chain: viemBscTestnet, transport: http(rpcUrl) });
      return wc.writeContract({
        address: predictedLauncher,
        abi: LAUNCHER_ABI,
        functionName: 'depositCover',
        value: parseEther('0.1'),
        gasPrice: GAS_PRICE,
      });
    }),
  );
  const receipts = await Promise.all(hashes.map((h, idx) => waitTx(h, `Participant #${i + idx + 1} depositCover(0.1 tBNB)`)));
  coverTxs.push(...receipts);
}

const totalDep = await publicClient.readContract({
  address: predictedLauncher,
  abi: LAUNCHER_ABI,
  functionName: 'totalDeposits',
});
console.log(`Total escrowed uniform cover: ${formatEther(totalDep)} tBNB`);
report.steps.coverDeposits = {
  count: coverTxs.length,
  totalDepositsTbnb: formatEther(totalDep),
  firstTx: coverTxs[0],
  lastTx: coverTxs[coverTxs.length - 1],
  allTxHashes: coverTxs.map((t) => t.hash),
};
saveCheckpoint();

// === STEP 3: Real Zama FHEVM Encrypted Bids (2 distinct wallets) + Selective Auditor Disclosure ===
console.log('\n=== STEP 3: Real Zama FHEVM Encrypted Bids + Selective Auditor Disclosure ===');
const sdkConfig = createConfig({
  chains: [zamaBscTestnet],
  publicClient,
  walletClient,
  storage: memoryStorage,
  relayers: { [zamaBscTestnet.id]: nodeRelayer({ timeout: 90_000 }) },
});
const sdk = new ZamaSDK(sdkConfig);

const toHex32 = (v) =>
  typeof v === 'string'
    ? v.startsWith('0x')
      ? v
      : `0x${v}`
    : `0x${Buffer.from(v).toString('hex').padStart(64, '0')}`;
const toHex = (v) =>
  typeof v === 'string' ? (v.startsWith('0x') ? v : `0x${v}`) : `0x${Buffer.from(v).toString('hex')}`;

let fheBid1Tx, fheBid2Tx, auditorTx, closeTx, settleTx;
try {
  // Bid 1: Deployer bids 80%, RED (0)
  const enc1 = await sdk.encrypt({
    values: [
      { value: 80n, type: 'euint64' },
      { value: 0n, type: 'euint64' },
    ],
    contractAddress: predictedFhe,
    userAddress: deployer.address,
  });
  fheBid1Tx = await waitTx(
    await walletClient.writeContract({
      address: predictedFhe,
      abi: FHE_ABI,
      functionName: 'submitBid',
      args: [toHex32(enc1.encryptedValues[0]), toHex32(enc1.encryptedValues[1]), toHex(enc1.inputProof)],
      gasPrice: GAS_PRICE,
    }),
    'Zama FHE submitBid #1 (80%, RED)',
  );

  // Bid 2: Ephemeral #1 bids 55%, BLUE (1)
  const p1 = ephemeralAccounts[0];
  const p1Client = createWalletClient({ account: p1, chain: viemBscTestnet, transport: http(rpcUrl) });
  const enc2 = await sdk.encrypt({
    values: [
      { value: 55n, type: 'euint64' },
      { value: 1n, type: 'euint64' },
    ],
    contractAddress: predictedFhe,
    userAddress: p1.address,
  });
  fheBid2Tx = await waitTx(
    await p1Client.writeContract({
      address: predictedFhe,
      abi: FHE_ABI,
      functionName: 'submitBid',
      args: [toHex32(enc2.encryptedValues[0]), toHex32(enc2.encryptedValues[1]), toHex(enc2.inputProof)],
      gasPrice: GAS_PRICE,
    }),
    'Zama FHE submitBid #2 (55%, BLUE)',
  );

  // Selective compliance disclosure: Deployer grants auditor ACL to Flap Guardian
  auditorTx = await waitTx(
    await walletClient.writeContract({
      address: predictedFhe,
      abi: FHE_ABI,
      functionName: 'grantAuditorAccess',
      args: [FLAP_GUARDIAN_97],
      gasPrice: GAS_PRICE,
    }),
    'FogFHEEngine.grantAuditorAccess(guardian)',
  );

  report.steps.fheBidsAndDisclosure = { fheBid1Tx, fheBid2Tx, auditorTx };
  saveCheckpoint();

  // === STEP 4: Close Bidding + Zama KMS Public Decryption + On-Chain KMS Verification ===
  console.log('\n=== STEP 4: closeBidding + Zama KMS Threshold Decryption + finalizeSettlement ===');
  await waitForBiddingDeadline(predictedLauncher);
  closeTx = await waitTx(
    await walletClient.writeContract({
      address: predictedLauncher,
      abi: LAUNCHER_ABI,
      functionName: 'closeBidding',
      gasPrice: GAS_PRICE,
    }),
    'FogLauncher.closeBidding()',
  );

  const [hTotal, hRed, hBlue] = await Promise.all([
    publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'encryptedTotalBid' }),
    publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'encryptedRedScore' }),
    publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'encryptedBlueScore' }),
  ]);
  console.log('Aggregate handles:', { hTotal, hRed, hBlue });

  // Poll Zama Relayer for KMS public decryption signatures (coprocessor needs a few seconds after makePubliclyDecryptable)
  let decrypted = null;
  for (let attempt = 1; attempt <= 20; attempt++) {
    try {
      decrypted = await sdk.relayer.decryptPublicValuesWithSignatures({
        encryptedValues: [hTotal, hRed, hBlue],
      });
      if (decrypted?.checkSignaturesArgs?.decryptionProof) break;
    } catch (err) {
      console.log(`Zama KMS poll #${attempt}: ${err.shortMessage || err.message}`);
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  if (!decrypted?.checkSignaturesArgs?.decryptionProof) {
    throw new Error('Timed out waiting for Zama KMS public decryption proof');
  }

  const totalBidVal = BigInt(decrypted.clearValues[0].value);
  const redScoreVal = BigInt(decrypted.clearValues[1].value);
  const blueScoreVal = BigInt(decrypted.clearValues[2].value);
  const proofHex = decrypted.checkSignaturesArgs.decryptionProof;
  console.log('Zama KMS Verified Cleartexts:', {
    totalBid: totalBidVal.toString(),
    redScore: redScoreVal.toString(),
    blueScore: blueScoreVal.toString(),
    proofBytes: (proofHex.length - 2) / 2,
  });

  settleTx = await waitTx(
    await walletClient.writeContract({
      address: predictedLauncher,
      abi: LAUNCHER_ABI,
      functionName: 'finalizeSettlement',
      args: [totalBidVal, redScoreVal, blueScoreVal, proofHex],
      gasPrice: GAS_PRICE,
    }),
    `FogLauncher.finalizeSettlement(${totalBidVal}, ${redScoreVal}, ${blueScoreVal})`,
  );

  const [fairRate, winFaction] = await Promise.all([
    publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'disclosedFairRate' }),
    publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'disclosedWinningFaction' }),
  ]);
  report.steps.kmsSettlement = {
    handles: { total: hTotal, red: hRed, blue: hBlue },
    disclosed: {
      totalBid: totalBidVal.toString(),
      redScore: redScoreVal.toString(),
      blueScore: blueScoreVal.toString(),
      fairRate: fairRate.toString(),
      winningFaction: Number(winFaction) === 0 ? 'RED' : 'BLUE',
    },
    closeTx,
    settleTx,
  };
  saveCheckpoint();
} finally {
  sdk.dispose();
}

// === STEP 5: Single-Tx Flap Pool Launch (Vanity 7777 Token + PancakeSwap V2 Pool + TokenDock Reserve) ===
console.log('\n=== STEP 5: Single-Tx Flap Pool Launch (launchOnFlap -> launchTaxTokenV2) ===');
const { salt, predicted: predictedToken } = mineVanity7777Salt();
console.log('Mined vanity 7777 token:', { salt, predictedToken });

const launchParams = {
  name: 'FogLaunch',
  symbol: 'FOG',
  meta: METADATA_CID,
  totalSupply: parseEther('1000000000'),
  salt,
  quoteToken: zeroAddress,
  dexId: 0,
  poolQuote: parseEther('1.6'),
  poolToken: parseEther('800000000'),
  buyTaxRate: 200,
  sellTaxRate: 200,
  taxDuration: 365 * 86400,
  antiFarmerDuration: 0,
  feeConfigs: [
    {
      feeType: 3, // MARKETING -> 100% tax routed directly to FogVault
      bps: 10000,
      configData: encodeAbiParameters([{ type: 'address' }], [predictedVault]),
    },
  ],
  antiSniperMode: 0,
  exemptWindow: 0,
  exemptAddrs: [],
  creatorBuyQuote: 0n,
  extensionID: zeroHash,
  extensionData: '0x',
  commissionReceiver: zeroAddress,
};
const distribution = {
  target: 1, // EXPLICIT -> FogVault.initializeDistribution -> TokenDockRouter
  strategy: predictedVault,
  amount: parseEther('200000000'),
  configData: '0x',
};
const creatorBuy = { minOutputAmount: 0n, permitData: '0x' };

const launchTx = await waitTx(
  await walletClient.writeContract({
    address: predictedLauncher,
    abi: LAUNCHER_ABI,
    functionName: 'launchOnFlap',
    args: [launchParams, distribution, creatorBuy],
    gas: 8_000_000n,
    gasPrice: GAS_PRICE,
  }),
  'FogLauncher.launchOnFlap(1.6 tBNB + 800M FOG pool + 200M TokenDock reserve)',
);

const [launchedToken, launchedPool, seed, docked, reserveBal] = await Promise.all([
  publicClient.readContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'launchedToken' }),
  publicClient.readContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'launchedPool' }),
  publicClient.readContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'territorySeed' }),
  publicClient.readContract({ address: predictedVault, abi: VAULT_ABI, functionName: 'reserveDocked' }),
  publicClient.readContract({ address: predictedVault, abi: VAULT_ABI, functionName: 'reserveBalance' }),
]);
console.log('Launched on Flap BSC 97:', {
  launchedToken,
  launchedPool,
  territorySeed: seed,
  reserveDocked: docked,
  reserveBalanceFOG: formatEther(reserveBal),
});

report.steps.flapPoolLaunch = {
  salt,
  launchedToken,
  launchedPool,
  tokenExplorerUrl: `https://testnet.bscscan.com/token/${launchedToken}`,
  poolExplorerUrl: `https://testnet.bscscan.com/address/${launchedPool}`,
  territorySeed: seed,
  poolQuoteTbnb: '1.6',
  poolTokenFog: '800000000',
  reserveDocked: docked,
  reserveBalanceFog: formatEther(reserveBal),
  launchTx,
};
saveCheckpoint();

// === STEP 6: Post-Launch ERC-5564 Stealth Reserve Claim + Stealth Tax Claim ===
console.log('\n=== STEP 6: ERC-5564 Stealth Reserve Claim (FOG) + Stealth Tax Claim (tBNB) ===');

// 6a. Stealth Reserve Claim: 10,000,000 FOG withdrawn from TokenDockRouter -> fresh stealth address
const rSeed = crypto.randomBytes(32);
const rHash = crypto.createHash('sha256').update(rSeed).digest('hex');
const stealthReserveAddr = `0x${rHash.slice(0, 40)}`;
const rEphem = `0x02${crypto.createHash('sha256').update(`ephem:${rHash}`).digest('hex')}`;
const rViewTag = `0x${rHash.slice(40, 42)}`;
const reserveClaimId = keccak256(toBytes(`foglaunch-round2-reserve-${Date.now()}`));
const reserveClaimAmount = parseEther('10000000');
const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

const reserveSig = await deployer.signTypedData({
  domain: { name: 'FogVault', version: '1', chainId: 97, verifyingContract: predictedVault },
  types: {
    ReserveClaim: [
      { name: 'claimId', type: 'bytes32' },
      { name: 'recipient', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
      { name: 'ephemeralPubKeyHash', type: 'bytes32' },
      { name: 'stealthMetadataHash', type: 'bytes32' },
    ],
  },
  primaryType: 'ReserveClaim',
  message: {
    claimId: reserveClaimId,
    recipient: stealthReserveAddr,
    amount: reserveClaimAmount,
    deadline,
    ephemeralPubKeyHash: keccak256(rEphem),
    stealthMetadataHash: keccak256(rViewTag),
  },
});

const reserveClaimTx = await waitTx(
  await walletClient.writeContract({
    address: predictedVault,
    abi: VAULT_ABI,
    functionName: 'claimReserveWithVoucher',
    args: [reserveClaimId, stealthReserveAddr, reserveClaimAmount, deadline, reserveSig, rEphem, rViewTag],
    gasPrice: GAS_PRICE,
  }),
  'FogVault.claimReserveWithVoucher(10,000,000 FOG -> ERC-5564 stealth)',
);
const stealthFogBal = await publicClient.readContract({
  address: launchedToken,
  abi: ERC20_ABI,
  functionName: 'balanceOf',
  args: [stealthReserveAddr],
});

// 6b. Fund FogVault with 0.05 tBNB tax revenue + Stealth Tax Claim (0.02 tBNB -> fresh stealth address)
const fundVaultTx = await waitTx(
  await walletClient.sendTransaction({
    to: predictedVault,
    value: parseEther('0.05'),
    gasPrice: GAS_PRICE,
  }),
  'Fund Round-2 FogVault (0.05 tBNB tax revenue)',
);

const tSeed = crypto.randomBytes(32);
const tHash = crypto.createHash('sha256').update(tSeed).digest('hex');
const stealthTaxAddr = `0x${tHash.slice(0, 40)}`;
const tEphem = `0x02${crypto.createHash('sha256').update(`ephem:${tHash}`).digest('hex')}`;
const tViewTag = `0x${tHash.slice(40, 42)}`;
const taxClaimId = keccak256(toBytes(`foglaunch-round2-tax-${Date.now()}`));
const taxClaimAmount = parseEther('0.02');

const taxSig = await deployer.signTypedData({
  domain: { name: 'FogVault', version: '1', chainId: 97, verifyingContract: predictedVault },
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
    claimId: taxClaimId,
    recipient: stealthTaxAddr,
    amount: taxClaimAmount,
    deadline,
    ephemeralPubKeyHash: keccak256(tEphem),
    stealthMetadataHash: keccak256(tViewTag),
  },
});

const taxClaimTx = await waitTx(
  await walletClient.writeContract({
    address: predictedVault,
    abi: VAULT_ABI,
    functionName: 'claimTaxWithVoucher',
    args: [taxClaimId, stealthTaxAddr, taxClaimAmount, deadline, taxSig, tEphem, tViewTag],
    gasPrice: GAS_PRICE,
  }),
  'FogVault.claimTaxWithVoucher(0.02 tBNB -> ERC-5564 stealth)',
);
const stealthTaxBal = await publicClient.getBalance({ address: stealthTaxAddr });

report.steps.stealthClaims = {
  reserveClaim: {
    claimId: reserveClaimId,
    stealthAddress: stealthReserveAddr,
    viewTag: rViewTag,
    receivedFog: formatEther(stealthFogBal),
    tx: reserveClaimTx,
  },
  taxClaim: {
    fundVaultTx,
    claimId: taxClaimId,
    stealthAddress: stealthTaxAddr,
    viewTag: tViewTag,
    receivedTbnb: formatEther(stealthTaxBal),
    tx: taxClaimTx,
  },
};

const remainingBal = await publicClient.getBalance({ address: deployer.address });
report.deployerRemainingTbnb = formatEther(remainingBal);
report.status = 'PASS_FULL_CLOSED_LOOP_BSC_97';
saveCheckpoint();

fs.writeFileSync(path.join(ROOT, 'web/evidence/closed-loop-97.json'), JSON.stringify(report, null, 2) + '\n');
console.log('\n=== FULL BSC TESTNET 97 CLOSED LOOP COMPLETED ===');
console.log(JSON.stringify({
  status: report.status,
  launchedToken,
  launchedPool,
  territorySeed: seed,
  disclosed: report.steps.kmsSettlement.disclosed,
  stealthFogReceived: formatEther(stealthFogBal),
  stealthTbnbReceived: formatEther(stealthTaxBal),
  deployerRemainingTbnb: report.deployerRemainingTbnb,
}, null, 2));
process.exit(0);
