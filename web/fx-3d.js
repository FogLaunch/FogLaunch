/**
 * FogLaunch Real-Time 3D & Interactive Privacy Physics Engine
 * Zero external CDN dependencies · Strict CSP compliant (zero inline styles)
 * Respects prefers-reduced-motion · 60fps pointer-reactive 3D canvases
 */
(() => {
  'use strict';

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COLORS = {
    bg: '#0e0b0c',
    panel: '#151012',
    amber: '#f1a362',
    amberSoft: 'rgba(241, 163, 98, 0.35)',
    blush: '#f3cbca',
    red: '#fa8177',
    blue: '#92b7f2',
    mint: '#7ce0b2',
    muted: 'rgba(243, 203, 202, 0.45)',
    grid: 'rgba(243, 203, 202, 0.08)',
  };

  // Velocity-preserving cubic Hermite interpolator (inspired by franciscop/ola)
  // Smoothly absorbs mid-flight interruptions with zero velocity jump.
  function createOla(initial, durationSec = 0.42) {
    let start = performance.now() / 1000;
    let duration = durationSec;
    let from = initial;
    let to = initial;
    let velocity = 0;

    const pos = (x0, v0, t1, t) => {
      const a = (v0 * t1 + 2 * x0) / (t1 ** 3);
      const b = -(2 * v0 * t1 + 3 * x0) / (t1 ** 2);
      return a * t ** 3 + b * t ** 2 + v0 * t + x0;
    };
    const spd = (x0, v0, t1, t) => {
      const a = (v0 * t1 + 2 * x0) / (t1 ** 3);
      const b = -(2 * v0 * t1 + 3 * x0) / (t1 ** 2);
      return 3 * a * t ** 2 + 2 * b * t + v0;
    };

    return {
      get() {
        if (REDUCED_MOTION) return to;
        const t = performance.now() / 1000 - start;
        if (t <= 0) return from;
        if (t >= duration) return to;
        return to - pos(to - from, velocity, duration, t);
      },
      set(next, nextDur) {
        if (next === to) return;
        const now = performance.now() / 1000;
        const t = now - start;
        const cur = REDUCED_MOTION || t >= duration ? to : to - pos(to - from, velocity, duration, Math.max(0, t));
        velocity = REDUCED_MOTION || t >= duration ? 0 : spd(to - from, velocity, duration, Math.max(0, t));
        start = now;
        from = cur;
        to = next;
        if (nextDur) duration = nextDur;
      },
      target() {
        return to;
      },
    };
  }

  // Compositor-only WAAPI tactile pulse (zero inline DOM styles)
  function waapiPulse(node, scaleFrom = 0.985) {
    if (REDUCED_MOTION || !node || typeof node.animate !== 'function') return;
    node.animate(
      [
        { transform: `scale(${scaleFrom})`, opacity: 0.86 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }

  function lerpChannel(a, b, t) {
    return Math.round(a + (b - a) * t);
  }

  function runCanvasAnimation(canvas, draw) {
    let visible = false;
    let frameId = 0;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      // Keep canvas backing pixels sharp on HiDPI screens without unbounded GPU memory.
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * scale));
      const height = Math.max(1, Math.round(rect.height * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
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
        draw();
        if (!REDUCED_MOTION) scheduleFrame();
      });
    };

    const start = () => {
      if (visible && !document.hidden) scheduleFrame();
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      }, { rootMargin: '120px' });
      observer.observe(canvas);
    } else {
      visible = true;
      start();
    }

    if ('ResizeObserver' in window) {
      const resizeObserver = new ResizeObserver(() => {
        resizeCanvas();
        start();
      });
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', resizeCanvas, { passive: true });
    }
    window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener?.('change', resizeCanvas);
    resizeCanvas();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });
    if (REDUCED_MOTION) {
      window.addEventListener('pointermove', scheduleFrame, { passive: true });
      window.addEventListener('click', scheduleFrame, { passive: true });
      window.addEventListener('input', scheduleFrame, { passive: true });
    }
  }

  // --- Shared 3D Math Helpers ---
  function rotate3D(p, rx, ry, rz = 0) {
    let [x, y, z] = p;
    // Rotate Y
    const cy = Math.cos(ry), sy = Math.sin(ry);
    let nx = x * cy + z * sy;
    let nz = -x * sy + z * cy;
    x = nx; z = nz;
    // Rotate X
    const cx = Math.cos(rx), sx = Math.sin(rx);
    let ny = y * cx - z * sx;
    nz = y * sx + z * cx;
    y = ny; z = nz;
    // Rotate Z
    if (rz) {
      const cz = Math.cos(rz), sz = Math.sin(rz);
      nx = x * cz - y * sz;
      ny = x * sz + y * cz;
      x = nx; y = ny;
    }
    return [x, y, z];
  }

  function project3D(p, cx, cy, fov, dist) {
    const scale = fov / (dist + p[2]);
    return { x: cx + p[0] * scale, y: cy + p[1] * scale, z: p[2], s: scale };
  }

  // Generate unit icosahedron vertices & edges
  function makeIcosahedron() {
    const t = (1 + Math.sqrt(5)) / 2;
    const raw = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ].map(([x, y, z]) => {
      const l = Math.hypot(x, y, z);
      return [x / l, y / l, z / l];
    });
    const faces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ];
    const edgeSet = new Set();
    const edges = [];
    for (const [a, b, c] of faces) {
      for (const [u, v] of [[a, b], [b, c], [c, a]]) {
        const key = u < v ? `${u}-${v}` : `${v}-${u}`;
        if (!edgeSet.has(key)) {
          edgeSet.add(key);
          edges.push([u, v]);
        }
      }
    }
    return { verts: raw, faces, edges };
  }

  function makeOctahedron() {
    const verts = [[1, 0, 0], [-1, 0, 0], [0, 1.35, 0], [0, -1.35, 0], [0, 0, 1], [0, 0, -1]];
    const faces = [
      [2, 0, 4], [2, 4, 1], [2, 1, 5], [2, 5, 0],
      [3, 4, 0], [3, 1, 4], [3, 5, 1], [3, 0, 5],
    ];
    const edges = [
      [2, 0], [2, 1], [2, 4], [2, 5],
      [3, 0], [3, 1], [3, 4], [3, 5],
      [0, 4], [4, 1], [1, 5], [5, 0],
    ];
    return { verts, faces, edges };
  }

  function makeCube() {
    const verts = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) verts.push([x, y, z]);
    const edges = [
      [0, 1], [2, 3], [4, 5], [6, 7],
      [0, 2], [1, 3], [4, 6], [5, 7],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    return { verts, edges };
  }

  function bindDragOrbit(canvas, state) {
    let dragging = false;
    let lastX = 0, lastY = 0;
    const onDown = (e) => {
      dragging = true;
      const pt = e.touches ? e.touches[0] : e;
      lastX = pt.clientX;
      lastY = pt.clientY;
    };
    const onMove = (e) => {
      const pt = e.touches ? e.touches[0] : e;
      if (dragging) {
        const dx = pt.clientX - lastX;
        const dy = pt.clientY - lastY;
        state.velY = dx * 0.008;
        state.velX = dy * 0.008;
        state.ry += state.velY;
        state.rx = Math.max(-1.2, Math.min(1.2, state.rx + state.velX));
        lastX = pt.clientX;
        lastY = pt.clientY;
      } else if (!e.touches) {
        const rect = canvas.getBoundingClientRect();
        state.hoverX = ((pt.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
        state.hoverY = ((pt.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      }
    };
    const onUp = () => { dragging = false; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
  }

  // =========================================================================
  // 1. HERO 3D VOLUMETRIC CIPHER CORE (#cipher-core-3d)
  // =========================================================================
  function initHeroCipherCore() {
    const canvas = document.getElementById('cipher-core-3d');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const ico = makeIcosahedron();
    const oct = makeOctahedron();

    const ratioOla = createOla(65, 0.48);
    const fogOla = createOla(0, 0.56);
    const factionOla = createOla(0, 0.46); // 0 = RED, 1 = BLUE

    const state = {
      rx: 0.32,
      ry: 0.6,
      velX: 0,
      velY: 0,
      hoverX: 0,
      hoverY: 0,
      ratio: 65,
      targetRatio: 65,
      faction: 'red', // 'red' | 'blue'
      observer: false,
      fogBlend: 0,
      revealClock: 0, // >0 during 2.4s cinematic implosion -> KMS flash -> shockwave eruption
      pulses: [],
      matrixCols: Array.from({ length: 18 }, (_, i) => ({
        x: (i + 0.5) / 18,
        y: (i * 0.29) % 1,
        speed: 0.26 + (i % 5) * 0.08,
        seed: i * 17 + 3,
      })),
      shards: Array.from({ length: 64 }, (_, i) => ({
        theta: (i / 64) * Math.PI * 2,
        phi: Math.acos(1 - 2 * ((i + 0.5) / 64)),
        r: 1.28 + (i % 6) * 0.13,
        speed: 0.24 + (i % 7) * 0.08,
        size: 1.5 + (i % 3) * 0.95,
      })),
    };

    bindDragOrbit(canvas, state);

    function triggerPulse(color) {
      state.pulses.push({ r: 18, maxR: 168, alpha: 0.95, color });
    }

    function triggerRevealSequence() {
      state.revealClock = 2.45;
      state.velY += 0.14;
      triggerPulse(COLORS.amber);
      waapiPulse(document.getElementById('bids'), 0.992);
    }

    // Wire live DOM inputs
    const ratioEl = document.getElementById('ratio');
    const redBtn = document.getElementById('red');
    const blueBtn = document.getElementById('blue');
    const ownTab = document.getElementById('own');
    const obsTab = document.getElementById('observer');
    const depositBtn = document.getElementById('deposit-cover-btn');
    const simRevealBtn = document.getElementById('hero-sim-reveal-btn');
    const heroSection = document.getElementById('launch');
    const bidsConsole = document.getElementById('bids');

    const syncThemeClasses = () => {
      const nextTheme = state.observer ? 'theme-fog' : (state.faction === 'blue' ? 'theme-blue' : 'theme-red');
      for (const el of [heroSection, bidsConsole]) {
        if (!el) continue;
        el.classList.remove('theme-red', 'theme-blue', 'theme-fog');
        el.classList.add(nextTheme);
      }
    };

    const syncFromDom = (pulse = false) => {
      if (ratioEl) {
        state.targetRatio = Number(ratioEl.value || 65);
        ratioOla.set(state.targetRatio, 0.44);
      }
      if (blueBtn && blueBtn.getAttribute('aria-pressed') === 'true') state.faction = 'blue';
      else state.faction = 'red';
      factionOla.set(state.faction === 'blue' ? 1 : 0, 0.48);
      state.observer = obsTab ? obsTab.getAttribute('aria-selected') === 'true' : false;
      fogOla.set(state.observer ? 1 : 0, 0.54);
      syncThemeClasses();
      if (pulse) {
        triggerPulse(state.observer ? COLORS.amber : (state.faction === 'blue' ? COLORS.blue : COLORS.red));
        waapiPulse(document.getElementById('faction-rule-bar'), 0.988);
      }
    };

    if (simRevealBtn) simRevealBtn.addEventListener('click', triggerRevealSequence);

    if (ratioEl) ratioEl.addEventListener('input', () => syncFromDom(false));
    document.querySelectorAll('.preset-btn').forEach((b) =>
      b.addEventListener('click', () => setTimeout(() => syncFromDom(true), 10)),
    );
    if (redBtn) redBtn.addEventListener('click', () => setTimeout(() => syncFromDom(true), 10));
    if (blueBtn) blueBtn.addEventListener('click', () => setTimeout(() => syncFromDom(true), 10));
    if (ownTab) ownTab.addEventListener('click', () => setTimeout(() => syncFromDom(true), 10));
    if (obsTab) obsTab.addEventListener('click', () => setTimeout(() => syncFromDom(true), 10));
    if (depositBtn) depositBtn.addEventListener('click', () => {
      triggerPulse(COLORS.amber);
      triggerPulse(state.faction === 'blue' ? COLORS.blue : COLORS.red);
    });

    syncFromDom(false);

    let t = 0;
    function frame() {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      ctx.clearRect(0, 0, w, h);

      if (!REDUCED_MOTION) {
        t += 0.014;
        const spinBoost = state.revealClock > 1.35 ? 0.055 : state.revealClock > 0 ? 0.018 : 0;
        state.ry += 0.0055 + spinBoost + state.velY;
        state.rx += state.velX;
        state.velX *= 0.92;
        state.velY *= 0.92;
        if (state.revealClock > 0) {
          const prev = state.revealClock;
          state.revealClock = Math.max(0, state.revealClock - 0.016);
          // Burst triple shockwaves at the KMS unlock climax (clock crosses 1.45s)
          if (prev > 1.45 && state.revealClock <= 1.45) {
            const winColor = state.faction === 'blue' ? COLORS.blue : COLORS.red;
            triggerPulse(COLORS.amber);
            state.pulses.push({ r: 10, maxR: 185, alpha: 0.98, color: winColor });
            state.pulses.push({ r: 28, maxR: 148, alpha: 0.78, color: '#fff4ea' });
          }
        }
      }
      state.ratio = ratioOla.get();
      state.fogBlend = fogOla.get();
      const mix = factionOla.get();
      const coreRgb = `${lerpChannel(250, 146, mix)},${lerpChannel(129, 183, mix)},${lerpChannel(119, 242, mix)}`;
      const coreHex = `rgb(${coreRgb})`;
      const coverScale = 108;
      const innerScale = 24 + (state.ratio / 100) * 66;
      const rx = state.rx + state.hoverY * 0.22;
      const ry = state.ry + state.hoverX * 0.25;

      // Manim-style calibrated azimuth degree ring around cover shell
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.08);
      for (let deg = 0; deg < 36; deg++) {
        const a = (deg / 36) * Math.PI * 2;
        const major = deg % 3 === 0;
        const r0 = major ? 124 : 128;
        const r1 = 133;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.strokeStyle = major ? `rgba(${coreRgb}, 0.36)` : 'rgba(243, 203, 202, 0.14)';
        ctx.lineWidth = major ? 1.25 : 0.8;
        ctx.stroke();
      }
      ctx.restore();

      // Volumetric core ambient aura
      const auraR = 142;
      const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, auraR);
      if (state.fogBlend > 0.5) {
        aura.addColorStop(0, 'rgba(241, 163, 98, 0.24)');
        aura.addColorStop(0.55, 'rgba(243, 203, 202, 0.07)');
        aura.addColorStop(1, 'rgba(14, 11, 12, 0)');
      } else {
        aura.addColorStop(0, `rgba(${coreRgb}, ${0.22 + (state.ratio / 100) * 0.24})`);
        aura.addColorStop(0.55, 'rgba(241, 163, 98, 0.08)');
        aura.addColorStop(1, 'rgba(14, 11, 12, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);

      // Manim FHE ciphertext lattice scan plane + Matrix hex rain when Public View seals the core
      if (state.fogBlend > 0.08) {
        const HEX = '0123456789abcdef';
        ctx.save();
        ctx.font = '600 9.5px "Geist Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        for (const col of state.matrixCols) {
          if (!REDUCED_MOTION) col.y = (col.y + col.speed * 0.012) % 1;
          const mx = cx + (col.x - 0.5) * 236;
          const my = cy + (col.y - 0.5) * 210;
          const dist = Math.hypot(mx - cx, my - cy);
          if (dist < 112) {
            const ch = HEX[(col.seed + Math.floor(t * 7)) % 16] + HEX[(col.seed * 3 + Math.floor(t * 5)) % 16];
            ctx.fillStyle = `rgba(241, 163, 98, ${(0.42 * state.fogBlend * (1 - dist / 120)).toFixed(3)})`;
            ctx.fillText(ch, mx, my);
          }
        }
        ctx.restore();

        const scanY = cy + Math.sin(t * 2.1) * 86;
        const scanGrad = ctx.createLinearGradient(cx - 118, scanY, cx + 118, scanY);
        scanGrad.addColorStop(0, 'rgba(241,163,98,0)');
        scanGrad.addColorStop(0.5, `rgba(241,163,98,${(0.64 * state.fogBlend).toFixed(3)})`);
        scanGrad.addColorStop(1, 'rgba(241,163,98,0)');
        ctx.strokeStyle = scanGrad;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 118, scanY);
        ctx.lineTo(cx + 118, scanY);
        ctx.stroke();
      }

      // Cinematic Fog Reveal Sequence Overlay (Implosion -> KMS Flash -> Locked Tokenomics Banner)
      if (state.revealClock > 0) {
        const phase = 2.45 - state.revealClock;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = '700 11px "Geist Mono", ui-monospace, monospace';
        if (phase < 1.0) {
          const ringR = Math.max(18, 132 * (1 - phase));
          ctx.strokeStyle = `rgba(241, 163, 98, ${(0.35 + phase * 0.6).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffe9d2';
          ctx.fillText('ZAMA KMS · THRESHOLD DECRYPTING...', cx, cy + 122);
        } else {
          const fade = Math.min(1, state.revealClock / 0.45);
          const winText = state.faction === 'blue'
            ? 'KMS VERIFIED · BLUE WINS · 1%/1% AUTO-LP LOCKED'
            : 'KMS VERIFIED · RED WINS · 1%/3% BURN LOCKED';
          ctx.fillStyle = state.faction === 'blue'
            ? `rgba(146, 183, 242, ${fade.toFixed(3)})`
            : `rgba(250, 129, 119, ${fade.toFixed(3)})`;
          ctx.fillText(winText, cx, cy + 122);
        }
        ctx.restore();
      }

      // Orbiting 3D Gyroscopic FHE Rings
      for (let ring = 0; ring < 2; ring++) {
        ctx.beginPath();
        const rRad = ring === 0 ? 132 : 146;
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const pt = ring === 0
            ? [Math.cos(a) * rRad, Math.sin(a) * rRad * 0.28, Math.sin(a) * rRad]
            : [Math.cos(a) * rRad * 0.35, Math.sin(a) * rRad, Math.cos(a) * rRad];
          const rot = rotate3D(pt, rx + ring * 0.6 + t * 0.2, ry - t * 0.35 * (ring ? -1 : 1));
          const p2 = project3D(rot, cx, cy, 520, 420);
          if (i === 0) ctx.moveTo(p2.x, p2.y);
          else ctx.lineTo(p2.x, p2.y);
        }
        ctx.strokeStyle = ring === 0 ? 'rgba(241, 163, 98, 0.28)' : 'rgba(243, 203, 202, 0.16)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Inner Glowing Bid Crystal (Octahedron scaled by bid ratio; hidden under fog in observer mode!)
      const innerAlpha = Math.max(0.06, 1 - state.fogBlend * 0.92);
      const octProj = oct.verts.map((v) => {
        const scaled = [v[0] * innerScale, v[1] * innerScale, v[2] * innerScale];
        return project3D(rotate3D(scaled, rx * 1.4 - t * 0.5, ry * 1.4 + t * 0.7), cx, cy, 520, 420);
      });
      // Depth-sorted shaded faces
      const sortedFaces = oct.faces
        .map((f) => ({ f, z: (octProj[f[0]].z + octProj[f[1]].z + octProj[f[2]].z) / 3 }))
        .sort((a, b) => b.z - a.z);
      for (const { f, z } of sortedFaces) {
        const shade = Math.max(0.12, Math.min(0.7, (120 - z) / 240));
        ctx.beginPath();
        ctx.moveTo(octProj[f[0]].x, octProj[f[0]].y);
        ctx.lineTo(octProj[f[1]].x, octProj[f[1]].y);
        ctx.lineTo(octProj[f[2]].x, octProj[f[2]].y);
        ctx.closePath();
        ctx.fillStyle = `rgba(${coreRgb}, ${(shade * 0.55 * innerAlpha).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${coreRgb}, ${(0.85 * innerAlpha).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // Outer Rigid 0.1 tBNB Cover Shell (Geodesic Icosahedron — NEVER changes size!)
      const icoProj = ico.verts.map((v) => {
        const scaled = [v[0] * coverScale, v[1] * coverScale, v[2] * coverScale];
        return project3D(rotate3D(scaled, rx, ry), cx, cy, 520, 420);
      });
      // Subtle frosted faces when Observer Fog Shroud is active
      if (state.fogBlend > 0.04) {
        const icoFaces = ico.faces
          .map((f) => ({ f, z: (icoProj[f[0]].z + icoProj[f[1]].z + icoProj[f[2]].z) / 3 }))
          .sort((a, b) => b.z - a.z);
        for (const { f, z } of icoFaces) {
          const depth = Math.max(0.08, Math.min(0.42, (130 - z) / 260));
          ctx.beginPath();
          ctx.moveTo(icoProj[f[0]].x, icoProj[f[0]].y);
          ctx.lineTo(icoProj[f[1]].x, icoProj[f[1]].y);
          ctx.lineTo(icoProj[f[2]].x, icoProj[f[2]].y);
          ctx.closePath();
          ctx.fillStyle = `rgba(22, 17, 19, ${(depth * 2.1 * state.fogBlend).toFixed(3)})`;
          ctx.fill();
        }
      }
      for (const [u, v] of ico.edges) {
        const p1 = icoProj[u], p2 = icoProj[v];
        const avgZ = (p1.z + p2.z) * 0.5;
        const alpha = Math.max(0.14, Math.min(0.85, (140 - avgZ) / 240));
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = state.fogBlend > 0.5
          ? `rgba(241, 163, 98, ${(alpha * 0.9).toFixed(3)})`
          : `rgba(243, 203, 202, ${(alpha * 0.55).toFixed(3)})`;
        ctx.lineWidth = avgZ < 0 ? 1.5 : 0.85;
        ctx.stroke();
      }
      // Vertex pins
      for (const p of icoProj) {
        const a = Math.max(0.2, Math.min(0.95, (140 - p.z) / 220));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.z < 0 ? 2.4 : 1.4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(241, 163, 98, ${a.toFixed(3)})`;
        ctx.fill();
      }

      // Orbiting Ciphertext Shards
      for (const s of state.shards) {
        const a = s.theta + t * s.speed;
        const rad = coverScale * (state.fogBlend > 0.5 ? 0.92 + (s.r - 1.32) * 0.4 : s.r);
        const pt = [
          Math.sin(s.phi) * Math.cos(a) * rad,
          Math.cos(s.phi) * rad,
          Math.sin(s.phi) * Math.sin(a) * rad,
        ];
        const p2 = project3D(rotate3D(pt, rx * 0.7, ry * 0.7), cx, cy, 520, 420);
        const alpha = Math.max(0.12, Math.min(0.85, (160 - p2.z) / 280));
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, s.size * p2.s * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = state.fogBlend > 0.5
          ? `rgba(241, 163, 98, ${(alpha * 0.8).toFixed(3)})`
          : `rgba(${coreRgb}, ${(alpha * 0.75).toFixed(3)})`;
        ctx.fill();
      }

      // Shockwave Pulses
      for (let i = state.pulses.length - 1; i >= 0; i--) {
        const p = state.pulses[i];
        p.r += 4.2;
        p.alpha *= 0.93;
        ctx.beginPath();
        ctx.arc(cx, cy, p.r, 0, Math.PI * 2);
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (p.alpha < 0.03 || p.r > p.maxR) state.pulses.splice(i, 1);
      }

      // Crisp HUD Overlay inside 3D Viewport
      ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(243, 203, 202, 0.65)';
      ctx.textAlign = 'left';
      ctx.fillText('SHELL · 0.1 tBNB FIXED', 14, 22);
      ctx.textAlign = 'right';
      ctx.fillStyle = state.fogBlend > 0.5 ? COLORS.amber : coreHex;
      ctx.fillText(
        state.fogBlend > 0.5
          ? 'FOG SHROUD · SEALED'
          : `CORE · ${Math.round(state.ratio)}% ${state.faction === 'red' ? 'RED (1%/3%)' : 'BLUE (1%/1%)'}`,
        w - 14,
        22,
      );

      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(243, 203, 202, 0.48)';
      ctx.fillText(
        state.fogBlend > 0.5
          ? 'MEV SEES IDENTICAL 0.1 tBNB SHELL'
          : 'DRAG TO ORBIT 3D CIPHER CORE',
        cx,
        h - 12,
      );

    }
    runCanvasAnimation(canvas, frame);
  }

  // =========================================================================
  // 2. INTERACTIVE BUY/SELL & MEV FOG ARENA (#arenaCanvas)
  // =========================================================================
  function initPrivacyTradeArena() {
    const canvas = document.getElementById('arenaCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const lensSlider = document.getElementById('fogLens');
    const lensPct = document.getElementById('fogLensPct');
    const statBuy = document.getElementById('arena-buy-vol');
    const statSell = document.getElementById('arena-sell-vol');
    const statTax = document.getElementById('arena-tax-vault');
    const statBlocked = document.getElementById('arena-mev-blocked');

    const arena = {
      lens: 0.48,
      draggingLens: false,
      totalBuy: 1.60, // starts matching our real Round-2 BSC 97 closed loop!
      totalSell: 0.42,
      vaultTax: 0.0404,
      mevBlocked: 16,
      redVol: 0.96,
      blueVol: 0.64,
      radarAngle: 0,
      orders: [],
      taxSparks: [],
      pricePoints: Array.from({ length: 40 }, (_, i) => 0.45 + Math.sin(i * 0.25) * 0.06 + i * 0.004),
      vaultAngle: 0,
    };

    const seedOrders = [
      { kind: 'buy', faction: 'red', realAmt: 0.080, cover: 0.100, label: 'WHALE BID', hash: '0xc429...c642' },
      { kind: 'buy', faction: 'blue', realAmt: 0.055, cover: 0.100, label: 'SEALED BID', hash: '0x8349...c93c' },
      { kind: 'buy', faction: 'red', realAmt: 0.095, cover: 0.100, label: 'WHALE BID', hash: '0xa7de...0500' },
      { kind: 'sell', faction: 'tax', realAmt: 0.120, cover: 0.120, label: '2% TAX SELL', hash: '0x6395...7127' },
      { kind: 'buy', faction: 'blue', realAmt: 0.032, cover: 0.100, label: 'RETAIL BID', hash: '0x4c19...8e21' },
      { kind: 'buy', faction: 'red', realAmt: 0.074, cover: 0.100, label: 'SEALED BID', hash: '0x9f04...31a7' },
    ];
    seedOrders.forEach((o, i) => arena.orders.push({ ...o, age: 1, flash: 0, idx: i }));

    function randomHash() {
      const chars = '0123456789abcdef';
      let a = '0x', b = '';
      for (let i = 0; i < 4; i++) {
        a += chars[Math.floor(Math.random() * 16)];
        b += chars[Math.floor(Math.random() * 16)];
      }
      return `${a}...${b}`;
    }

    function updateHud() {
      if (statBuy) statBuy.textContent = `${arena.totalBuy.toFixed(3)} tBNB`;
      if (statSell) statSell.textContent = `${arena.totalSell.toFixed(3)} tBNB`;
      if (statTax) statTax.textContent = `${arena.vaultTax.toFixed(4)} tBNB`;
      if (statBlocked) statBlocked.textContent = `${arena.mevBlocked} / ${arena.mevBlocked} (100%)`;
    }
    updateHud();

    function spawnOrder(type) {
      let order;
      if (type === 'retail') {
        const faction = Math.random() > 0.45 ? 'red' : 'blue';
        const realAmt = +(0.018 + Math.random() * 0.035).toFixed(3);
        order = { kind: 'buy', faction, realAmt, cover: 0.100, label: 'SEALED RETAIL', hash: randomHash(), age: 0, flash: 1 };
        arena.totalBuy += realAmt;
        if (faction === 'red') arena.redVol += realAmt; else arena.blueVol += realAmt;
        arena.mevBlocked += 1;
        arena.pricePoints.push(Math.min(0.88, arena.pricePoints[arena.pricePoints.length - 1] + 0.015));
      } else if (type === 'whale') {
        const faction = Math.random() > 0.4 ? 'red' : 'blue';
        const realAmt = +(0.082 + Math.random() * 0.018).toFixed(3);
        order = { kind: 'buy', faction, realAmt, cover: 0.100, label: 'WHALE · SEALED', hash: randomHash(), age: 0, flash: 1 };
        arena.totalBuy += realAmt;
        if (faction === 'red') arena.redVol += realAmt; else arena.blueVol += realAmt;
        arena.mevBlocked += 1;
        arena.pricePoints.push(Math.min(0.92, arena.pricePoints[arena.pricePoints.length - 1] + 0.038));
      } else {
        const realAmt = +(0.09 + Math.random() * 0.16).toFixed(3);
        const tax = +(realAmt * 0.02).toFixed(4);
        order = { kind: 'sell', faction: 'tax', realAmt, cover: realAmt, tax, label: '2% TAX SELL', hash: randomHash(), age: 0, flash: 1 };
        arena.totalSell += realAmt;
        arena.vaultTax += tax;
        arena.pricePoints.push(Math.max(0.22, arena.pricePoints[arena.pricePoints.length - 1] - 0.028));
        // Launch glowing 2% tax sparks flying into the 3D FogVault prism!
        for (let k = 0; k < 10; k++) {
          arena.taxSparks.push({
            p: 0,
            speed: 0.016 + Math.random() * 0.012,
            jitterY: (Math.random() - 0.5) * 70,
            size: 2.2 + Math.random() * 2.2,
          });
        }
      }
      if (arena.pricePoints.length > 48) arena.pricePoints.shift();
      arena.orders.unshift(order);
      if (arena.orders.length > 7) arena.orders.pop();
      updateHud();
    }

    document.getElementById('arena-btn-retail')?.addEventListener('click', () => spawnOrder('retail'));
    document.getElementById('arena-btn-whale')?.addEventListener('click', () => {
      spawnOrder('whale');
      setTimeout(() => spawnOrder('whale'), 140);
      setTimeout(() => spawnOrder('whale'), 280);
    });
    document.getElementById('arena-btn-sell')?.addEventListener('click', () => spawnOrder('sell'));
    document.getElementById('arena-btn-burst')?.addEventListener('click', () => {
      const seq = ['retail', 'whale', 'sell', 'retail', 'whale', 'retail', 'sell', 'whale'];
      seq.forEach((kind, idx) => setTimeout(() => spawnOrder(kind), idx * 140));
    });

    if (lensSlider) {
      lensSlider.addEventListener('input', () => {
        arena.lens = Number(lensSlider.value) / 100;
        if (lensPct) lensPct.textContent = `${Math.round(arena.lens * 100)}%`;
      });
    }

    // Direct drag on canvas moves the X-ray Fog Curtain!
    const updateLensFromPointer = (e) => {
      const rect = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      const ratio = Math.max(0.08, Math.min(0.92, (pt.clientX - rect.left) / Math.max(1, rect.width)));
      arena.lens = ratio;
      if (lensSlider) lensSlider.value = String(Math.round(ratio * 100));
      if (lensPct) lensPct.textContent = `${Math.round(ratio * 100)}%`;
    };
    canvas.addEventListener('pointerdown', (e) => { arena.draggingLens = true; updateLensFromPointer(e); });
    window.addEventListener('pointermove', (e) => { if (arena.draggingLens) updateLensFromPointer(e); }, { passive: true });
    window.addEventListener('pointerup', () => { arena.draggingLens = false; }, { passive: true });

    const oct = makeOctahedron();

    function drawPublicSide(w, h) {
      // Background subtle dark grid
      ctx.fillStyle = '#0e0b0c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      for (let x = 40; x < w; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 40; y < h; y += 56) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Header tag
      ctx.font = '600 13px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.amber;
      ctx.textAlign = 'left';
      ctx.fillText('PUBLIC MEMPOOL · WHAT MEV SNIPERS SEE', 28, 36);
      ctx.fillStyle = 'rgba(243,203,202,0.52)';
      ctx.font = '500 12px "Geist Mono", ui-monospace, monospace';
      ctx.fillText('UNIFORM 0.100 tBNB COVER · ZERO BID LEAKAGE', 28, 56);

      // Animated Blind MEV Radar (top-left area)
      const rx = 140, ry = 165, rr = 72;
      ctx.save();
      ctx.strokeStyle = 'rgba(241,163,98,0.22)';
      ctx.lineWidth = 1.2;
      for (const r of [24, 48, 72]) {
        ctx.beginPath(); ctx.arc(rx, ry, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(rx - rr, ry); ctx.lineTo(rx + rr, ry);
      ctx.moveTo(rx, ry - rr); ctx.lineTo(rx, ry + rr);
      ctx.stroke();
      // Sweep wedge
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.arc(rx, ry, rr, arena.radarAngle - 0.55, arena.radarAngle);
      ctx.closePath();
      ctx.fillStyle = 'rgba(241, 163, 98, 0.18)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(arena.radarAngle) * rr, ry + Math.sin(arena.radarAngle) * rr);
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = COLORS.amber;
      ctx.textAlign = 'center';
      ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
      ctx.fillText('MEV RADAR · BLIND', rx, ry + rr + 22);
      ctx.restore();

      // Identical Redacted Cover Orderbook Bars
      const listX = 260, listY = 92, rowH = 58, rowW = w - 300;
      arena.orders.forEach((o, i) => {
        const y = listY + i * rowH;
        const barW = o.kind === 'sell' ? rowW * 0.42 : rowW * 0.55; // ALL BUYS LOOK 100% IDENTICAL WIDTH!
        ctx.fillStyle = `rgba(241, 163, 98, ${(0.08 + o.flash * 0.18).toFixed(3)})`;
        ctx.fillRect(listX, y, barW, 42);
        ctx.strokeStyle = o.flash > 0.1 ? COLORS.amber : 'rgba(243,203,202,0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(listX, y, rowW, 42);

        ctx.font = '600 12px "Geist Mono", ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = COLORS.blush;
        ctx.fillText(o.kind === 'sell' ? `POST-LAUNCH SELL · ${o.hash}` : `COVER 0.100 tBNB · ${o.hash}`, listX + 14, y + 18);
        ctx.fillStyle = 'rgba(243,203,202,0.52)';
        ctx.font = '500 11px "Geist Mono", ui-monospace, monospace';
        ctx.fillText(o.kind === 'sell' ? '2% TAX → FOGVAULT (PUBLIC POOL)' : 'BID: •••••• · FACTION: •••••• · NYM ROUTE', listX + 14, y + 34);
      });
    }

    function drawPrivateSide(w, h) {
      // Rich dark velvet canvas with radial energy
      const bg = ctx.createRadialGradient(w * 0.72, h * 0.35, 20, w * 0.72, h * 0.5, w * 0.65);
      bg.addColorStop(0, '#1e1416');
      bg.addColorStop(1, '#0e0b0c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.font = '600 13px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.mint;
      ctx.textAlign = 'right';
      ctx.fillText('LOCAL ENCRYPTED TRUTH · TRUE BUY/SELL DEPTH & 2% TAX STREAM', w - 28, 36);
      ctx.fillStyle = 'rgba(243,203,202,0.58)';
      ctx.font = '500 12px "Geist Mono", ui-monospace, monospace';
      ctx.fillText('VISIBLE ONLY TO YOUR SIGNER BEFORE KMS AGGREGATE REVEAL', w - 28, 56);

      // True Variable-Size Buy/Sell Depth Bars
      const listX = 260, listY = 92, rowH = 58, rowW = w - 530;
      arena.orders.forEach((o, i) => {
        const y = listY + i * rowH;
        const norm = Math.min(1, o.realAmt / 0.16);
        const barW = Math.max(48, rowW * norm);
        const col = o.kind === 'sell' ? COLORS.amber : (o.faction === 'red' ? COLORS.red : COLORS.blue);
        const rgb = o.kind === 'sell' ? '241,163,98' : (o.faction === 'red' ? '250,129,119' : '146,183,242');

        const grad = ctx.createLinearGradient(listX, y, listX + barW, y);
        grad.addColorStop(0, `rgba(${rgb}, ${(0.42 + o.flash * 0.35).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb}, 0.08)`);
        ctx.fillStyle = grad;
        ctx.fillRect(listX, y, barW, 42);
        ctx.fillStyle = col;
        ctx.fillRect(listX, y, 4, 42);
        ctx.strokeStyle = `rgba(${rgb}, 0.35)`;
        ctx.strokeRect(listX, y, rowW, 42);

        ctx.font = '600 12px "Geist Mono", ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff4f2';
        ctx.fillText(`${o.label} · ${o.realAmt.toFixed(3)} tBNB`, listX + 14, y + 18);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fff4f2';
        ctx.fillText(
          o.kind === 'sell'
            ? `SELL ${o.realAmt.toFixed(3)} tBNB · +${(o.realAmt * 0.02).toFixed(4)} TAX`
            : `${o.realAmt.toFixed(3)} tBNB · ${o.faction.toUpperCase()} (${Math.round(o.realAmt * 1000)}%)`,
          listX + rowW - 14,
          y + 18,
        );
        ctx.textAlign = 'left';
        ctx.fillStyle = col;
        ctx.font = '500 11px "Geist Mono", ui-monospace, monospace';
        ctx.fillText(
          o.kind === 'sell'
            ? `2% TAX STREAMED: +${(o.realAmt * 0.02).toFixed(4)} tBNB → FOGVAULT`
            : `TRUE RATIO: ${Math.round(o.realAmt * 1000)}% · FACTION: ${o.faction.toUpperCase()} · REFUND: ${(0.1 - o.realAmt).toFixed(3)} tBNB`,
          listX + 14,
          y + 34,
        );
        ctx.textAlign = 'right';
        ctx.fillStyle = col;
        ctx.fillText(
          o.kind === 'sell' ? 'ROUTED → 3D FOGVAULT' : `COVER REFUND ${(0.1 - o.realAmt).toFixed(3)} tBNB`,
          listX + rowW - 14,
          y + 34,
        );
      });

      // Right-Side Live 3D Mini FogVault Prism + Price Pulse Curve
      const vx = w - 138, vy = 210;
      const vGlow = ctx.createRadialGradient(vx, vy, 10, vx, vy, 98);
      vGlow.addColorStop(0, 'rgba(241, 163, 98, 0.32)');
      vGlow.addColorStop(1, 'rgba(14, 11, 12, 0)');
      ctx.fillStyle = vGlow;
      ctx.fillRect(vx - 110, vy - 110, 220, 220);

      const octP = oct.verts.map((v) =>
        project3D(rotate3D([v[0] * 48, v[1] * 48, v[2] * 48], 0.35, arena.vaultAngle), vx, vy, 400, 320),
      );
      for (const [u, v] of oct.edges) {
        ctx.beginPath();
        ctx.moveTo(octP[u].x, octP[u].y);
        ctx.lineTo(octP[v].x, octP[v].y);
        ctx.strokeStyle = COLORS.amber;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.amber;
      ctx.fillText('3D FOGVAULT', vx, vy + 82);
      ctx.fillStyle = '#fff4f2';
      ctx.fillText(`${arena.vaultTax.toFixed(4)} tBNB`, vx, vy + 98);

      // Live Red vs Blue Faction Tug-of-War Energy Bar
      const barY = h - 54, barX = 260, barTotalW = w - 530;
      const totalF = Math.max(0.01, arena.redVol + arena.blueVol);
      const redShare = arena.redVol / totalF;
      ctx.fillStyle = 'rgba(250,129,119,0.75)';
      ctx.fillRect(barX, barY, barTotalW * redShare, 14);
      ctx.fillStyle = 'rgba(146,183,242,0.75)';
      ctx.fillRect(barX + barTotalW * redShare, barY, barTotalW * (1 - redShare), 14);
      ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.red;
      ctx.fillText(`RED FACTION ${(redShare * 100).toFixed(1)}% (${arena.redVol.toFixed(2)} tBNB)`, barX, barY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.blue;
      ctx.fillText(`BLUE FACTION ${((1 - redShare) * 100).toFixed(1)}% (${arena.blueVol.toFixed(2)} tBNB)`, barX + barTotalW, barY - 8);

      // Animated Mini Price Impact Sparkline (bottom-right)
      const px = w - 235, py = 365, pw = 195, ph = 85;
      ctx.strokeStyle = 'rgba(243,203,202,0.16)';
      ctx.strokeRect(px, py, pw, ph);
      ctx.beginPath();
      arena.pricePoints.forEach((val, idx) => {
        const x = px + (idx / Math.max(1, arena.pricePoints.length - 1)) * pw;
        const y = py + ph - val * ph;
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = COLORS.mint;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '600 10px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(243,203,202,0.62)';
      ctx.textAlign = 'left';
      ctx.fillText('POOL MOMENTUM (FLAP V2)', px, py - 8);

      // Flying 2% Tax Sparks heading into 3D FogVault
      for (let i = arena.taxSparks.length - 1; i >= 0; i--) {
        const s = arena.taxSparks[i];
        s.p += s.speed;
        const sx = listX + rowW * 0.5;
        const sy = listY + 40 + s.jitterY;
        const cx1 = (sx + vx) * 0.5;
        const cy1 = Math.min(sy, vy) - 85;
        const inv = 1 - s.p;
        const x = inv * inv * sx + 2 * inv * s.p * cx1 + s.p * s.p * vx;
        const y = inv * inv * sy + 2 * inv * s.p * cy1 + s.p * s.p * vy;
        ctx.beginPath();
        ctx.arc(x, y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.amber;
        ctx.fill();
        if (s.p >= 1) arena.taxSparks.splice(i, 1);
      }
    }

    function frame() {
      const w = canvas.width;
      const h = canvas.height;
      if (!REDUCED_MOTION) {
        arena.radarAngle += 0.032;
        arena.vaultAngle += 0.018;
      }
      for (const o of arena.orders) o.flash *= 0.92;

      const splitX = Math.round(w * arena.lens);

      // Clip Left: Public / MEV Sniper View
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, h);
      ctx.clip();
      drawPublicSide(w, h);
      ctx.restore();

      // Clip Right: Private Reality
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, w - splitX, h);
      ctx.clip();
      drawPrivateSide(w, h);
      ctx.restore();

      // Glowing Laser X-Ray Fog Divider
      const divGlow = ctx.createLinearGradient(splitX - 24, 0, splitX + 24, 0);
      divGlow.addColorStop(0, 'rgba(241,163,98,0)');
      divGlow.addColorStop(0.5, 'rgba(241,163,98,0.28)');
      divGlow.addColorStop(1, 'rgba(241,163,98,0)');
      ctx.fillStyle = divGlow;
      ctx.fillRect(splitX - 24, 0, 48, h);

      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, h);
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Handle pill at center of divider
      ctx.fillStyle = '#0e0b0c';
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(splitX - 42, h * 0.5 - 18, 84, 36, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.amber;
      ctx.font = '700 11px "Geist Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('◄ FOG ►', splitX, h * 0.5 + 4);

    }
    runCanvasAnimation(canvas, frame);
  }

  // =========================================================================
  // 3. PIPELINE 3D REACTORS (FHE Cube, Flap Atomic Launch, Stealth Bridge)
  // =========================================================================
  function initPipeline3D() {
    // Stage 02: 3D Homomorphic FHE Lattice Cube
    const fheCanvas = document.getElementById('fheCube3d');
    if (fheCanvas) {
      const ctx = fheCanvas.getContext('2d');
      const cube = makeCube();
      const st = { rx: 0.4, ry: 0.5, velX: 0, velY: 0, hoverX: 0, hoverY: 0, packets: [], count: 3 };
      bindDragOrbit(fheCanvas, st);
      document.getElementById('fhe-inject-btn')?.addEventListener('click', () => {
        st.count += 1;
        const side = Math.random() > 0.5 ? 'red' : 'blue';
        st.packets.push({ p: 0, side, angle: Math.random() * Math.PI * 2 });
      });
      function drawFhe() {
        const w = fheCanvas.width, h = fheCanvas.height, cx = w * 0.5, cy = h * 0.5;
        ctx.clearRect(0, 0, w, h);
        if (!REDUCED_MOTION) {
          st.ry += 0.011 + st.velY; st.rx += 0.005 + st.velX;
          st.velX *= 0.92; st.velY *= 0.92;
        }
        // Outer golden lattice cube + inner sealed cube
        for (const [scale, col, lw] of [[78, COLORS.amber, 1.8], [44, COLORS.blush, 1.1]]) {
          const pts = cube.verts.map((v) =>
            project3D(rotate3D([v[0] * scale, v[1] * scale, v[2] * scale], st.rx, st.ry), cx, cy, 480, 380),
          );
          for (const [u, v] of cube.edges) {
            ctx.beginPath(); ctx.moveTo(pts[u].x, pts[u].y); ctx.lineTo(pts[v].x, pts[v].y);
            ctx.strokeStyle = col; ctx.globalAlpha = scale > 50 ? 0.85 : 0.45; ctx.lineWidth = lw; ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        // Incoming encrypted packets fusing into the lattice
        for (let i = st.packets.length - 1; i >= 0; i--) {
          const pk = st.packets[i];
          pk.p += 0.032;
          const dist = (1 - pk.p) * 190;
          const x = cx + Math.cos(pk.angle) * dist;
          const y = cy + Math.sin(pk.angle) * dist * 0.65;
          ctx.beginPath(); ctx.arc(x, y, 5 + (1 - pk.p) * 3, 0, Math.PI * 2);
          ctx.fillStyle = pk.side === 'red' ? COLORS.red : COLORS.blue; ctx.fill();
          if (pk.p >= 1) st.packets.splice(i, 1);
        }
        ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
        ctx.fillStyle = COLORS.amber; ctx.textAlign = 'center';
        ctx.fillText(`HOMOMORPHIC LATTICE · ${st.count} SEALED euint64 SUMMED`, cx, h - 14);
      }
      runCanvasAnimation(fheCanvas, drawFhe);
    }

    // Stage 03: 3D Atomic Flap Pool Launch Reactor
    const flapCanvas = document.getElementById('flapReactor3d');
    if (flapCanvas) {
      const ctx = flapCanvas.getContext('2d');
      let t = 0;
      let burst = 0;
      document.getElementById('flap-fire-btn')?.addEventListener('click', () => { burst = 1; });
      function drawFlap() {
        const w = flapCanvas.width, h = flapCanvas.height;
        ctx.clearRect(0, 0, w, h);
        if (!REDUCED_MOTION) t += 0.025;
        burst *= 0.95;

        const nodes = [
          { x: w * 0.16, y: h * 0.5, r: 34, label: 'FOGLAUNCHER', sub: '1.6 tBNB', col: COLORS.blush },
          { x: w * 0.48, y: h * 0.5, r: 46 + burst * 14, label: 'FLAP PORTAL', sub: 'launchTaxTokenV2', col: COLORS.amber },
          { x: w * 0.82, y: h * 0.28, r: 34, label: 'V2 POOL + LP 🔥', sub: '800M FOG', col: COLORS.mint },
          { x: w * 0.82, y: h * 0.72, r: 34, label: 'TOKENDOCK', sub: '200M FOG', col: COLORS.blue },
        ];
        const links = [[0, 1], [1, 2], [1, 3]];
        for (const [a, b] of links) {
          const n1 = nodes[a], n2 = nodes[b];
          ctx.beginPath(); ctx.moveTo(n1.x, n1.y); ctx.lineTo(n2.x, n2.y);
          ctx.strokeStyle = 'rgba(241,163,98,0.28)'; ctx.lineWidth = 2; ctx.stroke();
          // Animated glowing flow packets
          for (let k = 0; k < 3; k++) {
            const p = (t * (0.45 + burst * 0.8) + k / 3) % 1;
            const px = n1.x + (n2.x - n1.x) * p;
            const py = n1.y + (n2.y - n1.y) * p;
            ctx.beginPath(); ctx.arc(px, py, 3.6 + burst * 2.5, 0, Math.PI * 2);
            ctx.fillStyle = b === 2 ? COLORS.mint : (b === 3 ? COLORS.blue : COLORS.amber);
            ctx.fill();
          }
        }
        for (const n of nodes) {
          ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fillStyle = '#151012'; ctx.fill();
          ctx.strokeStyle = n.col; ctx.lineWidth = 2; ctx.stroke();
          ctx.font = '700 10px "Geist Mono", ui-monospace, monospace';
          ctx.fillStyle = n.col; ctx.textAlign = 'center';
          ctx.fillText(n.label, n.x, n.y - 2);
          ctx.fillStyle = 'rgba(243,203,202,0.75)';
          ctx.fillText(n.sub, n.x, n.y + 13);
        }
      }
      runCanvasAnimation(flapCanvas, drawFlap);
    }

    // Stage 04: Stealth Identity Severance Bridge
    const stealthCanvas = document.getElementById('stealthBridge3d');
    if (stealthCanvas) {
      const ctx = stealthCanvas.getContext('2d');
      let t = 0;
      let pulse = 0;
      document.getElementById('home-stealth-sim-btn')?.addEventListener('click', () => { pulse = 1; });
      function drawStealth() {
        const w = stealthCanvas.width, h = stealthCanvas.height;
        ctx.clearRect(0, 0, w, h);
        if (!REDUCED_MOTION) t += 0.024;
        pulse *= 0.94;

        const lx = w * 0.18, rx = w * 0.82, cy = h * 0.5;
        // Severed link in middle (dashed + X shield)
        ctx.save();
        ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.moveTo(lx + 42, cy); ctx.lineTo(rx - 42, cy);
        ctx.strokeStyle = 'rgba(250,129,119,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();

        // Stealth ECDH curved arc over the top
        ctx.beginPath();
        ctx.moveTo(lx, cy - 36);
        ctx.quadraticCurveTo(w * 0.5, 22, rx, cy - 36);
        ctx.strokeStyle = 'rgba(124,224,178,0.45)'; ctx.lineWidth = 2; ctx.stroke();

        // Moving EIP-712 stealth packet on upper arc
        const p = (t * 0.35) % 1;
        const inv = 1 - p;
        const px = inv * inv * lx + 2 * inv * p * (w * 0.5) + p * p * rx;
        const py = inv * inv * (cy - 36) + 2 * inv * p * 22 + p * p * (cy - 36);
        ctx.beginPath(); ctx.arc(px, py, 5 + pulse * 3, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.mint; ctx.fill();

        // Center ZERO-LINK badge
        ctx.fillStyle = '#0e0b0c'; ctx.strokeStyle = COLORS.red; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(w * 0.5 - 64, cy - 15, 128, 30, 15); ctx.fill(); ctx.stroke();
        ctx.font = '700 10px "Geist Mono", ui-monospace, monospace';
        ctx.fillStyle = COLORS.red; ctx.textAlign = 'center';
        ctx.fillText('FRESH PAYOUT ADDRESS', w * 0.5, cy + 4);

        // Funding and payout endpoints are public; recipient keys identify the payout announcement.
        for (const [x, title, sub, col] of [
          [lx, 'FUNDING WALLET', 'Sender visible', COLORS.blush],
          [rx, 'PAYOUT ADDRESS', 'Recipient key scan', COLORS.mint],
        ]) {
          ctx.beginPath(); ctx.arc(x, cy, 38 + (x === rx ? pulse * 10 : 0), 0, Math.PI * 2);
          ctx.fillStyle = '#151012'; ctx.fill();
          ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = col; ctx.fillText(title, x, cy - 2);
          ctx.fillStyle = 'rgba(243,203,202,0.75)'; ctx.fillText(sub, x, cy + 14);
        }
      }
      runCanvasAnimation(stealthCanvas, drawStealth);
    }
  }

  // =========================================================================
  // 4. /vault — 3D INTERACTIVE STEALTH TAX VAULT CRYSTAL (#vault3d)
  // =========================================================================
  function initVaultCrystal3D() {
    const canvas = document.getElementById('vault3d');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const oct = makeOctahedron();
    const st = {
      rx: 0.28, ry: 0.4, velX: 0, velY: 0, hoverX: 0, hoverY: 0,
      fillLevel: 0.45,
      simBalance: 0.030,
      simClaimed: 0.020,
      inflowSparks: [],
      claimBeams: [],
    };
    bindDragOrbit(canvas, st);

    const balLabel = document.getElementById('vault3d-bal');
    const clmLabel = document.getElementById('vault3d-claimed');
    const syncVaultHud = () => {
      if (balLabel) balLabel.textContent = `${st.simBalance.toFixed(4)} tBNB`;
      if (clmLabel) clmLabel.textContent = `${st.simClaimed.toFixed(4)} tBNB`;
    };
    syncVaultHud();

    document.getElementById('vault3d-tax-btn')?.addEventListener('click', () => {
      st.simBalance += 0.012;
      st.fillLevel = Math.min(0.95, st.fillLevel + 0.12);
      for (let i = 0; i < 14; i++) {
        st.inflowSparks.push({ x: (Math.random() - 0.5) * 320, y: -170 - Math.random() * 60, vy: 2.8 + Math.random() * 2.5 });
      }
      syncVaultHud();
    });

    document.getElementById('vault3d-claim-btn')?.addEventListener('click', () => {
      if (st.simBalance < 0.01) return;
      st.simBalance = Math.max(0, st.simBalance - 0.01);
      st.simClaimed += 0.01;
      st.fillLevel = Math.max(0.15, st.fillLevel - 0.1);
      st.claimBeams.push({ p: 0, angle: (Math.random() - 0.5) * 0.8 });
      syncVaultHud();
    });

    function frame() {
      const w = canvas.width, h = canvas.height, cx = w * 0.5, cy = h * 0.46;
      ctx.clearRect(0, 0, w, h);
      if (!REDUCED_MOTION) {
        st.ry += 0.009 + st.velY; st.rx += st.velX;
        st.velX *= 0.92; st.velY *= 0.92;
      }

      const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 145);
      glow.addColorStop(0, `rgba(241,163,98,${(0.18 + st.fillLevel * 0.25).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(14,11,12,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Liquid energy core scaled by vault fillLevel
      const innerR = 26 + st.fillLevel * 38;
      const innerP = oct.verts.map((v) =>
        project3D(rotate3D([v[0] * innerR, v[1] * innerR, v[2] * innerR], st.rx + st.hoverY * 0.2, -st.ry * 1.4), cx, cy, 520, 420),
      );
      for (const f of oct.faces) {
        ctx.beginPath();
        ctx.moveTo(innerP[f[0]].x, innerP[f[0]].y);
        ctx.lineTo(innerP[f[1]].x, innerP[f[1]].y);
        ctx.lineTo(innerP[f[2]].x, innerP[f[2]].y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(241, 163, 98, 0.26)';
        ctx.fill();
      }

      // Outer Armored Vault Crystal
      const outerP = oct.verts.map((v) =>
        project3D(rotate3D([v[0] * 86, v[1] * 86, v[2] * 86], st.rx + st.hoverY * 0.2, st.ry + st.hoverX * 0.2), cx, cy, 520, 420),
      );
      for (const [u, v] of oct.edges) {
        ctx.beginPath(); ctx.moveTo(outerP[u].x, outerP[u].y); ctx.lineTo(outerP[v].x, outerP[v].y);
        ctx.strokeStyle = COLORS.amber; ctx.lineWidth = 1.6; ctx.stroke();
      }

      // Inflow 2% tax sparks raining into crystal
      for (let i = st.inflowSparks.length - 1; i >= 0; i--) {
        const sp = st.inflowSparks[i];
        sp.y += sp.vy;
        sp.x *= 0.96;
        ctx.beginPath(); ctx.arc(cx + sp.x, cy + sp.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.amber; ctx.fill();
        if (sp.y >= 0) st.inflowSparks.splice(i, 1);
      }

      // Outbound ERC-5564 Stealth Claim Beams
      for (let i = st.claimBeams.length - 1; i >= 0; i--) {
        const bm = st.claimBeams[i];
        bm.p += 0.03;
        const tx = cx + Math.cos(bm.angle) * bm.p * 260;
        const ty = cy + Math.sin(bm.angle) * bm.p * 120;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty);
        ctx.strokeStyle = COLORS.mint; ctx.globalAlpha = 1 - bm.p; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.fillStyle = COLORS.mint; ctx.fill();
        ctx.globalAlpha = 1;
        if (bm.p >= 1) st.claimBeams.splice(i, 1);
      }

      ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(243,203,202,0.55)'; ctx.textAlign = 'center';
      ctx.fillText('DRAG TO ROTATE 3D FOGVAULT · BALANCE-DELTA ACCOUNTING', cx, h - 14);
    }
    runCanvasAnimation(canvas, frame);
  }

  // =========================================================================
  // 5. /privacy — 3D CONCENTRIC PRIVACY SHIELD (#privacy3d)
  // =========================================================================
  function initPrivacyShield3D() {
    const canvas = document.getElementById('privacy3d');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const st = { rx: 0.35, ry: 0.5, velX: 0, velY: 0, hoverX: 0, hoverY: 0, exploded: false, explodeLerp: 0, activeLayer: 'all' };
    bindDragOrbit(canvas, st);

    document.getElementById('privacy3d-explode-btn')?.addEventListener('click', () => {
      st.exploded = !st.exploded;
    });
    document.querySelectorAll('.filter-chip[data-layer]').forEach((chip) => {
      chip.addEventListener('click', () => {
        st.activeLayer = chip.getAttribute('data-layer') || 'all';
        st.exploded = st.activeLayer !== 'all';
      });
    });

    const layers = [
      { id: 'nym', r: 106, col: COLORS.blue, label: '01 NYM 5-HOP MIXNET', speed: 0.4 },
      { id: 'zama', r: 80, col: COLORS.amber, label: '02 ZAMA FHEVM 97', speed: -0.6 },
      { id: 'stealth', r: 54, col: COLORS.mint, label: '03 ERC-5564 STEALTH', speed: 0.85 },
    ];
    let t = 0;

    function frame() {
      const w = canvas.width, h = canvas.height, cx = w * 0.5, cy = h * 0.44;
      ctx.clearRect(0, 0, w, h);
      if (!REDUCED_MOTION) {
        t += 0.015;
        st.ry += 0.006 + st.velY; st.rx += st.velX;
        st.velX *= 0.92; st.velY *= 0.92;
      }
      st.explodeLerp += ((st.exploded ? 1 : 0) - st.explodeLerp) * 0.09;

      layers.forEach((layer, idx) => {
        const isFocus = st.activeLayer === 'all' || st.activeLayer === layer.id;
        const offsetX = (idx - 1) * 185 * st.explodeLerp;
        const lcx = cx + offsetX;
        const alpha = isFocus ? 0.92 : 0.22;

        // Draw 3 orthogonal 3D rings per shield sphere
        for (let axis = 0; axis < 3; axis++) {
          ctx.beginPath();
          for (let i = 0; i <= 48; i++) {
            const a = (i / 48) * Math.PI * 2;
            let pt;
            if (axis === 0) pt = [Math.cos(a) * layer.r, Math.sin(a) * layer.r, 0];
            else if (axis === 1) pt = [Math.cos(a) * layer.r, 0, Math.sin(a) * layer.r];
            else pt = [0, Math.cos(a) * layer.r, Math.sin(a) * layer.r];
            const rot = rotate3D(pt, st.rx + t * layer.speed * 0.3, st.ry + t * layer.speed);
            const p2 = project3D(rot, lcx, cy, 560, 460);
            if (i === 0) ctx.moveTo(p2.x, p2.y); else ctx.lineTo(p2.x, p2.y);
          }
          ctx.strokeStyle = layer.col;
          ctx.globalAlpha = alpha * (axis === 0 ? 0.95 : 0.45);
          ctx.lineWidth = isFocus ? 1.8 : 1.0;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        if (st.explodeLerp > 0.35 || isFocus) {
          ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
          ctx.fillStyle = layer.col;
          ctx.textAlign = 'center';
          ctx.globalAlpha = isFocus ? 0.95 : 0.3;
          ctx.fillText(layer.label, lcx, st.explodeLerp > 0.35 ? cy + layer.r + 28 : 26 + idx * 18);
          ctx.globalAlpha = 1;
        }
      });

      ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(243,203,202,0.52)'; ctx.textAlign = 'center';
      ctx.fillText('DRAG TO INSPECT 3D PRIVACY SHIELDS · CLICK FILTER CHIPS TO EXPLODE VIEW', cx, h - 14);
    }
    runCanvasAnimation(canvas, frame);
  }

  // =========================================================================
  // 6. HERO FACTION TOKENOMICS PREVIEW + LAUNCHPAD UNIVERSE PLANET MAP
  // =========================================================================
  function initFactionGovernancePreview() {
    const redBtn = document.getElementById('red');
    const blueBtn = document.getElementById('blue');
    const badge = document.getElementById('faction-rule-badge');
    const ruleText = document.getElementById('faction-rule-text');
    if (!redBtn || !blueBtn || !badge || !ruleText) return;

    const renderRule = (side) => {
      const isCn = document.documentElement.lang.startsWith('zh');
      if (side === 'blue') {
        badge.textContent = isCn ? '蓝队胜出 · 厚池流动模型' : 'BLUE WINS · DEEP LIQUIDITY';
        badge.classList.remove('rule-red');
        badge.classList.add('rule-blue');
        ruleText.textContent = isCn
          ? '1% 买税 / 1% 卖税 · 60% 自动注入 LP + 40% 进 FogVault（合约 v1.2.2 链上强制执行）'
          : '1% Buy / 1% Sell · 60% Auto-LP (LP_BPS) + 40% FogVault (enforced on-chain by v1.2.2)';
      } else {
        badge.textContent = isCn ? '红队胜出 · 通缩燃烧模型' : 'RED WINS · DEFLATION BURN';
        badge.classList.remove('rule-blue');
        badge.classList.add('rule-red');
        ruleText.textContent = isCn
          ? '1% 买税 / 3% 卖税 · 60% 回购销毁 (DEFLATION) + 40% 进 FogVault（合约 v1.2.2 链上强制执行）'
          : '1% Buy / 3% Sell · 60% Buyback-Burn (DEFLATION) + 40% FogVault (enforced on-chain by v1.2.2)';
      }
    };

    redBtn.addEventListener('click', () => renderRule('red'));
    blueBtn.addEventListener('click', () => renderRule('blue'));
    document.getElementById('language')?.addEventListener('click', () => {
      setTimeout(() => renderRule(blueBtn.getAttribute('aria-pressed') === 'true' ? 'blue' : 'red'), 20);
    });
    renderRule(blueBtn.getAttribute('aria-pressed') === 'true' ? 'blue' : 'red');
  }

  function initPlanetUniverseMap() {
    const canvas = document.getElementById('planetMapCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const PLANETS = [
      {
        id: 'fog-r3',
        name: '$FOG · Round-3',
        type: 'red',
        live: true,
        tagEn: 'VERIFIED RECEIPTS · BSC 97 · RED WON (v1.2.0)',
        tagZh: '已验真回执 · BSC 97 · 红队胜出 (v1.2.0)',
        statusEn: 'VERIFIED RECEIPTS',
        statusZh: '回执已验真',
        x: 0.28, y: 0.42, r: 44, brightness: 0.98,
        voteEn: 'RED 85 vs BLUE 40 (68% Red · KMS Verified)',
        voteZh: '红队 85 vs 蓝队 40（红队 68% · KMS 链上验签）',
        tax: '1% Buy / 3% Sell',
        splitEn: '60% DEFLATION Burn · 40% FogVault',
        splitZh: '60% DEFLATION 回购销毁 · 40% FogVault',
        liquidity: '1.60 tBNB + 800M FOG',
        metricLabelEn: 'Reserved / Stealth Claimed',
        metricLabelZh: '预留锁仓 / 隐身已领',
        metricVal: '200M Docked · 10M Claimed',
        vaultBal: '—',
        address: '0x6c8039B88B8CA474F21d004b7Cd5520E03C17777',
        explorer: 'https://testnet.bscscan.com/token/0x6c8039B88B8CA474F21d004b7Cd5520E03C17777',
      },
      {
        id: 'fog-r1',
        name: '$FOG · Round-1',
        type: 'fog',
        live: true,
        tagEn: 'READING BSC TESTNET 97…',
        tagZh: '正在读取 BSC 测试网 97…',
        statusEn: 'READING BSC 97…',
        statusZh: '正在读取 BSC 97…',
        x: 0.52, y: 0.50, r: 38, brightness: 0.86,
        voteEn: '—',
        voteZh: '—',
        tax: '—',
        splitEn: '—',
        splitZh: '—',
        liquidity: '—',
        metricLabelEn: 'Protection Mode',
        metricLabelZh: '隐私防护状态',
        metricVal: '—',
        vaultBal: '—',
        address: '0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90',
        explorer: 'https://testnet.bscscan.com/address/0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90',
      },
      {
        id: 'fog-r2',
        name: '$FOG · Round-2',
        type: 'red',
        live: true,
        tagEn: 'VERIFIED RECEIPTS · BSC 97 · ROUND-2 (v1.1.5)',
        tagZh: '已验真回执 · BSC 97 · 第二轮 (v1.1.5)',
        statusEn: 'VERIFIED RECEIPTS',
        statusZh: '回执已验真',
        x: 0.72, y: 0.34, r: 34, brightness: 0.82,
        voteEn: 'RED 80 vs BLUE 55 (59% Red · KMS Verified)',
        voteZh: '红队 80 vs 蓝队 55（红队 59% · KMS 链上验签）',
        tax: '2% Buy / 2% Sell',
        splitEn: '100% FogVault · 200M TokenDock Reserve',
        splitZh: '100% FogVault 税收金库 · 2 亿 TokenDock 锁仓',
        liquidity: '1.60 tBNB + 800M FOG',
        metricLabelEn: 'Stealth Payouts Verified',
        metricLabelZh: '实网隐身发放',
        metricVal: '10M FOG + 0.02 tBNB',
        vaultBal: '0.0300 tBNB',
        address: '0x9A755681ec5CCCfF0C75BE7f9699892988AE7777',
        explorer: 'https://testnet.bscscan.com/token/0x9A755681ec5CCCfF0C75BE7f9699892988AE7777',
      },
      {
        id: 'blue-aero',
        name: '$AERO-FOG',
        type: 'blue',
        live: false,
        tagEn: 'SIMULATION · BLUE DEEP LP',
        tagZh: '演示星球 · 蓝队厚池流动型',
        statusEn: 'SIMULATION · BLUE LP',
        statusZh: '演示 · 蓝队厚池',
        x: 0.78, y: 0.68, r: 52, brightness: 0.94,
        voteEn: 'BLUE 64% vs RED 36% (Deep LP Mandate)',
        voteZh: '蓝队 64% vs 红队 36%（低税厚池胜出）',
        tax: '1% Buy / 1% Sell',
        splitEn: '60% LP_BPS Auto-Liquidity · 40% FogVault',
        splitZh: '60% LP_BPS 自动厚池 · 40% FogVault',
        liquidity: '4.80 tBNB Deep Pool',
        metricLabelEn: 'Auto-Compounded LP',
        metricLabelZh: '累计自动注入 LP',
        metricVal: '+1.42 tBNB LP Burned',
        vaultBal: '0.9460 tBNB',
        address: 'Simulated Blue-Winner Planet',
        explorer: '/judge',
      },
      {
        id: 'red-ember',
        name: '$EMBER-FOG',
        type: 'red',
        live: false,
        tagEn: 'SIMULATION · RED DEFLATION',
        tagZh: '演示星球 · 红队通缩燃烧型',
        statusEn: 'SIMULATION · RED BURN',
        statusZh: '演示 · 红队通缩',
        x: 0.22, y: 0.74, r: 40, brightness: 0.78,
        voteEn: 'RED 71% vs BLUE 29% (Deflation Mandate)',
        voteZh: '红队 71% vs 蓝队 29%（通缩燃烧胜出）',
        tax: '1% Buy / 3% Sell',
        splitEn: '60% DEFLATION Buyback-Burn · 40% FogVault',
        splitZh: '60% DEFLATION 回购销毁 · 40% FogVault',
        liquidity: '3.20 tBNB Pool',
        metricLabelEn: 'Cumulative Burned',
        metricLabelZh: '累计回购销毁量',
        metricVal: '18,420,000 EMBER (1.84%)',
        vaultBal: '0.6840 tBNB',
        address: 'Simulated Red-Winner Planet',
        explorer: '/judge',
      },
      {
        id: 'fog-nebula',
        name: '$NEBULA',
        type: 'fog',
        live: false,
        tagEn: 'SIMULATION · IN FOG',
        tagZh: '演示星球 · 秘密认购迷雾中',
        statusEn: 'SIMULATION · SEALED',
        statusZh: '演示 · 密文封存',
        x: 0.48, y: 0.20, r: 28, brightness: 0.65,
        voteEn: 'SEALED · 24 Uniform 0.1 tBNB Deposits',
        voteZh: '加密封印中 · 24 笔等额 0.1 tBNB 押金',
        tax: 'Revealed at KMS Settlement',
        splitEn: '60% Burn OR 60% LP + 40% FogVault',
        splitZh: '开雾揭晓 60% 销毁或 60% 厚池 + 40% 金库',
        liquidity: '2.40 tBNB Escrowed',
        metricLabelEn: 'MEV Snipers Blinded',
        metricLabelZh: '致盲 MEV 狙击',
        metricVal: '100% Zero Live Score Leak',
        vaultBal: 'Pending Launch',
        address: 'Simulated Fog Campaign',
        explorer: '#arena',
      },
    ];

    let selectedId = PLANETS[0].id;
    let hoveredId = null;
    const activeLauncherAddress = PLANETS.find((planet) => planet.id === 'fog-r1').address;

    function reflectActiveCampaign(campaign) {
      const active = PLANETS.find((planet) => planet.id === 'fog-r1');
      if (!campaign || campaign.launcherAddress?.toLowerCase() !== activeLauncherAddress.toLowerCase()) {
        active.tagEn = 'BSC TESTNET 97 · STATE UNAVAILABLE';
        active.tagZh = 'BSC 测试网 97 · 状态暂不可用';
        active.statusEn = 'BSC 97 · STATE UNKNOWN';
        active.statusZh = 'BSC 97 · 状态未知';
        active.voteEn = '—';
        active.voteZh = '—';
        active.tax = '—';
        active.splitEn = '—';
        active.splitZh = '—';
        active.liquidity = '—';
        active.metricVal = '—';
        active.vaultBal = '—';
        active.address = activeLauncherAddress;
        active.explorer = `https://testnet.bscscan.com/address/${activeLauncherAddress}`;
        if (selectedId === active.id) updateInspector();
        return;
      }

      const settled = campaign.phaseCode === 1 || campaign.phaseCode === 2;
      const winner = campaign.disclosedWinningFaction;
      const red = Number(campaign.disclosedRedScore);
      const blue = Number(campaign.disclosedBlueScore);
      active.tagEn = `LIVE BSC 97 · ${campaign.phase.toUpperCase()}`;
      active.tagZh = `BSC 97 实网 · ${campaign.phase}`;
      active.statusEn = `LIVE · ${campaign.phase.toUpperCase()}`;
      active.statusZh = `实网 · ${campaign.phase}`;
      active.voteEn = settled ? `RED ${red} vs BLUE ${blue} · KMS verified` : `SEALED · ${campaign.participantCount} encrypted bids`;
      active.voteZh = settled ? `红队 ${red} vs 蓝队 ${blue} · KMS 已验签` : `密文封存 · ${campaign.participantCount} 笔密文出价`;
      active.tax = settled
        ? (winner === 'BLUE' ? '1% Buy / 1% Sell' : '1% Buy / 3% Sell')
        : 'Locked until KMS settlement';
      active.splitEn = settled
        ? (winner === 'BLUE' ? '60% LP_BPS · 40% FogVault' : '60% DEFLATION · 40% FogVault')
        : 'Locked on-chain · Decided at KMS reveal';
      active.splitZh = settled
        ? (winner === 'BLUE' ? '60% LP_BPS · 40% FogVault' : '60% DEFLATION · 40% FogVault')
        : '已锁入合约 · KMS 开雾后决定';
      active.liquidity = '—';
      active.metricVal = '—';
      active.vaultBal = campaign.vaultBalanceLabel || '—';
      active.address = campaign.launchedToken || campaign.launcherAddress;
      active.explorer = campaign.launchedToken
        ? `https://testnet.bscscan.com/token/${campaign.launchedToken}`
        : `https://testnet.bscscan.com/address/${campaign.launcherAddress}`;
      if (selectedId === active.id) updateInspector();
    }

    window.addEventListener('foglaunch:chain-state', (event) => reflectActiveCampaign(event.detail));
    const bgStars = Array.from({ length: 140 }, (_, i) => ({
      x: ((i * 73.13) % 100) / 100,
      y: ((i * 39.71) % 100) / 100,
      s: 0.7 + (i % 3) * 0.55,
      a: 0.18 + (i % 5) * 0.11,
    }));

    function updateInspector() {
      const p = PLANETS.find((x) => x.id === selectedId) || PLANETS[0];
      const isCn = document.documentElement.lang.startsWith('zh');
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      set('pi-name', p.name);
      set('pi-tag', isCn ? p.tagZh : p.tagEn);
      set('pi-vote', isCn ? p.voteZh : p.voteEn);
      set('pi-tax', p.tax);
      set('pi-split', isCn ? p.splitZh : p.splitEn);
      set('pi-liq', p.liquidity);
      set('pi-metric-label', isCn ? p.metricLabelZh : p.metricLabelEn);
      set('pi-metric-val', p.metricVal);
      set('pi-vault', p.vaultBal);
      set('pi-addr', p.address);
      const tagEl = document.getElementById('pi-tag');
      if (tagEl) {
        tagEl.classList.remove('tag-red', 'tag-blue', 'tag-fog');
        tagEl.classList.add(p.type === 'red' ? 'tag-red' : p.type === 'blue' ? 'tag-blue' : 'tag-fog');
      }
      const linkEl = document.getElementById('pi-link');
      if (linkEl) {
        linkEl.setAttribute('href', p.explorer);
        if (p.explorer.startsWith('http')) {
          linkEl.setAttribute('target', '_blank');
          linkEl.setAttribute('rel', 'noopener noreferrer');
        } else {
          linkEl.removeAttribute('target');
          linkEl.removeAttribute('rel');
        }
      }
      document.querySelectorAll('.planet-pill[data-planet]').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-planet') === selectedId));
      });
    }

    const initialPlanet = PLANETS[0];
    const focusX = createOla(initialPlanet.x, 0.56);
    const focusY = createOla(initialPlanet.y, 0.56);
    const focusR = createOla(initialPlanet.r, 0.46);
    const shockwaves = [];

    function selectPlanet(nextId, emitShockwave = true) {
      selectedId = nextId;
      const p = PLANETS.find((x) => x.id === selectedId) || PLANETS[0];
      focusX.set(p.x, 0.54);
      focusY.set(p.y, 0.54);
      focusR.set(p.r, 0.44);
      if (emitShockwave && !REDUCED_MOTION) {
        const rgb = p.type === 'red' ? '250,129,119' : p.type === 'blue' ? '146,183,242' : '241,163,98';
        shockwaves.push({ x: p.x, y: p.y, r: p.r, maxR: p.r * 3.2, alpha: 0.85, rgb });
      }
      updateInspector();
      if (emitShockwave) waapiPulse(document.getElementById('planet-inspector'), 0.99);
    }

    document.querySelectorAll('.planet-pill[data-planet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectPlanet(btn.getAttribute('data-planet'), true);
      });
    });
    document.getElementById('language')?.addEventListener('click', () => setTimeout(updateInspector, 25));

    const hitTest = (e) => {
      const rect = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      const mx = ((pt.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
      const my = ((pt.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
      for (const p of PLANETS) {
        const px = p.x * canvas.width;
        const py = p.y * canvas.height;
        if (Math.hypot(mx - px, my - py) <= p.r + 18) return p.id;
      }
      return null;
    };
    canvas.addEventListener('pointermove', (e) => {
      hoveredId = hitTest(e);
      canvas.classList.toggle('is-pointer', Boolean(hoveredId));
    }, { passive: true });
    canvas.addEventListener('click', (e) => {
      const hit = hitTest(e);
      if (hit) selectPlanet(hit, true);
    });

    updateInspector();

    let t = 0;
    function frame() {
      const isCn = document.documentElement.lang.startsWith('zh');
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      if (!REDUCED_MOTION) t += 0.016;

      // Deep space radial background
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, w * 0.68);
      bg.addColorStop(0, '#181113');
      bg.addColorStop(1, '#0b0809');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Background starfield
      for (const s of bgStars) {
        const twinkle = 0.65 + 0.35 * Math.sin(t * 1.4 + s.x * 20);
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.s, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(243,203,202,${(s.a * twinkle).toFixed(3)})`;
        ctx.fill();
      }

      // Faint orbital coordinate arcs connecting planets
      ctx.strokeStyle = 'rgba(243,203,202,0.06)';
      ctx.lineWidth = 1;
      for (const rad of [130, 235, 340]) {
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.5, rad * 1.35, rad * 0.68, -0.14, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw each planet
      for (const p of PLANETS) {
        const px = p.x * w;
        const py = p.y * h + Math.sin(t + p.x * 8) * 3.5;
        const isSel = p.id === selectedId;
        const isHov = p.id === hoveredId;
        const rgb = p.type === 'red' ? '250,129,119' : p.type === 'blue' ? '146,183,242' : '243,203,202';
        const hex = p.type === 'red' ? COLORS.red : p.type === 'blue' ? COLORS.blue : COLORS.blush;

        // Luminosity halo (Brightness = Trading Activity)
        const pulse = 1 + Math.sin(t * 2.2 + p.y * 10) * 0.08;
        const haloR = p.r * (1.85 + p.brightness * 0.85) * pulse;
        const halo = ctx.createRadialGradient(px, py, p.r * 0.3, px, py, haloR);
        halo.addColorStop(0, `rgba(${rgb}, ${(0.34 * p.brightness).toFixed(3)})`);
        halo.addColorStop(0.55, `rgba(${rgb}, ${(0.11 * p.brightness).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(14,11,12,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Planet sphere body with directional 3D lighting
        const body = ctx.createRadialGradient(px - p.r * 0.32, py - p.r * 0.32, p.r * 0.12, px, py, p.r);
        if (p.type === 'fog') {
          body.addColorStop(0, 'rgba(255,244,242,0.72)');
          body.addColorStop(0.55, 'rgba(120,104,106,0.52)');
          body.addColorStop(1, 'rgba(20,16,18,0.92)');
        } else {
          body.addColorStop(0, '#fff4f2');
          body.addColorStop(0.35, hex);
          body.addColorStop(1, '#1a1113');
        }
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fillStyle = body;
        ctx.fill();

        // Tilted planetary ring for launched tokens / swirling fog ring for sealed ones
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.type === 'blue' ? 0.32 : -0.28);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.55, p.r * 0.42, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${p.type === 'fog' ? '0.45' : '0.62'})`;
        ctx.lineWidth = isSel ? 2.2 : 1.2;
        if (p.type === 'fog') ctx.setLineDash([5, 6]);
        ctx.stroke();
        ctx.restore();

        // Orbiting activity moonlet (Konva/Two.js orbital energy indicator)
        const orbSpeed = (0.7 + p.brightness * 1.6) * (p.type === 'blue' ? -1 : 1);
        const orbA = t * orbSpeed + p.x * 12;
        const ox = px + Math.cos(orbA) * (p.r * 1.48);
        const oy = py + Math.sin(orbA) * (p.r * 0.44);
        ctx.beginPath();
        ctx.arc(ox, oy, isSel ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? COLORS.amber : `rgba(${rgb}, 0.9)`;
        ctx.fill();

        // Active orbital target reticle when hovered
        if (isHov && !isSel) {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 0.7);
          ctx.strokeStyle = 'rgba(243,203,202,0.55)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, p.r + 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Planet label + live badge
        ctx.textAlign = 'center';
        ctx.font = '700 12px "Geist Mono", ui-monospace, monospace';
        ctx.fillStyle = isSel ? COLORS.amber : '#fff4f2';
        ctx.fillText(p.name, px, py + p.r + 30);
        ctx.font = '600 10px "Geist Mono", ui-monospace, monospace';
        ctx.fillStyle = p.live ? COLORS.mint : 'rgba(243,203,202,0.55)';
        ctx.fillText(isCn ? p.statusZh : p.statusEn, px, py + p.r + 45);
      }

      // Ola velocity-preserving Manim focus crosshair & inspector vector beam
      const fx = focusX.get() * w;
      const fy = focusY.get() * h + Math.sin(t + focusX.get() * 8) * 3.5;
      const fr = focusR.get() + 15;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(t * 0.65);
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, fr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const ca = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ca) * (fr + 3), Math.sin(ca) * (fr + 3));
        ctx.lineTo(Math.cos(ca) * (fr + 10), Math.sin(ca) * (fr + 10));
        ctx.stroke();
      }
      ctx.restore();

      // Subtle vector telemetry beam linking locked planet to right-edge inspector panel
      const beamGrad = ctx.createLinearGradient(fx + fr, fy, w - 8, fy);
      beamGrad.addColorStop(0, 'rgba(241, 163, 98, 0.55)');
      beamGrad.addColorStop(1, 'rgba(241, 163, 98, 0.08)');
      ctx.save();
      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(fx + fr + 6, fy);
      ctx.lineTo(w - 10, fy);
      ctx.stroke();
      ctx.restore();

      // Expanding Anime/Manim selection shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.14;
        sw.alpha *= 0.9;
        ctx.beginPath();
        ctx.arc(sw.x * w, sw.y * h, sw.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${sw.rgb}, ${sw.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        if (sw.alpha < 0.03) shockwaves.splice(i, 1);
      }

      // Legend bar (top-left)
      ctx.textAlign = 'left';
      ctx.font = '600 11px "Geist Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.red; ctx.fillText('● RED = 1%/3% BURN', 20, 26);
      ctx.fillStyle = COLORS.blue; ctx.fillText('● BLUE = 1%/1% DEEP LP', 175, 26);
      ctx.fillStyle = COLORS.blush; ctx.fillText('● FOG = SEALED BIDDING', 355, 26);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(243,203,202,0.52)';
      ctx.fillText('SAMPLE GEOMETRY · LIVE METRICS IN DATA PANEL', w - 20, 26);

    }
    runCanvasAnimation(canvas, frame);
  }

  // Boot all 3D modules cleanly
  initHeroCipherCore();
  initFactionGovernancePreview();
  initPrivacyTradeArena();
  initPlanetUniverseMap();
  initPipeline3D();
  initVaultCrystal3D();
  initPrivacyShield3D();
})();
