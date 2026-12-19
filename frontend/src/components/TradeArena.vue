<template>
  <section class="chapter chapter-animate" id="arena" aria-labelledby="arenaTitle">
    <div class="section-head">
      <div>
        <div class="eyebrow">
          <i class="sq"></i>
          <span>{{ tr('Local simulation · Synthetic trade samples', '本地模拟 · 合成买卖样本') }}</span>
        </div>
        <h2 id="arenaTitle">{{ tr('Compare MEV blind view and sealed FHE depth.', '拖动光幕，对比科学家盲区与密文深度。') }}</h2>
      </div>
    </div>
    <p class="lead">
      {{ tr('All orders below are local synthetic samples (not live chain trades). Launch orders and drag the amber fog curtain to watch uniform 0.1 tBNB capsules blind MEV bots while tax sparks stream to FogVault.', '以下订单均为本地合成演示样本（非链上成交）。点击发单并拖动琥珀光幕，直观感受等额 0.1 tBNB 胶囊如何致盲科学家并持续向 FogVault 注入税流。') }}
    </p>

    <div class="arena-toolbar">
      <div class="arena-btn-group">
        <button type="button" class="btn primary" id="arena-btn-retail" @click="spawn('retail')">{{ tr('+ Sealed Retail Buy', '+ 散户暗标买入') }}</button>
        <button type="button" class="btn" id="arena-btn-whale" @click="spawn('whale')">{{ tr('+ Whale Buy (3×)', '+ 大户鲸鱼 3× 暗标') }}</button>
        <button type="button" class="btn" id="arena-btn-sell" @click="spawn('sell')">{{ tr('+ 2% Tax Sell', '+ 模拟 2% 税卖出') }}</button>
        <button type="button" class="btn" id="arena-btn-burst" @click="burst">{{ tr('⚡ Burst 8 Orders', '⚡ 连发 8 笔混合单') }}</button>
      </div>
      <label class="lens-control" for="fogLens">
        <span>{{ tr('Fog Curtain', '迷雾透视') }}</span>
        <input id="fogLens" type="range" min="10" max="90" v-model.number="lens" aria-label="Drag fog curtain">
      </label>
    </div>

    <div class="webgl-box">
      <canvas ref="canvasEl" id="arenaCanvas" class="arena-canvas" width="1100" height="360" aria-label="Interactive split-screen MEV sniper blindness vs private FHE order depth canvas"></canvas>
    </div>

    <div class="arena-stats">
      <div class="stat-tile">
        <span>{{ tr('Sample Orders', '合成订单数') }}</span>
        <strong>{{ stats.orders }}</strong>
      </div>
      <div class="stat-tile">
        <span>{{ tr('Public MEV Sees', '科学家所见') }}</span>
        <strong>0.100 tBNB</strong>
      </div>
      <div class="stat-tile">
        <span>{{ tr('Sample Sealed Vol', '合成密文成交') }}</span>
        <strong>{{ stats.vol.toFixed(2) }} tBNB</strong>
      </div>
      <div class="stat-tile">
        <span>{{ tr('Sample Vault Tax', '合成金库税流') }}</span>
        <strong>{{ stats.tax.toFixed(4) }} tBNB</strong>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, ref } from 'vue';
import { isReducedMotion, tr } from '../lib/protocol.js';

const canvasEl = ref(null);
const lens = ref(48);
const stats = reactive({ orders: 4, vol: 0.72, tax: 0.0144 });

const particles = [];
const sparks = [];

function spawn(kind) {
  const isSell = kind === 'sell';
  const amount = kind === 'whale' ? 0.3 : kind === 'sell' ? 0.14 : 0.08;
  const side = Math.random() > 0.45 ? 'red' : 'blue';
  stats.orders += 1;
  stats.vol += amount;
  stats.tax += amount * (isSell ? 0.03 : 0.01);
  particles.push({
    x: isSell ? 0.92 : 0.06,
    y: 0.18 + Math.random() * 0.64,
    vx: (isSell ? -1 : 1) * (0.0038 + Math.random() * 0.0035),
    r: kind === 'whale' ? 18 : 11,
    amount,
    side,
    isSell,
    hash: `0x${Math.floor(Math.random() * 0xfffff).toString(16).padStart(5, '0')}`,
  });
  for (let i = 0; i < 6; i++) {
    sparks.push({
      x: 0.5,
      y: 0.25 + Math.random() * 0.5,
      vx: (Math.random() - 0.5) * 0.008,
      vy: (Math.random() - 0.5) * 0.008,
      life: 1,
      color: side === 'blue' ? '#68b0ff' : '#ff6b6b',
    });
  }
}

function burst() {
  const kinds = ['retail', 'whale', 'sell', 'retail', 'whale', 'retail', 'sell', 'retail'];
  kinds.forEach((k, i) => window.setTimeout(() => spawn(k), i * 85));
}

