<template>
  <div class="universe-grid">
    <div class="webgl-box universe-canvas-wrap">
      <div class="webgl-hud-top">
        <span>🔴 RED = 1%/3% BURN · 🔵 BLUE = 1%/1% LP · ⚪ FOG = SEALED</span>
        <span>{{ tr('CLICK ANY 3D PLANET TO FLY-TO', '点击任意 3D 星球推进检视') }}</span>
      </div>
      <canvas
        ref="canvasEl"
        id="planetMapCanvas"
        class="universe-canvas"
        width="900"
        height="460"
        aria-label="Interactive Three.js WebGL 3D solar system universe map of launched and sealed tokens"
      ></canvas>
      <div class="planet-pills" role="group" aria-label="Select a planet">
        <button
          v-for="p in planets"
          :key="p.id"
          type="button"
          class="planet-pill"
          :data-planet="p.id"
          :aria-pressed="String(selectedId === p.id)"
          @click="selectPlanet(p.id)"
        >
          {{ fogStore.cn ? p.pillZh : p.pillEn }}
        </button>
      </div>
    </div>

    <aside class="glass-frame inspector-card" id="planet-inspector" aria-live="polite">
      <div>
        <span class="rule-pill" :class="tagClass" id="pi-tag">{{ fogStore.cn ? activePlanet.tagZh : activePlanet.tagEn }}</span>
        <h3 class="inspector-title" id="pi-name">{{ activePlanet.name }}</h3>
      </div>

      <dl class="kv-list">
        <div>
          <dt>{{ tr('KMS Governance Vote', 'KMS 隐私投票结果') }}</dt>
          <dd id="pi-vote">{{ fogStore.cn ? activePlanet.voteZh : activePlanet.voteEn }}</dd>
        </div>
        <div>
          <dt>{{ tr('Enforced Tax Rate', '链上强制最终税率') }}</dt>
          <dd id="pi-tax">{{ activePlanet.tax }}</dd>
        </div>
        <div>
          <dt>{{ tr('Flap FeeConfig Split', 'Flap 资金分配插槽') }}</dt>
          <dd id="pi-split">{{ fogStore.cn ? activePlanet.splitZh : activePlanet.splitEn }}</dd>
        </div>
        <div>
          <dt>{{ tr('Pool Liquidity', '初始池流动性') }}</dt>
          <dd id="pi-liq">{{ activePlanet.liquidity }}</dd>
        </div>
        <div>
          <dt id="pi-metric-label">{{ fogStore.cn ? activePlanet.metricLabelZh : activePlanet.metricLabelEn }}</dt>
          <dd id="pi-metric-val">{{ activePlanet.metricVal }}</dd>
        </div>
        <div>
          <dt>{{ tr('FogVault Balance', 'FogVault 金库余额') }}</dt>
          <dd id="pi-vault">{{ activePlanet.vaultBal }}</dd>
        </div>
        <div>
          <dt>{{ tr('Contract Address', '链上合约地址') }}</dt>
          <dd id="pi-addr">{{ activePlanet.address }}</dd>
        </div>
      </dl>

      <a
        class="btn primary"
        id="pi-link"
        :href="activePlanet.explorer"
        :target="activePlanet.explorer.startsWith('http') ? '_blank' : null"
        :rel="activePlanet.explorer.startsWith('http') ? 'noopener noreferrer' : null"
      >
        <span>{{ tr('Inspect on BscScan / Proofs', '在 BscScan / 验真页查看') }}</span>
        <span aria-hidden="true">↗</span>
      </a>
    </aside>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import * as THREE from 'three';
import { animate } from 'animejs';
import { CONTRACTS_97, fogStore, formatWeiToBnb, isReducedMotion, tr } from '../lib/protocol.js';

const canvasEl = ref(null);
const selectedId = ref('fog-r3');

