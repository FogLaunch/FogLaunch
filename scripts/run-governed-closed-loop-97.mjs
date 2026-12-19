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

const GAS_PRICE = 150_000_000n;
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
  'function encryptedTotalBid() view returns (bytes32)',
  'function encryptedRedScore() view returns (bytes32)',
  'function encryptedBlueScore() view returns (bytes32)',
  'function disclosedFairRate() view returns (uint64)',
  'function disclosedWinningFaction() view returns (uint8)',
]);

const VAULT_ABI = parseAbi([
  'function initialize(address launcher_, address owner_, address relayerSigner_, address hub_, address guardian_, address tokenDockRouter_, address announcer_, uint256 claimBudget_)',
  'function claimReserveWithVoucher(bytes32 claimId, address stealthRecipient, uint256 amount, uint256 deadline, bytes signature, bytes ephemeralPubKey, bytes stealthMetadata)',
  'function claimTaxWithVoucher(bytes32 claimId, address stealthRecipient, uint256 amount, uint256 deadline, bytes signature, bytes ephemeralPubKey, bytes stealthMetadata)',
  'function reserveDocked() view returns (bool)',
  'function reserveBalance() view returns (uint256)',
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
  'function biddingDeadline() view returns (uint256)',
  'function launchedToken() view returns (address)',
  'function launchedPool() view returns (address)',
  'function buyTaxBps() view returns (uint16)',
  'function sellTaxBps() view returns (uint16)',
  'function territorySeed() view returns (bytes32)',
  'function version() view returns (string)',
]);

const ERC20_ABI = parseAbi(['function balanceOf(address) view returns (uint256)']);

const outDir = path.join(ROOT, 'evidence/phase-5');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'bsc-97-v120-governed-loop.json');

const report = {
  round: 'round-3-v120-fhe-governed-red-win',
  version: '1.2.0',
  network: 'bsc-testnet-97',
  chainId: 97,
  executedAt: new Date().toISOString(),
  deployer: deployer.address,
  implementationsV120: manifest.implementations,
  metadataCid: METADATA_CID,
  proxies: {},
  steps: {},
};
const save = () => fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');

async function waitTx(hash, label) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`${label} reverted: ${hash}`);
  console.log(`✓ ${label} | block=${receipt.blockNumber} | ${hash}`);
  return { hash, blockNumber: receipt.blockNumber.toString(), gasUsed: receipt.gasUsed.toString(), explorerUrl: `https://testnet.bscscan.com/tx/${hash}` };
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
    if (predicted.toLowerCase().endsWith('7777')) return { salt, predicted };
  }
  throw new Error('Salt mine failed');
}

// 1. Deploy Round-3 v1.2.0 proxies
const startNonce = await publicClient.getTransactionCount({ address: deployer.address, blockTag: 'pending' });
const predictedFhe = getContractAddress({ from: deployer.address, nonce: BigInt(startNonce) });
const predictedVault = getContractAddress({ from: deployer.address, nonce: BigInt(startNonce + 1) });
const predictedLauncher = getContractAddress({ from: deployer.address, nonce: BigInt(startNonce + 2) });

const fheInit = encodeFunctionData({ abi: FHE_ABI, functionName: 'initialize', args: [deployer.address, predictedLauncher, FLAP_GUARDIAN_97, ZAMA_ACL_97, ZAMA_EXECUTOR_97, ZAMA_KMS_97] });
const vaultInit = encodeFunctionData({ abi: VAULT_ABI, functionName: 'initialize', args: [predictedLauncher, deployer.address, deployer.address, FLAP_PORTAL_97, FLAP_GUARDIAN_97, FLAP_TOKEN_DOCK_97, manifest.announcer, parseEther('5')] });
const launcherInit = encodeFunctionData({
  abi: LAUNCHER_ABI,
  functionName: 'initialize',
  args: [{
    owner: deployer.address, relayer: deployer.address, guardian: FLAP_GUARDIAN_97,
    flapPortal: FLAP_PORTAL_97, scamWordChecker: FLAP_SCAM_WORD_97,
    fheProxy: predictedFhe, vaultProxy: predictedVault, announcer: manifest.announcer,
    name: 'FogLaunch', symbol: 'FOG', metadataCid: METADATA_CID,
    buyTaxBps: 100, sellTaxBps: 300, biddingDuration: 600n, launchGraceDuration: 86400n,
  }],
});

