<template>
  <div class="universe-immersive">
    <div class="webgl-box universe-canvas-wrap" ref="vrBox">
      <div class="webgl-hud-top">
        <span>RED 1%/3% BURN · BLUE 1%/1% LP · FOG SEALED</span>
        <span>{{ tr('DRAG 360° VR · SCROLL ZOOM · CLICK PLANET', '拖拽 360° VR · 滚轮缩放 · 点击星球') }}</span>
      </div>
      <canvas
        ref="canvasEl"
        id="planetMapCanvas"
        class="universe-canvas universe-canvas-tall"
        width="1360"
        height="640"
        aria-label="Interactive Three.js WebGL 360-degree VR cosmic nebula universe map of launched and sealed tokens"
      ></canvas>

      <!-- Floating Glass Planet Telemetry Pill (Replaces giant text sidebar!) -->
      <aside class="floating-dossier" id="planet-inspector" aria-live="polite">
        <div class="dossier-head">
          <span class="rule-pill" :class="tagClass" id="pi-tag">{{ fogStore.cn ? activePlanet.tagZh : activePlanet.tagEn }}</span>
          <h3 class="dossier-name" id="pi-name">{{ activePlanet.name }}</h3>
        </div>
        <div class="dossier-metrics">
          <div><span>{{ tr('Vote', '投票') }}</span><strong id="pi-vote">{{ fogStore.cn ? activePlanet.voteZh : activePlanet.voteEn }}</strong></div>
          <div><span>{{ tr('Tax', '税率') }}</span><strong id="pi-tax">{{ activePlanet.tax }}</strong></div>
          <div><span>{{ tr('Vault', '金库') }}</span><strong id="pi-vault">{{ activePlanet.vaultBal }}</strong></div>
        </div>
        <a
          class="btn primary"
          id="pi-link"
          :href="activePlanet.explorer"
          :target="activePlanet.explorer.startsWith('http') ? '_blank' : null"
          :rel="activePlanet.explorer.startsWith('http') ? 'noopener noreferrer' : null"
        >
          <span>{{ tr('BscScan ↗', '链上查验 ↗') }}</span>
        </a>
      </aside>

      <div class="vr-control-bar">
        <button type="button" class="mini-btn" :aria-pressed="String(autoCruise)" @click="autoCruise = !autoCruise">
          {{ autoCruise ? tr('VR Cruise: ON', 'VR 巡航：开') : tr('VR Cruise: OFF', 'VR 巡航：关') }}
        </button>
        <button type="button" class="mini-btn" @click="resetCamera">
          {{ tr('↺ Overview', '↺ 全景') }}
        </button>
        <button type="button" class="mini-btn reveal-glow-btn" @click="toggleFullscreen">
          {{ tr('⛶ Fullscreen VR', '⛶ 全屏 VR') }}
        </button>
      </div>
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
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import * as THREE from 'three';
import { animate } from 'animejs';
import { CONTRACTS_97, fogStore, formatWeiToBnb, isReducedMotion, tr } from '../lib/protocol.js';
import {
  GLSL_NOISE_CHUNK,
  attachNebulaSkybox,
  createBokehStarfield,
  createCinemaPipeline,
  createVolumetricNebulaClouds,
  loadCachedTexture,
} from '../lib/webgl-cinema.js';

const canvasEl = ref(null);
const vrBox = ref(null);
const selectedId = ref('fog-r3');
const autoCruise = ref(true);

