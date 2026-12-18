'use strict';

const RPC_URLS = [
  'https://bsc-testnet.bnbchain.org',
  'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
  'https://data-seed-prebsc-2-s1.bnbchain.org:8545',
];
const EXPECTED_CHAIN_ID = 97;
const EXPECTED_CHAIN_HEX = '0x61';

const apiMeta = document.querySelector('meta[name="foglaunch-api"]');
const API_BASE = (apiMeta?.getAttribute('content') || '').trim().replace(/\/$/, '');

const el = (id) => document.getElementById(id);
const all = (sel) => Array.from(document.querySelectorAll(sel));

const state = {
  cn: false,
  team: 'red',
  publicView: false,
  resolved: false,
  blockNumber: null,
  liveCampaign: null,
  walletAddress: null,
  walletChainId: null,
  lastStealthAddress: null,
  nymReport: null,
};

const trans = all('[data-zh]').map((node) => [node, node.textContent, node.dataset.zh]);

function tr(en, zh) {
  return state.cn ? zh : en;
}

function setText(id, text) {
  const node = el(id);
  if (node) node.textContent = text;
}

function shortAddr(addr) {
  if (!addr || addr.length < 12) return addr || '—';
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function formatWeiToBnb(weiStr) {
  try {
    const wei = BigInt(weiStr);
    const whole = wei / 10n ** 18n;
    const frac = (wei % 10n ** 18n).toString().padStart(18, '0').slice(0, 4);
    return `${whole}.${frac} tBNB`;
  } catch {
    return '—';
  }
}

function qty(n) {
  return (n / 1000).toFixed(3);
}

function displayBnb(n) {
  return `${qty(n)} tBNB`;
}

// ---------------------------------------------------------------------------
// 1. Bilingual Toggle (EN / 中文) persisted in sessionStorage across all routes
// ---------------------------------------------------------------------------
function applyLanguage(isCn) {
  state.cn = Boolean(isCn);
  try {
    window.sessionStorage.setItem('foglaunch-lang', state.cn ? 'zh' : 'en');
  } catch {
    // Ignore storage errors in private browsing
  }
  document.documentElement.lang = state.cn ? 'zh-Hans' : 'en';
  for (const [node, enText, zhText] of trans) {
    node.textContent = state.cn ? zhText : enText;
  }
  const ratio = el('ratio');
  if (ratio) ratio.setAttribute('aria-label', tr('Bid percentage', '出价比例'));
  const sides = el('sides');
  if (sides) sides.setAttribute('aria-label', tr('Faction', '阵营'));
  const langBtn = el('language');
  if (langBtn) {
    langBtn.lang = state.cn ? 'en' : 'zh-Hans';
    langBtn.textContent = state.cn ? 'EN' : '中文';
    langBtn.setAttribute('aria-label', tr('切换中文', 'Switch to English'));
  }
  const menuBtn = el('menu');
  if (menuBtn) menuBtn.setAttribute('aria-label', tr('Menu', '菜单'));
  if (!state.walletAddress) {
    setText('wallet-label', tr('Connect wallet', '连接钱包'));
  }
  mapText();
}

// ---------------------------------------------------------------------------
// 2. Interactive Sealed-Bid Console + Galaxy Constellation Canvas (Home)
// ---------------------------------------------------------------------------
const RED_EXAMPLE = 1510;
const BLUE_EXAMPLE = 1550;

function score() {
  const ratioEl = el('ratio');
  const myBid = ratioEl ? Number(ratioEl.value) : 65;
  return [
    RED_EXAMPLE + (state.team === 'red' ? myBid : 0),
    BLUE_EXAMPLE + (state.team === 'blue' ? myBid : 0),
  ];
}

function mapText() {
  const title = el('mapTitle');
  if (!title) return;
  const [r, b] = score();
  title.replaceChildren();
  const lines = (a, c) => {
    title.append(a, document.createTextNode(state.cn ? '' : ' '), document.createElement('br'), c);
  };
  if (!state.resolved) {
    lines(tr('Two sides.', '两支阵营，'), tr('One pool.', '一个池子。'));
    setText(
      'mapDesc',
      tr(
        'Add your bid to 59 sample bids. Reveal the totals to see which faction claims more of the sky.',
        '把你的出价加入 59 笔示例认购，揭晓两队的总分，看看谁占据更大的星域。',
      ),
    );
    setText('mapActionText', tr('Reveal totals', '揭晓阵营'));
    setText('mapView', tr('Sealed', '密封中'));
  } else {
    if (r === b) lines(tr('An even', '星域'), tr('split.', '平分。'));
    else lines(r > b ? tr('Red takes', '红队') : tr('Blue takes', '蓝队'), tr('the sky.', '占领星域。'));
    setText(
      'mapDesc',
      tr(
        '60 demo bids. The two constellations show each side’s share of the pool. No star identifies a wallet.',
        '60 笔模拟认购。两片星群表示各自的认购占比，星点不对应个人钱包。',
      ),
    );
    setText('mapActionText', tr('Edit my bid', '修改出价'));
    setText('mapView', tr('Revealed', '已揭晓'));
    setText('rSum', displayBnb(r));
    setText('bSum', displayBnb(b));
    setText('poolSum', displayBnb(r + b));
  }
  const totals = el('totals');
  if (totals) totals.hidden = !state.resolved;
}

function updateBid() {
  const ratioEl = el('ratio');
  if (!ratioEl) return;
  const ratio = Number(ratioEl.value);
  setText('percent', String(ratio));
  const fill = el('ratioFill');
  if (fill) fill.value = ratio;
  ratioEl.setAttribute('aria-valuetext', `${ratio}% · ${displayBnb(ratio)}`);
  setText('value', qty(ratio));
  setText('refund', qty(100 - ratio));
  el('red')?.setAttribute('aria-pressed', String(state.team === 'red'));
  el('blue')?.setAttribute('aria-pressed', String(state.team === 'blue'));
  if (state.resolved) {
    state.resolved = false;
    mapText();
    plotGalaxy(false);
  }
}

function setBidView(pub = false) {
  state.publicView = pub;
  el('own')?.setAttribute('aria-selected', String(!pub));
  el('observer')?.setAttribute('aria-selected', String(pub));
  if (el('own')) el('own').tabIndex = pub ? -1 : 0;
  if (el('observer')) el('observer').tabIndex = pub ? 0 : -1;
  if (el('ownPanel')) el('ownPanel').hidden = pub;
  if (el('sides')) el('sides').hidden = pub;
  if (el('publicPanel')) el('publicPanel').hidden = !pub;
  if (el('privateData')) el('privateData').hidden = !pub;
}

function revealTotals() {
  if (!el('galaxy')) return;
  state.resolved = true;
  mapText();
  plotGalaxy(true);
  el('constellation')?.scrollIntoView({ block: 'start' });
}

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Weighted constellation canvas (strictly illustrative totals, never maps individual wallets)
function plotGalaxy(open) {
  const canvas = el('galaxy');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rng = seeded(78178);
  const normal = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rng()))) * Math.cos(2 * Math.PI * rng());
  const [r, b] = score();
  const arms = open ? ['#ff9084', '#9dbbfc'] : ['#ebbfad', '#e4baa9'];
  const counts = open
    ? [Math.round((42700 * r) / (r + b)), Math.round((42700 * b) / (r + b))]
    : [21350, 21350];
  const tau = Math.PI * 2;

  ctx.setTransform(2, 0, 0, 2, 660, 480);
  ctx.globalAlpha = 1;
  ctx.clearRect(-330, -240, 660, 480);
  ctx.save();
  ctx.rotate(-0.22);

  function ring(rad, ratio, color, weight = 0.56, dotted = false) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.setLineDash(dotted ? [1, 3] : []);
    ctx.beginPath();
    ctx.ellipse(0, 0, rad, rad * ratio, 0, 0, tau);
    ctx.stroke();
  }

  ring(298, 0.632, '#7e5c4d', 0.4);
  ring(284, 0.632, '#926752', 0.55, true);
  ring(184, 0.632, '#63463f', 0.44, true);
  ring(87, 0.632, '#674b40', 0.39);

  ctx.setLineDash([]);
  ctx.fillStyle = '#c4967f';
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * tau;
    ctx.save();
    ctx.translate(298 * Math.cos(a), 298 * 0.632 * Math.sin(a));
    ctx.rotate(Math.atan2(Math.sin(a), Math.cos(a) * 0.632));
    ctx.globalAlpha = i % 6 ? 0.35 : 0.66;
    ctx.fillRect(i % 6 ? -4 : -10, -0.32, i % 6 ? 4 : 10, 0.64);
    ctx.restore();
  }

  for (let j = 0; j < 4900; j++) {
    const x = normal() * 138;
    const y = normal() * 98;
    const s = rng() ** 6 * 1.14 + 0.18;
    ctx.globalAlpha = 0.12 + rng() * 0.58;
    ctx.fillRect(x, y, s, s);
  }

  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    ctx.fillStyle = arms[k];
    const mass = counts[k] / 21350;
    for (let i = 0; i < counts[k]; i++) {
      const t = rng() ** 1.48;
      const rad = (25 + t * 240) * (0.6 + mass * 0.4);
      const angle =
        Math.PI * k +
        3.46 +
        3.22 * (1 - t) ** 1.85 +
        normal() * (0.062 + 0.1 * t) +
        (rng() < 0.21 ? 0.43 : 0);
      const ms = (0.15 + t * 0.85) * normal() * 12;
      const x = Math.cos(angle) * rad + ms + normal() * 4;
      const y = (Math.sin(angle) * rad + normal() * (4 + t * 7)) * 0.645;
      const size = 0.22 + rng() ** 3 * 1.06;
      ctx.globalAlpha = (0.18 + rng() * 0.58) * (1 - t * 0.75);
      ctx.fillRect(x, y, size, size);
    }
  }

  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';

  function star(x, y, size, color, alpha) {
    ctx.globalAlpha = alpha;
    const fade = ctx.createRadialGradient(x, y, 0, x, y, size * 6);
    fade.addColorStop(0, `${color}9d`);
    fade.addColorStop(0.22, `${color}35`);
    fade.addColorStop(1, `${color}00`);
    ctx.fillStyle = fade;
    ctx.fillRect(x - size * 6, y - size * 6, size * 12, size * 12);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, tau);
    ctx.fill();
    if (size > 2.7) {
      ctx.fillStyle = '#ffe9da';
      ctx.beginPath();
      ctx.moveTo(x - size * 2.15, y);
      ctx.quadraticCurveTo(x, y, x, y - size * 3.55);
      ctx.quadraticCurveTo(x, y, x + size * 2.15, y);
      ctx.quadraticCurveTo(x, y, x, y + size * 3.55);
      ctx.quadraticCurveTo(x, y, x - size * 2.15, y);
      ctx.fill();
    }
  }

  const p = seeded(442059);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 30; j++) {
      const t = (j + p()) / 30;
      const rad = 28 + t * 248;
      const angle = Math.PI * i + 3.46 + 3.22 * (1 - t) ** 1.85 + (p() - 0.5) * 0.71;
      const x = Math.cos(angle) * rad;
      const y = Math.sin(angle) * rad * 0.645;
      star(x * 0.976 + y * 0.218, -x * 0.218 + y * 0.976, p() ** 4 * 3.65 + 1.1, arms[i], 0.52 + p() * 0.45);
    }
  }

  star(0, 0, 10.7, '#ffba76', 0.97);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  if (open && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && canvas.animate) {
    canvas.animate(
      [
        { opacity: 0.36, transform: 'scale(.965)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 770, easing: 'ease-out' },
    );
  }
}

// CSP-safe canvas starfield for the hero backdrop (zero inline style attributes)
function initHeroStars() {
  const canvas = el('stars');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sparkle = seeded(970013);
  const points = [];
  for (let i = 0; i < 83; i++) {
    const x = sparkle();
    const y = sparkle();
    if (x > 0.24 && x < 0.76 && y > 0.14 && y < 0.85) continue;
    points.push({
      x,
      y: 0.06 + y * 0.79,
      glint: i % 13 === 0,
      period: 2500 + sparkle() * 4000,
      phase: sparkle() * Math.PI * 2,
    });
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    for (const pt of points) {
      const wave = reduced ? 0.55 : 0.13 + 0.77 * (0.5 + 0.5 * Math.sin((now / pt.period) * Math.PI * 2 + pt.phase));
      const px = pt.x * rect.width;
      const py = pt.y * rect.height;
      ctx.globalAlpha = wave;
      if (pt.glint) {
        ctx.fillStyle = '#ffdcc6';
        ctx.fillRect(px - 0.5, py - 3.5, 1, 7);
        ctx.fillRect(px - 3.5, py - 0.5, 7, 1);
      } else {
        ctx.fillStyle = '#ffcca5';
        ctx.fillRect(px, py, 1.5, 1.5);
      }
    }
    ctx.globalAlpha = 1;
    if (!reduced && !document.hidden) {
      rafId = window.requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.cancelAnimationFrame(rafId);
    } else if (!reduced) {
      rafId = window.requestAnimationFrame(draw);
    }
  });
}

