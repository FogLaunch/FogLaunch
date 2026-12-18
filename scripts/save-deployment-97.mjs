import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const runLatestPath = path.join(ROOT, 'broadcast/DeployFogLaunch.s.sol/97/run-latest.json');
if (!fs.existsSync(runLatestPath)) {
  throw new Error(`Missing broadcast file: ${runLatestPath}`);
}

const raw = JSON.parse(fs.readFileSync(runLatestPath, 'utf8'));
const txs = raw.transactions || [];
const creates = txs.filter((t) => t.transactionType === 'CREATE');
if (creates.length < 7) {
  throw new Error(`Expected 7 CREATE transactions in broadcast, got ${creates.length}`);
}

const manifest = {
  network: 'bsc-testnet-97',
  chainId: 97,
  deployedAt: new Date().toISOString(),
  deployer: creates[0].transaction.from,
  uupsUpgradeable: true,
  proxies: {
    launcher: creates[6].contractAddress,
    fhe: creates[4].contractAddress,
    vault: creates[5].contractAddress,
  },
  implementations: {
    launcher: creates[1].contractAddress,
    fhe: creates[2].contractAddress,
    vault: creates[3].contractAddress,
  },
  announcer: creates[0].contractAddress,
  transactions: creates.map((c, i) => ({
    index: i,
    contractName: c.contractName,
    address: c.contractAddress,
    hash: c.hash,
    explorerUrl: `https://testnet.bscscan.com/tx/${c.hash}`,
  })),
};

fs.mkdirSync(path.join(ROOT, 'deployments'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'deployments/97.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