const BASE_PLANETS = [
  {
    id: 'fog-r3',
    name: '$FOG · Round-3',
    type: 'red',
    pos: [-3.4, 0.5, 0.8],
    radius: 0.92,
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
    pos: [-0.2, -0.75, 1.9],
    radius: 0.82,
    pillEn: '⚪ $FOG · Round-1 (LIVE 97)',
    pillZh: '⚪ $FOG · 第一轮（实网认购）',
    tagEn: 'LIVE BSC 97 · SEALED BIDDING',
    tagZh: 'BSC 97 实网 · 秘密认购进行中',
    voteEn: 'Sealed in Zama FHEVM · 1 encrypted bids',
    voteZh: 'Zama FHE 加密中 · 1 笔密文出价',
    tax: 'Locked until KMS reveal',
    splitEn: 'RED 1%/3% Burn OR BLUE 1%/1% LP',
    splitZh: '开雾锁定：红 1%/3% 通缩 或 蓝 1%/1% 厚池',
    liquidity: '0.10 tBNB cover deposited',
    metricLabelEn: 'Campaign State',
    metricLabelZh: '实网状态',
    metricVal: 'Bidding open on FogLauncher v1.2.2',
    vaultBal: '—',
    address: CONTRACTS_97.launcher,
    explorer: `https://testnet.bscscan.com/address/${CONTRACTS_97.launcher}`,
  },
  {
    id: 'fog-r2',
    name: '$FOG · Round-2',
    type: 'red',
    pos: [-2.8, -1.75, -1.5],
    radius: 0.62,
    pillEn: '🔴 $FOG · Round-2 (Verified)',
    pillZh: '🔴 $FOG · 第二轮（回执已验）',
    tagEn: 'VERIFIED RECEIPTS · BSC 97 · CLOSED LOOP',
    tagZh: '已验真回执 · BSC 97 · 全闭环完成',
    voteEn: 'RED 70 vs BLUE 60 · KMS verified',
    voteZh: '红队 70 vs 蓝队 60 · KMS 已验签',
    tax: '2% Buy / 2% Sell (v1.1.x)',
    splitEn: 'Flap Pool Launch + FogVault',
    splitZh: 'Flap Pool Launch + FogVault',
    liquidity: '1.56 tBNB + 800M FOG',
    metricLabelEn: 'Closed Loop Evidence',
    metricLabelZh: '闭环实网凭证',
    metricVal: '7777 token + ERC-5564 stealth claim',
    vaultBal: '—',
    address: '0x6934818e09B5e8626B075567b7F1572E20f97777',
    explorer: 'https://testnet.bscscan.com/token/0x6934818e09B5e8626B075567b7F1572E20f97777',
  },
  {
    id: 'blue-aero',
    name: '$AERO-FOG · Blue Model',
    type: 'blue',
    pos: [3.2, -0.65, 1.1],
    radius: 0.96,
    pillEn: '🔵 $AERO-FOG · BLUE LP (SIM)',
    pillZh: '🔵 $AERO-FOG · 蓝队厚池（演示）',
    tagEn: 'ILLUSTRATIVE · BLUE FACTION MODEL',
    tagZh: '合成样例 · 蓝队厚池经济模型',
    voteEn: 'Sample: BLUE 64% vs RED 36%',
    voteZh: '样例：蓝队 64% vs 红队 36%',
    tax: '1% Buy / 1% Sell',
    splitEn: '60% LP_BPS Auto-LP · 40% FogVault',
    splitZh: '60% 自动注入 LP · 40% FogVault',
    liquidity: 'Sample: 18.4 BNB deep LP',
    metricLabelEn: 'Model Showcase',
    metricLabelZh: '模型效果说明',
    metricVal: 'Low-friction LP compounding preset',
    vaultBal: '—',
    address: 'Illustrative simulation (not deployed)',
    explorer: '/judge',
  },
  {
    id: 'red-ember',
    name: '$EMBER-FOG · Red Model',
    type: 'red',
    pos: [2.6, 1.8, -1.6],
    radius: 0.78,
    pillEn: '🔴 $EMBER-FOG · RED BURN (SIM)',
    pillZh: '🔴 $EMBER-FOG · 红队通缩（演示）',
    tagEn: 'ILLUSTRATIVE · RED FACTION MODEL',
    tagZh: '合成样例 · 红队通缩燃烧模型',
    voteEn: 'Sample: RED 71% vs BLUE 29%',
    voteZh: '样例：红队 71% vs 蓝队 29%',
    tax: '1% Buy / 3% Sell',
    splitEn: '60% DEFLATION Burn · 40% FogVault',
    splitZh: '60% 回购燃烧 · 40% FogVault',
    liquidity: 'Sample: 12.2 BNB pool',
    metricLabelEn: 'Model Showcase',
    metricLabelZh: '模型效果说明',
    metricVal: 'High-conviction deflation burn preset',
    vaultBal: '—',
    address: 'Illustrative simulation (not deployed)',
    explorer: '/judge',
  },
  {
    id: 'fog-nebula',
    name: '$NEBULA · Sealed Model',
    type: 'fog',
    pos: [-0.4, 2.05, -2.0],
    radius: 0.68,
    pillEn: '⚪ $NEBULA · SEALED (SIM)',
    pillZh: '⚪ $NEBULA · 密文认购（演示）',
    tagEn: 'ILLUSTRATIVE · ACTIVE FOG PHASE',
    tagZh: '合成样例 · 秘密认购未开雾',
    voteEn: 'Sample: encrypted until KMS reveal',
    voteZh: '样例：开雾前红蓝比分全盲',
    tax: 'TBD by KMS reveal',
    splitEn: 'Pending FHE tally',
    splitZh: '等待 Zama KMS 验签揭晓',
    liquidity: 'Sample: 24 uniform 0.1 BNB covers',
    metricLabelEn: 'Privacy Guarantee',
    metricLabelZh: '隐私保障',
    metricVal: 'Zero last-second whale score flips',
    vaultBal: '—',
    address: 'Illustrative simulation (not deployed)',
    explorer: '/privacy',
  },
];

