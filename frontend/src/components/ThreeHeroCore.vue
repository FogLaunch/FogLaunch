<template>
  <div class="webgl-box hero-webgl-box">
    <div class="webgl-hud-top">
      <span>SHELL · 0.1 tBNB FIXED</span>
      <span>{{ observer ? 'OBSERVER · FHE SEALED' : `CORE · ${Math.round(ratio)}% ${faction === 'blue' ? 'BLUE (1%/1%)' : 'RED (1%/3%)'}` }}</span>
    </div>
    <canvas
      ref="canvasEl"
      id="cipher-core-3d"
      class="hero-webgl-canvas"
      width="480"
      height="320"
      aria-label="Interactive Three.js WebGL 3D holographic cipher core showing fixed 0.1 tBNB outer cover shell and sealed inner bid plasma crystal"
    ></canvas>
    <div v-if="revealBanner" class="webgl-hud-bottom">{{ revealBanner }}</div>
    <div class="stage-toolbar">
      <button type="button" class="mini-btn reveal-glow-btn" id="hero-sim-reveal-btn" @click="triggerReveal">
        {{ tr('⚡ Simulate Fog Reveal', '⚡ 模拟开雾坍缩') }}
      </button>
      <a class="mini-btn" href="#cinema">
        {{ tr('▶ Watch Demo Film', '▶ 观看实机演示影片') }}
      </a>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { animate } from 'animejs';
import { isReducedMotion, tr } from '../lib/protocol.js';

const props = defineProps({
  ratio: { type: Number, default: 65 },
  faction: { type: String, default: 'red' },
  observer: { type: Boolean, default: false },
});

const canvasEl = ref(null);
const revealBanner = ref('');

const animState = {
  ratio: props.ratio,
  factionMix: props.faction === 'blue' ? 1 : 0,
  fogBlend: props.observer ? 1 : 0,
  implode: 0,
  shockwave: 0,
  flash: 0,
};

let renderer = null;
let scene = null;
let camera = null;
let frameId = 0;
let visible = false;
let reduced = false;
let cleanupFns = [];
let renderOnceFn = null;

watch(() => props.ratio, (val) => {
  if (reduced) {
    animState.ratio = val;
    renderOnceFn?.();
    return;
  }
  animate(animState, { ratio: val, duration: 480, ease: 'outExpo' });
});

watch(() => props.faction, (val) => {
  const target = val === 'blue' ? 1 : 0;
  if (reduced) {
    animState.factionMix = target;
    renderOnceFn?.();
    return;
  }
  animate(animState, { factionMix: target, duration: 520, ease: 'outExpo' });
  animate(animState, { shockwave: [0.01, 1], duration: 700, ease: 'outCubic' });
});

watch(() => props.observer, (val) => {
  const target = val ? 1 : 0;
  if (reduced) {
    animState.fogBlend = target;
    renderOnceFn?.();
    return;
  }
  animate(animState, { fogBlend: target, duration: 560, ease: 'outQuart' });
});

let bannerTimer = 0;
function triggerReveal() {
  revealBanner.value = tr('ZAMA KMS · THRESHOLD DECRYPTING...', 'ZAMA KMS · 门限解密中...');
  window.clearTimeout(bannerTimer);

  if (reduced) {
    revealBanner.value = props.faction === 'blue'
      ? tr('KMS VERIFIED · BLUE WINS · 1%/1% AUTO-LP LOCKED', 'KMS 已验签 · 蓝队胜出 · 1%/1% 自动加池已锁')
      : tr('KMS VERIFIED · RED WINS · 1%/3% BURN LOCKED', 'KMS 已验签 · 红队胜出 · 1%/3% 通缩燃烧已锁');
    renderOnceFn?.();
    bannerTimer = window.setTimeout(() => { revealBanner.value = ''; }, 2400);
    return;
  }

  animate(animState, {
    implode: [0, 1],
    duration: 850,
    ease: 'inOutCubic',
    onComplete: () => {
      revealBanner.value = props.faction === 'blue'
        ? tr('KMS VERIFIED · BLUE WINS · 1%/1% AUTO-LP LOCKED', 'KMS 已验签 · 蓝队胜出 · 1%/1% 自动加池已锁')
        : tr('KMS VERIFIED · RED WINS · 1%/3% BURN LOCKED', 'KMS 已验签 · 红队胜出 · 1%/3% 通缩燃烧已锁');
      animate(animState, { implode: 0, duration: 1100, ease: 'outElastic(1, .65)' });
      animate(animState, { shockwave: [0.01, 1.35], duration: 1150, ease: 'outExpo' });
      animate(animState, { flash: [1, 0], duration: 900, ease: 'outQuad' });
      bannerTimer = window.setTimeout(() => { revealBanner.value = ''; }, 2400);
    },
  });
}

