<template>
  <section class="chapter chapter-animate" id="arena" aria-labelledby="arenaTitle">
    <div class="section-head">
      <div>
        <div class="eyebrow">
          <i class="sq"></i>
          <span>{{ tr('Local WebGL 3D Simulation · Synthetic Trade Samples', '本地 WebGL 3D 模拟 · 合成买卖样本') }}</span>
        </div>
        <h2 id="arenaTitle">{{ tr('Drag the laser fog curtain across 3D FHE order flow.', '拖动 3D 琥珀光幕，透视科学家盲区与真实密文深度。') }}</h2>
      </div>
    </div>
    <p class="lead">
      {{ tr('All orders below are local synthetic samples (not live chain trades). Launch orders and sweep the glowing 3D laser curtain: on the left, MEV bots see uniform 0.1 tBNB obsidian capsules; cross the curtain to reveal true crimson whale buys, sapphire liquidity comets, and glowing tax arcs feeding FogVault.', '以下订单均为本地合成演示样本（非链上成交）。点击发单并拖动 3D 激光光幕：光幕左侧科学家只能看见等额 0.1 tBNB 黑曜石胶囊；穿透光幕右侧即刻显影真实红蓝鲸鱼买量与注入 FogVault 的金色税流。') }}
    </p>

    <div class="arena-toolbar">
      <div class="arena-btn-group">
        <button type="button" class="btn primary" id="arena-btn-retail" @click="spawn('retail')">{{ tr('+ Sealed Retail Buy', '+ 散户暗标买入') }}</button>
        <button type="button" class="btn" id="arena-btn-whale" @click="spawn('whale')">{{ tr('+ Whale Buy (3×)', '+ 大户鲸鱼 3× 暗标') }}</button>
        <button type="button" class="btn" id="arena-btn-sell" @click="spawn('sell')">{{ tr('+ 2% Tax Sell', '+ 模拟 2% 税卖出') }}</button>
        <button type="button" class="btn" id="arena-btn-burst" @click="burst">{{ tr('⚡ Burst 8 Orders', '⚡ 连发 8 笔混合单') }}</button>
      </div>
      <label class="lens-control" for="fogLens">
        <span>{{ tr('3D Fog Curtain', '3D 迷雾光幕') }}</span>
        <input id="fogLens" type="range" min="15" max="85" v-model.number="lens" aria-label="Drag 3D fog curtain">
      </label>
    </div>

    <div class="webgl-box arena-webgl-box">
      <div class="webgl-hud-top">
        <span>MEV SNIPER VIEW · UNIFORM 0.1 tBNB CAPSULES</span>
        <span>ILLUSTRATIVE SEALED FHE DEPTH · NOT CHAIN DATA</span>
      </div>
      <canvas
        ref="canvasEl"
        id="arenaCanvas"
        class="arena-canvas"
        width="1160"
        height="460"
        aria-label="Interactive Three.js WebGL 3D split-reality MEV sniper blindness versus private FHE order flow wormhole"
      ></canvas>
      <div class="webgl-hud-hint">{{ tr('DRAG TO TILT 3D WORMHOLE · SWEEP SLIDER TO REVEAL SEALED ORDERS', '拖拽微调 3D 星云虫洞视角 · 滑动光幕实时透视密文订单') }}</div>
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
import * as THREE from 'three';
import { isReducedMotion, tr } from '../lib/protocol.js';
import {
  GLSL_NOISE_CHUNK,
  attachNebulaSkybox,
  createBokehStarfield,
  createCinemaPipeline,
  createVolumetricNebulaClouds,
} from '../lib/webgl-cinema.js';

const canvasEl = ref(null);
const lens = ref(48);
const stats = reactive({ orders: 22, vol: 3.46, tax: 0.0692 });

let spawnExternal = null;

function spawn(kind) {
  const isSell = kind === 'sell';
  const amount = kind === 'whale' ? 0.32 : kind === 'sell' ? 0.14 : 0.08;
  stats.orders += 1;
  stats.vol += amount;
  stats.tax += amount * (isSell ? 0.03 : 0.01);
  spawnExternal?.(kind);
}

function burst() {
  const kinds = ['retail', 'whale', 'sell', 'retail', 'whale', 'retail', 'sell', 'whale'];
  kinds.forEach((k, i) => window.setTimeout(() => spawn(k), i * 85));
}