let cleanup = () => {};

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = isReducedMotion();

  for (let i = 0; i < 4; i++) {
    particles.push({
      x: 0.15 + i * 0.2,
      y: 0.25 + (i % 3) * 0.24,
      vx: 0.0032,
      r: i === 1 ? 17 : 11,
      amount: i === 1 ? 0.3 : 0.08,
      side: i % 2 === 0 ? 'red' : 'blue',
      isSell: false,
      hash: `0x${(0xa10f + i * 193).toString(16)}`,
    });
  }

  let visible = false;
  let frameId = 0;
  let t = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = () => {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 1100;
    const h = rect.height || 360;
    if (!reduced) t += 0.018;
    const splitX = (lens.value / 100) * w;

    ctx.clearRect(0, 0, w, h);

    // Left: MEV Blind Fog Zone
    const leftGrad = ctx.createLinearGradient(0, 0, splitX, h);
    leftGrad.addColorStop(0, '#130c0e');
    leftGrad.addColorStop(1, '#090608');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, splitX, h);

    // Right: Private Decrypted FHE Depth Zone
    const rightGrad = ctx.createLinearGradient(splitX, 0, w, h);
    rightGrad.addColorStop(0, '#141019');
    rightGrad.addColorStop(1, '#090b12');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(splitX, 0, w - splitX, h);

    // Subtle radar arcs on left
    ctx.strokeStyle = 'rgba(245, 166, 91, 0.12)';
    ctx.lineWidth = 1;
    for (let r = 40; r <= 180; r += 45) {
      ctx.beginPath();
      ctx.arc(splitX * 0.45, h * 0.52, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Order particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (!reduced) {
        p.x += p.vx;
        if (p.x > 1.04) p.x = 0.02;
        if (p.x < -0.04) p.x = 0.98;
      }
      const px = p.x * w;
      const py = p.y * h + Math.sin(t * 2 + i) * 6;
      const inBlindZone = px < splitX;

      ctx.beginPath();
      if (inBlindZone) {
        ctx.arc(px, py, 11, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 166, 91, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#f5a65b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#f7d6b5';
        ctx.font = '600 10px "Geist Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('0.1 tBNB', px, py - 16);
        ctx.fillStyle = 'rgba(245, 166, 91, 0.65)';
        ctx.fillText(p.hash, px, py + 23);
      } else {
        const col = p.isSell ? '#f5a65b' : (p.side === 'blue' ? '#68b0ff' : '#ff6b6b');
        const glow = ctx.createRadialGradient(px, py, 2, px, py, p.r * 2.2);
        glow.addColorStop(0, `${col}cc`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.fillStyle = '#fff6f0';
        ctx.font = '700 10px "Geist Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${p.isSell ? 'SELL' : p.side.toUpperCase()} ${p.amount.toFixed(2)}`, px, py - p.r - 6);
      }
    }

    // Sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life *= 0.94;
      ctx.globalAlpha = s.life;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x * w - 2, s.y * h - 2, 4, 4);
      if (s.life < 0.04) sparks.splice(i, 1);
    }
    ctx.globalAlpha = 1;

    // Glowing amber curtain beam
    const beam = ctx.createLinearGradient(splitX - 24, 0, splitX + 24, 0);
    beam.addColorStop(0, 'rgba(245, 166, 91, 0)');
    beam.addColorStop(0.5, 'rgba(245, 166, 91, 0.45)');
    beam.addColorStop(1, 'rgba(245, 166, 91, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(splitX - 24, 0, 48, h);
    ctx.strokeStyle = '#f5a65b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, h);
    ctx.stroke();

    // Header labels
    ctx.font = '700 11px "Geist Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5a65b';
    ctx.fillText('MEV SNIPER VIEW · UNIFORM 0.1 tBNB CAPSULES', 16, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#92d2ff';
    ctx.fillText('ILLUSTRATIVE SEALED FHE DEPTH · NOT CHAIN DATA', w - 16, 24);
  };

  const stop = () => {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };
  const schedule = () => {
    if (!visible || document.hidden || frameId) return;
    frameId = window.requestAnimationFrame(() => {
      frameId = 0;
      if (!visible || document.hidden) return;
      draw();
      if (!reduced) schedule();
    });
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    if (visible) schedule();
    else stop();
  }, { threshold: 0.01 });
  io.observe(canvas);
  const ro = new ResizeObserver(() => { resize(); schedule(); });
  ro.observe(canvas);
  const onVis = () => { if (document.hidden) stop(); else if (visible) schedule(); };
  document.addEventListener('visibilitychange', onVis);

  resize();
  cleanup = () => {
    stop();
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
  };
});

onUnmounted(() => cleanup());
</script>