const BASE_PLANETS = [
  {
    id: 'fog-r3',
    name: '$FOG · Round-3',
    type: 'red',
    pos: [-2.6, 0.35, 0.4],
    radius: 0.72,
    brightness: 1.0,
    pillEn: '🔴 $FOG · Round-3 (Verified)',
    pillZh: '🔴 $FOG · 第三轮（回执已验）',
    tagEn: 'VERIFIED RECEIPTS · BSC 97 · RED WON (v1.2.0)',
    tagZh: '已验真回执 · BSC 97 · 红队胜出 (v1.2.0)',
    voteEn: 'RED 85 vs BLUE 40 · KMS verified',
    voteZh: '红队 85 vs 蓝队 40 · KMS 已验签',
    tax: '1% Buy / 3% Sell',
    splitEn: '60% DEFLATION · 40% FogVault',
    splitZh: '60% 回购销毁 · 40% FogVault',
    liquidity: '1.60 tBNB + 800M FOG',
    metricLabelEn: 'TokenDock Reserve & Stealth Paid',
    metricLabelZh: 'TokenDock 锁仓与隐身领奖',
    metricVal: '200M Docked · 10M FOG + 0.02 tBNB paid',
    vaultBal: '—',
    address: '0x6c8039B88B8CA474F21d004b7Cd5520E03C17777',
    explorer: 'https://testnet.bscscan.com/token/0x6c8039B88B8CA474F21d004b7Cd5520E03C17777',
  },
  {
    id: 'fog-r1',
    name: '$FOG · Round-1',
    type: 'fog',
    pos: [-0.2, -0.55, 0.9],
    radius: 0.56,
    brightness: 0.85,
    pillEn: '⚪ $FOG · Round-1 (LIVE 97)',
    pillZh: '⚪ $FOG · 第一轮（实网认购）',
    tagEn: 'LIVE BSC 97 · BIDDING (v1.2.2)',
    tagZh: 'BSC 97 实网 · 认购中 (v1.2.2)',
    voteEn: 'SEALED · Live encrypted bids',
    voteZh: '密文封存 · 实网加密出价中',
    tax: 'Locked until KMS settlement',
    splitEn: 'Locked on-chain · Decided at KMS reveal',
    splitZh: '已锁入合约 · KMS 开雾后决定',
    liquidity: '—',
    metricLabelEn: 'Live Campaign Escrow',
    metricLabelZh: '当前实网押金',
    metricVal: '0.1000 tBNB escrowed',
    vaultBal: '—',
    address: CONTRACTS_97.launcher,
    explorer: `https://testnet.bscscan.com/address/${CONTRACTS_97.launcher}`,
  },
  {
    id: 'fog-r2',
    name: '$FOG · Round-2',
    type: 'red',
    pos: [2.2, 0.72, -0.35],
    radius: 0.62,
    brightness: 0.82,
    pillEn: '🔴 $FOG · Round-2 (Verified)',
    pillZh: '🔴 $FOG · 第二轮（回执已验）',
    tagEn: 'VERIFIED RECEIPTS · BSC 97 (v1.1.5)',
    tagZh: '已验真回执 · BSC 97 (v1.1.5)',
    voteEn: 'RED 80 vs BLUE 55 · Fair 67%',
    voteZh: '红队 80 vs 蓝队 55 · 均率 67%',
    tax: '2% Buy / 2% Sell',
    splitEn: 'Burned LP + 200M TokenDock',
    splitZh: 'LP 销毁 + 2 亿 TokenDock 锁仓',
    liquidity: '1.60 tBNB + 800M FOG',
    metricLabelEn: 'Stealth Claims Verified',
    metricLabelZh: '已验隐身领奖',
    metricVal: '10M FOG + 0.02 tBNB stealth paid',
    vaultBal: 'Separate campaign vault (see /judge)',
    address: '0x9A755681ec5CCCfF0C75BE7f9699892988AE7777',
    explorer: 'https://testnet.bscscan.com/token/0x9A755681ec5CCCfF0C75BE7f9699892988AE7777',
  },
  {
    id: 'blue-aero',
    name: '$AERO-FOG',
    type: 'blue',
    pos: [2.4, -1.1, 0.45],
    radius: 0.82,
    brightness: 0.94,
    pillEn: '🔵 $AERO-FOG · BLUE LP (SIM)',
    pillZh: '🔵 $AERO-FOG · 蓝队厚池（演示）',
    tagEn: 'ILLUSTRATIVE BLUE LP PRESET (NOT LIVE)',
    tagZh: '演示样本 · 蓝队厚池模型（非链上）',
    voteEn: 'Sample: BLUE 610 vs RED 420 (59% Blue)',
    voteZh: '演示样本：蓝队 610 vs 红队 420（蓝胜）',
    tax: '1% Buy / 1% Sell',
    splitEn: '60% LP_BPS · 40% FogVault',
    splitZh: '60% 自动加池 · 40% FogVault',
    liquidity: 'Sample · 4.80 tBNB',
    metricLabelEn: 'Sample Auto-Compounded LP',
    metricLabelZh: '演示自动加池深度',
    metricVal: 'Sample · +1.42 tBNB depth',
    vaultBal: 'Sample · 0.64 tBNB',
    address: 'Illustrative sample (not deployed)',
    explorer: '/judge',
  },
  {
    id: 'red-ember',
    name: '$EMBER-FOG',
    type: 'red',
    pos: [-2.8, -1.25, -0.4],
    radius: 0.52,
    brightness: 0.78,
    pillEn: '🔴 $EMBER-FOG · RED BURN (SIM)',
    pillZh: '🔴 $EMBER-FOG · 红队通缩（演示）',
    tagEn: 'ILLUSTRATIVE RED BURN PRESET (NOT LIVE)',
    tagZh: '演示样本 · 红队通缩模型（非链上）',
    voteEn: 'Sample: RED 540 vs BLUE 310 (64% Red)',
    voteZh: '演示样本：红队 540 vs 蓝队 310（红胜）',
    tax: '1% Buy / 3% Sell',
    splitEn: '60% DEFLATION · 40% FogVault',
    splitZh: '60% 回购销毁 · 40% FogVault',
    liquidity: 'Sample · 2.40 tBNB',
    metricLabelEn: 'Sample Cumulative Burn',
    metricLabelZh: '演示累计通缩销毁',
    metricVal: 'Sample · 48.2M tokens burned',
    vaultBal: 'Sample · 0.38 tBNB',
    address: 'Illustrative sample (not deployed)',
    explorer: '/judge',
  },
  {
    id: 'fog-nebula',
    name: '$NEBULA',
    type: 'fog',
    pos: [-0.15, 1.35, -0.8],
    radius: 0.48,
    brightness: 0.72,
    pillEn: '⚪ $NEBULA · SEALED (SIM)',
    pillZh: '⚪ $NEBULA · 密文认购（演示）',
    tagEn: 'ILLUSTRATIVE SEALED CAMPAIGN (NOT LIVE)',
    tagZh: '演示样本 · 密文认购中（非链上）',
    voteEn: 'Sample: SEALED · 34 encrypted bids',
    voteZh: '演示样本：密文封存 · 34 笔加密出价',
    tax: 'Locked until KMS settlement',
    splitEn: '60% Burn OR LP · 40% FogVault',
    splitZh: '60% 销毁或加池 · 40% FogVault',
    liquidity: 'Sample · 3.40 tBNB escrowed',
    metricLabelEn: 'Sample Status',
    metricLabelZh: '演示状态',
    metricVal: 'Awaiting KMS reveal window',
    vaultBal: 'Sample · 0.00 tBNB',
    address: 'Illustrative sample (not deployed)',
    explorer: '/judge',
  },
];

