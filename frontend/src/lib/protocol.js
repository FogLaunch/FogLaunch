import { reactive } from 'vue';

export const RPC_URLS = [
  'https://bsc-testnet.bnbchain.org',
  'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
  'https://data-seed-prebsc-2-s1.bnbchain.org:8545',
];

export const EXPECTED_CHAIN_ID = 97;
export const EXPECTED_CHAIN_HEX = '0x61';

export const CONTRACTS_97 = {
  launcher: '0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90',
  fheEngine: '0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B',
  vault: '0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2',
  announcer: '0x83f96715910f4FC5AAD9F9E1719e9A28411eeC98',
  flapPortal: '0x000042108465206185A077Edc3F3fd2b49060000',
  tokenDock: '0x000048E888aBf09f690a952E1b386b2D031a0000',
};

export const SEL_DEPOSIT_COVER = '0x8c0f056f';
export const SEL_GRANT_AUDITOR = '0x9e1b83f3';
export const COVER_DEPOSIT_HEX = '0x16345785d8a0000'; // 0.1 tBNB

export const fogStore = reactive({
  cn: false,
  blockNumber: null,
  campaign: null,
  nymReport: null,
  walletAddress: null,
  walletStatus: '',
  toastMessage: '',
  toastVisible: false,
  probes: {
    launcher: { text: 'Click probe to verify live', verified: false },
    fhe: { text: 'Click probe to verify live', verified: false },
    vault: { text: 'Click probe to verify live', verified: false },
    flap: { text: 'Click probe to verify live', verified: false },
  },
  probing: false,
});

try {
  if (typeof window !== 'undefined' && window.sessionStorage.getItem('foglaunch-lang') === 'zh') {
    fogStore.cn = true;
    document.documentElement.lang = 'zh-Hans';
  }
} catch {
  // Ignore private mode
}

export function tr(en, zh) {
  return fogStore.cn ? zh : en;
}

export function toggleLanguage() {
  fogStore.cn = !fogStore.cn;
  document.documentElement.lang = fogStore.cn ? 'zh-Hans' : 'en';
  try {
    window.sessionStorage.setItem('foglaunch-lang', fogStore.cn ? 'zh' : 'en');
  } catch {
    // Ignore storage block
  }
}

let toastTimer = 0;
export function showToast(msg) {
  fogStore.toastMessage = msg;
  fogStore.toastVisible = true;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    fogStore.toastVisible = false;
  }, 2400);
}

export async function copyText(text, label) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast(label ? `${tr('Copied', '已复制')}: ${label}` : tr('Copied to clipboard', '已复制到剪贴板'));
  } catch {
    showToast(tr('Clipboard permission unavailable', '无法访问剪贴板'));
  }
}

