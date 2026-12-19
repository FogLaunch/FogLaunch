<template>
  <section class="chapter chapter-wide chapter-animate" id="arena" aria-labelledby="arenaTitle">
    <div class="section-head">
      <div>
        <div class="eyebrow">
          <i class="sq"></i>
          <span>{{ tr('Local WebGL 3D Simulation · Synthetic Orders', '本地 3D 模拟 · 合成订单流') }}</span>
        </div>
        <h2 id="arenaTitle">{{ tr('Sweep the laser fog curtain.', '拖动 3D 激光光幕透视密文深度。') }}</h2>
      </div>
      <label class="lens-control" for="fogLens">
        <span>{{ tr('Curtain', '光幕') }}</span>
        <input id="fogLens" type="range" min="15" max="85" v-model.number="lens" aria-label="Drag 3D fog curtain">
      </label>
    </div>

    <div class="arena-toolbar">
      <div class="arena-btn-group">
        <button type="button" class="btn primary" id="arena-btn-retail" @click="spawn('retail')">{{ tr('+ Retail', '+ 散户') }}</button>
        <button type="button" class="btn" id="arena-btn-whale" @click="spawn('whale')">{{ tr('+ Whale 3×', '+ 鲸鱼 3×') }}</button>
        <button type="button" class="btn" id="arena-btn-sell" @click="spawn('sell')">{{ tr('+ Tax Sell', '+ 含税卖单') }}</button>
        <button type="button" class="btn" id="arena-btn-burst" @click="burst">{{ tr('Burst 8', '连发 8 单') }}</button>
      </div>
    </div>

    <div class="webgl-box arena-webgl-box">
      <div class="webgl-hud-top">
        <span>MEV SNIPER VIEW · UNIFORM 0.1 tBNB MONOLITHS</span>
        <span>ILLUSTRATIVE SEALED FHE DEPTH · NOT CHAIN DATA</span>
      </div>
      <canvas
        ref="canvasEl"
        id="arenaCanvas"
        class="arena-canvas"
        width="1160"
        height="460"
        aria-label="Interactive Three.js WebGL 3D holographic laser scanner comparing uniform MEV capsules against sealed FHE order depth"
      ></canvas>
      <div class="webgl-hud-hint">{{ tr('DRAG DIRECTLY ACROSS CANVAS TO SWEEP LASER SCANNER · CLICK BUTTONS TO INJECT FLOW', '直接在 3D 画布上左右拖拽激光光幕 · 点击按钮注入鲸鱼/散户/含税订单流') }}</div>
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
import { createBokehStarfield, createCinemaPipeline } from '../lib/webgl-cinema.js';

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
  scene.background = new THREE.Color(0x050508);
  scene.fog = new THREE.FogExp2(0x050508, 0.048);

  const camera = new THREE.PerspectiveCamera(40, 2.4, 0.1, 140);
  camera.position.set(0, 1.45, 9.8);
  camera.lookAt(0, -0.1, 0);

  let pipeline;
  try {
    pipeline = createCinemaPipeline(canvas, scene, camera, {
      bloomStrength: 0.44,
      bloomRadius: 0.38,
      bloomThreshold: 0.68,
      exposure: 1.08,
    });
  } catch {
    return;
  }

  // Subtle dark obsidian star dust (high contrast, zero distracting background wallpaper)
  const stars = createBokehStarfield({ count: 720, minR: 12, maxR: 48, size: 12.0 });
  scene.add(stars.points);

  // Architectural Perspective Grid Floor (creates instant 3D spatial depth like Apple/Linear/Tesla UI)
  const grid = new THREE.GridHelper(32, 32, 0x3b281c, 0x16141c);
  grid.position.set(0, -2.15, 0);
  scene.add(grid);

  // Crisp 3-Point Studio Lighting for Faceted Obsidian Monoliths
  scene.add(new THREE.AmbientLight(0x181822, 0.85));
  const amberKey = new THREE.PointLight(0xffaa5c, 22, 26);
  amberKey.position.set(-4.8, 2.4, 4.5);
  scene.add(amberKey);
  const cyanKey = new THREE.PointLight(0x4eb4ff, 26, 28);
  cyanKey.position.set(4.8, 2.2, 4.8);
  scene.add(cyanKey);
  const rimLight = new THREE.DirectionalLight(0xffe0c4, 1.2);
  rimLight.position.set(0, 6, -5);
  scene.add(rimLight);

  // Right-side Faceted Obsidian & Gold FogVault Collector Prism
  const vaultGroup = new THREE.Group();
  vaultGroup.position.set(6.2, 0, 0);
  const vaultGeo = new THREE.OctahedronGeometry(0.92, 0);
  const vaultPrism = new THREE.Mesh(
    vaultGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x16100a,
      emissive: 0xd97925,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.88,
      flatShading: true,
    })
  );
  vaultGroup.add(vaultPrism);
  const vaultWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(vaultGeo),
    new THREE.LineBasicMaterial({ color: 0xffd28e, transparent: true, opacity: 0.82 })
  );
  vaultPrism.add(vaultWire);

  const vaultRingA = new THREE.Mesh(
    new THREE.TorusGeometry(1.32, 0.018, 12, 72),
    new THREE.MeshBasicMaterial({ color: 0xffc878, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  vaultGroup.add(vaultRingA);
  const vaultRingB = new THREE.Mesh(
    new THREE.TorusGeometry(1.58, 0.012, 12, 72),
    new THREE.MeshBasicMaterial({ color: 0x62b8ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  vaultRingB.rotation.x = Math.PI / 2.2;
  vaultGroup.add(vaultRingB);
  scene.add(vaultGroup);

  // Volumetric Holographic Laser Scanner Curtain Plane + Floor Trace
  const curtainUniforms = { uTime: { value: 0 } };
  const curtainGroup = new THREE.Group();
  const curtainPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 5.4, 2, 24),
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
          float beam = exp(-pow((vUv.x - 0.5) * 7.5, 2.0));
          float halo = exp(-pow((vUv.x - 0.5) * 2.4, 2.0)) * 0.25;
          float scan = 0.78 + 0.22 * sin(vUv.y * 42.0 - uTime * 8.0);
          float vFade = smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));
          vec3 col = mix(vec3(1.1, 0.58, 0.18), vec3(2.2, 1.85, 1.25), beam);
          gl_FragColor = vec4(col * scan, (beam + halo) * vFade * 0.92);
        }
      `,
    })
  );
  curtainPlane.position.set(0, 0.1, 1.6);
  curtainGroup.add(curtainPlane);

  const floorLaser = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 6.5),
    new THREE.MeshBasicMaterial({ color: 0xffcb80, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  floorLaser.rotation.x = -Math.PI / 2;
  floorLaser.position.set(0, -2.12, 0);
  curtainGroup.add(floorLaser);
  scene.add(curtainGroup);

  // Pool of Faceted Dual-Reality Cipher Monoliths (Octahedron + Expanding Wireframe Cage)
  const crystalGeo = new THREE.OctahedronGeometry(1, 0);
  const cageGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.36, 0));
  const ringGeo = new THREE.TorusGeometry(1.55, 0.032, 8, 48);
  const orders = [];

  const createMonolith = (kind, startX = null) => {
    const isSell = kind === 'sell';
    const isWhale = kind === 'whale';
    const side = Math.random() > 0.44 ? 'red' : 'blue';

    const group = new THREE.Group();
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x161210,
      emissive: new THREE.Color(0xc87a36),
      emissiveIntensity: 0.32,
      roughness: 0.18,
      metalness: 0.78,
      flatShading: true,
    });
    const core = new THREE.Mesh(crystalGeo, coreMat);
    group.add(core);

    const cageMat = new THREE.LineBasicMaterial({
      color: 0xe6a15c,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });
    const cage = new THREE.LineSegments(cageGeo, cageMat);
    group.add(cage);

    const gyroMat = new THREE.MeshBasicMaterial({
      color: 0xff5a45,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gyro = new THREE.Mesh(ringGeo, gyroMat);
    gyro.rotation.x = Math.PI / 2.6;
    group.add(gyro);

    const laneY = (Math.random() - 0.5) * 2.55;
    const laneZ = (Math.random() - 0.5) * 2.2;
    group.position.set(startX ?? (isSell ? 5.2 : -6.6), laneY, laneZ);
    scene.add(group);

    orders.push({
      group,
      core,
      coreMat,
      cage,
      cageMat,
      gyro,
      gyroMat,
      kind,
      side,
      isSell,
      isWhale,
      vx: (isSell ? -1 : 1) * (0.022 + Math.random() * 0.02),
      phase: Math.random() * Math.PI * 2,
      baseY: laneY,
      trueRadius: isWhale ? 0.44 : isSell ? 0.28 : 0.21,
      mevRadius: 0.21,
    });
  };

  const seedKinds = ['retail', 'whale', 'retail', 'sell', 'retail', 'whale'];
  for (let i = 0; i < 20; i++) {
    createMonolith(seedKinds[i % seedKinds.length], -6.2 + (i / 20) * 11.8);
  }

  // Luminous Micro-Data Stream Particles flowing into Vault
  const SPARKS = 320;
  const sPos = new Float32Array(SPARKS * 3);
  const sSpeed = new Float32Array(SPARKS);
  for (let i = 0; i < SPARKS; i++) {
    sPos[i * 3] = (Math.random() - 0.5) * 13.0;
    sPos[i * 3 + 1] = (Math.random() - 0.5) * 2.8;
    sPos[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
    sSpeed[i] = 0.028 + Math.random() * 0.045;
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
        gl_PointSize = clamp(16.0 / max(1.5, -mv.z), 1.5, 11.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float g = exp(-d * d * 28.0);
        gl_FragColor = vec4(1.0, 0.72, 0.36, g * 0.65);
      }
    `,
  });
  scene.add(new THREE.Points(sparkGeo, sparkMat));

  spawnExternal = (kind) => {
    if (orders.length > 32) {
      const oldest = orders.shift();
      scene.remove(oldest.group);
      oldest.coreMat.dispose();
      oldest.cageMat.dispose();
      oldest.gyroMat.dispose();
    }
    createMonolith(kind, kind === 'sell' ? 5.2 : -6.6);
    if (reduced) schedule();
  };

  // Direct Canvas Pointer Sweep: Dragging horizontally sweeps the 3D laser curtain directly under cursor!
  let sweeping = false;
  let camYaw = 0;
  const updateFromClientX = (clientX) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const pct = Math.max(15, Math.min(85, ((clientX - rect.left) / rect.width) * 100));
    lens.value = Math.round(pct);
    camYaw = ((pct - 50) / 50) * 0.16;
    if (reduced) schedule();
  };
  const onDown = (e) => {
    sweeping = true;
    updateFromClientX(e.clientX);
  };
  const onMove = (e) => {
    if (!sweeping) return;
    updateFromClientX(e.clientX);
  };
  const onUp = () => { sweeping = false; };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });

  const cMevBase = new THREE.Color(0x161210);
  const cMevEm = new THREE.Color(0xd98e46);
  const cRed = new THREE.Color(0xff4a38);
  const cBlue = new THREE.Color(0x3cb4ff);
  const cGold = new THREE.Color(0xffca5c);

  let visible = false;
  let frameId = 0;
  let t = 0;

  const renderFrame = () => {
    if (!reduced) t += 0.016;

    const splitX = ((lens.value - 50) / 50) * 5.6;
    curtainGroup.position.x = splitX;
    curtainUniforms.uTime.value = t;

    vaultPrism.rotation.y = t * 0.55;
    vaultPrism.rotation.x = Math.sin(t * 0.4) * 0.2;
    vaultRingA.rotation.x = t * 0.85;
    vaultRingA.rotation.y = t * 0.45;
    vaultRingB.rotation.z = -t * 0.65;

    for (const o of orders) {
      if (!reduced) {
        o.group.position.x += o.vx;
        o.group.position.y = o.baseY + Math.sin(t * 1.9 + o.phase) * 0.1;
        o.core.rotation.y = t * 0.9 + o.phase;
        o.core.rotation.x = t * 0.45 + o.phase;
        o.cage.rotation.y = -t * 0.55 - o.phase;
        o.gyro.rotation.z = t * 1.6 + o.phase;
        if (o.group.position.x > 5.8) o.group.position.x = -6.6;
        if (o.group.position.x < -6.8) o.group.position.x = 5.4;
      }

      const inPrivate = o.group.position.x >= splitX;
      if (inPrivate) {
        const targetCol = o.isSell ? cGold : o.side === 'blue' ? cBlue : cRed;
        o.coreMat.color.lerp(targetCol, 0.18);
        o.coreMat.emissive.lerp(targetCol, 0.18);
        o.coreMat.emissiveIntensity = o.isWhale ? 1.35 : 0.82;
        o.cageMat.color.lerp(targetCol, 0.2);
        o.cageMat.opacity = o.isWhale ? 0.88 : 0.45;
        o.gyroMat.color.lerp(targetCol, 0.22);
        o.gyroMat.opacity = o.isWhale ? 0.72 : 0.22;
        const s = THREE.MathUtils.lerp(o.group.scale.x, o.trueRadius, 0.16);
        o.group.scale.setScalar(s);
      } else {
        o.coreMat.color.lerp(cMevBase, 0.22);
        o.coreMat.emissive.lerp(cMevEm, 0.22);
        o.coreMat.emissiveIntensity = 0.28;
        o.cageMat.color.lerp(cMevEm, 0.22);
        o.cageMat.opacity = 0.62;
        o.gyroMat.opacity = THREE.MathUtils.lerp(o.gyroMat.opacity, 0, 0.25);
        const s = THREE.MathUtils.lerp(o.group.scale.x, o.mevRadius, 0.22);
        o.group.scale.setScalar(s);
      }
    }

    const spAttr = sparkGeo.getAttribute('position');
    const arr = spAttr.array;
    for (let i = 0; i < SPARKS; i++) {
      let x = arr[i * 3] + (reduced ? 0 : sSpeed[i]);
      if (x > 6.1) x = -6.6;
      arr[i * 3] = x;
      const pull = Math.max(0, (x - 2.2) / 4.0);
      arr[i * 3 + 1] *= 1 - pull * 0.035;
      arr[i * 3 + 2] *= 1 - pull * 0.035;
      if (x <= -6.5) {
        arr[i * 3 + 1] = (Math.random() - 0.5) * 2.8;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
      }
    }
    spAttr.needsUpdate = true;

    stars.uniforms.uTime.value = t;
    camera.position.set(Math.sin(camYaw) * 9.8, 1.45, Math.cos(camYaw) * 9.8);
    camera.lookAt(0, -0.1, 0);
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
    pipeline.dispose();
  };
});

onUnmounted(() => cleanup());
</script>
