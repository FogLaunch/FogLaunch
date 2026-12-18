import fs from 'node:fs/promises';
import { createPublicClient, http, isAddress } from 'viem';
import { bscTestnet } from 'viem/chains';

const config = JSON.parse(await fs.readFile(new URL('../config/testnet-97.json', import.meta.url), 'utf8'));
const rpcUrls = config.rpcUrls;
const addresses = [
  ['Flap Pool Launch Portal', config.flap.poolLaunchPortal],
  ['Flap TokenDockRouter', config.flap.tokenDockRouter],
  ['Zama Wrappers Registry', config.zama.wrappersRegistry],
  ['Zama cUSDCMock', config.zama.cUSDCMock],
  ['Zama ACL', config.zama.aclContract],
  ['Zama KMS verifier', config.zama.kmsVerifierContract],
  ['Zama Input verifier', config.zama.inputVerifierContract],
  ['Zama decryption address', config.zama.decryptionAddress],
  ['Zama input verification address', config.zama.inputVerificationAddress],
];
const coprocessorConfigLocation = '0x9e7b61f58c47dc699ac88507c4f5bb9f121c03808c5676a8078fe583e4649700';

function assertAddress(label, address) {
  if (!isAddress(address)) throw new Error(`${label} is not an EVM address`);
}

const started = Date.now();
const observations = [];
let lastError;
for (const rpcUrl of rpcUrls) {
  try {
    const client = createPublicClient({ chain: bscTestnet, transport: http(rpcUrl, { timeout: 10_000 }) });
    const chainId = await client.getChainId();
    if (chainId !== 97) throw new Error(`RPC returned chain ID ${chainId}`);
    const blockNumber = await client.getBlockNumber();
    for (const [label, address] of addresses) {
      assertAddress(label, address);
      const code = await client.getCode({ address });
      observations.push({ label, address, codeBytes: code ? (code.length - 2) / 2 : 0 });
    }
    const zamaStorage = await Promise.all([
      client.getStorageAt({ address: config.zama.cUSDCMock, slot: coprocessorConfigLocation }),
      client.getStorageAt({ address: config.zama.cUSDCMock, slot: `0x${(BigInt(coprocessorConfigLocation) + 1n).toString(16).padStart(64, '0')}` }),
      client.getStorageAt({ address: config.zama.cUSDCMock, slot: `0x${(BigInt(coprocessorConfigLocation) + 2n).toString(16).padStart(64, '0')}` }),
    ]);
    const output = {
      probe: 'bsc-testnet-97-read-only',
      status: 'pass',
      rpcUrl,
      chainId,
      blockNumber: blockNumber.toString(),
      elapsedMs: Date.now() - started,
      observations,
      zamaCoprocessorStorage: {
        acl: `0x${zamaStorage[0].slice(-40)}`,
        executor: `0x${zamaStorage[1].slice(-40)}`,
        kmsVerifier: `0x${zamaStorage[2].slice(-40)}`,
        source: config.zama.cUSDCMock,
      },
      mainnetBroadcast: false,
    };
    console.log(JSON.stringify(output, null, 2));
    process.exit(0);
  } catch (error) {
    lastError = `${rpcUrl}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

console.error(JSON.stringify({ probe: 'bsc-testnet-97-read-only', status: 'fail', error: lastError }, null, 2));
process.exit(1);