export function shortAddr(addr) {
  if (!addr || addr.length < 12) return addr || '—';
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function formatWeiToBnb(weiStr) {
  if (weiStr == null) return '—';
  try {
    const wei = BigInt(weiStr);
    const whole = wei / 10n ** 18n;
    const frac = (wei % 10n ** 18n).toString().padStart(18, '0').slice(0, 4);
    return `${whole}.${frac} tBNB`;
  } catch {
    return '—';
  }
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function rpcCallWithFailover(method, params = []) {
  let lastErr;
  for (const url of RPC_URLS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
        signal: AbortSignal.timeout(2800),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || 'RPC error');
      return json.result;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('All BSC 97 RPC nodes failed');
}

export async function syncChainState() {
  try {
    let blockNum = null;
    let campaign = null;
    try {
      const res = await fetch('/api/state', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const payload = await res.json();
        if (payload.ok && payload.chainId === EXPECTED_CHAIN_ID) {
          blockNum = Number.parseInt(payload.blockNumber, 10);
          campaign = payload.campaign || null;
        }
      }
    } catch {
      // Fallback below
    }
    if (blockNum === null) {
      const hexBlock = await rpcCallWithFailover('eth_blockNumber');
      blockNum = Number.parseInt(hexBlock, 16);
    }
    fogStore.blockNumber = blockNum;
    fogStore.campaign = campaign;
  } catch {
    // Keep last state
  }
}

let pollingStarted = false;
export function startChainPolling() {
  if (pollingStarted) return;
  pollingStarted = true;
  let timer = 0;
  let inFlight = false;
  const tick = async () => {
    window.clearTimeout(timer);
    if (!document.hidden && !inFlight) {
      inFlight = true;
      try {
        await syncChainState();
      } finally {
        inFlight = false;
      }
    }
    if (!document.hidden) timer = window.setTimeout(tick, 3000);
  };
  tick();
  document.addEventListener('visibilitychange', () => {
    window.clearTimeout(timer);
    if (!document.hidden) tick();
  });
}

export async function loadNymReport() {
  if (fogStore.nymReport) return fogStore.nymReport;
  try {
    let data = null;
    try {
      const res = await fetch('/api/routing-report', { signal: AbortSignal.timeout(5000) });
      if (res.ok) data = await res.json();
    } catch {
      // Fallback to static verified JSON
    }
    if (!data) {
      const res = await fetch('/evidence/nym-routing-report.json');
      if (res.ok) data = await res.json();
    }
    fogStore.nymReport = data;
    return data;
  } catch {
    return null;
  }
}

export function downloadNymReport() {
  const content = fogStore.nymReport ? JSON.stringify(fogStore.nymReport, null, 2) : null;
  if (!content) {
    window.open('/evidence/nym-routing-report.json', '_blank', 'noopener,noreferrer');
    return;
  }
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'foglaunch-nym-routing-report.json';
  a.click();
  URL.revokeObjectURL(url);
}

export async function connectEvmWallet() {
  if (!window.ethereum) {
    const msg = tr(
      'No EIP-1193 wallet detected. Install MetaMask or Rabby for live Chain 97 signing.',
      '未检测到 EIP-1193 钱包扩展，请安装 MetaMask / Rabby 连接 BSC 测试网 97。',
    );
    fogStore.walletStatus = msg;
    showToast(msg);
    return false;
  }
  try {
    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    let chainHex = await window.ethereum.request({ method: 'eth_chainId' });
    if (chainHex !== EXPECTED_CHAIN_HEX) {
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: EXPECTED_CHAIN_HEX }],
        });
      } catch (switchErr) {
        if (switchErr && switchErr.code === 4902) {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: EXPECTED_CHAIN_HEX,
              chainName: 'BNB Smart Chain Testnet',
              nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 },
              rpcUrls: [RPC_URLS[0]],
              blockExplorerUrls: ['https://testnet.bscscan.com'],
            }],
          });
        } else {
          throw switchErr;
        }
      }
      chainHex = await window.ethereum.request({ method: 'eth_chainId' });
    }
    if (chainHex !== EXPECTED_CHAIN_HEX || !/^0x[0-9a-f]{40}$/i.test(accounts[0])) {
      showToast(tr('Select a wallet on BSC Testnet 97.', '请选择 BSC 测试网 97 的钱包账户。'));
      return false;
    }
    fogStore.walletAddress = accounts[0];
    fogStore.walletStatus = tr(
      `Connected ${shortAddr(accounts[0])} · BSC Testnet 97 ready`,
      `已连接 ${shortAddr(accounts[0])} · BSC 测试网 97 就绪`,
    );
    showToast(tr(`Wallet connected: ${shortAddr(accounts[0])}`, `钱包已连接：${shortAddr(accounts[0])}`));
    return true;
  } catch (err) {
    showToast(err?.message || tr('Wallet connection cancelled', '已取消连接钱包'));
    return false;
  }
}

export async function ensureTestnet97Ready() {
  if (!fogStore.walletAddress && !(await connectEvmWallet())) return false;
  let chainHex = await window.ethereum.request({ method: 'eth_chainId' });
  if (chainHex !== EXPECTED_CHAIN_HEX && !(await connectEvmWallet())) return false;
  const [account] = await window.ethereum.request({ method: 'eth_accounts' });
  chainHex = await window.ethereum.request({ method: 'eth_chainId' });
  if (chainHex !== EXPECTED_CHAIN_HEX || account?.toLowerCase() !== fogStore.walletAddress.toLowerCase()) {
    showToast(tr('Reconnect your BSC Testnet 97 account.', '请重新连接 BSC 测试网 97 账户。'));
    return false;
  }
  return true;
}

