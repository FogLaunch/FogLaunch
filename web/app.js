'use strict';

const RPC_URLS = [
  'https://bsc-testnet.bnbchain.org',
  'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
  'https://data-seed-prebsc-2-s1.bnbchain.org:8545',
];
const EXPECTED_CHAIN_ID = 97;
const EXPECTED_CHAIN_HEX = '0x61';

const CONTRACTS_97 = {
  launcher: '0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90',
  fheEngine: '0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B',
  vault: '0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2',
  announcer: '0x83f96715910f4FC5AAD9F9E1719e9A28411eeC98',
  flapPortal: '0x000042108465206185A077Edc3F3fd2b49060000',
};
// Verified via Foundry `cast sig`
const SEL_DEPOSIT_COVER = '0x8c0f056f'; // depositCover()
const SEL_GRANT_AUDITOR = '0x9e1b83f3'; // grantAuditorAccess(address)
const COVER_DEPOSIT_HEX = '0x16345785d8a0000'; // 0.1 tBNB

const el = (id) => document.getElementById(id);
const all = (sel) => Array.from(document.querySelectorAll(sel));

const state = {
  cn: false,
  team: 'red',
  publicView: false,
  resolved: false,
  morphProgress: 0,
  galaxyHover: { active: false, nx: 0, ny: 0, tx: 0, ty: 0 },
  blockNumber: null,
  liveCampaign: null,
  walletAddress: null,
  walletChainId: null,
  lastStealth: null,
  lastAuditorCalldata: null,
  nymReport: null,
};

