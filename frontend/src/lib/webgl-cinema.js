import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

function isSoftwareWebGL(renderer) {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const info = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen|microsoft basic/i.test(info);
  } catch {
    return false;
  }
}

const texLoader = new THREE.TextureLoader();
const textureCache = new Map();

export function loadCachedTexture(url, { repeat = false, srgb = true } = {}) {
  const key = `${url}:${repeat}:${srgb}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const tex = texLoader.load(url);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

export function createCinemaPipeline(canvas, scene, camera, opts = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const softwareGpu = isSoftwareWebGL(renderer);
  let composer = null;
  let bloomPass = null;

  if (!softwareGpu) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(128, Math.round((canvas.clientWidth || 640) * 0.5)), Math.max(128, Math.round((canvas.clientHeight || 400) * 0.5))),
      opts.bloomStrength ?? 0.46,
      opts.bloomRadius ?? 0.45,
      opts.bloomThreshold ?? 0.76
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  }

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect.width || canvas.width || 640));
    const h = Math.max(160, Math.round(rect.height || canvas.height || 400));
    const dpr = softwareGpu ? 0.72 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    // CRITICAL: updateStyle = false keeps inline styles === 0 under strict CSP
    renderer.setSize(w, h, false);
    if (composer && bloomPass) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(128, Math.round(w * 0.5)), Math.max(128, Math.round(h * 0.5)));
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    return { w, h, dpr };
  };

  return {
    renderer,
    composer,
    bloomPass,
    resize,
    render() {
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    dispose() {
      if (bloomPass) bloomPass.dispose();
      if (composer) composer.dispose();
      renderer.dispose();
    },
  };
}

export function attachNebulaSkybox(scene, renderer, url = '/assets/nebula-skybox-360.jpg', intensity = 0.65) {
  scene.background = new THREE.Color(0x040308);
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  let envRT = null;
  const skyGeo = new THREE.SphereGeometry(90, 64, 32);
  const skyMat = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    color: new THREE.Color(intensity, intensity, intensity),
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  texLoader.load(url, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    skyMat.map = tex;
    skyMat.needsUpdate = true;
    envRT = pmrem.fromEquirectangular(tex);
    scene.environment = envRT.texture;
  });

  return {
    skyDome,
    dispose() {
      skyGeo.dispose();
      skyMat.dispose();
      if (envRT) envRT.dispose();
      pmrem.dispose();
    },
  };
}

export const GLSL_NOISE_CHUNK = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0,0,0));
    float n100 = hash31(i + vec3(1,0,0));
    float n010 = hash31(i + vec3(0,1,0));
    float n110 = hash31(i + vec3(1,1,0));
    float n001 = hash31(i + vec3(0,0,1));
    float n101 = hash31(i + vec3(1,0,1));
    float n011 = hash31(i + vec3(0,1,1));
    float n111 = hash31(i + vec3(1,1,1));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }
  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.04 + vec3(1.7, 9.2, 4.3);
      a *= 0.5;
    }
    return v;
  }
`;

export function createBokehStarfield({ count = 2400, minR = 8, maxR = 52, size = 28.0 } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  const palette = [
    new THREE.Color(0xfff4e6),
    new THREE.Color(0xffb878),
    new THREE.Color(0xff7260),
    new THREE.Color(0x7cc8ff),
    new THREE.Color(0xd2e8ff),
  ];

  for (let i = 0; i < count; i++) {
    const r = minR + Math.pow(Math.random(), 0.7) * (maxR - minR);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.72;
    pos[i * 3 + 2] = r * Math.cos(phi);

    const c = palette[i % palette.length];
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    scales[i] = 0.35 + Math.pow(Math.random(), 2.2) * 1.9;
    phases[i] = Math.random() * Math.PI * 2;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const uniforms = {
    uTime: { value: 0 },
    uSize: { value: size },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      uniform float uSize;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = 0.68 + 0.32 * sin(uTime * 1.9 + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(uSize * aScale * (18.0 / max(2.0, -mvPos.z)), 1.5, 42.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 36.0);
        float halo = exp(-d * d * 7.5) * 0.45;
        float alpha = (core + halo) * vTwinkle;
        gl_FragColor = vec4(vColor * (0.95 + core * 0.55), alpha * 0.85);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  return {
    points,
    uniforms,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function createVolumetricNebulaClouds({ count = 4, spread = 18, scale = 9 } = {}) {
  const actualCount = Math.min(count, 4);
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 } };
  const geo = new THREE.PlaneGeometry(1, 1);
  const mats = [];

  for (let i = 0; i < actualCount; i++) {
    const isRed = i % 2 === 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uSeed: { value: i * 13.73 },
        uColorA: { value: new THREE.Color(isRed ? 0xc83224 : 0x165ecc) },
        uColorB: { value: new THREE.Color(isRed ? 0xd97d38 : 0x359ce0) },
        uOpacity: { value: 0.055 + (i % 3) * 0.015 },
      },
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
        uniform float uSeed;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        ${GLSL_NOISE_CHUNK}
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float falloff = pow(1.0 - smoothstep(0.08, 1.0, r), 1.85);
          vec3 q = vec3(p * 2.2 + vec2(uSeed * 0.1, -uSeed * 0.07), uTime * 0.09 + uSeed);
          float n1 = noise3(q) * 0.65 + noise3(q * 2.1 + 3.1) * 0.35;
          float wisps = smoothstep(0.26, 0.85, n1) * falloff;
          vec3 col = mix(uColorA, uColorB, n1);
          gl_FragColor = vec4(col * 0.78, wisps * uOpacity);
        }
      `,
    });
    mats.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    const angle = (i / actualCount) * Math.PI * 2 + (i % 3) * 0.35;
    const dist = spread * (0.45 + (i % 4) * 0.22);
    mesh.position.set(
      Math.cos(angle) * dist,
      ((i % 5) - 2) * (spread * 0.16),
      Math.sin(angle) * dist - 4
    );
    const s = scale * (0.85 + (i % 3) * 0.38);
    mesh.scale.set(s * 1.3, s, 1);
    mesh.rotation.z = i * 0.7;
    group.add(mesh);
  }

  return {
    group,
    uniforms,
    faceCamera(camera) {
      for (const child of group.children) {
        child.quaternion.copy(camera.quaternion);
      }
    },
    dispose() {
      geo.dispose();
      mats.forEach((m) => m.dispose());
    },
  };
}
