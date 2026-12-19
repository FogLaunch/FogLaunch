<template>
  <div class="webgl-box hero-webgl-box" ref="stageBox">
    <div class="webgl-hud-top">
      <span>SHELL · 0.1 tBNB FIXED</span>
      <span>{{ observer ? 'OBSERVER · FHE SEALED' : `CORE · ${Math.round(ratio)}% ${faction === 'blue' ? 'BLUE (1%/1%)' : 'RED (1%/3%)'}` }}</span>
    </div>
    <canvas
      ref="canvasEl"
      id="cipher-core-3d"
      class="hero-webgl-canvas"
      width="560"
      height="360"
      aria-label="Interactive Three.js WebGL 3D volumetric nebula singularity and refractive FHE containment core"
    ></canvas>
    <div class="webgl-hud-hint">{{ tr('DRAG 360° TO ORBIT · VOLUMETRIC NEBULA SINGULARITY', '拖拽 360° 环视星云奇点 · 真实光影渲染') }}</div>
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
import {
  GLSL_NOISE_CHUNK,
  attachNebulaSkybox,
  createBokehStarfield,
  createCinemaPipeline,
  createVolumetricNebulaClouds,
} from '../lib/webgl-cinema.js';

const props = defineProps({
  ratio: { type: Number, default: 65 },
  faction: { type: String, default: 'red' },
  observer: { type: Boolean, default: false },
});

const canvasEl = ref(null);
const stageBox = ref(null);
const revealBanner = ref('');

const animState = {
  ratio: props.ratio,
  factionMix: props.faction === 'blue' ? 1 : 0,
  fogBlend: props.observer ? 1 : 0,
  implode: 0,
  flash: 0,
  shockwave: 0,
};

let renderOnceFn = null;
let bannerTimer = 0;

watch(() => props.ratio, (val) => {
  if (isReducedMotion()) {
    animState.ratio = val;
    renderOnceFn?.();
    return;
  }
  animate(animState, { ratio: val, duration: 520, ease: 'outExpo' });
});

watch(() => props.faction, (val) => {
  const target = val === 'blue' ? 1 : 0;
  if (isReducedMotion()) {
    animState.factionMix = target;
    renderOnceFn?.();
    return;
  }
  animate(animState, { factionMix: target, duration: 680, ease: 'outQuint' });
});

watch(() => props.observer, (val) => {
  const target = val ? 1 : 0;
  if (isReducedMotion()) {
    animState.fogBlend = target;
    renderOnceFn?.();
    return;
  }
  animate(animState, { fogBlend: target, duration: 560, ease: 'outCubic' });
});

function triggerReveal() {
  window.clearTimeout(bannerTimer);
  revealBanner.value = tr(
    'KMS REVEAL: GRAVITATIONAL COLLAPSE → ENFORCING WINNING FLAP DNA',
    'KMS 揭晓瞬间：星云奇点坍缩 → 链上强制锁定胜出阵营税率'
  );
  if (isReducedMotion()) {
    animState.flash = 0.7;
    renderOnceFn?.();
    bannerTimer = window.setTimeout(() => {
      animState.flash = 0;
      revealBanner.value = '';
      renderOnceFn?.();
    }, 1500);
    return;
  }
  animate(animState, {
    implode: [0, 1, 0],
    flash: [0, 0.25, 1.35, 0],
    shockwave: [0, 0, 1.5],
    duration: 1750,
    ease: 'inOutExpo',
  });
  bannerTimer = window.setTimeout(() => {
    revealBanner.value = '';
  }, 2400);
}

