import{A as e,C as t,I as n,L as r,T as i,j as a,k as o,l as s,v as c,x as l,z as u}from"./SiteFooter-CZnvFuDa.js";import{t as d}from"./vue-motion-BolJKeAV.js";import{D as f,E as p,F as m,I as h,M as g,P as _,S as v,V as y,b,c as ee,f as x,g as S,k as C,l as w,m as T,p as E,s as D,u as O,w as k,x as A,y as te,z as ne}from"./three-webgl-CbCzgJfM.js";import{a as re,i as ie,n as ae,o as oe,r as se,t as j}from"./webgl-cinema-BZFYc5VJ.js";var M={class:`webgl-hud-top`},N=[`aria-label`],P={class:`vr-control-bar`},F=[`aria-pressed`],I=[`aria-pressed`],L=[`aria-pressed`],R=[`aria-pressed`],z={__name:`ThreeSubStage`,props:{mode:{type:String,default:`shields`}},setup(z){let B=z,V=n(null),H=n(null),U=n(0),W={pulse:0};function G(){s()||d(W,{pulse:[0,1.35,0],duration:1350,ease:`outExpo`})}function K(){let e=H.value;e&&(document.fullscreenElement?document.exitFullscreen?.():e.requestFullscreen?.())}let q=()=>{};return o(()=>{let e=V.value;if(!e)return;let t=s(),n=new _,r=new k(44,2.4,.1,160);r.position.set(0,1.2,6.2);let i;try{i=ie(e,n,r,{bloomStrength:.46,bloomRadius:.44,bloomThreshold:.72,exposure:1.02})}catch{return}let a=ae(n,i.renderer,`/assets/nebula-skybox-360.jpg`,.62),o=re({count:8,spread:12,scale:7.5});n.add(o.group);let c=se({count:1600,minR:7,maxR:44,size:18});n.add(c.points),n.add(new D(2629168,.85));let l=new p(0xff9c4a,14,28);l.position.set(4.2,3.4,4),n.add(l);let u=new p(5028095,12,28);u.position.set(-4.5,-2,3.6),n.add(u);let d=new S;n.add(d);let M=()=>{};if(B.mode===`vault`){let e=oe(`/assets/planet-red-volcanic.jpg`,{repeat:!0,srgb:!0}),t=new v({color:1445909,map:e,bumpMap:e,bumpScale:.06,emissiveMap:e,emissive:new x(0xff9438),emissiveIntensity:.72,metalness:.72,roughness:.14,clearcoat:1,clearcoatRoughness:.06}),n=new S,r=new b(new T(.18,.78,2.35,6,1),t);r.position.y=.52,n.add(r);let a=new b(new T(.78,.08,1.45,6,1),t);a.position.y=-1.36,n.add(a);let o=[];for(let e=0;e<6;e++){let r=e/6*Math.PI*2,i=new b(new E(.24,.92,5),t);i.position.set(Math.cos(r)*1.55,e%2==0?.35:-.35,Math.sin(r)*1.55),i.rotation.z=e%2==0?.35:-.35,n.add(i),o.push({mesh:i,angle:r,baseY:i.position.y})}d.add(n);let s={uTime:{value:0},uPulse:{value:0}},c=new b(new g(.95,2.85,128,8),new m({uniforms:s,transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,fragmentShader:`
          varying vec3 vPos;
          uniform float uTime;
          uniform float uPulse;
          ${j}
          void main() {
            float r = length(vPos.xy);
            float u = clamp((r - 0.95) / 1.9, 0.0, 1.0);
            float ang = atan(vPos.y, vPos.x) + (1.0 - u) * 5.0 - uTime * 1.4;
            float f = fbm3(vec3(cos(ang) * r, sin(ang) * r, uTime * 0.4));
            float fade = smoothstep(0.0, 0.2, u) * (1.0 - smoothstep(0.55, 1.0, u));
            vec3 col = mix(vec3(1.15, 0.58, 0.18), vec3(0.22, 0.68, 1.18), smoothstep(0.45, 0.95, u) + uPulse * 0.4);
            gl_FragColor = vec4(col * (0.82 + uPulse * 0.65), fade * (0.24 + f * 0.58));
          }
        `}));c.rotation.x=-Math.PI/2,c.position.y=-1.65,d.add(c);let l=1600,u=new Float32Array(l*3),p=new Float32Array(l),h=new Float32Array(l),_=new Float32Array(l);for(let e=0;e<l;e++)p[e]=.65+Math.random()*2.4,h[e]=Math.random()*Math.PI*2,_[e]=-1.7+Math.random()*3.6,u[e*3]=Math.cos(h[e])*p[e],u[e*3+1]=_[e],u[e*3+2]=Math.sin(h[e])*p[e];let y=new w;y.setAttribute(`position`,new ee(u,3));let C=new m({uniforms:{uPulse:{value:0}},transparent:!0,depthWrite:!1,blending:2,vertexShader:`
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(20.0 / max(1.5, -mv.z), 2.0, 18.0);
          gl_Position = projectionMatrix * mv;
        }
      `,fragmentShader:`
        uniform float uPulse;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float g = exp(-d * d * 22.0);
          vec3 col = mix(vec3(1.2, 0.78, 0.28), vec3(0.35, 1.25, 1.45), uPulse * 0.65);
          gl_FragColor = vec4(col, g * 0.55);
        }
      `}),D=new f(y,C);d.add(D);let O=new A({color:6484735,transparent:!0,opacity:.25,blending:2,depthWrite:!1}),k=new b(new T(.04,.16,9,16,1,!0),O);k.position.set(0,4.2,0),d.add(k),M=e=>{n.rotation.y=e*.28,n.position.y=Math.sin(e*1.1)*.1;for(let t of o){let n=t.angle+e*.45;t.mesh.position.x=Math.cos(n)*(1.55+W.pulse*.35),t.mesh.position.z=Math.sin(n)*(1.55+W.pulse*.35),t.mesh.position.y=t.baseY+Math.sin(e*1.8+t.angle)*.16}s.uTime.value=e,s.uPulse.value=W.pulse,C.uniforms.uPulse.value=W.pulse,O.opacity=.22+W.pulse*.72,k.scale.set(1+W.pulse*2.2,1,1+W.pulse*2.2),t.emissiveIntensity=.72+W.pulse*.95,i.bloomPass.strength=.46+W.pulse*.65;let r=y.getAttribute(`position`),a=r.array;for(let e=0;e<l;e++){_[e]+=.016+W.pulse*.045,h[e]+=.018+(2.5-Math.min(2.2,p[e]))*.008,_[e]>2.2&&(_[e]=-1.7);let t=.55+(1-(_[e]+1.7)/3.9)*.65;a[e*3]=Math.cos(h[e])*p[e]*t,a[e*3+1]=_[e],a[e*3+2]=Math.sin(h[e])*p[e]*t}r.needsUpdate=!0}}else{let e={uTime:{value:0}},t=new b(new h(.64,64,64),new m({uniforms:e,vertexShader:`
          varying vec3 vPos;
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vPos = position;
            vNormal = normalize(mat3(modelMatrix) * normal);
            vView = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,fragmentShader:`
          varying vec3 vPos;
          varying vec3 vNormal;
          varying vec3 vView;
          uniform float uTime;
          ${j}
          void main() {
            float n = fbm3(vPos * 4.0 + vec3(uTime * 0.45, -uTime * 0.35, 0.0));
            float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.0);
            vec3 col = mix(vec3(0.95, 0.38, 0.12), vec3(1.55, 1.12, 0.58), n + fres * 0.5);
            gl_FragColor = vec4(col, 1.0);
          }
        `}));d.add(t);let n=[{id:1,r:1.15,col:new y(1.05,.28,.2),speed:1.4},{id:2,r:1.68,col:new y(.24,.64,1.2),speed:-1.1},{id:3,r:2.25,col:new y(1.05,.64,.24),speed:.85}],r=[];for(let e of n){let t=new m({uniforms:{uTime:{value:0},uColor:{value:e.col},uBoost:{value:1},uSpeed:{value:e.speed}},transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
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
        `,fragmentShader:`
          varying vec3 vNormal;
          varying vec3 vView;
          varying vec3 vPos;
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uBoost;
          uniform float uSpeed;
          ${j}
          void main() {
            float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.6);
            float wave = 0.5 + 0.5 * sin(vPos.y * 12.0 - uTime * 2.8 * uSpeed);
            float lat = smoothstep(0.92, 1.0, abs(sin(vPos.y * 10.0)));
            float lon = smoothstep(0.94, 1.0, abs(sin(atan(vPos.z, vPos.x) * 9.0 + uTime * 0.4 * uSpeed)));
            float noise = fbm3(vPos * 2.2 + vec3(uTime * 0.25, 0.0, -uTime * 0.2));
            float energy = fres * (0.48 + wave * 0.28 + noise * 0.24) + (lat + lon) * fres * 0.36;
            gl_FragColor = vec4(uColor * uBoost, clamp(energy * 0.44 * uBoost, 0.0, 0.72));
          }
        `}),n=new b(new h(e.r,64,64),t);d.add(n),r.push({id:e.id,mat:t,dome:n})}let i=[],a=[new y(-3.3,.85,1.1),new y(-1.8,-1.35,2.1),new y(.4,1.75,1.8),new y(2.2,-1.1,1.5),new y(3.4,.7,-.8)];for(let e=0;e<a.length;e++){let t=new b(new h(.14,32,32),new v({color:1709088,emissive:new x(e===4?3725567:0xf5a65b),emissiveIntensity:1.35,roughness:.15,metalness:.7,clearcoat:1}));if(t.position.copy(a[e]),d.add(t),i.push(t),e<a.length-1){let t=a[e].clone().add(a[e+1]).multiplyScalar(.5);t.normalize().multiplyScalar(3.15);let n=new C(a[e],t,a[e+1]),r=new b(new ne(n,36,.022,8,!1),new A({color:7522559,transparent:!0,opacity:.55,blending:2,depthWrite:!1}));d.add(r)}}let o=new O(a),s=new b(new h(.11,20,20),new A({color:0xffffff}));d.add(s),M=t=>{e.uTime.value=t;for(let e of r){e.mat.uniforms.uTime.value=t;let n=U.value===0?1:U.value===e.id?1.55:.35;e.mat.uniforms.uBoost.value=te.lerp(e.mat.uniforms.uBoost.value,n,.1),e.dome.rotation.y=t*.15*(e.id%2==0?-1:1)}let n=o.getPointAt(t*.22%1);s.position.copy(n),d.rotation.y=t*.12}}let N=!1,P=0,F=0,I=0,L=.2,R=e=>{N=!0,P=e.clientX,F=e.clientY},z=e=>{N&&(I-=(e.clientX-P)*.008,L=Math.max(-.85,Math.min(.95,L+(e.clientY-F)*.006)),P=e.clientX,F=e.clientY,t&&X())},H=()=>{N=!1};e.addEventListener(`pointerdown`,R),window.addEventListener(`pointermove`,z,{passive:!0}),window.addEventListener(`pointerup`,H,{passive:!0});let G=!1,K=0,J=0,ce=()=>{t||(J+=.016,N||(I+=.002)),M(J),c.uniforms.uTime.value=J,o.uniforms.uTime.value=J,a.skyDome.rotation.y=J*.01;let e=B.mode===`vault`?6.4:6.8;r.position.set(Math.sin(I)*Math.cos(L)*e,Math.sin(L)*e,Math.cos(I)*Math.cos(L)*e),r.lookAt(0,0,0),o.faceCamera(r),i.render()},Y=()=>{K&&=(window.cancelAnimationFrame(K),0)},X=()=>{!G||document.hidden||K||(K=window.requestAnimationFrame(()=>{K=0,G&&!document.hidden&&(ce(),t||X())}))},Z=new IntersectionObserver(([e])=>{(G=!!e?.isIntersecting)?X():Y()},{threshold:.01});Z.observe(e);let Q=new ResizeObserver(()=>{i.resize(),X()});Q.observe(e);let $=()=>{document.hidden?Y():G&&X()};document.addEventListener(`visibilitychange`,$),i.resize(),q=()=>{Y(),e.removeEventListener(`pointerdown`,R),window.removeEventListener(`pointermove`,z),window.removeEventListener(`pointerup`,H),Z.disconnect(),Q.disconnect(),document.removeEventListener(`visibilitychange`,$),c.dispose(),o.dispose(),a.dispose(),i.dispose()}}),e(()=>q()),(e,n)=>(a(),i(`div`,{class:`webgl-box sub-webgl-box`,ref_key:`stageBox`,ref:H},[t(`div`,M,[t(`span`,null,u(z.mode===`vault`?`WEBGL PBR · FOGVAULT OBSIDIAN SANCTUARY v1.2.2`:`WEBGL VOLUMETRIC · 4-LAYER HOLOGRAPHIC PRIVACY SHIELDS`),1),t(`span`,null,u(r(c)(`DRAG 360° VR · REAL-TIME BLOOM`,`拖拽 360° VR 环视 · 实时体积光影`)),1)]),t(`canvas`,{ref_key:`canvasEl`,ref:V,class:`sub-webgl-canvas`,width:`1160`,height:`460`,"aria-label":z.mode===`vault`?`Interactive Three.js WebGL 3D volumetric obsidian crystal FogVault with swirling golden tax stream`:`Interactive Three.js WebGL 3D volumetric holographic 4-layer privacy shield domes and Nym 5-hop photon beams`},null,8,N),t(`div`,P,[z.mode===`vault`?(a(),i(`button`,{key:0,type:`button`,class:`mini-btn reveal-glow-btn`,onClick:G},u(r(c)(`⚡ Fire ERC-5564 Stealth Beam`,`⚡ 激发 ERC-5564 隐身领奖光束`)),1)):(a(),i(l,{key:1},[t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(U.value===0),onClick:n[0]||=e=>U.value=0},u(r(c)(`All 4 Shields`,`四层全景`)),9,F),t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(U.value===1),onClick:n[1]||=e=>U.value=1},u(r(c)(`01 Cover`,`01 等额押金`)),9,I),t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(U.value===2),onClick:n[2]||=e=>U.value=2},u(r(c)(`02 Zama FHE`,`02 Zama 密文`)),9,L),t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(U.value===3),onClick:n[3]||=e=>U.value=3},u(r(c)(`03 Nym 5-Hop`,`03 Nym 5 跳`)),9,R)],64)),t(`button`,{type:`button`,class:`mini-btn`,onClick:K},u(r(c)(`⛶ Fullscreen VR`,`⛶ 全屏 VR 检视`)),1)])],512))}};export{z as t};