const trans = all('[data-zh]').map((node) => [
  node,
  Array.from(node.childNodes).map((c) => c.cloneNode(true)),
  node.dataset.zh,
  Array.from(node.querySelectorAll('code')),
  Array.from(node.querySelectorAll('code'), (code) => code.textContent),
]);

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
// 0. Global Toast & Copy Helpers (Zero Inline CSS)
// ---------------------------------------------------------------------------
let toastTimer = 0;
function showToast(message) {
  let toast = el('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2200);
}

async function copyText(text, label) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast(label ? `${tr('Copied', '已复制')}: ${label}` : tr('Copied to clipboard', '已复制到剪贴板'));
  } catch {
    showToast(tr('Clipboard permission unavailable', '无法访问剪贴板'));
  }
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ---------------------------------------------------------------------------
// 1. Language selection persisted across pages
// ---------------------------------------------------------------------------
function applyLanguage(isCn) {
  state.cn = Boolean(isCn);
  try {
    window.sessionStorage.setItem('foglaunch-lang', state.cn ? 'zh' : 'en');
  } catch {
    // Ignore private mode storage restriction
  }
  document.documentElement.lang = state.cn ? 'zh-Hans' : 'en';
  for (const [node, enNodes, zhText, codeNodes, codeTexts] of trans) {
    if (node.classList.contains('verified')) continue;
    if (state.cn) {
      node.replaceChildren(...translatedNodes(zhText, codeNodes, codeTexts));
    } else {
      node.replaceChildren(...enNodes.map((c) => c.cloneNode(true)));
    }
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
  updateNymReportPresentation();
  mapText();
}

function translatedNodes(text, codeNodes, codeTexts) {
  const nodes = [];
  let cursor = 0;

  for (const [index, code] of codeNodes.entries()) {
    const codeText = codeTexts[index];
    const position = text.indexOf(codeText, cursor);
    if (position < 0) return [text];

    if (position > cursor) nodes.push(text.slice(cursor, position));
    nodes.push(code.cloneNode(true));
    cursor = position + codeText.length;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

// ---------------------------------------------------------------------------
// 2. Sealed-Bid Console + Animated Morph Galaxy Canvas (Home)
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
  const total = r + b;
  const redPct = ((r / total) * 100).toFixed(1);
  const bluePct = ((b / total) * 100).toFixed(1);

  title.replaceChildren();
  const lines = (a, c) => {
    title.append(a, document.createTextNode(state.cn ? '' : ' '), document.createElement('br'), c);
  };
  if (!state.resolved) {
    lines(tr('Two sides.', '两支阵营，'), tr('One pool.', '一个池子。'));
    setText(
      'mapDesc',
      tr(
        'Add your input to a synthetic 59-bid sample. Reveal the illustrative totals to watch the fog condense. These values are not chain data.',
        '将你的输入加入 59 笔合成认购样本，揭晓示意总分并观看雾海凝结。此处数值不是链上数据。',
      ),
    );
    setText('mapActionText', tr('Reveal totals', '揭晓阵营'));
    setText('mapView', tr('Illustration · Not chain data', '示意图 · 非链上数据'));
  } else {
    if (r === b) lines(tr('Tie. Red wins', '平票，红队'), tr('by rule.', '按规则胜出。'));
    else lines(r > b ? tr('Red takes', '红队') : tr('Blue takes', '蓝队'), tr('the sky.', '占领星域。'));
    setText(
      'mapDesc',
      tr(
        `Illustrative 60-bid sample (${redPct}% Red vs ${bluePct}% Blue). Move the cursor to inspect the sample map. No star maps to a wallet or live transaction.`,
        `60 笔认购示意样本（红队 ${redPct}% vs 蓝队 ${bluePct}%）。移动鼠标可查看样例星图，星点不代表钱包或链上交易。`,
      ),
    );
    setText('mapActionText', tr('Seal fog again', '重新密封'));
    setText('mapView', tr(`Revealed · R ${redPct}% / B ${bluePct}%`, `已揭晓 · 红 ${redPct}% / 蓝 ${bluePct}%`));
    setText('rSum', `${displayBnb(r)} (${redPct}%)`);
    setText('bSum', `${displayBnb(b)} (${bluePct}%)`);
    setText('poolSum', displayBnb(total));
  }
  const totals = el('totals');
  if (totals) totals.hidden = !state.resolved;
}

async function updateCipherPreview(ratio) {
  const node = el('cipher-preview-hex');
  if (!node) return;
  const digest = await sha256Hex(`foglaunch:euint64:97:${ratio}:${state.team}`);
  node.textContent = `0x${digest.slice(0, 12)}...${digest.slice(-4)}`;
}

// AffectUI / Ola-inspired kinetic number ticker (zero inline styles, strict stop condition)
let bidTickerRaf = 0;
let displayedRatio = 65;

function animateBidReadout(targetRatio) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const render = (v) => {
    setText('percent', String(Math.round(v)));
    setText('value', qty(v));
    setText('refund', qty(100 - v));
  };
  if (reduced || Math.abs(targetRatio - displayedRatio) < 0.5) {
    displayedRatio = targetRatio;
    render(targetRatio);
    return;
  }
  window.cancelAnimationFrame(bidTickerRaf);
  const startVal = displayedRatio;
  const startTime = performance.now();
  const duration = 260;
  const step = (now) => {
    const raw = Math.min(1, (now - startTime) / duration);
    const eased = 1 - (1 - raw) ** 4;
    displayedRatio = startVal + (targetRatio - startVal) * eased;
    render(displayedRatio);
    if (raw < 1) {
      bidTickerRaf = window.requestAnimationFrame(step);
    } else {
      displayedRatio = targetRatio;
      render(targetRatio);
      bidTickerRaf = 0;
    }
  };
  bidTickerRaf = window.requestAnimationFrame(step);
}

function updateBid() {
  const ratioEl = el('ratio');
  if (!ratioEl) return;
  const ratio = Number(ratioEl.value);
  const fill = el('ratioFill');
  if (fill) fill.value = ratio;
  ratioEl.setAttribute('aria-valuetext', `${ratio}% · ${displayBnb(ratio)}`);
  animateBidReadout(ratio);
  el('red')?.setAttribute('aria-pressed', String(state.team === 'red'));
  el('blue')?.setAttribute('aria-pressed', String(state.team === 'blue'));

  all('.preset-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.preset) === ratio));
  });

  updateCipherPreview(ratio);
  mapText();
  if (state.resolved) {
    plotGalaxy(1);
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

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function lerpHex(hexA, hexB, t) {
  const pa = parseInt(hexA.slice(1), 16);
  const pb = parseInt(hexB.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const b = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

// Precompute static star geometry once for 60fps morphing & orbital hover tilt
let galaxyCache = null;
function getGalaxyCache() {
  if (galaxyCache) return galaxyCache;
  const rng = seeded(78178);
  const normal = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rng()))) * Math.cos(2 * Math.PI * rng());

  const dust = [];
  for (let j = 0; j < 2600; j++) {
    dust.push([normal() * 138, normal() * 98, rng() ** 6 * 1.15 + 0.2, 0.12 + rng() * 0.56]);
  }

  const armPts = [[], []];
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 12000; i++) {
      const t = rng() ** 1.48;
      const baseRad = 25 + t * 240;
      const angle =
        Math.PI * k +
        3.46 +
        3.22 * (1 - t) ** 1.85 +
        normal() * (0.062 + 0.1 * t) +
        (rng() < 0.21 ? 0.43 : 0);
      const ms = (0.15 + t * 0.85) * normal() * 12;
      const nx = normal() * 4;
      const ny = normal() * (4 + t * 7);
      const size = 0.28 + rng() ** 3 * 1.18;
      const alpha = (0.2 + rng() * 0.6) * (1 - t * 0.72);
      armPts[k].push([baseRad, angle, ms, nx, ny, size, alpha]);
    }
  }

  const beacons = [[], []];
  const p = seeded(442059);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 28; j++) {
      const t = (j + p()) / 28;
      const rad = 28 + t * 248;
      const angle = Math.PI * i + 3.46 + 3.22 * (1 - t) ** 1.85 + (p() - 0.5) * 0.71;
      const x = Math.cos(angle) * rad;
      const y = Math.sin(angle) * rad * 0.645;
      beacons[i].push([
        x * 0.976 + y * 0.218,
        -x * 0.218 + y * 0.976,
        p() ** 4 * 3.65 + 1.1,
        0.52 + p() * 0.45,
      ]);
    }
  }

  galaxyCache = { dust, armPts, beacons };
  return galaxyCache;
}

