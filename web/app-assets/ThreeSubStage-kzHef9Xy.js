import{A as e,C as t,I as n,L as r,T as i,j as a,k as o,l as s,v as c,x as l,z as u}from"./SiteFooter-C0S9bf6r.js";import{t as d}from"./vue-motion-BolJKeAV.js";import{A as f,C as p,D as m,E as h,F as ee,H as g,J as _,K as v,M as y,O as b,P as x,S,T as C,U as w,V as T,b as E,c as te,f as D,g as O,l as ne,m as k,p as re,s as A,u as ie,y as j,z as ae}from"./three-webgl-Ci0GuUjE.js";import{a as oe,i as se,n as ce,o as le,r as ue,t as de}from"./webgl-cinema-DlcagXOb.js";var M={class:`webgl-hud-top`},N=[`aria-label`],P={class:`vr-control-bar`},F=[`aria-pressed`],I=[`aria-pressed`],L=[`aria-pressed`],R=[`aria-pressed`],z={__name:`ThreeSubStage`,props:{mode:{type:String,default:`shields`}},setup(z){let B=z,V=n(null),H=n(null),U=n(0),W={pulse:0};function G(){s()||d(W,{pulse:[0,1.35,0],duration:1350,ease:`outExpo`})}function K(){let e=H.value;e&&(document.fullscreenElement?document.exitFullscreen?.():e.requestFullscreen?.())}let q=()=>{};return o(()=>{let e=V.value;if(!e)return;let t=s(),n=new T,r=new y(44,2.4,.1,160);r.position.set(0,1.2,6.2);let i;try{i=se(e,n,r,{bloomStrength:.46,bloomRadius:.44,bloomThreshold:.72,exposure:1.02})}catch{return}let a=ce(n,i.renderer,`/assets/nebula-skybox-360.jpg`,.18),o=oe({count:3,spread:13,scale:7.2});n.add(o.group);let c=ue({count:1400,minR:7,maxR:44,size:15});n.add(c.points),n.add(new A(1446944,.55));let l=new x(0xffaa5c,22,32);l.position.set(4.2,3.4,4),n.add(l);let u=new x(5028095,18,32);u.position.set(-4.5,-2,3.6),n.add(u);let d=new j;n.add(d);let M=()=>{};if(B.mode===`vault`){let e=le(`/assets/planet-red-volcanic.jpg`,{repeat:!0,srgb:!0}),t=new b({color:1445909,map:e,bumpMap:e,bumpScale:.06,emissiveMap:e,emissive:new D(0xff9438),emissiveIntensity:.72,metalness:.72,roughness:.14,clearcoat:1,clearcoatRoughness:.06}),n=new j,r=new k(.14,.82,2.35,6,1),a=new h(r,t);a.position.y=.52,a.add(new p(new O(r),new S({color:0xffd28e,transparent:!0,opacity:.72}))),n.add(a);let o=new k(.82,.06,1.45,6,1),s=new h(o,t);s.position.y=-1.36,s.add(new p(new O(o),new S({color:0xffb362,transparent:!0,opacity:.55}))),n.add(s);let c=[];for(let e=0;e<6;e++){let r=e/6*Math.PI*2,i=new h(new re(.24,.92,5),t);i.position.set(Math.cos(r)*1.55,e%2==0?.35:-.35,Math.sin(r)*1.55),i.rotation.z=e%2==0?.35:-.35,n.add(i),c.push({mesh:i,angle:r,baseY:i.position.y})}d.add(n);let l={uTime:{value:0},uPulse:{value:0}},u=new h(new ae(.95,2.85,128,8),new g({uniforms:l,transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,fragmentShader:`
          varying vec3 vPos;
          uniform float uTime;
          uniform float uPulse;
          ${de}
          void main() {
            float r = length(vPos.xy);
            float u = clamp((r - 0.95) / 1.9, 0.0, 1.0);
            float ang = atan(vPos.y, vPos.x) + (1.0 - u) * 5.0 - uTime * 1.4;
            float f = fbm3(vec3(cos(ang) * r, sin(ang) * r, uTime * 0.4));
            float fade = smoothstep(0.0, 0.2, u) * (1.0 - smoothstep(0.55, 1.0, u));
            vec3 col = mix(vec3(1.15, 0.58, 0.18), vec3(0.22, 0.68, 1.18), smoothstep(0.45, 0.95, u) + uPulse * 0.4);
            gl_FragColor = vec4(col * (0.82 + uPulse * 0.65), fade * (0.24 + f * 0.58));
          }
        `}));u.rotation.x=-Math.PI/2,u.position.y=-1.65,d.add(u);let f=1600,_=new Float32Array(f*3),v=new Float32Array(f),y=new Float32Array(f),x=new Float32Array(f);for(let e=0;e<f;e++)v[e]=.65+Math.random()*2.4,y[e]=Math.random()*Math.PI*2,x[e]=-1.7+Math.random()*3.6,_[e*3]=Math.cos(y[e])*v[e],_[e*3+1]=x[e],_[e*3+2]=Math.sin(y[e])*v[e];let C=new ne;C.setAttribute(`position`,new te(_,3));let w=new g({uniforms:{uPulse:{value:0}},transparent:!0,depthWrite:!1,blending:2,vertexShader:`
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
      `}),T=new ee(C,w);d.add(T);let E=new m({color:6484735,transparent:!0,opacity:.25,blending:2,depthWrite:!1}),A=new h(new k(.04,.16,9,16,1,!0),E);A.position.set(0,4.2,0),d.add(A),M=e=>{n.rotation.y=e*.28,n.position.y=Math.sin(e*1.1)*.1;for(let t of c){let n=t.angle+e*.45;t.mesh.position.x=Math.cos(n)*(1.55+W.pulse*.35),t.mesh.position.z=Math.sin(n)*(1.55+W.pulse*.35),t.mesh.position.y=t.baseY+Math.sin(e*1.8+t.angle)*.16}l.uTime.value=e,l.uPulse.value=W.pulse,w.uniforms.uPulse.value=W.pulse,E.opacity=.22+W.pulse*.72,A.scale.set(1+W.pulse*2.2,1,1+W.pulse*2.2),t.emissiveIntensity=.72+W.pulse*.95,i.bloomPass&&(i.bloomPass.strength=.46+W.pulse*.65);let r=C.getAttribute(`position`),a=r.array;for(let e=0;e<f;e++){x[e]+=.016+W.pulse*.045,y[e]+=.018+(2.5-Math.min(2.2,v[e]))*.008,x[e]>2.2&&(x[e]=-1.7);let t=.55+(1-(x[e]+1.7)/3.9)*.65;a[e*3]=Math.cos(y[e])*v[e]*t,a[e*3+1]=x[e],a[e*3+2]=Math.sin(y[e])*v[e]*t}r.needsUpdate=!0}}else{let e=new E(.68,0),t=new h(e,new b({color:1446160,emissive:0xd97d2e,emissiveIntensity:.65,metalness:.88,roughness:.16,flatShading:!0}));t.add(new p(new O(e),new S({color:0xffd796,transparent:!0,opacity:.85}))),d.add(t);let n=[{id:1,r:1.18,col:new _(1.15,.34,.22),speed:1.3},{id:2,r:1.72,col:new _(.24,.72,1.35),speed:-1},{id:3,r:2.28,col:new _(1.1,.68,.28),speed:.75}],r=[];for(let e of n){let t=new g({uniforms:{uTime:{value:0},uColor:{value:e.col},uBoost:{value:1},uSpeed:{value:e.speed}},transparent:!0,depthWrite:!1,blending:2,side:0,vertexShader:`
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
          void main() {
            float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.1);
            float scan = 0.65 + 0.35 * sin(vPos.y * 14.0 - uTime * 2.6 * uSpeed);
            float meridian = smoothstep(0.95, 1.0, abs(sin(atan(vPos.z, vPos.x) * 8.0 + uTime * 0.35 * uSpeed)));
            float energy = fres * (0.62 * scan + meridian * 0.55);
            gl_FragColor = vec4(uColor * uBoost, clamp(energy * 0.68 * uBoost, 0.0, 0.85));
          }
        `}),n=new h(new w(e.r,56,56),t);d.add(n),r.push({id:e.id,mat:t,dome:n})}let i=[];for(let e=0;e<5;e++){let t=e/5*Math.PI*2-.4,n=Math.cos(t)*3.15,r=Math.sin(t)*2.75,a=Math.sin(t*2+.5)*.88;i.push(new _(n,a,r))}let a=new f(.17,0),o=new O(a),s=[];for(let e=0;e<i.length;e++){let t=e===4,n=new h(a,new b({color:1053724,emissive:new D(t?2548380:5945599),emissiveIntensity:t?1.5:.95,roughness:.14,metalness:.85,flatShading:!0}));n.add(new p(o,new S({color:t?9371602:0xb2dcff,transparent:!0,opacity:.9}))),n.position.copy(i[e]),d.add(n),s.push(n)}let c=new ie(i,!0),l=new h(new v(c,128,.016,8,!0),new m({color:6471679,transparent:!0,opacity:.52,blending:2,depthWrite:!1}));d.add(l);let u=[0,.33,.66].map(e=>{let t=new h(new w(.085,16,16),new m({color:0xfff0d4}));return d.add(t),{mesh:t,offset:e}});M=e=>{t.rotation.y=e*.45,t.rotation.x=Math.sin(e*.3)*.25;for(let t of r){t.mat.uniforms.uTime.value=e;let n=U.value===0?1:U.value===t.id?1.65:.28;t.mat.uniforms.uBoost.value=C.lerp(t.mat.uniforms.uBoost.value,n,.1),t.dome.rotation.y=e*.14*(t.id%2==0?-1:1)}for(let t=0;t<s.length;t++)s[t].rotation.y=e*.9+t,s[t].rotation.x=e*.5;for(let t of u)t.mesh.position.copy(c.getPointAt((e*.18+t.offset)%1));d.rotation.y=e*.1}}let N=!1,P=0,F=0,I=0,L=.2,R=e=>{N=!0,P=e.clientX,F=e.clientY},z=e=>{N&&(I-=(e.clientX-P)*.008,L=Math.max(-.85,Math.min(.95,L+(e.clientY-F)*.006)),P=e.clientX,F=e.clientY,t&&X())},H=()=>{N=!1};e.addEventListener(`pointerdown`,R),window.addEventListener(`pointermove`,z,{passive:!0}),window.addEventListener(`pointerup`,H,{passive:!0});let G=!1,K=0,J=0,et=()=>{t||(J+=.016,N||(I+=.002)),M(J),c.uniforms.uTime.value=J,o.uniforms.uTime.value=J,a.skyDome.rotation.y=J*.01;let e=B.mode===`vault`?6.4:6.8;r.position.set(Math.sin(I)*Math.cos(L)*e,Math.sin(L)*e,Math.cos(I)*Math.cos(L)*e),r.lookAt(0,0,0),o.faceCamera(r),i.render()},Y=()=>{K&&=(window.cancelAnimationFrame(K),0)},X=()=>{!G||document.hidden||K||(K=window.requestAnimationFrame(()=>{K=0,G&&!document.hidden&&(et(),t||X())}))},Z=new IntersectionObserver(([e])=>{(G=!!e?.isIntersecting)?X():Y()},{threshold:.01});Z.observe(e);let Q=new ResizeObserver(()=>{i.resize(),X()});Q.observe(e);let $=()=>{document.hidden?Y():G&&X()};document.addEventListener(`visibilitychange`,$),i.resize(),q=()=>{Y(),e.removeEventListener(`pointerdown`,R),window.removeEventListener(`pointermove`,z),window.removeEventListener(`pointerup`,H),Z.disconnect(),Q.disconnect(),document.removeEventListener(`visibilitychange`,$),c.dispose(),o.dispose(),a.dispose(),i.dispose()}}),e(()=>q()),(e,n)=>(a(),i(`div`,{class:`webgl-box sub-webgl-box`,ref_key:`stageBox`,ref:H},[t(`div`,M,[t(`span`,null,u(z.mode===`vault`?`WEBGL PBR · FOGVAULT OBSIDIAN SANCTUARY v1.2.2`:`WEBGL VOLUMETRIC · 4-LAYER HOLOGRAPHIC PRIVACY SHIELDS`),1),t(`span`,null,u(r(c)(`DRAG 360° VR · REAL-TIME BLOOM`,`拖拽 360° VR 环视 · 实时体积光影`)),1)]),t(`canvas`,{ref_key:`canvasEl`,ref:V,class:`sub-webgl-canvas`,width:`1160`,height:`460`,"aria-label":z.mode===`vault`?`Interactive Three.js WebGL 3D volumetric obsidian crystal FogVault with swirling golden tax stream`:`Interactive Three.js WebGL 3D volumetric holographic 4-layer privacy shield domes and Nym 5-hop photon beams`},null,8,N),t(`div`,P,[z.mode===`vault`?(a(),i(`button`,{key:0,type:`button`,class:`mini-btn reveal-glow-btn`,onClick:G},u(r(c)(`⚡ Fire ERC-5564 Stealth Beam`,`⚡ 激发 ERC-5564 隐身领奖光束`)),1)):(a(),i(l,{key:1},[t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(U.value===0),onClick:n[0]||=e=>U.value=0},u(r(c)(`All 4 Shields`,`四层全景`)),9,F),t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(U.value===1),onClick:n[1]||=e=>U.value=1},u(r(c)(`01 Cover`,`01 等额押金`)),9,I),t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(U.value===2),onClick:n[2]||=e=>U.value=2},u(r(c)(`02 Zama FHE`,`02 Zama 密文`)),9,L),t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(U.value===3),onClick:n[3]||=e=>U.value=3},u(r(c)(`03 Nym 5-Hop`,`03 Nym 5 跳`)),9,R)],64)),t(`button`,{type:`button`,class:`mini-btn`,onClick:K},u(r(c)(`⛶ Fullscreen VR`,`⛶ 全屏 VR 检视`)),1)])],512))}};export{z as t};