defineExpose({ triggerReveal });

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  reduced = isReducedMotion();

  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return;
  }

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 480 / 320, 0.1, 100);
  camera.position.set(0, 0.15, 5.4);

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    // Pass updateStyle = false so Three.js NEVER injects inline CSS styles
    renderer.setSize(Math.round(rect.width), Math.round(rect.height), false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  };

  // Lighting rig
  const ambient = new THREE.AmbientLight(0xffe6d8, 0.55);
  const keyLight = new THREE.PointLight(0xff6b6b, 6.5, 18);
  keyLight.position.set(3.2, 2.4, 4.0);
  const rimLight = new THREE.PointLight(0x68b0ff, 5.5, 18);
  rimLight.position.set(-3.4, -1.8, 3.2);
  const coreLight = new THREE.PointLight(0xf5a65b, 4.0, 12);
  coreLight.position.set(0, 0, 1.8);
  scene.add(ambient, keyLight, rimLight, coreLight);

  const root = new THREE.Group();
  scene.add(root);

  // 1. Inner GLSL Animated Plasma Crystal Core (scales with Bid %, morphs RED <-> BLUE)
  const coreUniforms = {
    uTime: { value: 0 },
    uMix: { value: animState.factionMix },
    uAlpha: { value: 1.0 },
    uFlash: { value: 0.0 },
  };
  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec3 p = position;
        float disp = sin(p.x * 5.0 + uTime * 2.4) * cos(p.y * 5.0 - uTime * 1.9) * 0.045;
        p += normal * disp;
        vPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMix;
      uniform float uAlpha;
      uniform float uFlash;
      varying vec3 vNormal;
      varying vec3 vPos;
      void main() {
        vec3 redCol = vec3(1.0, 0.36, 0.32);
        vec3 amberCol = vec3(0.98, 0.68, 0.36);
        vec3 blueCol = vec3(0.32, 0.66, 1.0);
        vec3 cyanCol = vec3(0.48, 0.92, 0.85);
        float wave = 0.5 + 0.5 * sin(vPos.y * 7.0 + uTime * 3.0 + sin(vPos.x * 6.0));
        vec3 cRed = mix(redCol, amberCol, wave);
        vec3 cBlue = mix(blueCol, cyanCol, wave);
        vec3 base = mix(cRed, cBlue, uMix);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.2);
        vec3 finalCol = base * (0.72 + fresnel * 1.4) + vec3(1.0, 0.88, 0.72) * (fresnel * 0.55 + uFlash * 0.85);
        gl_FragColor = vec4(finalCol, uAlpha);
      }
    `,
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 2), coreMat);
  root.add(coreMesh);

  // 2. Rigid 0.1 tBNB Cover Shell (Geodesic Icosahedron — NEVER changes size)
  const shellGeo = new THREE.IcosahedronGeometry(1.48, 1);
  const shellEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(shellGeo),
    new THREE.LineBasicMaterial({ color: 0xf5a65b, transparent: true, opacity: 0.45 }),
  );
  const shellGlass = new THREE.Mesh(
    shellGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x221619,
      emissive: 0x3b1e16,
      emissiveIntensity: 0.2,
      roughness: 0.18,
      metalness: 0.55,
      transparent: true,
      opacity: 0.12,
      clearcoat: 1.0,
    }),
  );
  root.add(shellEdges, shellGlass);

  // 3. Dual Gyroscopic Energy Torus Rings
  const ringMat1 = new THREE.MeshBasicMaterial({ color: 0xf5a65b, transparent: true, opacity: 0.42 });
  const ringMat2 = new THREE.MeshBasicMaterial({ color: 0x68b0ff, transparent: true, opacity: 0.34 });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.014, 10, 96), ringMat1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.012, 10, 96), ringMat2);
  ring1.rotation.x = 1.15;
  ring2.rotation.y = 0.85;
  root.add(ring1, ring2);

  // 4. Expanding KMS Shockwave Ring
  const shockMat = new THREE.MeshBasicMaterial({ color: 0xffc685, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.02, 72), shockMat);
  root.add(shockRing);

  // 5. 1,600 GPU Additive Glow Starfield / Orbital Embers
  const COUNT = 1600;
  const basePos = new Float32Array(COUNT * 3);
  const positions = new Float32Array(COUNT * 3);
  const speeds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const rad = 1.55 + Math.random() * 2.15;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const x = rad * Math.sin(phi) * Math.cos(theta);
    const y = rad * Math.sin(phi) * Math.sin(theta);
    const z = rad * Math.cos(phi);
    basePos[i * 3] = positions[i * 3] = x;
    basePos[i * 3 + 1] = positions[i * 3 + 1] = y;
    basePos[i * 3 + 2] = positions[i * 3 + 2] = z;
    speeds[i] = 0.4 + Math.random() * 1.4;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xffa07a,
    size: 0.042,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  root.add(particles);

  // Drag orbit + pointer parallax
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let rotX = 0.25;
  let rotY = 0.5;
  let velX = 0;
  let velY = 0;
  let hoverX = 0;
  let hoverY = 0;

  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onMove = (e) => {
    if (dragging) {
      velY = (e.clientX - lastX) * 0.009;
      velX = (e.clientY - lastY) * 0.009;
      rotY += velY;
      rotX = Math.max(-1.2, Math.min(1.2, rotX + velX));
      lastX = e.clientX;
      lastY = e.clientY;
      if (reduced) scheduleFrame();
    } else {
      const rect = canvas.getBoundingClientRect();
      hoverX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      hoverY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      if (reduced && visible) scheduleFrame();
    }
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  cleanupFns.push(() => {
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  });

  const cRed = new THREE.Color(0xff6b6b);
  const cBlue = new THREE.Color(0x68b0ff);
  const cGold = new THREE.Color(0xf5a65b);
  const tmpColor = new THREE.Color();

  let t = 0;
  const renderScene = () => {
    if (!reduced) {
      t += 0.016;
      rotY += 0.0055 + animState.implode * 0.055 + velY;
      rotX += velX;
      velX *= 0.92;
      velY *= 0.92;
    }

    const mix = animState.factionMix;
    tmpColor.copy(cRed).lerp(cBlue, mix);

    // Core scales cleanly with bid %
    const coreScale = 0.36 + (animState.ratio / 100) * 0.72;
    coreMesh.scale.setScalar(coreScale * (1 - animState.implode * 0.32 + animState.flash * 0.25));
    coreMesh.rotation.y = t * 0.8;
    coreMesh.rotation.x = t * 0.45;
    coreUniforms.uTime.value = t;
    coreUniforms.uMix.value = mix;
    coreUniforms.uAlpha.value = Math.max(0.08, 1 - animState.fogBlend * 0.9);
    coreUniforms.uFlash.value = animState.flash;

    // Obsidian fog shield seals when observer mode is active
    shellGlass.material.opacity = 0.12 + animState.fogBlend * 0.72;
    shellGlass.material.emissiveIntensity = 0.2 + animState.fogBlend * 0.55 + animState.flash * 0.7;
    shellEdges.material.color.copy(animState.fogBlend > 0.5 ? cGold : tmpColor);
    shellEdges.material.opacity = 0.42 + animState.fogBlend * 0.45;

    ring1.rotation.z = t * 0.5;
    ring2.rotation.x = -t * 0.4;
    ringMat2.color.copy(tmpColor);
    keyLight.color.copy(tmpColor);
    coreLight.intensity = 4.0 + animState.flash * 14.0;

    // Expanding KMS shockwave ring
    if (animState.shockwave > 0.01 && animState.shockwave < 1.32) {
      shockRing.scale.setScalar(0.5 + animState.shockwave * 2.5);
      shockMat.opacity = Math.max(0, 1 - animState.shockwave / 1.32) * 0.85;
      shockMat.color.copy(animState.flash > 0.3 ? cGold : tmpColor);
    } else {
      shockMat.opacity = 0;
    }

    // Update GPU particle orbital warp/implosion
    const posAttr = pGeo.getAttribute('position');
    const arr = posAttr.array;
    const shrink = 1 - animState.implode * 0.68;
    const swirl = t * 0.24 + animState.implode * 2.6;
    const cosS = Math.cos(swirl);
    const sinS = Math.sin(swirl);
    for (let i = 0; i < COUNT; i++) {
      const bx = basePos[i * 3] * shrink;
      const by = basePos[i * 3 + 1] * shrink;
      const bz = basePos[i * 3 + 2] * shrink;
      arr[i * 3] = bx * cosS - bz * sinS;
      arr[i * 3 + 1] = by + Math.sin(t * speeds[i] + i) * 0.06;
      arr[i * 3 + 2] = bx * sinS + bz * cosS;
    }
    posAttr.needsUpdate = true;
    pMat.color.copy(animState.fogBlend > 0.5 ? cGold : tmpColor);

    root.rotation.x = rotX + hoverY * 0.22;
    root.rotation.y = rotY + hoverX * 0.28;
    renderer.render(scene, camera);
  };

  renderOnceFn = () => {
    if (visible && !document.hidden) renderScene();
  };

  const stop = () => {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };

  const scheduleFrame = () => {
    if (!visible || document.hidden || frameId) return;
    frameId = window.requestAnimationFrame(() => {
      frameId = 0;
      if (!visible || document.hidden) return;
      renderScene();
      if (!reduced) scheduleFrame();
    });
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    if (visible) scheduleFrame();
    else stop();
  }, { threshold: 0.01 });
  io.observe(canvas);

  const ro = new ResizeObserver(() => {
    resize();
    scheduleFrame();
  });
  ro.observe(canvas);

  const onVis = () => {
    if (document.hidden) stop();
    else if (visible) scheduleFrame();
  };
  document.addEventListener('visibilitychange', onVis);

  resize();
  cleanupFns.push(() => {
    stop();
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    renderer?.dispose();
  });
});

onUnmounted(() => {
  window.clearTimeout(bannerTimer);
  cleanupFns.forEach((fn) => fn());
  cleanupFns = [];
});
</script>