function plotGalaxy(openFactor = state.morphProgress) {
  const canvas = el('galaxy');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { dust, armPts, beacons } = getGalaxyCache();
  const [r, b] = score();
  const total = r + b;
  const t = Math.max(0, Math.min(1, openFactor));

  const colorRed = lerpHex('#ebbfad', '#ff9084', t);
  const colorBlue = lerpHex('#e4baa9', '#9dbbfc', t);
  const arms = [colorRed, colorBlue];
  const masses = [
    1 + ((2 * r) / total - 1) * t,
    1 + ((2 * b) / total - 1) * t,
  ];
  const tau = Math.PI * 2;
  const tiltX = state.galaxyHover.tx;
  const tiltY = state.galaxyHover.ty;
  const tiltAngle = -0.22 + tiltX * 0.055;
  const ellipseRatio = 0.632 + tiltY * 0.035;

  ctx.setTransform(2, 0, 0, 2, 660 + tiltX * 14, 480 + tiltY * 10);
  ctx.globalAlpha = 1;
  ctx.clearRect(-360, -270, 720, 540);
  ctx.save();
  ctx.rotate(tiltAngle);

  function ring(rad, ratio, color, weight = 0.56, dotted = false) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.setLineDash(dotted ? [1, 3] : []);
    ctx.beginPath();
    ctx.ellipse(0, 0, rad, rad * ratio, 0, 0, tau);
    ctx.stroke();
  }

  ring(298, ellipseRatio, '#7e5c4d', 0.45);
  ring(284, ellipseRatio, '#926752', 0.58, true);
  ring(184, ellipseRatio, '#63463f', 0.46, true);
  ring(87, ellipseRatio, '#674b40', 0.42);

  ctx.setLineDash([]);
  ctx.fillStyle = '#c4967f';
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * tau;
    ctx.save();
    ctx.translate(298 * Math.cos(a), 298 * ellipseRatio * Math.sin(a));
    ctx.rotate(Math.atan2(Math.sin(a), Math.cos(a) * ellipseRatio));
    ctx.globalAlpha = i % 6 ? 0.35 : 0.68;
    ctx.fillRect(i % 6 ? -4 : -10, -0.32, i % 6 ? 4 : 10, 0.64);
    ctx.restore();
  }

  for (let j = 0; j < dust.length; j++) {
    const [dx, dy, ds, da] = dust[j];
    ctx.globalAlpha = da;
    ctx.fillRect(dx, dy, ds, ds);
  }

  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    ctx.fillStyle = arms[k];
    const massScale = 0.62 + masses[k] * 0.38;
    const pts = armPts[k];
    const limit = Math.min(pts.length, Math.round(pts.length * (0.55 + masses[k] * 0.45)));
    for (let i = 0; i < limit; i++) {
      const [baseRad, angle, ms, nx, ny, size, alpha] = pts[i];
      const rad = baseRad * massScale;
      const x = Math.cos(angle) * rad + ms + nx;
      const y = (Math.sin(angle) * rad + ny) * ellipseRatio;
      ctx.globalAlpha = alpha;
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

  for (let i = 0; i < 2; i++) {
    for (const [bx, by, bs, ba] of beacons[i]) {
      star(bx + tiltX * 6, by + tiltY * 5, bs, arms[i], ba);
    }
  }
  star(0, 0, 10.7 + t * 2.1, '#ffba76', 0.97);

  // Subtle astronomical cursor reticle when hovering
  if (state.galaxyHover.active) {
    const cx = state.galaxyHover.nx * 290;
    const cy = state.galaxyHover.ny * 190;
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#f1a36288';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, tau);
    ctx.moveTo(cx - 22, cy);
    ctx.lineTo(cx - 8, cy);
    ctx.moveTo(cx + 8, cy);
    ctx.lineTo(cx + 22, cy);
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx, cy - 8);
    ctx.moveTo(cx, cy + 8);
    ctx.lineTo(cx, cy + 22);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

let galaxyRaf = 0;
function animateGalaxyTo(targetOpen) {
  const target = targetOpen ? 1 : 0;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    state.morphProgress = target;
    plotGalaxy(target);
    return;
  }
  window.cancelAnimationFrame(galaxyRaf);
  const start = state.morphProgress;
  const startTime = performance.now();
  const duration = 760;

  function step(now) {
    const raw = Math.min(1, (now - startTime) / duration);
    const eased = 1 - (1 - raw) ** 3;
    state.morphProgress = start + (target - start) * eased;
    plotGalaxy(state.morphProgress);
    if (raw < 1) {
      galaxyRaf = window.requestAnimationFrame(step);
    }
  }
  galaxyRaf = window.requestAnimationFrame(step);
}