// ---------------------------------------------------------------------------
// 3. Live BSC Testnet 97 Polling (/api/state + 3-RPC fallback, 3s visibility)
// ---------------------------------------------------------------------------
async function rpcCallWithFailover(method, params = []) {
  let lastErr;
  for (const url of RPC_URLS) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 2500);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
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

async function syncChainState() {
  try {
    let blockNum = null;
    let campaign = null;

    try {
      const stateUrl = API_BASE ? `${API_BASE}/api/state` : '/api/state';
      const res = await fetch(stateUrl, { cache: 'no-store' });
      if (res.ok) {
        const payload = await res.json();
        if (payload.ok && payload.chainId === EXPECTED_CHAIN_ID) {
          blockNum = Number.parseInt(payload.blockNumber, 10);
          campaign = payload.campaign || null;
        }
      }
    } catch {
      // Fallback to direct BSC 97 multi-RPC failover below
    }

    if (blockNum === null) {
      const hexBlock = await rpcCallWithFailover('eth_blockNumber');
      blockNum = Number.parseInt(hexBlock, 16);
    }

    state.blockNumber = blockNum;
    state.liveCampaign = campaign;

    const formattedBlock = blockNum.toLocaleString('en-US');
    setText('hero-block', formattedBlock);
    setText('footer-block', `BLOCK ${formattedBlock}`);
    renderLiveCampaign(campaign);
  } catch {
    setText('pool-status', 'RPC RETRYING');
  }
}

