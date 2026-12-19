import{B as e,D as t,F as n,I as r,L as i,N as a,T as o,a as s,b as c,c as l,d as u,f as d,g as f,i as p,j as m,l as h,n as g,o as _,r as v,t as y,x as b}from"./three-webgl-CbCzgJfM.js";var x=new i,S=new Map;function C(e,{repeat:t=!1,srgb:n=!0}={}){let r=`${e}:${t}:${n}`;if(S.has(r))return S.get(r);let i=x.load(e);return n&&(i.colorSpace=a),i.wrapS=m,i.wrapT=t?m:u,i.anisotropy=4,S.set(r,i),i}function w(t,n,r,i={}){let o=new _({canvas:t,antialias:!0,alpha:!1,powerPreference:`high-performance`});o.toneMapping=4,o.toneMappingExposure=i.exposure??1.02,o.outputColorSpace=a;let s=new p(o),c=new v(n,r);s.addPass(c);let l=new g(new e(Math.max(128,Math.round((t.clientWidth||640)*.5)),Math.max(128,Math.round((t.clientHeight||400)*.5))),i.bloomStrength??.46,i.bloomRadius??.45,i.bloomThreshold??.76);s.addPass(l);let u=new y;return s.addPass(u),{renderer:o,composer:s,bloomPass:l,resize:()=>{let e=t.getBoundingClientRect(),n=Math.max(200,Math.round(e.width||t.width||640)),i=Math.max(160,Math.round(e.height||t.height||400)),a=Math.min(window.devicePixelRatio||1,2);return o.setPixelRatio(a),o.setSize(n,i,!1),s.setPixelRatio(1),s.setSize(n,i),l.resolution.set(Math.max(128,Math.round(n*.5)),Math.max(128,Math.round(i*.5))),r.aspect=n/i,r.updateProjectionMatrix(),{w:n,h:i,dpr:a}},render(){s.render()},dispose(){l.dispose(),s.dispose(),o.dispose()}}}function T(e,t,n=`/assets/nebula-skybox-360.jpg`,i=.65){e.background=new d(262920);let o=new s(t);o.compileEquirectangularShader();let l=null,u=new r(90,64,32),f=new b({side:1,color:new d(i,i,i),depthWrite:!1}),p=new c(u,f);return e.add(p),x.load(n,t=>{t.colorSpace=a,t.mapping=303,f.map=t,f.needsUpdate=!0,l=o.fromEquirectangular(t),e.environment=l.texture}),{skyDome:p,dispose(){u.dispose(),f.dispose(),l&&l.dispose(),o.dispose()}}}var E=`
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
`;function D({count:e=2400,minR:r=8,maxR:i=52,size:a=28}={}){let o=new h,s=new Float32Array(e*3),c=new Float32Array(e*3),u=new Float32Array(e),f=new Float32Array(e),p=[new d(0xfff4e6),new d(0xffb878),new d(0xff7260),new d(8177919),new d(0xd2e8ff)];for(let t=0;t<e;t++){let e=r+Math.random()**.7*(i-r),n=Math.random()*Math.PI*2,a=Math.acos(2*Math.random()-1);s[t*3]=e*Math.sin(a)*Math.cos(n),s[t*3+1]=e*Math.sin(a)*Math.sin(n)*.72,s[t*3+2]=e*Math.cos(a);let o=p[t%p.length];c[t*3]=o.r,c[t*3+1]=o.g,c[t*3+2]=o.b,u[t]=.35+Math.random()**2.2*1.9,f[t]=Math.random()*Math.PI*2}o.setAttribute(`position`,new l(s,3)),o.setAttribute(`aColor`,new l(c,3)),o.setAttribute(`aScale`,new l(u,1)),o.setAttribute(`aPhase`,new l(f,1));let m={uTime:{value:0},uSize:{value:a}},g=new n({uniforms:m,transparent:!0,depthWrite:!1,blending:2,vertexShader:`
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
    `,fragmentShader:`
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
    `});return{points:new t(o,g),uniforms:m,dispose(){o.dispose(),g.dispose()}}}function O({count:e=6,spread:t=18,scale:r=9}={}){let i=Math.min(e,6),a=new f,s={uTime:{value:0}},l=new o(1,1),u=[];for(let e=0;e<i;e++){let o=e%2==0,f=new n({uniforms:{uTime:s.uTime,uSeed:{value:e*13.73},uColorA:{value:new d(o?0xc83224:1466060)},uColorB:{value:new d(o?0xd97d38:3513568)},uOpacity:{value:.055+e%3*.015}},transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,fragmentShader:`
        varying vec2 vUv;
        uniform float uTime;
        uniform float uSeed;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        ${E}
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
      `});u.push(f);let p=new c(l,f),m=e/i*Math.PI*2+e%3*.35,h=t*(.45+e%4*.22);p.position.set(Math.cos(m)*h,(e%5-2)*(t*.16),Math.sin(m)*h-4);let g=r*(.85+e%3*.38);p.scale.set(g*1.3,g,1),p.rotation.z=e*.7,a.add(p)}return{group:a,uniforms:s,faceCamera(e){for(let t of a.children)t.quaternion.copy(e.quaternion)},dispose(){l.dispose(),u.forEach(e=>e.dispose())}}}export{O as a,w as i,T as n,C as o,D as r,E as t};