const planets = computed(() => {
  const live = fogStore.campaign;
  return BASE_PLANETS.map((p) => {
    if (p.id !== 'fog-r1' || !live) return p;
    const count = Number(live.participantCount ?? 1);
    return {
      ...p,
      voteEn: `Sealed in Zama FHEVM · ${count} encrypted bids`,
      voteZh: `Zama FHE 加密中 · ${count} 笔密文出价`,
      vaultBal: formatWeiToBnb(live.vaultBalanceWei),
    };
  });
});

const activePlanet = computed(() => planets.value.find((p) => p.id === selectedId.value) || planets.value[0]);

const tagClass = computed(() => {
  const t = activePlanet.value.type;
  if (t === 'blue') return 'rule-blue';
  if (t === 'fog') return 'rule-fog';
  return 'rule-red';
});

const camRig = {
  lookX: 0,
  lookY: 0,
  lookZ: 0,
  yaw: 0.12,
  pitch: 0.22,
  dist: 9.8,
};

let triggerRedraw = null;

function selectPlanet(id) {
  selectedId.value = id;
  autoCruise.value = false;
  const p = BASE_PLANETS.find((item) => item.id === id);
  if (!p) return;
  const next = {
    lookX: p.pos[0],
    lookY: p.pos[1],
    lookZ: p.pos[2],
    dist: 4.3,
    pitch: 0.16,
  };
  if (isReducedMotion()) {
    Object.assign(camRig, next);
    triggerRedraw?.();
    return;
  }
  animate(camRig, { ...next, duration: 920, ease: 'outQuint' });
}

function resetCamera() {
  autoCruise.value = true;
  const next = { lookX: 0, lookY: 0, lookZ: 0, dist: 9.8, pitch: 0.22 };
  if (isReducedMotion()) {
    Object.assign(camRig, next);
    triggerRedraw?.();
    return;
  }
  animate(camRig, { ...next, duration: 820, ease: 'outCubic' });
}

function toggleFullscreen() {
  const el = vrBox.value;
  if (!el) return;
  if (document.fullscreenElement) {
    document.exitFullscreen?.();
  } else {
    el.requestFullscreen?.();
  }
}

