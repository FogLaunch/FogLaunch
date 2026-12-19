<template>
  <div class="hero-stage-shell">
    <canvas
      ref="canvasEl"
      id="cipher-core-3d"
      class="hero-stage-canvas"
      width="1440"
      height="900"
      aria-label="Full-bleed interactive ray-marched Schwarzschild gravitational-lensing black hole singularity"
    ></canvas>
    <div v-if="revealBanner" class="hero-reveal-banner" role="status" aria-live="polite">{{ revealBanner }}</div>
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
  revealTrigger: { type: Number, default: 0 },
});

const canvasEl = ref(null);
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
  animate(animState, { factionMix: target, duration: 720, ease: 'outQuint' });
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

watch(() => props.revealTrigger, (count) => {
  if (!count) return;
  window.clearTimeout(bannerTimer);
  revealBanner.value = tr(
    'KMS REVEAL · GRAVITATIONAL COLLAPSE → FLAP TOKENOMICS LOCKED',
    'KMS 揭晓瞬间 · 引力奇点坍缩 → 链上强制锁定胜出阵营税率'
  );
  if (isReducedMotion()) {
    animState.flash = 0.65;
    renderOnceFn?.();
    bannerTimer = window.setTimeout(() => {
      animState.flash = 0;
      revealBanner.value = '';
      renderOnceFn?.();
    }, 1400);
    return;
  }
  animate(animState, {
    implode: [0, 1, 0],
    flash: [0, 0.25, 1.4, 0],
    shockwave: [0, 0, 1.8],
    duration: 1800,
    ease: 'inOutExpo',
  });
  bannerTimer = window.setTimeout(() => {
    revealBanner.value = '';
  }, 2400);
});