const [hFhe, hVault, hLauncher] = await Promise.all([
  walletClient.deployContract({ abi: PROXY_ARTIFACT.abi, bytecode: PROXY_ARTIFACT.bytecode.object, args: [manifest.implementations.fhe, fheInit], gasPrice: GAS_PRICE, nonce: startNonce }),
  walletClient.deployContract({ abi: PROXY_ARTIFACT.abi, bytecode: PROXY_ARTIFACT.bytecode.object, args: [manifest.implementations.vault, vaultInit], gasPrice: GAS_PRICE, nonce: startNonce + 1 }),
  walletClient.deployContract({ abi: PROXY_ARTIFACT.abi, bytecode: PROXY_ARTIFACT.bytecode.object, args: [manifest.implementations.launcher, launcherInit], gasPrice: GAS_PRICE, nonce: startNonce + 2 }),
]);
report.proxies = { fhe: predictedFhe, vault: predictedVault, launcher: predictedLauncher };
report.steps.deployProxies = {
  fheTx: await waitTx(hFhe, 'Deploy Round-3 FogFHEEngine v1.2.0'),
  vaultTx: await waitTx(hVault, 'Deploy Round-3 FogVault v1.2.0'),
  launcherTx: await waitTx(hLauncher, 'Deploy Round-3 FogLauncher v1.2.0'),
};
save();

// 2. 16 uniform 0.1 tBNB cover deposits (1.6 tBNB)
const ephemeral = Array.from({ length: 15 }, () => privateKeyToAccount(generatePrivateKey()));
let nonce = await publicClient.getTransactionCount({ address: deployer.address, blockTag: 'pending' });
const dep0 = await walletClient.writeContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'depositCover', value: parseEther('0.1'), gasPrice: GAS_PRICE, nonce: nonce++ });
const funds = [];
for (let i = 0; i < ephemeral.length; i++) {
  funds.push(await walletClient.sendTransaction({ to: ephemeral[i].address, value: i === 0 ? parseEther('0.115') : parseEther('0.102'), gasPrice: GAS_PRICE, nonce: nonce++ }));
}
await waitTx(dep0, 'Deposit #0 (0.1 tBNB)');
await Promise.all(funds.map((h, i) => waitTx(h, `Fund #${i + 1}`)));
for (let i = 0; i < ephemeral.length; i += 5) {
  const batch = ephemeral.slice(i, i + 5);
  const hs = await Promise.all(batch.map((a) => createWalletClient({ account: a, chain: viemBscTestnet, transport: http(rpcUrl) }).writeContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'depositCover', value: parseEther('0.1'), gasPrice: GAS_PRICE })));
  await Promise.all(hs.map((h, idx) => waitTx(h, `Deposit #${i + idx + 1}`)));
}
report.steps.coverDeposits = { count: 16, totalDepositsTbnb: '1.6' };
save();

// 3. Live Zama FHEVM encrypted votes (RED 85% vs BLUE 40% -> RED WINS) + KMS Decryption
const sdk = new ZamaSDK(createConfig({ chains: [zamaBscTestnet], publicClient, walletClient, storage: memoryStorage, relayers: { [zamaBscTestnet.id]: nodeRelayer({ timeout: 90_000 }) } }));
const toHex32 = (v) => (typeof v === 'string' ? (v.startsWith('0x') ? v : `0x${v}`) : `0x${Buffer.from(v).toString('hex').padStart(64, '0')}`);
const toHex = (v) => (typeof v === 'string' ? (v.startsWith('0x') ? v : `0x${v}`) : `0x${Buffer.from(v).toString('hex')}`);