function initGalaxyInteraction() {
  const canvas = el('galaxy');
  if (!canvas) return;
  let tiltRaf = 0;

  function tickTilt() {
    const h = state.galaxyHover;
    const dx = (h.active ? h.nx : 0) - h.tx;
    const dy = (h.active ? h.ny : 0) - h.ty;
    h.tx += dx * 0.14;
    h.ty += dy * 0.14;
    plotGalaxy(state.morphProgress);
    if (h.active || Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) {
      tiltRaf = window.requestAnimationFrame(tickTilt);
    } else {
      tiltRaf = 0;
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.galaxyHover.active = true;
    state.galaxyHover.nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    state.galaxyHover.ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    if (!tiltRaf) tiltRaf = window.requestAnimationFrame(tickTilt);
  });

  canvas.addEventListener('pointerleave', () => {
    state.galaxyHover.active = false;
    if (!tiltRaf) tiltRaf = window.requestAnimationFrame(tickTilt);
  });
}

function revealTotals(scroll = true) {
  if (!el('galaxy')) return;
  state.resolved = true;
  mapText();
  animateGalaxyTo(true);
  if (scroll) {
    el('constellation')?.scrollIntoView({ block: 'start' });
  }
}

// ---------------------------------------------------------------------------
// 3. Hero Starfield Canvas (Pointer Parallax + Offscreen Pause)
// ---------------------------------------------------------------------------
function initHeroStars() {
  const canvas = el('stars');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sparkle = seeded(970013);
  const points = [];
  for (let i = 0; i < 96; i++) {
    const x = sparkle();
    const y = sparkle();
    if (x > 0.23 && x < 0.77 && y > 0.16 && y < 0.84) continue;
    points.push({
      x,
      y: 0.05 + y * 0.82,
      depth: 0.35 + sparkle() * 0.9,
      glint: i % 11 === 0,
      period: 2500 + sparkle() * 4000,
      phase: sparkle() * Math.PI * 2,
    });
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = 0;
  let visible = true;
  let mx = 0;
  let my = 0;
  let cx = 0;
  let cy = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const rect = canvas.getBoundingClientRect();
    cx += (mx - cx) * 0.06;
    cy += (my - cy) * 0.06;
    ctx.clearRect(0, 0, rect.width, rect.height);
    for (const pt of points) {
      const wave = reduced ? 0.58 : 0.14 + 0.78 * (0.5 + 0.5 * Math.sin((now / pt.period) * Math.PI * 2 + pt.phase));
      const px = pt.x * rect.width + cx * 14 * pt.depth;
      const py = pt.y * rect.height + cy * 10 * pt.depth;
      ctx.globalAlpha = wave;
      if (pt.glint) {
        ctx.fillStyle = '#ffdcc6';
        ctx.fillRect(px - 0.5, py - 4, 1, 8);
        ctx.fillRect(px - 4, py - 0.5, 8, 1);
      } else {
        ctx.fillStyle = '#ffcca5';
        ctx.fillRect(px, py, 1.5, 1.5);
      }
    }
    ctx.globalAlpha = 1;
    if (!reduced && visible && !document.hidden) {
      rafId = window.requestAnimationFrame(draw);
    } else {
      rafId = 0;
    }
  }

  el('launch')?.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    my = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
        if (visible && !reduced && !rafId) rafId = window.requestAnimationFrame(draw);
      },
      { threshold: 0.01 },
    );
    io.observe(canvas);
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!reduced && visible && !rafId) {
      rafId = window.requestAnimationFrame(draw);
    }
  });
}

// ---------------------------------------------------------------------------
// 4. Interactive 4-Stage Pipeline & Nym 5-Hop Animated Canvas (Home)
// ---------------------------------------------------------------------------
function initNymHopCanvas() {
  const canvas = el('nymCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const nodes = [
    { x: 0.08, y: 0.52, label: 'CLIENT', sub: 'MASKED IP', color: '#f3cbca' },
    { x: 0.25, y: 0.34, label: 'ENTRY GW', sub: 'SPHINX WRAP', color: '#f1a362' },
    { x: 0.43, y: 0.66, label: 'MIX HOP 1', sub: 'SHUFFLE', color: '#fa8177' },
    { x: 0.61, y: 0.32, label: 'MIX HOP 2', sub: 'DELAY JITTER', color: '#f1a362' },
    { x: 0.77, y: 0.64, label: 'MIX HOP 3', sub: 'DE-CORRELATE', color: '#92b7f2' },
    { x: 0.92, y: 0.5, label: 'NYM IPR', sub: 'EXIT IP —', color: '#88d4ab' },
  ];

  window.addEventListener('foglaunch:nym-report', (event) => {
    nodes[nodes.length - 1].sub = `EXIT IP ${event.detail?.sourceIpCheck?.mixnetIp || '—'}`;
    if (!rafId) draw(0);
  });

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false;
  let rafId = 0;

  function draw(now) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle grid lines
    ctx.strokeStyle = '#31292a';
    ctx.lineWidth = 1;
    for (let gx = 80; gx < w; gx += 120) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }

    // Hop path lines
    ctx.strokeStyle = '#674e49';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    nodes.forEach((n, idx) => {
      const px = n.x * w;
      const py = n.y * h;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Moving encrypted Sphinx packets
    const tBase = reduced ? 0.45 : (now / 4200) % 1;
    for (let pkt = 0; pkt < 3; pkt++) {
      const prog = (tBase + pkt / 3) % 1;
      const segFloat = prog * (nodes.length - 1);
      const seg = Math.min(nodes.length - 2, Math.floor(segFloat));
      const localT = segFloat - seg;
      const a = nodes[seg];
      const b = nodes[seg + 1];
      const px = (a.x + (b.x - a.x) * localT) * w;
      const py = (a.y + (b.y - a.y) * localT) * h;

      const glow = ctx.createRadialGradient(px, py, 0, px, py, 16);
      glow.addColorStop(0, '#f1a362cc');
      glow.addColorStop(1, '#f1a36200');
      ctx.fillStyle = glow;
      ctx.fillRect(px - 16, py - 16, 32, 32);

      ctx.fillStyle = '#fff0de';
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }

    // Nodes & labels
    nodes.forEach((n) => {
      const px = n.x * w;
      const py = n.y * h;
      ctx.fillStyle = '#120f10';
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = n.color;
      ctx.fillRect(px - 2.5, py - 2.5, 5, 5);

      ctx.textAlign = 'center';
      ctx.font = '500 12px "Geist Mono", monospace';
      ctx.fillStyle = '#f3cbca';
      ctx.fillText(n.label, px, py - 18);
      ctx.font = '400 10.5px "Geist Mono", monospace';
      ctx.fillStyle = '#baa3a4';
      ctx.fillText(n.sub, px, py + 25);
    });

    if (!reduced && visible && !document.hidden) {
      rafId = window.requestAnimationFrame(draw);
    } else {
      rafId = 0;
    }
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
        if (visible && !reduced && !document.hidden && !rafId) {
          rafId = window.requestAnimationFrame(draw);
        } else if (visible && reduced && !rafId) {
          draw(0);
        }
      },
      { threshold: 0.05 },
    );
    io.observe(canvas);
  } else {
    visible = true;
    draw(0);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!reduced && visible && !rafId) {
      rafId = window.requestAnimationFrame(draw);
    }
  });
}