let cleanup = () => {};

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const reduced = isReducedMotion();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1.75, 0.1, 200);
  camera.position.set(0, 2.2, 9.8);

  let pipeline;
  try {
    pipeline = createCinemaPipeline(canvas, scene, camera, {
      bloomStrength: 0.42,
      bloomRadius: 0.42,
      bloomThreshold: 0.72,
      exposure: 1.04,
    });
  } catch {
    return;
  }

  // Real 360° JWST Cosmic Nebula Skybox (deep velvety obsidian contrast so planets & rings pop)
  const skybox = attachNebulaSkybox(scene, pipeline.renderer, '/assets/nebula-skybox-360.jpg', 0.24);

  // Volumetric 3D Nebula Gas Clouds drifting in deep parallax around the solar system
  const clouds = createVolumetricNebulaClouds({ count: 4, spread: 16, scale: 8.5 });
  scene.add(clouds.group);

  // 2,200 Crisp Circular Gaussian Bokeh Stars
  const stars = createBokehStarfield({ count: 2200, minR: 9, maxR: 58, size: 17.5 });
  scene.add(stars.points);

  // Dramatic cinema solar-system lighting: strong golden key sun + deep shadow terminator
  scene.add(new THREE.AmbientLight(0x161224, 0.34));
  const sunLight = new THREE.PointLight(0xffbe7a, 28, 55, 1.35);
  sunLight.position.set(0, 0.3, -0.5);
  scene.add(sunLight);
  const redSideLight = new THREE.DirectionalLight(0xff785a, 1.25);
  redSideLight.position.set(-10, 4, 6);
  scene.add(redSideLight);
  const blueSideLight = new THREE.DirectionalLight(0x4eb4ff, 1.35);
  blueSideLight.position.set(10, -2, 6);
  scene.add(blueSideLight);

  // Central glowing singularity beacon
  const sunUniforms = { uTime: { value: 0 } };
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 48, 48),
    new THREE.ShaderMaterial({
      uniforms: sunUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vPos = position;
          vNormal = normalize(mat3(modelMatrix) * normal);
          vView = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vPos;
        varying vec3 vNormal;
        varying vec3 vView;
        uniform float uTime;
        ${GLSL_NOISE_CHUNK}
        void main() {
          float n = fbm3(vPos * 5.2 + vec3(uTime * 0.5, -uTime * 0.3, 0.0));
          float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.2);
          vec3 col = mix(vec3(1.4, 0.52, 0.16), vec3(2.4, 1.75, 0.95), n * 0.85 + fres * 0.45);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  sunMesh.position.set(0, 0.3, -0.5);
  scene.add(sunMesh);

  // Load our 3 photorealistic equirectangular PBR planetary surface maps
  const texRed = loadCachedTexture('/assets/planet-red-volcanic.jpg', { repeat: false, srgb: true });
  const texBlue = loadCachedTexture('/assets/planet-blue-oceanic.jpg', { repeat: false, srgb: true });
  const texFog = loadCachedTexture('/assets/planet-fog-nebula.jpg', { repeat: false, srgb: true });

  const planetMeshes = [];
  const pickTargets = [];

  for (const p of BASE_PLANETS) {
    const group = new THREE.Group();
    group.position.set(p.pos[0], p.pos[1], p.pos[2]);

    const surfTex = p.type === 'blue' ? texBlue : p.type === 'fog' ? texFog : texRed;
    const emissiveHex = p.type === 'blue' ? 0x1655c8 : p.type === 'fog' ? 0x9c6428 : 0xd62d10;
    const atmosVec = p.type === 'blue'
      ? new THREE.Vector3(0.28, 0.72, 1.45)
      : p.type === 'fog'
        ? new THREE.Vector3(1.15, 0.78, 0.38)
        : new THREE.Vector3(1.35, 0.34, 0.16);

    // 1. High-resolution 64x64 PBR textured planet sphere with bump & glowing emissive fissures
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(p.radius, 64, 64),
      new THREE.MeshStandardMaterial({
        map: surfTex,
        bumpMap: surfTex,
        bumpScale: 0.055,
        emissiveMap: surfTex,
        emissive: new THREE.Color(emissiveHex),
        emissiveIntensity: p.type === 'red' ? 0.55 : p.type === 'blue' ? 0.28 : 0.22,
        roughness: p.type === 'blue' ? 0.32 : 0.68,
        metalness: 0.12,
      })
    );
    sphere.userData.planetId = p.id;
    group.add(sphere);
    pickTargets.push(sphere);

    // 2. Physical FrontSide Rayleigh Limb Atmosphere (smooth atmospheric scattering, zero sticker outline!)
    const atmos = new THREE.Mesh(
      new THREE.SphereGeometry(p.radius * 1.035, 48, 48),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: atmosVec } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormal = normalize(mat3(modelMatrix) * normal);
            vView = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vView;
          uniform vec3 uColor;
          void main() {
            float ndv = max(dot(normalize(vNormal), normalize(vView)), 0.0);
            float rim = pow(1.0 - ndv, 3.6);
            gl_FragColor = vec4(uColor * 0.95, rim * 0.78);
          }
        `,
      })
    );
    group.add(atmos);

    // 2b. Soft outer fading atmospheric halo (fades smoothly to 0 at edge)
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(p.radius * 1.24, 40, 40),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: atmosVec } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormal = normalize(mat3(modelMatrix) * normal);
            vView = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vView;
          uniform vec3 uColor;
          void main() {
            float glow = pow(clamp(-dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 4.5);
            gl_FragColor = vec4(uColor * 0.45, glow * 0.42);
          }
        `,
      })
    );
    group.add(halo);

    // 3. Procedural Volumetric Cassini-Banded Translucent Ring + Glowing Ice/Ember Ring Dust
    const ringGeo = new THREE.RingGeometry(p.radius * 1.28, p.radius * 2.18, 96, 4);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.ShaderMaterial({
      uniforms: {
        uInner: { value: p.radius * 1.28 },
        uOuter: { value: p.radius * 2.18 },
        uColor: { value: atmosVec },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vPos;
        uniform float uInner;
        uniform float uOuter;
        uniform vec3 uColor;
        void main() {
          float r = length(vPos.xz);
          float u = clamp((r - uInner) / max(0.01, uOuter - uInner), 0.0, 1.0);
          float fineBands = 0.5 + 0.5 * sin(u * 42.0) * 0.45 + 0.35 * sin(u * 13.0);
          float cassiniGap = 1.0 - smoothstep(0.56, 0.61, u) * (1.0 - smoothstep(0.64, 0.69, u)) * 0.85;
          float edgeFade = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.78, 1.0, u));
          float alpha = fineBands * cassiniGap * edgeFade * 0.48;
          gl_FragColor = vec4(uColor * 0.95, alpha);
        }
      `,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = 0.36;
    ring.rotation.z = p.type === 'blue' ? -0.32 : 0.24;
    group.add(ring);

    // Orbiting luminous ring dust motes
    const RDUST = 240;
    const rdPos = new Float32Array(RDUST * 3);
    for (let j = 0; j < RDUST; j++) {
      const a = Math.random() * Math.PI * 2;
      const rr = p.radius * (1.32 + Math.random() * 0.84);
      rdPos[j * 3] = Math.cos(a) * rr;
      rdPos[j * 3 + 1] = (Math.random() - 0.5) * 0.04;
      rdPos[j * 3 + 2] = Math.sin(a) * rr;
    }
    const rdGeo = new THREE.BufferGeometry();
    rdGeo.setAttribute('position', new THREE.BufferAttribute(rdPos, 3));
    const rdPoints = new THREE.Points(
      rdGeo,
      new THREE.PointsMaterial({
        color: emissiveHex,
        size: 0.04,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rdPoints.rotation.copy(ring.rotation);
    group.add(rdPoints);

    // Orbital trace path around singularity
    const orbitR = Math.hypot(p.pos[0], p.pos[2]);
    const oPts = [];
    for (let s = 0; s <= 96; s++) {
      const a = (s / 96) * Math.PI * 2;
      oPts.push(new THREE.Vector3(Math.cos(a) * orbitR, p.pos[1] * 0.28, Math.sin(a) * orbitR));
    }
    scene.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(oPts),
        new THREE.LineBasicMaterial({ color: emissiveHex, transparent: true, opacity: 0.18 })
      )
    );

    scene.add(group);
    planetMeshes.push({ id: p.id, group, sphere, rdPoints, baseY: p.pos[1], radius: p.radius });
  }

  // Holographic target reticle around selected planet
  const lockRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.022, 16, 96),
    new THREE.MeshBasicMaterial({
      color: 0xffc878,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(lockRing);

  // VR Controls: 360° drag orbit, wheel zoom, WASD / arrow free flight, Raycaster planet click
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let dragging = false;
  let movedPx = 0;
  let lastX = 0;
  let lastY = 0;

  const onDown = (e) => {
    dragging = true;
    movedPx = 0;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    movedPx += Math.hypot(dx, dy);
    if (movedPx > 4) autoCruise.value = false;
    camRig.yaw -= dx * 0.007;
    camRig.pitch = Math.max(-0.95, Math.min(1.05, camRig.pitch + dy * 0.0055));
    lastX = e.clientX;
    lastY = e.clientY;
    if (reduced) schedule();
  };
  const onUp = (e) => {
    if (dragging && movedPx < 6) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickTargets, false);
      if (hits.length > 0 && hits[0].object.userData.planetId) {
        selectPlanet(hits[0].object.userData.planetId);
      }
    }
    dragging = false;
  };
  const onWheel = (e) => {
    e.preventDefault();
    autoCruise.value = false;
    camRig.dist = Math.max(2.6, Math.min(18.0, camRig.dist + e.deltaY * 0.006));
    if (reduced) schedule();
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  canvas.addEventListener('wheel', onWheel, { passive: false });

  let visible = false;
  let frameId = 0;
  let t = 0;
  const lookTarget = new THREE.Vector3();

  const renderFrame = () => {
    if (!reduced) {
      t += 0.016;
      if (autoCruise.value && !dragging) {
        camRig.yaw += 0.0024;
      }
    }

    sunUniforms.uTime.value = t;
    stars.uniforms.uTime.value = t;
    clouds.uniforms.uTime.value = t;
    skybox.skyDome.rotation.y = t * 0.008;

    for (const pm of planetMeshes) {
      pm.sphere.rotation.y = t * 0.24;
      pm.rdPoints.rotation.y = t * 0.32;
      pm.group.position.y = pm.baseY + Math.sin(t * 0.8 + pm.radius * 4) * 0.09;
      if (pm.id === selectedId.value) {
        lockRing.position.copy(pm.group.position);
        lockRing.scale.setScalar(pm.radius * 1.18);
      }
    }
    lockRing.rotation.z = t * 0.9;
    lockRing.rotation.x = Math.sin(t * 0.5) * 0.35;

    lookTarget.set(camRig.lookX, camRig.lookY, camRig.lookZ);
    camera.position.set(
      camRig.lookX + Math.sin(camRig.yaw) * Math.cos(camRig.pitch) * camRig.dist,
      camRig.lookY + Math.sin(camRig.pitch) * camRig.dist,
      camRig.lookZ + Math.cos(camRig.yaw) * Math.cos(camRig.pitch) * camRig.dist
    );
    camera.lookAt(lookTarget);
    clouds.faceCamera(camera);
    pipeline.render();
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
    pipeline.resize();
    schedule();
  });
  ro.observe(canvas);

  const onVis = () => {
    if (document.hidden) stop();
    else if (visible) schedule();
  };
  document.addEventListener('visibilitychange', onVis);

  pipeline.resize();
  cleanup = () => {
    stop();
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('wheel', onWheel);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    stars.dispose();
    clouds.dispose();
    skybox.dispose();
    pipeline.dispose();
  };
});

onUnmounted(() => cleanup());
</script>