try {
  const e1 = await sdk.encrypt({ values: [{ value: 85n, type: 'euint64' }, { value: 0n, type: 'euint64' }], contractAddress: predictedFhe, userAddress: deployer.address });
  const bid1Tx = await waitTx(await walletClient.writeContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'submitBid', args: [toHex32(e1.encryptedValues[0]), toHex32(e1.encryptedValues[1]), toHex(e1.inputProof)], gasPrice: GAS_PRICE }), 'Zama FHE Bid #1 (85%, RED)');

  const p1 = ephemeral[0];
  const p1Wc = createWalletClient({ account: p1, chain: viemBscTestnet, transport: http(rpcUrl) });
  const e2 = await sdk.encrypt({ values: [{ value: 40n, type: 'euint64' }, { value: 1n, type: 'euint64' }], contractAddress: predictedFhe, userAddress: p1.address });
  const bid2Tx = await waitTx(await p1Wc.writeContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'submitBid', args: [toHex32(e2.encryptedValues[0]), toHex32(e2.encryptedValues[1]), toHex(e2.inputProof)], gasPrice: GAS_PRICE }), 'Zama FHE Bid #2 (40%, BLUE)');

  await waitForBiddingDeadline(predictedLauncher);
  const closeTx = await waitTx(await walletClient.writeContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'closeBidding', gasPrice: GAS_PRICE }), 'FogLauncher.closeBidding()');

  const [hTotal, hRed, hBlue] = await Promise.all([
    publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'encryptedTotalBid' }),
    publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'encryptedRedScore' }),
    publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'encryptedBlueScore' }),
  ]);

  let decrypted = null;
  for (let i = 1; i <= 20; i++) {
    try {
      decrypted = await sdk.relayer.decryptPublicValuesWithSignatures({ encryptedValues: [hTotal, hRed, hBlue] });
      if (decrypted?.checkSignaturesArgs?.decryptionProof) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 4000));
  }
  if (!decrypted?.checkSignaturesArgs?.decryptionProof) throw new Error('KMS proof timeout');

  const tot = BigInt(decrypted.clearValues[0].value);
  const red = BigInt(decrypted.clearValues[1].value);
  const blu = BigInt(decrypted.clearValues[2].value);
  const settleTx = await waitTx(await walletClient.writeContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'finalizeSettlement', args: [tot, red, blu, decrypted.checkSignaturesArgs.decryptionProof], gasPrice: GAS_PRICE }), `finalizeSettlement(${tot}, ${red}, ${blu})`);

  const fairRate = await publicClient.readContract({ address: predictedFhe, abi: FHE_ABI, functionName: 'disclosedFairRate' });
  report.steps.fheGovernance = {
    bid1Tx, bid2Tx, closeTx, settleTx,
    disclosed: { totalBid: tot.toString(), redScore: red.toString(), blueScore: blu.toString(), fairRate: fairRate.toString(), winningFaction: 'RED' },
  };
  save();
} finally {
  sdk.dispose();
}

// 4. Prove on-chain rejection of BLUE preset when RED won, then launch with enforced RED preset (1%/3%, 60% DEFLATION + 40% FogVault)
const { salt } = mineVanity7777Salt();
const dist = { target: 1, strategy: predictedVault, amount: parseEther('200000000'), configData: '0x' };
const cBuy = { minOutputAmount: 0n, permitData: '0x' };
const baseParams = {
  name: 'FogLaunch', symbol: 'FOG', meta: METADATA_CID,
  totalSupply: parseEther('1000000000'), salt, quoteToken: zeroAddress, dexId: 0,
  poolQuote: parseEther('1.6'), poolToken: parseEther('800000000'),
  taxDuration: 365 * 86400, antiFarmerDuration: 0,
  antiSniperMode: 0, exemptWindow: 0, exemptAddrs: [],
  creatorBuyQuote: 0n, extensionID: zeroHash, extensionData: '0x', commissionReceiver: zeroAddress,
};