let cleanupFns = [];

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const reduced = isReducedMotion();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const nebulaTex = new THREE.TextureLoader().load('/assets/nebula-skybox-360.jpg', () => {
    if (reduced) renderScene();
  });
  nebulaTex.colorSpace = THREE.SRGBColorSpace;
  nebulaTex.wrapS = THREE.RepeatWrapping;
  nebulaTex.wrapT = THREE.ClampToEdgeWrapping;
  nebulaTex.minFilter = THREE.LinearFilter;
  nebulaTex.magFilter = THREE.LinearFilter;

  const uniforms = {
    uResolution: { value: new THREE.Vector2(1440, 900) },
    uTime: { value: 0 },
    uYaw: { value: 0.22 },
    uPitch: { value: 0.2 },
    uMix: { value: animState.factionMix },
    uFog: { value: animState.fogBlend },
    uRatio: { value: animState.ratio / 100 },
    uImplode: { value: 0 },
    uFlash: { value: 0 },
    uShockwave: { value: 0 },
    uCenterX: { value: 0.04 },
    uSkyTex: { value: nebulaTex },
  };

  // True Schwarzschild Geodesic Gravitational-Lensing Black Hole (Interstellar Gargantua style)
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform vec2 uResolution;
      uniform float uTime;
      uniform float uYaw;
      uniform float uPitch;
      uniform float uMix;
      uniform float uFog;
      uniform float uRatio;
      uniform float uImplode;
      uniform float uFlash;
      uniform float uShockwave;
      uniform float uCenterX;
      uniform sampler2D uSkyTex;

      const float PI = 3.14159265359;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.05 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      vec3 sampleSky(vec3 dir) {
        vec3 d = normalize(dir);
        float u = atan(d.z, d.x) / (2.0 * PI) + 0.5 + uTime * 0.003;
        float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
        vec3 bg = texture2D(uSkyTex, vec2(fract(u), clamp(v, 0.002, 0.998))).rgb;
        // Deep velvet obsidian cosmos: subtle JWST nebula glow so the glowing Gargantua wings command 100% contrast
        bg = pow(max(bg, vec3(0.0)), vec3(1.55)) * 0.34;
        // Crisp procedural pinpoint stars that bend into real Einstein rings around the event horizon
        vec2 starGrid = vec2(u * 210.0, v * 105.0);
        vec2 cell = floor(starGrid);
        vec2 local = fract(starGrid) - 0.5;
        float rnd = hash21(cell);
        if (rnd > 0.968) {
          vec2 jitter = vec2(hash21(cell + 17.3), hash21(cell + 41.9)) - 0.5;
          float dist2 = length(local - jitter * 0.65);
          float star = exp(-dist2 * dist2 * 140.0) * (0.55 + 0.45 * sin(uTime * 2.2 + rnd * 90.0));
          vec3 starCol = mix(vec3(1.0, 0.86, 0.72), vec3(0.76, 0.9, 1.0), fract(rnd * 31.7));
          bg += starCol * star * 1.65;
        }
        return bg;
      }

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
        uv.x -= uCenterX;

        // Iconic IMAX Interstellar Gargantua framing: full black hole + soaring accretion wings + deep starlit cosmos
        float dist = 17.2 - uImplode * 2.2;
        float cy = cos(uYaw);
        float sy = sin(uYaw);
        float cp = cos(uPitch);
        float sp = sin(uPitch);
        vec3 ro = vec3(sy * cp * dist, sp * dist, cy * cp * dist);
        vec3 target = vec3(0.0, 0.0, 0.0);
        vec3 fwd = normalize(target - ro);
        vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
        vec3 up = cross(right, fwd);
        vec3 rd = normalize(fwd * 1.62 + right * uv.x + up * uv.y);

        // Iconic diagonal Interstellar orbital plane tilt
        float tilt = 0.21;
        float ct = cos(tilt);
        float st = sin(tilt);
        mat2 diskRot = mat2(ct, -st, st, ct);

        // Compact Schwarzschild radius so event horizon, razor photon ring, upper/lower lensed arches & soaring wings breathe in deep space
        float rs = 0.52 + uRatio * 0.10 - uImplode * 0.11;
        float innerDisk = rs * 1.68;
        float outerDisk = rs * 6.8;

        // Angular momentum vector h = ro x rd (constant in Schwarzschild metric)
        vec3 hVec = cross(ro, rd);
        float h2 = dot(hVec, hVec);

        vec3 p = ro;
        vec3 v = rd;
        vec3 accum = vec3(0.0);
        float transmit = 1.0;
        bool swallowed = false;
        float minR = 100.0;

        // High-contrast incandescent plasma palettes (Interstellar Amber-Crimson vs Quantum Sapphire-Cyan vs Obsidian-Gold Sealed)
        vec3 redCore = vec3(2.95, 2.05, 1.18);
        vec3 redMid  = vec3(1.75, 0.52, 0.14);
        vec3 redEdge = vec3(0.48, 0.07, 0.04);

        vec3 blueCore = vec3(1.35, 2.35, 3.05);
        vec3 blueMid  = vec3(0.22, 0.86, 1.95);
        vec3 blueEdge = vec3(0.04, 0.16, 0.58);

        vec3 fogCore = vec3(1.65, 1.12, 0.52);
        vec3 fogMid  = vec3(0.68, 0.38, 0.14);

        vec3 cCore = mix(mix(redCore, blueCore, uMix), fogCore, uFog * 0.82);
        vec3 cMid  = mix(mix(redMid, blueMid, uMix), fogMid, uFog * 0.82);
        vec3 cEdge = mix(mix(redEdge, blueEdge, uMix), vec3(0.12, 0.08, 0.04), uFog * 0.82);

        // Integrate null geodesic through curved spacetime (56 adaptive steps)
        for (int i = 0; i < 56; i++) {
          float r = length(p);
          minR = min(minR, r);

          if (r < rs) {
            swallowed = true;
            break;
          }
          if (r > 30.0) break;

          // Adaptive step size: fine near photon sphere, fast in far space
          float dt = clamp(0.082 * r, 0.048, 0.72);

          // Schwarzschild gravitational deflection: a = -1.5 * rs * h^2 * p / r^5
          float invR = 1.0 / max(r, 0.001);
          float invR5 = invR * invR * invR * invR * invR;
          vec3 acc = -1.5 * rs * h2 * p * invR5;
          v = normalize(v + acc * dt);
          vec3 pNext = p + v * dt;

          // Check tilted equatorial accretion disk plane crossing
          vec3 pt0 = p;
          vec3 pt1 = pNext;
          pt0.xy = diskRot * pt0.xy;
          pt1.xy = diskRot * pt1.xy;

          if (pt0.y * pt1.y <= 0.0) {
            float frac = clamp(abs(pt0.y) / max(abs(pt0.y - pt1.y), 0.0001), 0.0, 1.0);
            vec3 hit = mix(pt0, pt1, frac);
            float hr = length(hit.xz);

            if (hr > innerDisk && hr < outerDisk) {
              float u = (hr - innerDisk) / (outerDisk - innerDisk);
              float ang = atan(hit.z, hit.x);
              // High-definition Keplerian differential spiral filaments
              float kepler = ang + 6.4 * pow(1.0 - u, 1.45) - uTime * (1.2 + uImplode * 3.8);
              vec2 nUv = vec2(cos(kepler) * hr * 1.05, sin(kepler) * hr * 1.05);
              float f1 = fbm2(nUv * 1.4 + vec2(uTime * 0.14, -uTime * 0.1));
              float f2 = fbm2(vec2(hr * 4.6 - uTime * 0.4, kepler * 1.8) + f1 * 1.6);
              float rings = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(hr * 15.0 + f1 * 6.0), 1.6);
              float radial = smoothstep(0.0, 0.06, u) * pow(1.0 - smoothstep(0.08, 1.0, u), 1.75);
              float density = radial * (0.42 + f2 * 1.25) * rings;

              // Relativistic Doppler beaming: approaching plasma side blazes white-hot!
              vec3 tangent = normalize(vec3(-hit.z, 0.0, hit.x));
              float doppler = clamp(dot(tangent, -normalize(v)), -1.0, 1.0);
              float beam = pow(1.0 + doppler * 0.52, 2.4);

              vec3 diskCol = mix(cCore, cMid, smoothstep(0.02, 0.36, u));
              diskCol = mix(diskCol, cEdge, smoothstep(0.34, 0.94, u));
              // Razor-hot white-gold inner ISCO edge
              diskCol += vec3(3.2, 2.7, 2.1) * exp(-u * 18.0) * 0.95;
              diskCol *= beam * (1.3 + uFlash * 1.6);

              float stepAlpha = clamp(density * 0.88, 0.0, 0.96);
              accum += transmit * diskCol * stepAlpha;
              transmit *= (1.0 - stepAlpha * 0.8);
            }
          }

          p = pNext;
        }

        // Sample gravitationally bent starlit cosmos + smooth anti-aliased horizon + razor-sharp Photon Ring
        vec3 col = accum;
        float horizonMask = swallowed ? 0.0 : smoothstep(rs * 0.99, rs * 1.15, minR);
        if (horizonMask > 0.001) {
          vec3 sky = sampleSky(v);
          float photonRing = exp(-pow((minR - rs * 1.52) * 14.0, 2.0)) * 2.1;
          float outerHalo = exp(-max(minR - rs * 1.52, 0.0) * 2.1) * 0.16;
          col += transmit * horizonMask * (sky + cCore * (photonRing + outerHalo) * (1.0 + uFlash * 1.8));
        }

        // Expanding KMS Reveal supernova Einstein shockwave
        if (uShockwave > 0.01 && uShockwave < 1.75) {
          float swR = length(uv);
          float ring = exp(-pow((swR - uShockwave * 0.65) * 18.0, 2.0));
          float fade = max(0.0, 1.0 - uShockwave / 1.75);
          col += mix(cCore, vec3(1.0, 0.85, 0.6), 0.5) * ring * fade * 1.5;
        }

        // Observer FHE eclipse pulse
        col += cCore * uFlash * exp(-length(uv) * 2.2) * 0.85;

        // ACES Filmic Tone Mapping + subtle cinema vignette
        col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
        float vig = 1.0 - smoothstep(0.55, 1.35, length(vUv - 0.5) * 1.4) * 0.36;
        col = pow(clamp(col * vig, 0.0, 1.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  scene.add(new THREE.Mesh(quadGeo, mat));

  // Render raymarch into an adaptive 0.6x internal RT and upscale smoothly to full HiDPI canvas (60fps everywhere!)
  const rt = new THREE.WebGLRenderTarget(768, 480, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
  const blitScene = new THREE.Scene();
  const blitMat = new THREE.MeshBasicMaterial({ map: rt.texture });
  blitScene.add(new THREE.Mesh(quadGeo, blitMat));

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 1280));
    const h = Math.max(240, Math.round(rect.height || 720));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    // CRITICAL: updateStyle = false keeps inline styles === 0 under strict CSP
    renderer.setSize(w, h, false);
    const rw = Math.max(400, Math.round(w * 0.85));
    const rh = Math.max(240, Math.round(h * 0.85));
    rt.setSize(rw, rh);
    uniforms.uResolution.value.set(rw, rh);
    uniforms.uCenterX.value = w > 980 ? 0.02 : 0.0;
  };

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let yaw = 0.22;
  let pitch = 0.18;
  let targetYaw = 0.22;
  let targetPitch = 0.18;
  let visible = true;
  let frameId = 0;

  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onMove = (e) => {
    if (dragging) {
      targetYaw -= (e.clientX - lastX) * 0.0065;
      targetPitch = Math.max(-0.75, Math.min(0.85, targetPitch + (e.clientY - lastY) * 0.005));
      lastX = e.clientX;
      lastY = e.clientY;
      if (reduced && visible) scheduleFrame();
    } else {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      targetYaw = 0.22 + nx * 0.24;
      targetPitch = 0.18 + ny * 0.14;
      if (reduced && visible) scheduleFrame();
    }
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });

  let t = 0;
  const renderScene = () => {
    if (!reduced) {
      t += 0.016;
      if (!dragging) targetYaw += 0.001;
    }
    yaw += (targetYaw - yaw) * 0.08;
    pitch += (targetPitch - pitch) * 0.08;

    uniforms.uTime.value = t;
    uniforms.uYaw.value = yaw;
    uniforms.uPitch.value = pitch;
    uniforms.uMix.value = animState.factionMix;
    uniforms.uFog.value = animState.fogBlend;
    uniforms.uRatio.value = animState.ratio / 100;
    uniforms.uImplode.value = animState.implode;
    uniforms.uFlash.value = animState.flash;
    uniforms.uShockwave.value = animState.shockwave;

    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(blitScene, camera);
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
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    nebulaTex.dispose();
    rt.dispose();
    blitMat.dispose();
    quadGeo.dispose();
    mat.dispose();
    renderer.dispose();
  });
});

onUnmounted(() => {
  window.clearTimeout(bannerTimer);
  cleanupFns.forEach((fn) => fn());
  cleanupFns = [];
});
</script>
