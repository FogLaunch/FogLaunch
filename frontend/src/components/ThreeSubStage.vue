<template>
  <div class="webgl-box">
    <div class="webgl-hud-top">
      <span>{{ mode === 'vault' ? 'THREE.JS WEBGL · FOGVAULT CRYSTAL v1.2.2' : 'THREE.JS WEBGL · 3-LAYER PRIVACY SHIELDS' }}</span>
      <span>{{ tr('DRAG TO ORBIT', '拖动旋转视角') }}</span>
    </div>
    <canvas
      ref="canvasEl"
      class="sub-webgl-canvas"
      width="960"
      height="340"
      :aria-label="mode === 'vault' ? 'Interactive 3D FogVault golden crystal treasury' : 'Interactive 3D concentric privacy shields'"
    ></canvas>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import * as THREE from 'three';
import { isReducedMotion, tr } from '../lib/protocol.js';

const props = defineProps({
  mode: { type: String, default: 'shields' }, // 'shields' | 'vault'
});

const canvasEl = ref(null);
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
  const camera = new THREE.PerspectiveCamera(42, 960 / 340, 0.1, 100);
  camera.position.set(0, 0.35, 5.2);

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.round(rect.width), Math.round(rect.height), false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  };

  scene.add(new THREE.AmbientLight(0xffe8d8, 0.55));
  const l1 = new THREE.PointLight(0xf5a65b, 8, 22);
  l1.position.set(3, 3, 4);
  const l2 = new THREE.PointLight(0x68b0ff, 6.5, 22);
  l2.position.set(-3, -2, 3);
  scene.add(l1, l2);

  const root = new THREE.Group();
  scene.add(root);

  const animateables = [];

  if (props.mode === 'vault') {
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.25, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0x261a14,
        emissive: 0x9b5418,
        emissiveIntensity: 0.45,
        metalness: 0.85,
        roughness: 0.16,
        clearcoat: 1.0,
      }),
    );
    const crystalWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.OctahedronGeometry(1.32, 0)),
      new THREE.LineBasicMaterial({ color: 0xf5a65b, transparent: true, opacity: 0.85 }),
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.025, 16, 96),
      new THREE.MeshBasicMaterial({ color: 0x68b0ff, transparent: true, opacity: 0.6 }),
    );
    halo.rotation.x = 1.25;
    root.add(crystal, crystalWire, halo);
    animateables.push(crystal, crystalWire, halo);
  } else {
    const layers = [
      { r: 1.75, color: 0xf5a65b, op: 0.52 },
      { r: 1.28, color: 0x68b0ff, op: 0.65 },
      { r: 0.82, color: 0xff6b6b, op: 0.85 },
    ];
    for (const l of layers) {
      const geo = new THREE.IcosahedronGeometry(l.r, 1);
      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: l.color, transparent: true, opacity: l.op }),
      );
      root.add(wire);
      animateables.push(wire);
    }
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0xffc688, emissive: 0xf5a65b, emissiveIntensity: 0.9, roughness: 0.2 }),
    );
    root.add(core);
  }

  // Floating ambient energy particles
  const pCount = 900;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 9;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 4.5;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 4;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const points = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0xf5a65b, size: 0.04, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending }),
  );
  scene.add(points);

  let dragging = false;
  let lx = 0;
  let ly = 0;
  let rx = 0.2;
  let ry = 0.4;
  const onDown = (e) => { dragging = true; lx = e.clientX; ly = e.clientY; };
  const onMove = (e) => {
    if (!dragging) return;
    ry += (e.clientX - lx) * 0.008;
    rx = Math.max(-1, Math.min(1, rx + (e.clientY - ly) * 0.008));
    lx = e.clientX;
    ly = e.clientY;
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
    if (!reduced) t += 0.016;
    animateables.forEach((m, i) => {
      m.rotation.y = t * (0.32 + i * 0.18) * (i % 2 ? -1 : 1);
      m.rotation.x = t * 0.22;
    });
    points.rotation.y = t * 0.08;
    root.rotation.set(rx, ry + t * 0.15, 0);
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
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    renderer.dispose();
  };
});

onUnmounted(() => cleanup());
</script>