function renderLiveCampaign(campaign) {
  if (!campaign) {
    setText('pool-status', 'CHAIN 97 STANDBY');
    setText('cipher-count', '—');
    setText('vault-balance', '—');
    setText('hero-vault', '—');
    setText('token-address', '—');
    return;
  }

  const vaultText = formatWeiToBnb(campaign.vaultBalanceWei);
  setText('pool-status', campaign.phase.toUpperCase());
  setText('cipher-count', `${campaign.participantCount} encrypted`);
  setText('vault-balance', vaultText);
  setText('hero-vault', vaultText);
  setText('console-live-mode', `BSC 97 · ${campaign.phase.toUpperCase()} · ${campaign.participantCount} BID`);
  setText('token-address', campaign.launchedToken || '—');
}

// ---------------------------------------------------------------------------
// 4. Standard Wallet-Agnostic EIP-1193 Connection (Enforces Chain 97 Only)
// ---------------------------------------------------------------------------
async function connectEvmWallet() {
  if (!window.ethereum) {
    setText(
      'wallet-status-line',
      tr(
        'No EIP-1193 wallet detected. Install MetaMask, Rabby, or Coinbase Wallet for live Chain 97 signing.',
        '未检测到 EIP-1193 钱包扩展，请安装 MetaMask / Rabby 等标准 EVM 钱包以连接 BSC 97 测试网。',
      ),
    );
    return;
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
        chainHex = EXPECTED_CHAIN_HEX;
      } catch (switchErr) {
        if (switchErr && switchErr.code === 4902) {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: EXPECTED_CHAIN_HEX,
                chainName: 'BNB Smart Chain Testnet',
                nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 },
                rpcUrls: [RPC_URLS[0]],
                blockExplorerUrls: ['https://testnet.bscscan.com'],
              },
            ],
          });
          chainHex = EXPECTED_CHAIN_HEX;
        } else {
          throw switchErr;
        }
      }
    }

    if (Number.parseInt(chainHex, 16) !== EXPECTED_CHAIN_ID) {
      setText('wallet-status-line', tr('Mainnet blocked. Switch to BSC Testnet (97).', '已禁止主网，请切换至 BSC 测试网 97。'));
      return;
    }

    state.walletAddress = accounts[0];
    state.walletChainId = EXPECTED_CHAIN_ID;
    setText('wallet-label', shortAddr(accounts[0]));
    setText(
      'wallet-status-line',
      tr(
        `Connected ${shortAddr(accounts[0])} on BSC Testnet 97`,
        `已连接 ${shortAddr(accounts[0])}（BSC 测试网 97）`,
      ),
    );
  } catch (err) {
    setText('wallet-status-line', err?.message || 'Wallet connection cancelled');
  }
}