let cleanupFns = [];

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const reduced = isReducedMotion();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1.5, 0.1, 160);
  camera.position.set(0, 1.15, 5.2);
  camera.lookAt(0, 0, 0);

  let pipeline;
  try {
    pipeline = createCinemaPipeline(canvas, scene, camera, {
      bloomStrength: 0.48,
      bloomRadius: 0.46,
      bloomThreshold: 0.74,
      exposure: 1.02,
    });
  } catch {
    return;
  }

  const skybox = attachNebulaSkybox(scene, pipeline.renderer, '/assets/nebula-skybox-360.jpg', 0.62);

  // Volumetric 3D nebula clouds drifting behind and around the singularity
  const clouds = createVolumetricNebulaClouds({ count: 8, spread: 11, scale: 7.2 });
  scene.add(clouds.group);

  // Soft circular Gaussian bokeh stars
  const stars = createBokehStarfield({ count: 1600, minR: 6, maxR: 42, size: 18.0 });
  scene.add(stars.points);

  // Cinematic 3-point + internal core lighting
  scene.add(new THREE.AmbientLight(0x281e30, 1.1));
  const keyLight = new THREE.PointLight(0xff6b52, 16, 26);
  keyLight.position.set(4.5, 3.2, 4.0);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x4eb4ff, 12, 26);
  rimLight.position.set(-4.8, -2.2, 3.4);
  scene.add(rimLight);
  const coreLight = new THREE.PointLight(0xffc078, 12, 16);
  scene.add(coreLight);

  const root = new THREE.Group();
  scene.add(root);

  // 1. High-resolution volumetric boiling plasma core (64x64 sphere, custom FBM shader)
  const coreUniforms = {
    uTime: { value: 0 },
    uMix: { value: animState.factionMix },
    uFog: { value: animState.fogBlend },
    uFlash: { value: 0 },
  };
  const coreGeo = new THREE.SphereGeometry(0.92, 64, 64);
  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uFlash;
      ${GLSL_NOISE_CHUNK}
      void main() {
        float disp = fbm3(normal * 2.8 + vec3(uTime * 0.45, -uTime * 0.3, uTime * 0.25));
        vec3 displaced = position + normal * (disp - 0.45) * (0.14 + uFlash * 0.12);
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vPos = displaced;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uMix;
      uniform float uFog;
      uniform float uFlash;
      ${GLSL_NOISE_CHUNK}
      void main() {
        float n1 = fbm3(vPos * 3.4 + vec3(uTime * 0.55, -uTime * 0.35, uTime * 0.2));
        float n2 = fbm3(vPos * 6.5 - vec3(uTime * 0.3, uTime * 0.6, 0.0) + n1 * 1.4);
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.2);

        vec3 redDark = vec3(0.16, 0.02, 0.01);
        vec3 redHot = vec3(1.05, 0.28, 0.12);
        vec3 redWhite = vec3(1.45, 0.92, 0.48);

        vec3 blueDark = vec3(0.01, 0.05, 0.18);
        vec3 blueHot = vec3(0.16, 0.56, 1.2);
        vec3 blueWhite = vec3(0.62, 1.18, 1.55);

        vec3 fogDark = vec3(0.06, 0.05, 0.07);
        vec3 fogGold = vec3(0.95, 0.62, 0.28);

        vec3 cDark = mix(redDark, blueDark, uMix);
        vec3 cHot = mix(redHot, blueHot, uMix);
        vec3 cWhite = mix(redWhite, blueWhite, uMix);

        vec3 plasma = mix(cDark, cHot, smoothstep(0.22, 0.72, n2));
        plasma = mix(plasma, cWhite, smoothstep(0.68, 0.96, n2) + fresnel * 0.75);

        // When Observer mode seals the FHE core, cloak core in dark obsidian mist with golden rim
        vec3 sealed = mix(fogDark, fogGold, fresnel * 0.9 + smoothstep(0.65, 0.92, n1) * 0.35);
        vec3 finalCol = mix(plasma, sealed, uFog);
        finalCol += vec3(1.6, 1.25, 0.85) * uFlash;
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  root.add(coreMesh);

  // 2. Volumetric Swirling Accretion Nebula Disk (Interstellar-style plasma vortex)
  const diskUniforms = {
    uTime: { value: 0 },
    uMix: { value: animState.factionMix },
    uFog: { value: animState.fogBlend },
    uFlash: { value: 0 },
    uImplode: { value: 0 },
  };
  const diskGeo = new THREE.RingGeometry(0.95, 2.75, 128, 24);
  diskGeo.rotateX(-Math.PI / 2);
  const diskMat = new THREE.ShaderMaterial({
    uniforms: diskUniforms,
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
      uniform float uTime;
      uniform float uMix;
      uniform float uFog;
      uniform float uFlash;
      uniform float uImplode;
      ${GLSL_NOISE_CHUNK}
      void main() {
        float r = length(vPos.xz);
        float normR = clamp((r - 0.95) / 1.8, 0.0, 1.0);
        float angle = atan(vPos.z, vPos.x);
        // Differential Keplerian spiral twist
        float spiral = angle + (1.0 - normR) * 5.2 - uTime * (1.1 + uImplode * 3.0);
        vec3 sampleP = vec3(cos(spiral) * r * 1.4, sin(spiral) * r * 1.4, uTime * 0.35);
        float f1 = fbm3(sampleP);
        float f2 = fbm3(sampleP * 2.2 + vec3(f1 * 1.5, -f1, 0.0));
        float bands = smoothstep(0.18, 0.85, f2);
        float innerFade = smoothstep(0.0, 0.16, normR);
        float outerFade = pow(1.0 - smoothstep(0.25, 1.0, normR), 1.6);
        float alpha = innerFade * outerFade * (0.28 + bands * 0.95);

        vec3 redInner = vec3(1.32, 0.56, 0.26);
        vec3 redOuter = vec3(0.68, 0.14, 0.08);
        vec3 blueInner = vec3(0.42, 0.96, 1.38);
        vec3 blueOuter = vec3(0.1, 0.32, 0.86);
        vec3 fogCol = vec3(0.88, 0.54, 0.22);

        vec3 col = mix(mix(redInner, redOuter, normR), mix(blueInner, blueOuter, normR), uMix);
        col = mix(col, fogCol * (0.55 + bands * 0.6), uFog * 0.85);
        col += vec3(1.0, 0.75, 0.45) * uFlash * (1.0 - normR * 0.5);
        gl_FragColor = vec4(col, alpha * 0.62);
      }
    `,
  });
  const accretionDisk = new THREE.Mesh(diskGeo, diskMat);
  accretionDisk.rotation.z = 0.22;
  accretionDisk.rotation.x = 0.18;
  root.add(accretionDisk);

  // Secondary vertical gravitational-lensing halo arc (subtle Gargantua bend)
  const lensGeo = new THREE.TorusGeometry(1.55, 0.035, 24, 128);
  const lensMat = new THREE.MeshBasicMaterial({
    color: 0xffb36b,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lensRing = new THREE.Mesh(lensGeo, lensMat);
  lensRing.rotation.x = 0.18;
  root.add(lensRing);

  // 3. Smooth Refractive Liquid-Glass 0.1 tBNB Containment Sphere (ZERO wireframe triangles!)
  const shellGeo = new THREE.SphereGeometry(1.42, 64, 64);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1216,
    metalness: 0.18,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  root.add(shellMesh);

  // Outer Fresnel atmosphere / FHE shield dome around the 0.1 tBNB containment sphere
  const shieldUniforms = {
    uTime: { value: 0 },
    uFog: { value: animState.fogBlend },
    uMix: { value: animState.factionMix },
    uFlash: { value: 0 },
  };
  const shieldMat = new THREE.ShaderMaterial({
    uniforms: shieldUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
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
      uniform float uFog;
      uniform float uMix;
      uniform float uFlash;
      ${GLSL_NOISE_CHUNK}
      void main() {
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.0);
        float scan = 0.5 + 0.5 * sin(vPos.y * 14.0 - uTime * 3.2);
        float mist = fbm3(vPos * 2.6 + vec3(uTime * 0.25, -uTime * 0.2, 0.0));
        vec3 activeCol = mix(vec3(1.3, 0.45, 0.3), vec3(0.32, 0.78, 1.45), uMix);
        vec3 goldCol = vec3(1.35, 0.82, 0.36);
        vec3 col = mix(activeCol, goldCol, 0.35 + uFog * 0.65);
        float alpha = fresnel * (0.48 + uFog * 0.45 + scan * 0.12) + uFog * mist * 0.36;
        gl_FragColor = vec4(col + vec3(uFlash), clamp(alpha, 0.0, 0.92));
      }
    `,
  });
  const shieldDome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 64, 64), shieldMat);
  root.add(shieldDome);

  // 4. Expanding volumetric supernova shockwave ring on KMS Reveal
  const shockGeo = new THREE.RingGeometry(1.1, 1.55, 96);
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xffd194,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockRing = new THREE.Mesh(shockGeo, shockMat);
  shockRing.rotation.x = Math.PI / 2.2;
  root.add(shockRing);

  // 5. Glowing Circular Nebula Orbital Particles (1,400 swirling ionized dust motes)
  const DUST_COUNT = 1400;
  const dPos = new Float32Array(DUST_COUNT * 3);
  const dBase = new Float32Array(DUST_COUNT * 3);
  const dScale = new Float32Array(DUST_COUNT);
  for (let i = 0; i < DUST_COUNT; i++) {
    const r = 1.2 + Math.pow(Math.random(), 0.65) * 2.4;
    const theta = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * (0.42 + (r - 1.2) * 0.28);
    dBase[i * 3] = Math.cos(theta) * r;
    dBase[i * 3 + 1] = y;
    dBase[i * 3 + 2] = Math.sin(theta) * r;
    dPos[i * 3] = dBase[i * 3];
    dPos[i * 3 + 1] = dBase[i * 3 + 1];
    dPos[i * 3 + 2] = dBase[i * 3 + 2];
    dScale[i] = 0.4 + Math.random() * 1.4;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dustGeo.setAttribute('aScale', new THREE.BufferAttribute(dScale, 1));
  const dustUniforms = {
    uColor: { value: new THREE.Color(0xff8a5c) },
  };
  const dustMat = new THREE.ShaderMaterial({
    uniforms: dustUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aScale;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(16.0 * aScale / max(1.2, -mv.z), 1.5, 22.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float g = exp(-d * d * 24.0);
        gl_FragColor = vec4(uColor * 1.05, g * 0.65);
      }
    `,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.rotation.z = 0.22;
  dustPoints.rotation.x = 0.18;
  root.add(dustPoints);

  // Full 360° spherical orbit controls with smooth damping
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let yaw = 0.25;
  let pitch = 0.22;
  let targetYaw = 0.25;
  let targetPitch = 0.22;
  let camRadius = 5.2;
  let visible = true;
  let frameId = 0;

  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onMove = (e) => {
    if (dragging) {
      targetYaw -= (e.clientX - lastX) * 0.008;
      targetPitch = Math.max(-1.05, Math.min(1.05, targetPitch + (e.clientY - lastY) * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
      if (reduced && visible) scheduleFrame();
    } else {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      targetYaw = 0.25 + nx * 0.35;
      targetPitch = 0.22 + ny * 0.18;
      if (reduced && visible) scheduleFrame();
    }
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });

  const cRed = new THREE.Color(0xff6b52);
  const cBlue = new THREE.Color(0x52b6ff);
  const cGold = new THREE.Color(0xf5a65b);
  const tmpColor = new THREE.Color();

  let t = 0;
  const renderScene = () => {
    if (!reduced) {
      t += 0.016;
      if (!dragging) targetYaw += 0.0018;
    }
    yaw += (targetYaw - yaw) * 0.08;
    pitch += (targetPitch - pitch) * 0.08;

    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * camRadius,
      Math.sin(pitch) * camRadius,
      Math.cos(yaw) * Math.cos(pitch) * camRadius
    );
    camera.lookAt(0, 0, 0);
    clouds.faceCamera(camera);

    const mix = animState.factionMix;
    tmpColor.copy(cRed).lerp(cBlue, mix);

    const coreScale = 0.42 + (animState.ratio / 100) * 0.64;
    coreMesh.scale.setScalar(coreScale * (1 - animState.implode * 0.36 + animState.flash * 0.22));
    coreMesh.rotation.y = t * 0.35;

    coreUniforms.uTime.value = t;
    coreUniforms.uMix.value = mix;
    coreUniforms.uFog.value = animState.fogBlend;
    coreUniforms.uFlash.value = animState.flash;

    diskUniforms.uTime.value = t;
    diskUniforms.uMix.value = mix;
    diskUniforms.uFog.value = animState.fogBlend;
    diskUniforms.uFlash.value = animState.flash;
    diskUniforms.uImplode.value = animState.implode;

    shieldUniforms.uTime.value = t;
    shieldUniforms.uFog.value = animState.fogBlend;
    shieldUniforms.uMix.value = mix;
    shieldUniforms.uFlash.value = animState.flash;

    shellMat.opacity = 0.14 + animState.fogBlend * 0.45;
    lensMat.color.copy(animState.fogBlend > 0.5 ? cGold : tmpColor);
    lensRing.rotation.y = t * 0.25;

    keyLight.color.copy(tmpColor);
    coreLight.intensity = 6 + animState.flash * 16;
    pipeline.bloomPass.strength = 0.46 + animState.flash * 0.75;

    if (animState.shockwave > 0.01 && animState.shockwave < 1.48) {
      shockRing.scale.setScalar(0.5 + animState.shockwave * 2.8);
      shockMat.opacity = Math.max(0, 1 - animState.shockwave / 1.48) * 0.9;
    } else {
      shockMat.opacity = 0;
    }

    const pAttr = dustGeo.getAttribute('position');
    const arr = pAttr.array;
    const shrink = 1 - animState.implode * 0.62;
    const swirl = t * 0.28 + animState.implode * 2.8;
    const cosS = Math.cos(swirl);
    const sinS = Math.sin(swirl);
    for (let i = 0; i < DUST_COUNT; i++) {
      const bx = dBase[i * 3] * shrink;
      const by = dBase[i * 3 + 1] * shrink;
      const bz = dBase[i * 3 + 2] * shrink;
      arr[i * 3] = bx * cosS - bz * sinS;
      arr[i * 3 + 1] = by + Math.sin(t * 1.2 + i) * 0.03;
      arr[i * 3 + 2] = bx * sinS + bz * cosS;
    }
    pAttr.needsUpdate = true;
    dustUniforms.uColor.value.copy(animState.fogBlend > 0.5 ? cGold : tmpColor);

    stars.uniforms.uTime.value = t;
    clouds.uniforms.uTime.value = t;
    skybox.skyDome.rotation.y = t * 0.012;

    pipeline.render();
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
    pipeline.resize();
    scheduleFrame();
  });
  ro.observe(canvas);

  const onVis = () => {
    if (document.hidden) stop();
    else if (visible) scheduleFrame();
  };
  document.addEventListener('visibilitychange', onVis);

  pipeline.resize();
  cleanupFns.push(() => {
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
  });
});

onUnmounted(() => {
  window.clearTimeout(bannerTimer);
  cleanupFns.forEach((fn) => fn());
  cleanupFns = [];
});
</script>
