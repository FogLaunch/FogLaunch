<template>
  <div class="webgl-box sub-webgl-box" ref="stageBox">
    <div class="webgl-hud-top">
      <span>{{ mode === 'vault' ? 'WEBGL PBR · FOGVAULT OBSIDIAN SANCTUARY v1.2.2' : 'WEBGL VOLUMETRIC · 4-LAYER HOLOGRAPHIC PRIVACY SHIELDS' }}</span>
      <span>{{ tr('DRAG 360° VR · REAL-TIME BLOOM', '拖拽 360° VR 环视 · 实时体积光影') }}</span>
    </div>
    <canvas
      ref="canvasEl"
      class="sub-webgl-canvas"
      width="1160"
      height="460"
      :aria-label="mode === 'vault' ? 'Interactive Three.js WebGL 3D volumetric obsidian crystal FogVault with swirling golden tax stream' : 'Interactive Three.js WebGL 3D volumetric holographic 4-layer privacy shield domes and Nym 5-hop photon beams'"
    ></canvas>
    <div class="vr-control-bar">
      <template v-if="mode === 'vault'">
        <button type="button" class="mini-btn reveal-glow-btn" @click="triggerPulse">
          {{ tr('⚡ Fire ERC-5564 Stealth Beam', '⚡ 激发 ERC-5564 隐身领奖光束') }}
        </button>
      </template>
      <template v-else>
        <button type="button" class="mini-btn" :aria-pressed="String(focusLayer === 0)" @click="focusLayer = 0">
          {{ tr('All 4 Shields', '四层全景') }}
        </button>
        <button type="button" class="mini-btn" :aria-pressed="String(focusLayer === 1)" @click="focusLayer = 1">
          {{ tr('01 Cover', '01 等额押金') }}
        </button>
        <button type="button" class="mini-btn" :aria-pressed="String(focusLayer === 2)" @click="focusLayer = 2">
          {{ tr('02 Zama FHE', '02 Zama 密文') }}
        </button>
        <button type="button" class="mini-btn" :aria-pressed="String(focusLayer === 3)" @click="focusLayer = 3">
          {{ tr('03 Nym 5-Hop', '03 Nym 5 跳') }}
        </button>
      </template>
      <button type="button" class="mini-btn" @click="toggleFullscreen">
        {{ tr('⛶ Fullscreen VR', '⛶ 全屏 VR 检视') }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import * as THREE from 'three';
import { animate } from 'animejs';
import { isReducedMotion, tr } from '../lib/protocol.js';
import {
  GLSL_NOISE_CHUNK,
  attachNebulaSkybox,
  createBokehStarfield,
  createCinemaPipeline,
  createVolumetricNebulaClouds,
  loadCachedTexture,
} from '../lib/webgl-cinema.js';

const props = defineProps({
  mode: { type: String, default: 'shields' },
});

const canvasEl = ref(null);
const stageBox = ref(null);
const focusLayer = ref(0);
const fx = { pulse: 0 };

function triggerPulse() {
  if (isReducedMotion()) return;
  animate(fx, { pulse: [0, 1.35, 0], duration: 1350, ease: 'outExpo' });
}

function toggleFullscreen() {
  const el = stageBox.value;
  if (!el) return;
  if (document.fullscreenElement) document.exitFullscreen?.();
  else el.requestFullscreen?.();
}

let cleanup = () => {};

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const reduced = isReducedMotion();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 2.4, 0.1, 160);
  camera.position.set(0, 1.2, 6.2);

  let pipeline;
  try {
    pipeline = createCinemaPipeline(canvas, scene, camera, {
      bloomStrength: 0.46,
      bloomRadius: 0.44,
      bloomThreshold: 0.72,
      exposure: 1.02,
    });
  } catch {
    return;
  }

  const skybox = attachNebulaSkybox(scene, pipeline.renderer, '/assets/nebula-skybox-360.jpg', 0.18);
  const clouds = createVolumetricNebulaClouds({ count: 3, spread: 13, scale: 7.2 });
  scene.add(clouds.group);
  const stars = createBokehStarfield({ count: 1400, minR: 7, maxR: 44, size: 15.0 });
  scene.add(stars.points);

  scene.add(new THREE.AmbientLight(0x161420, 0.55));
  const l1 = new THREE.PointLight(0xffaa5c, 22, 32);
  l1.position.set(4.2, 3.4, 4.0);
  scene.add(l1);
  const l2 = new THREE.PointLight(0x4cb8ff, 18, 32);
  l2.position.set(-4.5, -2.0, 3.6);
  scene.add(l2);

  const root = new THREE.Group();
  scene.add(root);

  let updateScene = () => {};

  if (props.mode === 'vault') {
    // =========================================================================
    // VAULT MODE: Sculptural Obsidian & Molten-Gold Crystal Monolith + Vortex
    // =========================================================================
    const lavaTex = loadCachedTexture('/assets/planet-red-volcanic.jpg', { repeat: true, srgb: true });

    // Sculptural multi-crystal obsidian spire cluster (NO raw brown octahedron!)
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x161015,
      map: lavaTex,
      bumpMap: lavaTex,
      bumpScale: 0.06,
      emissiveMap: lavaTex,
      emissive: new THREE.Color(0xff9438),
      emissiveIntensity: 0.72,
      metalness: 0.72,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });

    const monolithGroup = new THREE.Group();
    const upperGeo = new THREE.CylinderGeometry(0.14, 0.82, 2.35, 6, 1);
    const mainSpire = new THREE.Mesh(upperGeo, crystalMat);
    mainSpire.position.y = 0.52;
    mainSpire.add(new THREE.LineSegments(new THREE.EdgesGeometry(upperGeo), new THREE.LineBasicMaterial({ color: 0xffd28e, transparent: true, opacity: 0.72 })));
    monolithGroup.add(mainSpire);
    const lowerGeo = new THREE.CylinderGeometry(0.82, 0.06, 1.45, 6, 1);
    const lowerSpire = new THREE.Mesh(lowerGeo, crystalMat);
    lowerSpire.position.y = -1.36;
    lowerSpire.add(new THREE.LineSegments(new THREE.EdgesGeometry(lowerGeo), new THREE.LineBasicMaterial({ color: 0xffb362, transparent: true, opacity: 0.55 })));
    monolithGroup.add(lowerSpire);

    // Floating obsidian satellite crystal shards orbiting the monolith
    const shards = [];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 5), crystalMat);
      shard.position.set(Math.cos(angle) * 1.55, (i % 2 === 0 ? 0.35 : -0.35), Math.sin(angle) * 1.55);
      shard.rotation.z = (i % 2 === 0 ? 0.35 : -0.35);
      monolithGroup.add(shard);
      shards.push({ mesh: shard, angle, baseY: shard.position.y });
    }
    root.add(monolithGroup);

    // Glowing Flap Tax-Inflow Portal Halo beneath the crystal monolith
    const portalUniforms = { uTime: { value: 0 }, uPulse: { value: 0 } };
    const portalDisk = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 2.85, 128, 8),
      new THREE.ShaderMaterial({
        uniforms: portalUniforms,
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
          uniform float uPulse;
          ${GLSL_NOISE_CHUNK}
          void main() {
            float r = length(vPos.xy);
            float u = clamp((r - 0.95) / 1.9, 0.0, 1.0);
            float ang = atan(vPos.y, vPos.x) + (1.0 - u) * 5.0 - uTime * 1.4;
            float f = fbm3(vec3(cos(ang) * r, sin(ang) * r, uTime * 0.4));
            float fade = smoothstep(0.0, 0.2, u) * (1.0 - smoothstep(0.55, 1.0, u));
            vec3 col = mix(vec3(1.15, 0.58, 0.18), vec3(0.22, 0.68, 1.18), smoothstep(0.45, 0.95, u) + uPulse * 0.4);
            gl_FragColor = vec4(col * (0.82 + uPulse * 0.65), fade * (0.24 + f * 0.58));
          }
        `,
      })
    );
    portalDisk.rotation.x = -Math.PI / 2;
    portalDisk.position.y = -1.65;
    root.add(portalDisk);

    // 1,600 Spiraling Golden Tax-Stream Energy Particles rising into the Vault Monolith
    const VCOUNT = 1600;
    const vPos = new Float32Array(VCOUNT * 3);
    const vRad = new Float32Array(VCOUNT);
    const vAng = new Float32Array(VCOUNT);
    const vH = new Float32Array(VCOUNT);
    for (let i = 0; i < VCOUNT; i++) {
      vRad[i] = 0.65 + Math.random() * 2.4;
      vAng[i] = Math.random() * Math.PI * 2;
      vH[i] = -1.7 + Math.random() * 3.6;
      vPos[i * 3] = Math.cos(vAng[i]) * vRad[i];
      vPos[i * 3 + 1] = vH[i];
      vPos[i * 3 + 2] = Math.sin(vAng[i]) * vRad[i];
    }
    const vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
    const vMat = new THREE.ShaderMaterial({
      uniforms: { uPulse: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(20.0 / max(1.5, -mv.z), 2.0, 18.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uPulse;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float g = exp(-d * d * 22.0);
          vec3 col = mix(vec3(1.2, 0.78, 0.28), vec3(0.35, 1.25, 1.45), uPulse * 0.65);
          gl_FragColor = vec4(col, g * 0.55);
        }
      `,
    });
    const vortexPoints = new THREE.Points(vGeo, vMat);
    root.add(vortexPoints);

    // ERC-5564 Stealth Payout Photon Beam shooting from apex
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x62f2ff,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stealthBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.16, 9.0, 16, 1, true), beamMat);
    stealthBeam.position.set(0, 4.2, 0);
    root.add(stealthBeam);

    updateScene = (t) => {
      monolithGroup.rotation.y = t * 0.28;
      monolithGroup.position.y = Math.sin(t * 1.1) * 0.1;
      for (const s of shards) {
        const a = s.angle + t * 0.45;
        s.mesh.position.x = Math.cos(a) * (1.55 + fx.pulse * 0.35);
        s.mesh.position.z = Math.sin(a) * (1.55 + fx.pulse * 0.35);
        s.mesh.position.y = s.baseY + Math.sin(t * 1.8 + s.angle) * 0.16;
      }
      portalUniforms.uTime.value = t;
      portalUniforms.uPulse.value = fx.pulse;
      vMat.uniforms.uPulse.value = fx.pulse;
      beamMat.opacity = 0.22 + fx.pulse * 0.72;
      stealthBeam.scale.set(1 + fx.pulse * 2.2, 1, 1 + fx.pulse * 2.2);
      crystalMat.emissiveIntensity = 0.72 + fx.pulse * 0.95;
      if (pipeline.bloomPass) pipeline.bloomPass.strength = 0.46 + fx.pulse * 0.65;

      const attr = vGeo.getAttribute('position');
      const arr = attr.array;
      for (let i = 0; i < VCOUNT; i++) {
        vH[i] += 0.016 + fx.pulse * 0.045;
        vAng[i] += 0.018 + (2.5 - Math.min(2.2, vRad[i])) * 0.008;
        if (vH[i] > 2.2) vH[i] = -1.7;
        const funnel = 0.55 + (1 - (vH[i] + 1.7) / 3.9) * 0.65;
        arr[i * 3] = Math.cos(vAng[i]) * vRad[i] * funnel;
        arr[i * 3 + 1] = vH[i];
        arr[i * 3 + 2] = Math.sin(vAng[i]) * vRad[i] * funnel;
      }
      attr.needsUpdate = true;
    };
  } else {
    // =========================================================================
    // PRIVACY SHIELDS MODE: Faceted Obsidian FHE Cipher Core + 3 Holographic
    // Optical Shields + Smooth Orbital 5-Hop Nym Relay Constellation
    // =========================================================================
    const coreGeo = new THREE.IcosahedronGeometry(0.68, 0);
    const coreMesh = new THREE.Mesh(
      coreGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x161110,
        emissive: 0xd97d2e,
        emissiveIntensity: 0.65,
        metalness: 0.88,
        roughness: 0.16,
        flatShading: true,
      })
    );
    coreMesh.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(coreGeo),
        new THREE.LineBasicMaterial({ color: 0xffd796, transparent: true, opacity: 0.85 })
      )
    );
    root.add(coreMesh);

    const shieldSpecs = [
      { id: 1, r: 1.18, col: new THREE.Vector3(1.15, 0.34, 0.22), speed: 1.3 },
      { id: 2, r: 1.72, col: new THREE.Vector3(0.24, 0.72, 1.35), speed: -1.0 },
      { id: 3, r: 2.28, col: new THREE.Vector3(1.1, 0.68, 0.28), speed: 0.75 },
    ];
    const shieldMats = [];
    for (const spec of shieldSpecs) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: spec.col },
          uBoost: { value: 1.0 },
          uSpeed: { value: spec.speed },
        },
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
          uniform vec3 uColor;
          uniform float uBoost;
          uniform float uSpeed;
          void main() {
            float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.1);
            float scan = 0.65 + 0.35 * sin(vPos.y * 14.0 - uTime * 2.6 * uSpeed);
            float meridian = smoothstep(0.95, 1.0, abs(sin(atan(vPos.z, vPos.x) * 8.0 + uTime * 0.35 * uSpeed)));
            float energy = fres * (0.62 * scan + meridian * 0.55);
            gl_FragColor = vec4(uColor * uBoost, clamp(energy * 0.68 * uBoost, 0.0, 0.85));
          }
        `,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(spec.r, 56, 56), mat);
      root.add(dome);
      shieldMats.push({ id: spec.id, mat, dome });
    }

    // Smooth Orbital 5-Hop Nym Mixnet Constellation (Faceted Relay Crystals + Continuous Luminous Fiber Ring)
    const relayPos = [];
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 - 0.4;
      const rx = Math.cos(ang) * 3.15;
      const rz = Math.sin(ang) * 2.75;
      const ry = Math.sin(ang * 2.0 + 0.5) * 0.88;
      relayPos.push(new THREE.Vector3(rx, ry, rz));
    }

    const relayGeo = new THREE.OctahedronGeometry(0.17, 0);
    const relayEdge = new THREE.EdgesGeometry(relayGeo);
    const relayNodes = [];
    for (let i = 0; i < relayPos.length; i++) {
      const isExit = i === 4;
      const crystal = new THREE.Mesh(
        relayGeo,
        new THREE.MeshPhysicalMaterial({
          color: 0x10141c,
          emissive: new THREE.Color(isExit ? 0x26e29c : 0x5ab8ff),
          emissiveIntensity: isExit ? 1.5 : 0.95,
          roughness: 0.14,
          metalness: 0.85,
          flatShading: true,
        })
      );
      crystal.add(new THREE.LineSegments(relayEdge, new THREE.LineBasicMaterial({ color: isExit ? 0x8effd2 : 0xb2dcff, transparent: true, opacity: 0.9 })));
      crystal.position.copy(relayPos[i]);
      root.add(crystal);
      relayNodes.push(crystal);
    }

    const fullCurve = new THREE.CatmullRomCurve3(relayPos, true);
    const orbitFiber = new THREE.Mesh(
      new THREE.TubeGeometry(fullCurve, 128, 0.016, 8, true),
      new THREE.MeshBasicMaterial({
        color: 0x62bfff,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    root.add(orbitFiber);

    // 3 Racing Luminous Sphinx Onion Packets orbiting the 5-hop Nym loop
    const packets = [0, 0.33, 0.66].map((offset) => {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xfff0d4 })
      );
      root.add(p);
      return { mesh: p, offset };
    });

    updateScene = (t) => {
      coreMesh.rotation.y = t * 0.45;
      coreMesh.rotation.x = Math.sin(t * 0.3) * 0.25;
      for (const s of shieldMats) {
        s.mat.uniforms.uTime.value = t;
        const targetBoost = focusLayer.value === 0 ? 1.0 : focusLayer.value === s.id ? 1.65 : 0.28;
        s.mat.uniforms.uBoost.value = THREE.MathUtils.lerp(s.mat.uniforms.uBoost.value, targetBoost, 0.1);
        s.dome.rotation.y = t * 0.14 * (s.id % 2 === 0 ? -1 : 1);
      }
      for (let i = 0; i < relayNodes.length; i++) {
        relayNodes[i].rotation.y = t * 0.9 + i;
        relayNodes[i].rotation.x = t * 0.5;
      }
      for (const pkt of packets) {
        pkt.mesh.position.copy(fullCurve.getPointAt((t * 0.18 + pkt.offset) % 1));
      }
      root.rotation.y = t * 0.1;
    };
  }

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let yaw = 0;
  let pitch = 0.2;
  const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; };
  const onMove = (e) => {
    if (!dragging) return;
    yaw -= (e.clientX - lastX) * 0.008;
    pitch = Math.max(-0.85, Math.min(0.95, pitch + (e.clientY - lastY) * 0.006));
    lastX = e.clientX;
    lastY = e.clientY;
    if (reduced) schedule();
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });

  let visible = false;
  let frameId = 0;
  let t = 0;

  const draw = () => {
    if (!reduced) {
      t += 0.016;
      if (!dragging) yaw += 0.002;
    }
    updateScene(t);
    stars.uniforms.uTime.value = t;
    clouds.uniforms.uTime.value = t;
    skybox.skyDome.rotation.y = t * 0.01;

    const camR = props.mode === 'vault' ? 6.4 : 6.8;
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * camR,
      Math.sin(pitch) * camR,
      Math.cos(yaw) * Math.cos(pitch) * camR
    );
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