export async function sendDepositCoverTx() {
  try {
    if (!(await ensureTestnet97Ready())) return;
    const txHash = await window.ethereum.request({
      method: 'eth_sendTransaction',
      params: [{
        from: fogStore.walletAddress,
        to: CONTRACTS_97.launcher,
        value: COVER_DEPOSIT_HEX,
        data: SEL_DEPOSIT_COVER,
      }],
    });
    fogStore.walletStatus = tr(`Deposit submitted: ${shortAddr(txHash)}`, `押金交易已广播：${shortAddr(txHash)}`);
    showToast(tr('0.1 tBNB cover deposit sent on Chain 97', '0.1 tBNB 等额押金已提交至 97 测试网'));
  } catch (err) {
    showToast(err?.message || tr('Deposit cancelled', '押金交易已取消'));
  }
}

export async function sendAuditorGrantTx(calldata) {
  if (!calldata) return;
  try {
    if (!(await ensureTestnet97Ready())) return;
    const txHash = await window.ethereum.request({
      method: 'eth_sendTransaction',
      params: [{
        from: fogStore.walletAddress,
        to: CONTRACTS_97.fheEngine,
        data: calldata,
      }],
    });
    showToast(tr(`ACL grant tx sent: ${shortAddr(txHash)}`, `审计授权交易已发出：${shortAddr(txHash)}`));
  } catch (err) {
    showToast(err?.message || tr('ACL grant cancelled', '审计授权已取消'));
  }
}

async function readProxyVersion(addr) {
  try {
    const hex = await rpcCallWithFailover('eth_call', [{ to: addr, data: '0x54fd4d50' }, 'latest']);
    if (!hex || hex.length < 130) return null;
    const len = parseInt(hex.slice(66, 130), 16);
    const bytesHex = hex.slice(130, 130 + len * 2);
    let out = '';
    for (let i = 0; i < bytesHex.length; i += 2) {
      out += String.fromCharCode(parseInt(bytesHex.slice(i, i + 2), 16));
    }
    return out;
  } catch {
    return null;
  }
}

export async function runLiveJudgeProbe() {
  fogStore.probing = true;
  const targets = [
    { key: 'launcher', addr: CONTRACTS_97.launcher, checkVer: true },
    { key: 'fhe', addr: CONTRACTS_97.fheEngine, checkVer: true },
    { key: 'vault', addr: CONTRACTS_97.vault, checkVer: true },
    { key: 'flap', addr: CONTRACTS_97.flapPortal, checkVer: false },
  ];
  for (const t of targets) {
    fogStore.probes[t.key] = { text: tr('Querying BSC 97...', '正在读取 BSC 97...'), verified: false };
  }
  await Promise.all(targets.map(async (t) => {
    const t0 = performance.now();
    try {
      const [code, ver] = await Promise.all([
        rpcCallWithFailover('eth_getCode', [t.addr, 'latest']),
        t.checkVer ? readProxyVersion(t.addr) : Promise.resolve(null),
      ]);
      if (!/^0x(?:[a-f0-9]{2})+$/i.test(code) || (t.checkVer && !ver)) {
        throw new Error('Incomplete contract read');
      }
      const bytes = (code.length - 2) / 2;
      const ms = Math.round(performance.now() - t0);
      const verTag = ver ? `v${ver} · ` : '';
      fogStore.probes[t.key] = {
        text: `VERIFIED · ${verTag}${bytes.toLocaleString('en-US')} B · ${ms}ms`,
        verified: true,
      };
    } catch {
      fogStore.probes[t.key] = { text: tr('READ FAILED · RETRY', '读取失败 · 请重试'), verified: false };
    }
  }));
  fogStore.probing = false;
  showToast(tr('Live BSC Testnet 97 bytecode & version probe complete', 'BSC 测试网 97 实时字节码与版本验真完成'));
}

export function isReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