const planets = computed(() =>
  BASE_PLANETS.map((p) => {
    if (p.id !== 'fog-r1') return p;
    const c = fogStore.campaign;
    if (!c) return p;
    const settled = c.phaseCode === 1 || c.phaseCode === 2;
    const winner = c.disclosedWinningFaction;
    return {
      ...p,
      tagEn: `LIVE BSC 97 · ${c.phase.toUpperCase()} (v1.2.2)`,
      tagZh: `BSC 97 实网 · ${c.phase} (v1.2.2)`,
      voteEn: settled
        ? `RED ${c.disclosedRedScore} vs BLUE ${c.disclosedBlueScore} · KMS verified`
        : `SEALED · ${c.participantCount} encrypted bids`,
      voteZh: settled
        ? `红队 ${c.disclosedRedScore} vs 蓝队 ${c.disclosedBlueScore} · KMS 已验签`
        : `密文封存 · ${c.participantCount} 笔密文出价`,
      tax: settled ? (winner === 'BLUE' ? '1% Buy / 1% Sell' : '1% Buy / 3% Sell') : 'Locked until KMS settlement',
      splitEn: settled
        ? (winner === 'BLUE' ? '60% LP_BPS · 40% FogVault' : '60% DEFLATION · 40% FogVault')
        : 'Locked on-chain · Decided at KMS reveal',
      splitZh: settled
        ? (winner === 'BLUE' ? '60% 自动加池 · 40% FogVault' : '60% 回购销毁 · 40% FogVault')
        : '已锁入合约 · KMS 开雾后决定',
      metricVal: `${formatWeiToBnb(c.totalDepositsWei)} escrowed`,
      vaultBal: formatWeiToBnb(c.vaultBalanceWei),
      address: c.launchedToken || c.launcherAddress,
      explorer: c.launchedToken
        ? `https://testnet.bscscan.com/token/${c.launchedToken}`
        : `https://testnet.bscscan.com/address/${c.launcherAddress}`,
    };
  }),
);