// ---------------------------------------------------------------------------
// 5. Sub-page Interactive Tools (Nym Report, Auditor ACL, ERC-5564 Stealth)
// ---------------------------------------------------------------------------
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function generateLocalStealth() {
  const rand = new Uint8Array(32);
  crypto.getRandomValues(rand);
  const hexSeed = Array.from(rand)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const derivedHash = await sha256Hex(`foglaunch:erc5564:97:${hexSeed}`);
  const stealthAddress = `0x${derivedHash.slice(0, 40)}`;
  const ephemeralPubKey = `0x02${(await sha256Hex(`ephem:${hexSeed}`)).slice(0, 64)}`;
  const viewTag = `0x${derivedHash.slice(40, 42)}`;

  state.lastStealthAddress = stealthAddress;
  const copyBtn = el('copy-stealth-btn');
  if (copyBtn) copyBtn.disabled = false;

  const payload = {
    schemeId: 1,
    chainId: 97,
    stealthAddress,
    ephemeralPubKey,
    viewTag,
    note: 'Derived locally via Web Crypto. Share only stealthAddress and ephemeralPubKey on-chain.',
  };
  setText('stealth-output', JSON.stringify(payload, null, 2));
}

async function loadNymReport() {
  if (!el('nym-report-pre')) return;
  try {
    let data = null;
    try {
      const reportUrl = API_BASE ? `${API_BASE}/api/routing-report` : '/api/routing-report';
      const res = await fetch(reportUrl);
      if (res.ok) data = await res.json();
    } catch {
      // Fallback to verified static evidence below
    }
    if (!data) {
      const res = await fetch('/evidence/nym-routing-report.json');
      if (res.ok) data = await res.json();
    }
    state.nymReport = data;
    if (data) {
      setText('nym-report-pre', JSON.stringify(data, null, 2));
    }
  } catch {
    setText('nym-report-pre', 'Routing report unavailable.');
  }
}