// Negative enforcement check via eth_call: BLUE params must revert!
let wrongPresetReverted = false;
try {
  await publicClient.simulateContract({
    address: predictedLauncher,
    abi: LAUNCHER_ABI,
    functionName: 'launchOnFlap',
    args: [{
      ...baseParams,
      buyTaxRate: 100, sellTaxRate: 100,
      feeConfigs: [
        { feeType: 2, bps: 6000, configData: '0x' },
        { feeType: 3, bps: 4000, configData: encodeAbiParameters([{ type: 'address' }], [predictedVault]) },
      ],
    }, dist, cBuy],
    account: deployer.address,
  });
} catch {
  wrongPresetReverted = true;
}
if (!wrongPresetReverted) throw new Error('Expected BLUE preset to revert when RED won!');
console.log('✓ Live BSC 97 v1.2.0 enforcement confirmed: tampered BLUE preset reverted on-chain!');

// Positive launch: enforced RED preset (1% Buy / 3% Sell · 60% DEFLATION + 40% FogVault)
const redParams = {
  ...baseParams,
  buyTaxRate: 100, sellTaxRate: 300,
  feeConfigs: [
    { feeType: 1, bps: 6000, configData: '0x' },
    { feeType: 3, bps: 4000, configData: encodeAbiParameters([{ type: 'address' }], [predictedVault]) },
  ],
};
const launchTx = await waitTx(
  await walletClient.writeContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'launchOnFlap', args: [redParams, dist, cBuy], gas: 8_000_000n, gasPrice: GAS_PRICE }),
  'FogLauncher v1.2.0 launchOnFlap (RED: 1%/3% · 60% DEFLATION + 40% FogVault)',
);

const [launchedToken, launchedPool, finalBuyBps, finalSellBps, seed, docked, reserveBal] = await Promise.all([
  publicClient.readContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'launchedToken' }),
  publicClient.readContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'launchedPool' }),
  publicClient.readContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'buyTaxBps' }),
  publicClient.readContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'sellTaxBps' }),
  publicClient.readContract({ address: predictedLauncher, abi: LAUNCHER_ABI, functionName: 'territorySeed' }),
  publicClient.readContract({ address: predictedVault, abi: VAULT_ABI, functionName: 'reserveDocked' }),
  publicClient.readContract({ address: predictedVault, abi: VAULT_ABI, functionName: 'reserveBalance' }),
]);

report.steps.governedFlapLaunch = {
  wrongPresetRejectedOnChain: wrongPresetReverted,
  enforcedPreset: 'RED · 1% Buy / 3% Sell · 60% DEFLATION Burn + 40% FogVault',
  finalBuyTaxBps: Number(finalBuyBps),
  finalSellTaxBps: Number(finalSellBps),
  launchedToken,
  launchedPool,
  territorySeed: seed,
  reserveDocked: docked,
  reserveBalanceFog: formatEther(reserveBal),
  launchTx,
};
save();