const activePlanet = computed(() => planets.value.find((p) => p.id === selectedId.value) || planets.value[0]);
const tagClass = computed(() =>
  activePlanet.value.type === 'red' ? 'rule-red' : activePlanet.value.type === 'blue' ? 'rule-blue' : 'rule-fog',
);

const camFocus = { x: -2.6, y: 0.35, z: 0.4, camX: -1.1, camY: 0.5, camZ: 6.2 };
let triggerRedraw = null;

function selectPlanet(id) {
  selectedId.value = id;
  const p = BASE_PLANETS.find((item) => item.id === id) || BASE_PLANETS[0];
  const [px, py, pz] = p.pos;
  const reduced = isReducedMotion();
  if (reduced) {
    camFocus.x = px;
    camFocus.y = py;
    camFocus.z = pz;
    camFocus.camX = px * 0.42;
    camFocus.camY = py * 0.35 + 0.35;
    camFocus.camZ = 5.8;
    triggerRedraw?.();
  } else {
    animate(camFocus, {
      x: px,
      y: py,
      z: pz,
      camX: px * 0.42,
      camY: py * 0.35 + 0.35,
      camZ: 5.8,
      duration: 720,
      ease: 'outExpo',
    });
    const insp = document.getElementById('planet-inspector');
    if (insp && typeof insp.animate === 'function') {
      insp.animate([{ transform: 'scale(0.99)', opacity: 0.88 }, { transform: 'scale(1)', opacity: 1 }], {
        duration: 280,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      });
    }
  }
}