function bindPipelineTabs() {
  const tabs = all('.pipe-tab');
  if (!tabs.length) return;
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('aria-controls');
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      all('.pipe-panel').forEach((panel) => {
        panel.hidden = panel.id !== targetId;
      });
    });
  });
}

// ---------------------------------------------------------------------------
// 5. Live BSC Testnet 97 Polling (/api/state + 3-RPC fallback, 3s visibility)
// ---------------------------------------------------------------------------
async function rpcCallWithFailover(method, params = []) {
  let lastErr;
  for (const url of RPC_URLS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
        signal: AbortSignal.timeout(2500),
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

async function syncChainState() {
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
    window.dispatchEvent(new CustomEvent('foglaunch:chain-state', { detail: null }));
  }
}

function renderLiveCampaign(campaign) {
  if (!campaign) {
    setText('pool-status', 'CHAIN 97 STANDBY');
    setText('cipher-count', '—');
    setText('vault-balance', '—');
    setText('hero-vault', '—');
    setText('token-address', '—');
    window.dispatchEvent(new CustomEvent('foglaunch:chain-state', { detail: null }));
    return;
  }

  const vaultText = formatWeiToBnb(campaign.vaultBalanceWei);
  setText('pool-status', campaign.phase.toUpperCase());
  setText('cipher-count', `${campaign.participantCount} encrypted`);
  setText('vault-balance', vaultText);
  setText('hero-vault', vaultText);
  setText('console-live-mode', `97 · ${campaign.phase.toUpperCase()} (${campaign.participantCount})`);
  setText('token-address', campaign.launchedToken || '—');
  window.dispatchEvent(new CustomEvent('foglaunch:chain-state', { detail: {
    ...campaign,
    vaultBalanceLabel: vaultText,
  } }));
}

// ---------------------------------------------------------------------------
// 6. Standard Wallet-Agnostic EIP-1193 Connection & Real Chain 97 Writes
// ---------------------------------------------------------------------------
async function connectEvmWallet() {
  if (!window.ethereum) {
    const msg = tr(
      'No EIP-1193 wallet detected. Install MetaMask or Rabby for live Chain 97 signing.',
      '未检测到 EIP-1193 钱包扩展，请安装 MetaMask / Rabby 连接 BSC 测试网 97。',
    );
    setText('wallet-status-line', msg);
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

    state.walletAddress = accounts[0];
    state.walletChainId = EXPECTED_CHAIN_ID;
    setText('wallet-label', shortAddr(accounts[0]));
    setText(
      'wallet-status-line',
      tr(
        `Connected ${shortAddr(accounts[0])} · BSC Testnet 97 ready`,
        `已连接 ${shortAddr(accounts[0])} · BSC 测试网 97 就绪`,
      ),
    );
    showToast(tr(`Wallet connected: ${shortAddr(accounts[0])}`, `钱包已连接：${shortAddr(accounts[0])}`));
    return true;
  } catch (err) {
    showToast(err?.message || tr('Wallet connection cancelled', '已取消连接钱包'));
    return false;
  }
}

async function ensureTestnet97Ready() {
  if (!state.walletAddress && !(await connectEvmWallet())) return false;
  let chainHex = await window.ethereum.request({ method: 'eth_chainId' });
  if (chainHex !== EXPECTED_CHAIN_HEX && !(await connectEvmWallet())) return false;
  const [account] = await window.ethereum.request({ method: 'eth_accounts' });
  chainHex = await window.ethereum.request({ method: 'eth_chainId' });
  if (chainHex !== EXPECTED_CHAIN_HEX || account?.toLowerCase() !== state.walletAddress.toLowerCase()) {
    showToast(tr('Reconnect your BSC Testnet 97 account.', '请重新连接 BSC 测试网 97 账户。'));
    return false;
  }
  return true;
}

async function handleDepositCoverTx() {
  try {
    if (!(await ensureTestnet97Ready())) return;
    const txHash = await window.ethereum.request({
      method: 'eth_sendTransaction',
      params: [
        {
          from: state.walletAddress,
          to: CONTRACTS_97.launcher,
          value: COVER_DEPOSIT_HEX,
          data: SEL_DEPOSIT_COVER,
        },
      ],
    });
    setText(
      'wallet-status-line',
      tr(`Deposit submitted: ${shortAddr(txHash)}`, `押金交易已广播：${shortAddr(txHash)}`),
    );
    showToast(tr('0.1 tBNB cover deposit sent on Chain 97', '0.1 tBNB 等额押金已提交至 97 测试网'));
  } catch (err) {
    showToast(err?.message || tr('Deposit cancelled', '押金交易已取消'));
  }
}

// ---------------------------------------------------------------------------
// 7. Privacy, Vault & Judge Interactive Modules
// ---------------------------------------------------------------------------
async function generateLocalStealth(targetId = 'stealth-output') {
  const rand = new Uint8Array(32);
  crypto.getRandomValues(rand);
  const hexSeed = Array.from(rand)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const derivedHash = await sha256Hex(`foglaunch:erc5564:97:${hexSeed}`);
  const sampleAddress = `0x${derivedHash.slice(0, 40)}`;
  const sampleEphemeralValue = `0x02${(await sha256Hex(`ephem:${hexSeed}`)).slice(0, 64)}`;
  const sampleTag = `0x${derivedHash.slice(40, 42)}`;

  state.lastStealth = { sampleAddress, sampleEphemeralValue, sampleTag };
  if (el('copy-stealth-btn')) el('copy-stealth-btn').disabled = false;
  if (el('scan-stealth-btn')) el('scan-stealth-btn').disabled = false;

  const payload = {
    illustrationOnly: true,
    sampleAddress,
    sampleEphemeralValue,
    sampleTag,
    note: 'Illustrative strings only. No secp256k1 keys were created. This is not a valid ERC-5564 payload and cannot receive or spend funds.',
  };
  setText(targetId, JSON.stringify(payload, null, 2));
  showToast(tr(`Illustration generated (${sampleTag})`, `已生成示意值（标签 ${sampleTag}）`));
  return payload;
}

async function runStealthAnnouncementScan() {
  const listEl = el('scan-results');
  if (!listEl || !state.lastStealth) return;
  const mine = state.lastStealth;
  const matchIdx = 3;
  listEl.replaceChildren();

  for (let i = 0; i < 8; i++) {
    const isMatch = i === matchIdx;
    const h = await sha256Hex(`foglaunch:sample-announcement:${i}`);
    const tag = isMatch ? mine.sampleTag : `0x${h.slice(0, 2)}`;
    const addr = isMatch ? mine.sampleAddress : `0x${h.slice(2, 42)}`;
    const row = document.createElement('div');
    row.className = isMatch ? 'scan-item match' : 'scan-item';

    const left = document.createElement('span');
    left.textContent = `SAMPLE #${i + 1} · TAG ${tag} · ${shortAddr(addr)}`;
    const right = document.createElement('strong');
    right.textContent = isMatch ? tr('SAMPLE MATCH · NOT A CLAIM', '样例匹配 · 非真实领取') : tr('SAMPLE SKIP', '样例跳过');
    row.append(left, right);
    listEl.appendChild(row);
  }
  showToast(tr('Simulated 8 synthetic rows (1 sample match)', '已模拟 8 条合成样例行（1 条示意匹配）'));
}

async function updateTerritorySeedPreview() {
  const out = el('territory-seed-out');
  const rInput = el('seed-red-input');
  const bInput = el('seed-blue-input');
  if (!out || !rInput || !bInput) return;
  const r = Number(rInput.value) || 0;
  const b = Number(bInput.value) || 0;
  const winner = b > r ? 'BLUE (1)' : 'RED (0)';
  const digest = await sha256Hex(`foglaunch:territory:97:${r + b}:${r}:${b}:${winner}`);
  out.textContent = `Illustrative winner: ${winner} · Sample total: ${r + b}\nLocal SHA-256 sample digest (not the on-chain territorySeed):\n0x${digest}`;
}

async function loadNymReport() {
  if (!el('nym-report-pre') && !el('nym-exit-ip') && !el('nym-report-exit')) return;
  try {
    let data = null;
    try {
      const res = await fetch('/api/routing-report', { signal: AbortSignal.timeout(5000) });
      if (res.ok) data = await res.json();
    } catch {
      // Fallback to verified static evidence below
    }
    if (!data) {
      const res = await fetch('/evidence/nym-routing-report.json');
      if (res.ok) data = await res.json();
    }
    state.nymReport = data;
    updateNymReportPresentation();
  } catch {
    setText('nym-report-pre', 'Routing report unavailable.');
  }
}

function updateNymReportPresentation() {
  const report = state.nymReport;
  const exitIp = typeof report?.sourceIpCheck?.mixnetIp === 'string' ? report.sourceIpCheck.mixnetIp : '—';
  setText('nym-report-pre', report ? JSON.stringify(report, null, 2) : 'Routing report unavailable.');
  setText('nym-exit-ip', exitIp);
  setText('nym-exit-badge-ip', exitIp);
  setText('nym-report-exit', exitIp);
  setText('nym-exit-summary', exitIp === '—'
    ? tr('Nym probe result unavailable.', 'Nym 路由探测结果暂不可用。')
    : tr(`In the recorded Nym probe, the destination saw exit IP ${exitIp}. Wallet transactions still show the public sender address.`, `在已记录的 Nym 探测中，目标服务看到的出口 IP 为 ${exitIp}。钱包交易仍公开发送者地址。`));
  setText('nym-exit-badge', exitIp === '—' ? tr('EXIT IP —', '出口 IP —') : `EXIT ${exitIp}`);
  window.dispatchEvent(new CustomEvent('foglaunch:nym-report', { detail: report }));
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
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr) || /^0x0{40}$/.test(addr)) {
    setText('auditor-log', tr('Invalid EVM address. Enter a 42-character 0x address.', '地址格式无效，请输入 42 位 0x 开头 EVM 地址。'));
    state.lastAuditorCalldata = null;
    if (el('copy-auditor-btn')) el('copy-auditor-btn').disabled = true;
    if (el('send-auditor-tx-btn')) el('send-auditor-tx-btn').disabled = true;
    return;
  }
  const padded = addr.slice(2).toLowerCase().padStart(64, '0');
  const calldata = `${SEL_GRANT_AUDITOR}${padded}`;
  state.lastAuditorCalldata = calldata;
  if (el('copy-auditor-btn')) el('copy-auditor-btn').disabled = false;
  if (el('send-auditor-tx-btn')) el('send-auditor-tx-btn').disabled = false;

  setText(
    'auditor-log',
    `Target Proxy (BSC 97): ${CONTRACTS_97.fheEngine}\nFunction: FogFHEEngine.grantAuditorAccess(${addr})\nSelector: ${SEL_GRANT_AUDITOR}\nABI Calldata:\n${calldata}\nScope: Read-only FHE.allow on your encrypted bid & faction handle.`,
  );
  showToast(tr('ABI calldata prepared for Chain 97', '已生成 97 测试网 ACL 授权 Calldata'));
}