function downloadNymReport() {
  const content = state.nymReport ? JSON.stringify(state.nymReport, null, 2) : null;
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

function handleAuditorGrant() {
  const input = el('auditor-address-input');
  const addr = (input?.value || '').trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr)) {
    setText('auditor-log', 'Invalid EVM address. Enter a 42-character 0x address.');
    return;
  }
  setText(
    'auditor-log',
    `Prepared selective disclosure call:\nTarget: FogFHEEngine.grantAuditorAccess(${addr})\nProxy (BSC 97): 0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B\nScope: FHE.allow(encryptedBid, auditor) + FHE.allow(encryptedFaction, auditor)\nNote: Read-only cryptographic permission; auditor cannot modify bids or claim vault funds.`,
  );
}

// ---------------------------------------------------------------------------
// 6. Navigation, Brand Kit Switcher & Event Wiring
// ---------------------------------------------------------------------------
function toggleMenu(open) {
  el('masthead')?.classList.toggle('expanded', open);
  el('menu')?.setAttribute('aria-expanded', String(open));
}

function stickyHeader() {
  const header = el('masthead');
  if (!header || header.classList.contains('solid')) return;
  header.classList.toggle('stuck', window.scrollY > 30);
}

function bindEvents() {
  el('connect-wallet-btn')?.addEventListener('click', connectEvmWallet);
  el('language')?.addEventListener('click', () => applyLanguage(!state.cn));
  el('menu')?.addEventListener('click', () => toggleMenu(el('menu')?.getAttribute('aria-expanded') !== 'true'));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') toggleMenu(false);
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#menu') && !e.target.closest('#links')) toggleMenu(false);
  });
  window.addEventListener('scroll', stickyHeader, { passive: true });
  stickyHeader();

  // Home bid console
  el('ratio')?.addEventListener('input', updateBid);
  ['blue', 'red'].forEach((id) => {
    el(id)?.addEventListener('click', () => {
      state.team = id;
      updateBid();
    });
  });
  el('own')?.addEventListener('click', () => setBidView(false));
  el('observer')?.addEventListener('click', () => setBidView(true));

  const tabs = document.querySelector('.tabs');
  tabs?.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    setBidView(e.key === 'End' || (e.key !== 'Home' && !state.publicView));
    el(state.publicView ? 'observer' : 'own')?.focus();
  });

  el('reveal')?.addEventListener('click', revealTotals);
  el('mapAction')?.addEventListener('click', () => {
    if (!state.resolved) {
      revealTotals();
      return;
    }
    setBidView(false);
    state.resolved = false;
    mapText();
    plotGalaxy(false);
    el('launch')?.scrollIntoView({ block: 'start' });
    el('ratio')?.focus({ preventScroll: true });
  });

  // Brand kit toggle
  el('switchArt')?.addEventListener('click', () => {
    const wordEl = el('logoWord');
    const logoEl = el('logo');
    if (!wordEl || !logoEl) return;
    const showWord = wordEl.hidden;
    logoEl.hidden = showWord;
    wordEl.hidden = !showWord;
    all('#switchArt span').forEach((s, i) => {
      s.hidden = i === 0 ? showWord : !showWord;
    });
  });

  // Privacy & Vault tools
  el('export-report-btn')?.addEventListener('click', downloadNymReport);
  el('grant-auditor-btn')?.addEventListener('click', handleAuditorGrant);
  el('gen-stealth-btn')?.addEventListener('click', generateLocalStealth);
  el('copy-stealth-btn')?.addEventListener('click', async () => {
    if (!state.lastStealthAddress) return;
    await navigator.clipboard?.writeText(state.lastStealthAddress);
    setText('copy-stealth-btn', tr('Copied', '已复制'));
    window.setTimeout(() => setText('copy-stealth-btn', tr('Copy Stealth Address', '复制隐身地址')), 1500);
  });
}

function startPolling() {
  let timer;
  const tick = () => {
    if (!document.hidden) syncChainState();
    timer = window.setTimeout(tick, 3000);
  };
  tick();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) window.clearTimeout(timer);
    else tick();
  });
}

// Init
bindEvents();
try {
  if (window.sessionStorage.getItem('foglaunch-lang') === 'zh') {
    applyLanguage(true);
  }
} catch {
  // Default to English
}
updateBid();
setBidView(false);
mapText();
plotGalaxy(false);
initHeroStars();
loadNymReport();
startPolling();