let cleanup = () => {};

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const reduced = isReducedMotion();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 900 / 460, 0.1, 100);
  camera.position.set(camFocus.camX, camFocus.camY, camFocus.camZ);

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.round(rect.width), Math.round(rect.height), false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  };

  scene.add(new THREE.AmbientLight(0xffece0, 0.5));
  const sun = new THREE.PointLight(0xffb56b, 7.5, 30);
  sun.position.set(0, 4, 5);
  scene.add(sun);

  // Deep space 3D starfield
  const starCount = 1200;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 26;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 16;
    starPos[i * 3 + 2] = -2 - Math.random() * 14;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xf7d8d0, size: 0.04, transparent: true, opacity: 0.7 }),
  );
  scene.add(stars);

  // Subtle orbital coordinate rings
  for (const r of [1.8, 3.1, 4.3]) {
    const orbit = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.008, r + 0.008, 128),
      new THREE.MeshBasicMaterial({ color: 0xf3cbca, transparent: true, opacity: 0.09, side: THREE.DoubleSide }),
    );
    orbit.rotation.x = Math.PI / 2 - 0.35;
    scene.add(orbit);
  }

  // Procedural GLSL Shader Planets with Fresnel Rim Glow + Tilted Rings + Moonlets
  const planetEntries = [];
  const pickMeshes = [];

  for (const p of BASE_PLANETS) {
    const group = new THREE.Group();
    group.position.set(...p.pos);

    const typeIdx = p.type === 'red' ? 0.0 : p.type === 'blue' ? 1.0 : 2.0;
    const uniforms = { uTime: { value: 0 }, uType: { value: typeIdx }, uBright: { value: p.brightness } };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vView;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPos = position;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uType;
        uniform float uBright;
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vView;
        void main() {
          float bands = sin(vPos.y * 9.0 + uTime * 0.9 + sin(vPos.x * 7.0 + uTime * 0.6) * 1.4);
          float vein = 0.5 + 0.5 * bands;
          vec3 colA = uType < 0.5 ? vec3(0.45, 0.08, 0.08) : (uType < 1.5 ? vec3(0.06, 0.22, 0.48) : vec3(0.18, 0.16, 0.18));
          vec3 colB = uType < 0.5 ? vec3(1.0, 0.48, 0.28) : (uType < 1.5 ? vec3(0.42, 0.84, 1.0) : vec3(0.88, 0.78, 0.74));
          vec3 rimCol = uType < 0.5 ? vec3(1.0, 0.62, 0.42) : (uType < 1.5 ? vec3(0.55, 0.85, 1.0) : vec3(0.96, 0.72, 0.48));
          vec3 surface = mix(colA, colB, pow(vein, 1.5));
          float diff = max(0.25, dot(normalize(vNormal), normalize(vec3(0.6, 0.7, 0.8))));
          float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vView))), 2.6);
          vec3 finalCol = surface * diff + rimCol * fresnel * (1.25 * uBright);
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    });

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(p.radius, 40, 40), mat);
    sphere.userData.planetId = p.id;
    group.add(sphere);
    pickMeshes.push(sphere);

    const ringColor = p.type === 'red' ? 0xff7a70 : p.type === 'blue' ? 0x68b0ff : 0xf5a65b;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(p.radius * 1.32, p.radius * 1.56, 72),
      new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: p.type === 'fog' ? 0.34 : 0.52, side: THREE.DoubleSide }),
    );
    ring.rotation.x = Math.PI / 2 - (p.type === 'blue' ? 0.38 : -0.32);
    ring.rotation.y = p.type === 'blue' ? 0.25 : -0.22;
    group.add(ring);

    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 16, 16),
      new THREE.MeshBasicMaterial({ color: ringColor }),
    );
    group.add(moon);

    scene.add(group);
    planetEntries.push({ p, group, sphere, uniforms, moon });
  }

  // Glowing Amber Selection Lock-On Halo
  const lockRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.02, 12, 72),
    new THREE.MeshBasicMaterial({ color: 0xf5a65b, transparent: true, opacity: 0.9 }),
  );
  scene.add(lockRing);

  // Raycaster for direct 3D planet clicks
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const onClick = (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickMeshes, false);
    if (hits.length && hits[0].object.userData.planetId) {
      selectPlanet(hits[0].object.userData.planetId);
    }
  };
  canvas.addEventListener('click', onClick);

  let visible = false;
  let frameId = 0;
  let t = 0;
  const lookTarget = new THREE.Vector3();

  const renderFrame = () => {
    if (!reduced) t += 0.016;
    stars.rotation.y = t * 0.015;

    for (const entry of planetEntries) {
      entry.uniforms.uTime.value = t;
      entry.sphere.rotation.y = t * 0.32;
      entry.group.position.y = entry.p.pos[1] + Math.sin(t * 1.1 + entry.p.pos[0]) * 0.08;
      const orbA = t * (0.9 + entry.p.brightness * 0.9) + entry.p.pos[0] * 2;
      const rOrb = entry.p.radius * 1.44;
      entry.moon.position.set(Math.cos(orbA) * rOrb, Math.sin(orbA) * 0.14, Math.sin(orbA) * rOrb);
    }

    const sel = BASE_PLANETS.find((x) => x.id === selectedId.value) || BASE_PLANETS[0];
    lockRing.position.set(camFocus.x, camFocus.y + Math.sin(t * 1.1 + camFocus.x) * 0.08, camFocus.z);
    lockRing.scale.setScalar(sel.radius * 1.38);
    lockRing.rotation.z = t * 0.9;
    lockRing.rotation.x = Math.sin(t * 0.5) * 0.25;

    camera.position.set(camFocus.camX, camFocus.camY, camFocus.camZ);
    lookTarget.set(camFocus.x * 0.45, camFocus.y * 0.45, camFocus.z * 0.35);
    camera.lookAt(lookTarget);
    renderer.render(scene, camera);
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
      renderFrame();
      if (!reduced) schedule();
    });
  };

  triggerRedraw = schedule;

  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    if (visible) schedule();
    else stop();
  }, { threshold: 0.01 });
  io.observe(canvas);

  const ro = new ResizeObserver(() => {
    resize();
    schedule();
  });
  ro.observe(canvas);

  const onVis = () => {
    if (document.hidden) stop();
    else if (visible) schedule();
  };
  document.addEventListener('visibilitychange', onVis);

  resize();
  cleanup = () => {
    stop();
    canvas.removeEventListener('click', onClick);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    renderer.dispose();
  };
});

onUnmounted(() => cleanup());
</script>
