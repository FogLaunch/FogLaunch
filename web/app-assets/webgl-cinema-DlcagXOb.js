import{B as e,D as t,E as n,F as r,H as i,N as a,R as o,U as s,W as c,a as l,c as u,d,f,i as p,l as m,n as h,o as g,q as _,r as v,t as y,y as b}from"./three-webgl-Ci0GuUjE.js";function x(e){try{let t=e.getContext(),n=t.getExtension(`WEBGL_debug_renderer_info`),r=String(n?t.getParameter(n.UNMASKED_RENDERER_WEBGL)||``:t.getParameter(t.RENDERER)||``);return/swiftshader|llvmpipe|software|mesa offscreen|microsoft basic/i.test(r)}catch{return!1}}var S=new c,C=new Map;function w(t,{repeat:n=!1,srgb:r=!0}={}){let i=`${t}:${n}:${r}`;if(C.has(i))return C.get(i);let a=S.load(t);return r&&(a.colorSpace=e),a.wrapS=o,a.wrapT=n?o:d,a.anisotropy=4,C.set(i,a),a}function T(t,n,r,i={}){let a=new g({canvas:t,antialias:!0,alpha:!1,powerPreference:`high-performance`});a.toneMapping=4,a.toneMappingExposure=i.exposure??1.04,a.outputColorSpace=e;let o=x(a),s=null,c=null;return o||((s=new p(a)).addPass(new v(n,r)),c=new h(new _(Math.max(128,Math.round((t.clientWidth||640)*.5)),Math.max(128,Math.round((t.clientHeight||400)*.5))),i.bloomStrength??.46,i.bloomRadius??.45,i.bloomThreshold??.76),s.addPass(c),s.addPass(new y)),{renderer:a,composer:s,bloomPass:c,resize:()=>{let e=t.getBoundingClientRect(),n=Math.max(200,Math.round(e.width||t.width||640)),i=Math.max(160,Math.round(e.height||t.height||400)),l=o?.72:Math.min(window.devicePixelRatio||1,2);return a.setPixelRatio(l),a.setSize(n,i,!1),s&&c&&(s.setPixelRatio(l),s.setSize(n,i),c.resolution.set(Math.max(128,Math.round(n*.5)),Math.max(128,Math.round(i*.5)))),r.aspect=n/i,r.updateProjectionMatrix(),{w:n,h:i,dpr:l}},render(){s?s.render():a.render(n,r)},dispose(){c&&c.dispose(),s&&s.dispose(),a.dispose()}}}function E(r,i,a=`/assets/nebula-skybox-360.jpg`,o=.65){r.background=new f(262920);let c=new l(i);c.compileEquirectangularShader();let u=null,d=new s(90,64,32),p=new t({side:1,color:new f(o,o,o),depthWrite:!1}),m=new n(d,p);return r.add(m),S.load(a,t=>{t.colorSpace=e,t.mapping=303,p.map=t,p.needsUpdate=!0,u=c.fromEquirectangular(t),r.environment=u.texture}),{skyDome:m,dispose(){d.dispose(),p.dispose(),u&&u.dispose(),c.dispose()}}}var D=`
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
`;function O({count:e=2400,minR:t=8,maxR:n=52,size:a=28}={}){let o=new m,s=new Float32Array(e*3),c=new Float32Array(e*3),l=new Float32Array(e),d=new Float32Array(e),p=[new f(0xfff4e6),new f(0xffb878),new f(0xff7260),new f(8177919),new f(0xd2e8ff)];for(let r=0;r<e;r++){let e=t+Math.random()**.7*(n-t),i=Math.random()*Math.PI*2,a=Math.acos(2*Math.random()-1);s[r*3]=e*Math.sin(a)*Math.cos(i),s[r*3+1]=e*Math.sin(a)*Math.sin(i)*.72,s[r*3+2]=e*Math.cos(a);let o=p[r%p.length];c[r*3]=o.r,c[r*3+1]=o.g,c[r*3+2]=o.b,l[r]=.35+Math.random()**2.2*1.9,d[r]=Math.random()*Math.PI*2}o.setAttribute(`position`,new u(s,3)),o.setAttribute(`aColor`,new u(c,3)),o.setAttribute(`aScale`,new u(l,1)),o.setAttribute(`aPhase`,new u(d,1));let h={uTime:{value:0},uSize:{value:a}},g=new i({uniforms:h,transparent:!0,depthWrite:!1,blending:2,vertexShader:`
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
    `});return{points:new r(o,g),uniforms:h,dispose(){o.dispose(),g.dispose()}}}function k({count:e=4,spread:t=18,scale:r=9}={}){let o=Math.min(e,4),s=new b,c={uTime:{value:0}},l=new a(1,1),u=[];for(let e=0;e<o;e++){let a=e%2==0,d=new i({uniforms:{uTime:c.uTime,uSeed:{value:e*13.73},uColorA:{value:new f(a?0xc83224:1466060)},uColorB:{value:new f(a?0xd97d38:3513568)},uOpacity:{value:.055+e%3*.015}},transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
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
        ${D}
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
      `});u.push(d);let p=new n(l,d),m=e/o*Math.PI*2+e%3*.35,h=t*(.45+e%4*.22);p.position.set(Math.cos(m)*h,(e%5-2)*(t*.16),Math.sin(m)*h-4);let g=r*(.85+e%3*.38);p.scale.set(g*1.3,g,1),p.rotation.z=e*.7,s.add(p)}return{group:s,uniforms:c,faceCamera(e){for(let t of s.children)t.quaternion.copy(e.quaternion)},dispose(){l.dispose(),u.forEach(e=>e.dispose())}}}export{k as a,T as i,E as n,w as o,O as r,D as t};