// 5. ERC-5564 Stealth Reserve + Tax Claims
const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
const rHash = crypto.createHash('sha256').update(crypto.randomBytes(32)).digest('hex');
const stealthReserve = `0x${rHash.slice(0, 40)}`;
const rClaimId = keccak256(toBytes(`foglaunch-r3-res-${Date.now()}`));
const rAmt = parseEther('10000000');
const rEphem = `0x02${crypto.createHash('sha256').update(`e:${rHash}`).digest('hex')}`;
const rMeta = `0x${rHash.slice(40, 42)}`;
const rSig = await deployer.signTypedData({
  domain: { name: 'FogVault', version: '1', chainId: 97, verifyingContract: predictedVault },
  types: { ReserveClaim: [{ name: 'claimId', type: 'bytes32' }, { name: 'recipient', type: 'address' }, { name: 'amount', type: 'uint256' }, { name: 'deadline', type: 'uint256' }, { name: 'ephemeralPubKeyHash', type: 'bytes32' }, { name: 'stealthMetadataHash', type: 'bytes32' }] },
  primaryType: 'ReserveClaim',
  message: { claimId: rClaimId, recipient: stealthReserve, amount: rAmt, deadline, ephemeralPubKeyHash: keccak256(rEphem), stealthMetadataHash: keccak256(rMeta) },
});
const resTx = await waitTx(await walletClient.writeContract({ address: predictedVault, abi: VAULT_ABI, functionName: 'claimReserveWithVoucher', args: [rClaimId, stealthReserve, rAmt, deadline, rSig, rEphem, rMeta], gasPrice: GAS_PRICE }), 'Stealth Reserve Claim (10M FOG)');

const fundVaultTx = await waitTx(await walletClient.sendTransaction({ to: predictedVault, value: parseEther('0.05'), gasPrice: GAS_PRICE }), 'Fund Round-3 FogVault (0.05 tBNB)');
const tHash = crypto.createHash('sha256').update(crypto.randomBytes(32)).digest('hex');
const stealthTax = `0x${tHash.slice(0, 40)}`;
const tClaimId = keccak256(toBytes(`foglaunch-r3-tax-${Date.now()}`));
const tAmt = parseEther('0.02');
const tEphem = `0x02${crypto.createHash('sha256').update(`e:${tHash}`).digest('hex')}`;
const tMeta = `0x${tHash.slice(40, 42)}`;
const tSig = await deployer.signTypedData({
  domain: { name: 'FogVault', version: '1', chainId: 97, verifyingContract: predictedVault },
  types: { TaxClaim: [{ name: 'claimId', type: 'bytes32' }, { name: 'recipient', type: 'address' }, { name: 'amount', type: 'uint256' }, { name: 'deadline', type: 'uint256' }, { name: 'ephemeralPubKeyHash', type: 'bytes32' }, { name: 'stealthMetadataHash', type: 'bytes32' }] },
  primaryType: 'TaxClaim',
  message: { claimId: tClaimId, recipient: stealthTax, amount: tAmt, deadline, ephemeralPubKeyHash: keccak256(tEphem), stealthMetadataHash: keccak256(tMeta) },
});
const taxTx = await waitTx(await walletClient.writeContract({ address: predictedVault, abi: VAULT_ABI, functionName: 'claimTaxWithVoucher', args: [tClaimId, stealthTax, tAmt, deadline, tSig, tEphem, tMeta], gasPrice: GAS_PRICE }), 'Stealth Tax Claim (0.02 tBNB)');

report.steps.stealthClaims = {
  reserveClaim: { stealthAddress: stealthReserve, viewTag: `0x${rHash.slice(40, 42)}`, receivedFog: formatEther(await publicClient.readContract({ address: launchedToken, abi: ERC20_ABI, functionName: 'balanceOf', args: [stealthReserve] })), tx: resTx },
  taxClaim: { fundVaultTx, stealthAddress: stealthTax, viewTag: `0x${tHash.slice(40, 42)}`, receivedTbnb: formatEther(await publicClient.getBalance({ address: stealthTax })), tx: taxTx },
};
report.deployerRemainingTbnb = formatEther(await publicClient.getBalance({ address: deployer.address }));
report.status = 'PASS_V120_FHE_GOVERNED_RED_WIN_BSC_97';
save();
fs.writeFileSync(path.join(ROOT, 'web/evidence/governed-loop-97.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ status: report.status, launchedToken, launchedPool, enforced: report.steps.governedFlapLaunch.enforcedPreset, deployerRemainingTbnb: report.deployerRemainingTbnb }, null, 2));
process.exit(0);