async function sendAuditorGrantTx() {
  const calldata = state.lastAuditorCalldata;
  if (!calldata) return;
  try {
    if (!(await ensureTestnet97Ready()) || calldata !== state.lastAuditorCalldata) return;
    const txHash = await window.ethereum.request({
      method: 'eth_sendTransaction',
      params: [
        {
          from: state.walletAddress,
          to: CONTRACTS_97.fheEngine,
          data: calldata,
        },
      ],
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

async function runLiveJudgeProbe() {
  const btn = el('run-live-probe-btn');
  if (btn) btn.disabled = true;
  const targets = [
    { id: 'probe-launcher', label: 'FogLauncher', addr: CONTRACTS_97.launcher, checkVer: true },
    { id: 'probe-fhe', label: 'FogFHEEngine', addr: CONTRACTS_97.fheEngine, checkVer: true },
    { id: 'probe-vault', label: 'FogVault', addr: CONTRACTS_97.vault, checkVer: true },
    { id: 'probe-flap', label: 'Flap Portal', addr: CONTRACTS_97.flapPortal, checkVer: false },
  ];

  targets.forEach((t) => {
    const node = el(t.id);
    if (node) {
      node.className = 'probe-status';
      node.textContent = tr('Querying BSC 97...', '正在读取 BSC 97...');
    }
  });

  await Promise.all(
    targets.map(async (t) => {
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
        const node = el(t.id);
        if (node) {
          node.className = 'probe-status verified';
          const verTag = ver ? `v${ver} · ` : '';
          node.textContent = `VERIFIED · ${verTag}${bytes.toLocaleString('en-US')} B · ${ms}ms`;
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof node.animate === 'function') {
            node.animate(
              [
                { transform: 'translateY(3px) scale(0.98)', opacity: 0.7 },
                { transform: 'translateY(0) scale(1)', opacity: 1 },
              ],
              { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            );
          }
        }
      } catch {
        const node = el(t.id);
        if (node) node.textContent = tr('READ FAILED · RETRY', '读取失败 · 请重试');
      }
    }),
  );

  if (btn) btn.disabled = false;
  showToast(tr('Live BSC Testnet 97 bytecode & version probe complete', 'BSC 测试网 97 实时字节码与版本验真完成'));
}

// ---------------------------------------------------------------------------
// 8. Navigation, Reveal Observer & Event Wiring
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

function initScrollReveals() {
  const items = all('.io-reveal');
  if (!items.length) return;
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((n) => n.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 },
  );
  items.forEach((n) => io.observe(n));
}

function bindEvents() {
  el('connect-wallet-btn')?.addEventListener('click', connectEvmWallet);
  el('deposit-cover-btn')?.addEventListener('click', handleDepositCoverTx);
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

  // Universal one-click copy buttons ([data-copy])
  all('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.copy, btn.dataset.copyLabel || btn.dataset.copy));
  });

  // Home bid console
  el('ratio')?.addEventListener('input', updateBid);
  all('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ratioEl = el('ratio');
      if (!ratioEl) return;
      ratioEl.value = btn.dataset.preset;
      updateBid();
    });
  });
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

  el('reveal')?.addEventListener('click', () => revealTotals(true));
  el('mapAction')?.addEventListener('click', () => {
    if (!state.resolved) {
      revealTotals(false);
      return;
    }
    state.resolved = false;
    mapText();
    animateGalaxyTo(false);
  });

  // Home pipeline stage 4 stealth sim
  el('home-stealth-sim-btn')?.addEventListener('click', () => generateLocalStealth('home-stealth-out'));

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

  // Privacy layer filters
  all('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const target = chip.dataset.layer;
      all('.filter-chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      all('[data-layer-row]').forEach((row) => {
        row.hidden = target !== 'all' && row.dataset.layerRow !== target;
      });
    });
  });

  // Privacy, Vault & Judge tools
  el('export-report-btn')?.addEventListener('click', downloadNymReport);
  el('auditor-address-input')?.addEventListener('input', () => {
    state.lastAuditorCalldata = null;
    el('copy-auditor-btn').disabled = true;
    el('send-auditor-tx-btn').disabled = true;
    setText('auditor-log', tr('Generate calldata for the new address.', '请为新地址生成授权数据。'));
  });
  el('grant-auditor-btn')?.addEventListener('click', handleAuditorGrant);
  el('copy-auditor-btn')?.addEventListener('click', () => copyText(state.lastAuditorCalldata, 'ABI Calldata'));
  el('send-auditor-tx-btn')?.addEventListener('click', sendAuditorGrantTx);
  el('gen-stealth-btn')?.addEventListener('click', () => generateLocalStealth('stealth-output'));
  el('scan-stealth-btn')?.addEventListener('click', runStealthAnnouncementScan);
  el('copy-stealth-btn')?.addEventListener('click', () =>
    copyText(state.lastStealth?.sampleAddress, tr('sample value', '样例值')),
  );
  el('seed-red-input')?.addEventListener('input', updateTerritorySeedPreview);
  el('seed-blue-input')?.addEventListener('input', updateTerritorySeedPreview);
  el('run-live-probe-btn')?.addEventListener('click', runLiveJudgeProbe);

  bindPipelineTabs();
}