let cleanup = () => {};

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const reduced = isReducedMotion();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 2.4, 0.1, 160);
  camera.position.set(0, 1.35, 9.6);
  camera.lookAt(0, 0, 0);

  let pipeline;
  try {
    pipeline = createCinemaPipeline(canvas, scene, camera, {
      bloomStrength: 0.48,
      bloomRadius: 0.44,
      bloomThreshold: 0.72,
      exposure: 1.02,
    });
  } catch {
    return;
  }

  const skybox = attachNebulaSkybox(scene, pipeline.renderer, '/assets/nebula-skybox-360.jpg', 0.58);
  const clouds = createVolumetricNebulaClouds({ count: 8, spread: 14, scale: 7.8 });
  scene.add(clouds.group);
  const stars = createBokehStarfield({ count: 1600, minR: 8, maxR: 46, size: 18.0 });
  scene.add(stars.points);

  scene.add(new THREE.AmbientLight(0x281e30, 1.0));
  const leftAmberLight = new THREE.PointLight(0xf5a65b, 18, 28);
  leftAmberLight.position.set(-5.5, 1.2, 3.2);
  scene.add(leftAmberLight);
  const rightBlueLight = new THREE.PointLight(0x4eb4ff, 20, 28);
  rightBlueLight.position.set(5.5, 0.8, 3.2);
  scene.add(rightBlueLight);

  // 1. Volumetric Perspective Conduit Rings framing the 3D order wormhole
  const tunnelGroup = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const xPos = -6.8 + i * 1.7;
    const tRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.65 + Math.abs(xPos) * 0.08, 0.014, 12, 72),
      new THREE.MeshBasicMaterial({
        color: i < 4 ? 0xf5a65b : 0x5ab2ff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    tRing.rotation.y = Math.PI / 2;
    tRing.position.x = xPos;
    tunnelGroup.add(tRing);
  }
  scene.add(tunnelGroup);

  // 2. Right-side 3D FogVault Tax Collector Singularity Core
  const vaultCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 48, 48),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vPos = position;
          vNormal = normalize(mat3(modelMatrix) * normal);
          vView = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vPos;
        uniform float uTime;
        ${GLSL_NOISE_CHUNK}
        void main() {
          float n = fbm3(vPos * 4.2 + vec3(uTime * 0.5, -uTime * 0.4, 0.0));
          float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.0);
          vec3 col = mix(vec3(0.95, 0.48, 0.14), vec3(1.5, 1.15, 0.55), n + fres * 0.55);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  vaultCore.position.set(6.4, 0, 0);
  scene.add(vaultCore);

  const vaultRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.032, 16, 72),
    new THREE.MeshBasicMaterial({
      color: 0xffc878,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  vaultRing.position.copy(vaultCore.position);
  vaultRing.rotation.y = Math.PI / 2.6;
  scene.add(vaultRing);

  // 3. Glowing Volumetric Amber Laser Curtain Plane (sweeps smoothly with slider!)
  const curtainUniforms = { uTime: { value: 0 } };
  const curtainPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 6.4, 2, 16),
    new THREE.ShaderMaterial({
      uniforms: curtainUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          float core = exp(-pow((vUv.x - 0.5) * 4.5, 2.0));
          float scan = 0.8 + 0.2 * sin(vUv.y * 30.0 - uTime * 7.0);
          float vFade = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
          vec3 col = mix(vec3(1.1, 0.52, 0.18), vec3(1.65, 1.25, 0.72), core);
          gl_FragColor = vec4(col * scan, core * vFade * 0.85);
        }
      `,
    })
  );
  curtainPlane.position.set(0, 0, 1.2);
  scene.add(curtainPlane);

  // 4. Pool of 34 3D Dual-Reality Order Orbs + Glowing Aura Shells + Tax Stream Sparks
  const orbGeo = new THREE.SphereGeometry(1, 32, 32);
  const haloGeo = new THREE.SphereGeometry(1.48, 24, 24);
  const orders = [];

  const createOrderOrb = (kind, startX = null) => {
    const isSell = kind === 'sell';
    const isWhale = kind === 'whale';
    const side = Math.random() > 0.45 ? 'red' : 'blue';

    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x3b2618,
      emissive: new THREE.Color(0xf5a65b),
      emissiveIntensity: 0.75,
      roughness: 0.18,
      metalness: 0.35,
      clearcoat: 1.0,
    });
    const mesh = new THREE.Mesh(orbGeo, mat);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xf5a65b,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    mesh.add(halo);

    const laneY = (Math.random() - 0.5) * 3.1;
    const laneZ = (Math.random() - 0.5) * 2.4;
    mesh.position.set(startX ?? (isSell ? 5.6 : -6.6), laneY, laneZ);
    scene.add(mesh);

    orders.push({
      mesh,
      mat,
      haloMat,
      kind,
      side,
      isSell,
      isWhale,
      vx: (isSell ? -1 : 1) * (0.024 + Math.random() * 0.022),
      phase: Math.random() * Math.PI * 2,
      baseY: laneY,
      trueRadius: isWhale ? 0.44 : isSell ? 0.28 : 0.21,
      mevRadius: 0.19,
    });
  };

  // Seed 22 active glowing orders right from frame 1 so the wormhole is rich & cinematic immediately!
  const seedKinds = ['retail', 'whale', 'retail', 'sell', 'retail', 'whale'];
  for (let i = 0; i < 22; i++) {
    createOrderOrb(seedKinds[i % seedKinds.length], -6.2 + (i / 22) * 12.2);
  }

  // Trailing volumetric spark stream flowing toward the FogVault core
  const SPARKS = 420;
  const sPos = new Float32Array(SPARKS * 3);
  const sSpeed = new Float32Array(SPARKS);
  const sPhase = new Float32Array(SPARKS);
  for (let i = 0; i < SPARKS; i++) {
    sPos[i * 3] = (Math.random() - 0.5) * 13.5;
    sPos[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
    sPos[i * 3 + 2] = (Math.random() - 0.5) * 2.8;
    sSpeed[i] = 0.03 + Math.random() * 0.05;
    sPhase[i] = Math.random() * Math.PI * 2;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(22.0 / max(1.5, -mv.z), 2.0, 18.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float g = exp(-d * d * 24.0);
        gl_FragColor = vec4(1.15, 0.78, 0.34, g * 0.58);
      }
    `,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  scene.add(sparkPoints);

  spawnExternal = (kind) => {
    if (orders.length > 36) {
      const oldest = orders.shift();
      scene.remove(oldest.mesh);
      oldest.mat.dispose();
      oldest.haloMat.dispose();
    }
    createOrderOrb(kind, kind === 'sell' ? 5.6 : -6.6);
    if (reduced) schedule();
  };

  // Drag parallax tilt
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let camYaw = 0;
  let camPitch = 0.14;
  const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; };
  const onMove = (e) => {
    if (!dragging) return;
    camYaw = Math.max(-0.55, Math.min(0.55, camYaw - (e.clientX - lastX) * 0.005));
    camPitch = Math.max(-0.35, Math.min(0.55, camPitch + (e.clientY - lastY) * 0.004));
    lastX = e.clientX;
    lastY = e.clientY;
    if (reduced) schedule();
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });

  const cMev = new THREE.Color(0x52341c);
  const cMevEm = new THREE.Color(0xf5a65b);
  const cRed = new THREE.Color(0xff4c3b);
  const cBlue = new THREE.Color(0x3baeff);
  const cGold = new THREE.Color(0xffc966);

  let visible = false;
  let frameId = 0;
  let t = 0;

  const renderFrame = () => {
    if (!reduced) t += 0.016;

    const splitX = ((lens.value - 50) / 50) * 5.8;
    curtainPlane.position.x = splitX;
    curtainUniforms.uTime.value = t;
    vaultCore.material.uniforms.uTime.value = t;
    vaultRing.rotation.x = t * 0.85;
    vaultRing.rotation.z = t * 0.55;

    for (const o of orders) {
      if (!reduced) {
        o.mesh.position.x += o.vx;
        o.mesh.position.y = o.baseY + Math.sin(t * 2.1 + o.phase) * 0.14;
        if (o.mesh.position.x > 6.4) o.mesh.position.x = -6.6;
        if (o.mesh.position.x < -6.8) o.mesh.position.x = 5.8;
      }

      const inPrivate = o.mesh.position.x >= splitX;
      if (inPrivate) {
        const targetCol = o.isSell ? cGold : o.side === 'blue' ? cBlue : cRed;
        o.mat.color.lerp(targetCol, 0.18);
        o.mat.emissive.lerp(targetCol, 0.18);
        o.mat.emissiveIntensity = o.isWhale ? 1.25 : 0.88;
        o.haloMat.color.lerp(targetCol, 0.18);
        o.haloMat.opacity = o.isWhale ? 0.24 : 0.16;
        const s = THREE.MathUtils.lerp(o.mesh.scale.x, o.trueRadius, 0.16);
        o.mesh.scale.setScalar(s);
      } else {
        o.mat.color.lerp(cMev, 0.22);
        o.mat.emissive.lerp(cMevEm, 0.22);
        o.mat.emissiveIntensity = 0.62;
        o.haloMat.color.lerp(cMevEm, 0.22);
        o.haloMat.opacity = 0.15;
        const s = THREE.MathUtils.lerp(o.mesh.scale.x, o.mevRadius, 0.22);
        o.mesh.scale.setScalar(s);
      }
    }

    const spAttr = sparkGeo.getAttribute('position');
    const arr = spAttr.array;
    for (let i = 0; i < SPARKS; i++) {
      let x = arr[i * 3] + (reduced ? 0 : sSpeed[i]);
      if (x > 6.4) x = -6.8;
      arr[i * 3] = x;
      // Funnel gently toward FogVault core as particles approach x = 6.4
      const pull = Math.max(0, (x - 2.0) / 4.4);
      arr[i * 3 + 1] *= 1 - pull * 0.03;
      arr[i * 3 + 2] *= 1 - pull * 0.03;
      if (x <= -6.7) {
        arr[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 2.8;
      }
    }
    spAttr.needsUpdate = true;

    stars.uniforms.uTime.value = t;
    clouds.uniforms.uTime.value = t;
    skybox.skyDome.rotation.y = t * 0.01;

    camera.position.set(Math.sin(camYaw) * 9.6, 1.35 + camPitch * 3.0, Math.cos(camYaw) * 9.6);
    camera.lookAt(0, 0, 0);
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