function startPolling() {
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
    if (!document.hidden) {
      timer = window.setTimeout(tick, 3000);
    }
  };
  tick();
  document.addEventListener('visibilitychange', () => {
    window.clearTimeout(timer);
    if (!document.hidden) tick();
  });
}

function initCinemaAndAmbientVideo() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bgVideo = el('hero-bg-video');
  if (bgVideo) {
    if (reduced) {
      bgVideo.pause();
    } else {
      bgVideo.play?.().catch(() => {});
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) bgVideo.pause();
        else bgVideo.play?.().catch(() => {});
      });
    }
  }

  const cinema = el('demo-cinema-video');
  if (!cinema) return;
  const playBtn = el('cinema-play-btn');
  const muteBtn = el('cinema-mute-btn');
  const chips = all('.chapter-chip[data-seek]');

  const syncActiveChip = () => {
    const t = cinema.currentTime || 0;
    let activeIdx = 0;
    chips.forEach((chip, idx) => {
      if (t >= Number(chip.dataset.seek || 0) - 0.25) activeIdx = idx;
    });
    chips.forEach((chip, idx) => chip.setAttribute('aria-pressed', String(idx === activeIdx)));
  };

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (cinema.paused) cinema.play().catch(() => {});
      else cinema.pause();
    });
  }
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      cinema.muted = !cinema.muted;
      showToast(cinema.muted ? tr('Cinema audio muted', '影片配音已静音') : tr('Cinema voiceover enabled', '影片女声解说已开启'));
    });
  }
  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const target = Number(chip.dataset.seek || 0);
      cinema.currentTime = target;
      cinema.play().catch(() => {});
      syncActiveChip();
    });
  });
  cinema.addEventListener('timeupdate', syncActiveChip);
}

// Init
bindEvents();
initCinemaAndAmbientVideo();
try {
  if (window.sessionStorage.getItem('foglaunch-lang') === 'zh') {
    applyLanguage(true);
  }
} catch {
  // Default English
}
updateBid();
setBidView(false);
mapText();
plotGalaxy(0);
initGalaxyInteraction();
initHeroStars();
initNymHopCanvas();
initScrollReveals();
updateTerritorySeedPreview();
loadNymReport();
if (el('hero-block')) startPolling();
