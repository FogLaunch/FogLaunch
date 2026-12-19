import{A as e,C as t,D as n,E as r,F as i,I as a,L as o,M as s,N as c,O as l,P as u,R as d,S as f,T as p,_ as m,b as h,c as g,g as _,j as v,k as y,l as b,m as x,n as S,p as C,r as w,s as T,t as E,u as D,v as O,w as k,x as A,y as j,z as M}from"./SiteFooter-C0S9bf6r.js";import{t as N}from"./vue-motion-BolJKeAV.js";import{A as P,B as F,C as I,D as L,E as R,F as z,G as B,H as V,I as ee,J as H,L as te,M as ne,N as U,O as W,P as re,R as G,S as ie,T as K,U as q,V as ae,W as oe,Y as se,_ as ce,b as J,c as le,d as ue,f as Y,g as de,h as et,j as tt,k as nt,l as rt,o as it,q as X,s as at,v as ot,w as Z,x as Q,y as st,z as ct}from"./three-webgl-Ci0GuUjE.js";import{a as lt,i as ut,n as $,o as dt,r as en,t as tn}from"./webgl-cinema-DlcagXOb.js";var nn={class:`hero-stage-shell`},rn={key:0,class:`hero-reveal-banner`,role:`status`,"aria-live":`polite`},an={__name:`ThreeHeroCore`,props:{ratio:{type:Number,default:65},faction:{type:String,default:`red`},observer:{type:Boolean,default:!1},revealTrigger:{type:Number,default:0}},setup(n){let r=n,i=a(null),o=a(``),s={ratio:r.ratio,factionMix:+(r.faction===`blue`),fogBlend:+!!r.observer,implode:0,flash:0,shockwave:0},l=null,u=0;c(()=>r.ratio,e=>{b()?(s.ratio=e,l?.()):N(s,{ratio:e,duration:520,ease:`outExpo`})}),c(()=>r.faction,e=>{let t=+(e===`blue`);b()?(s.factionMix=t,l?.()):N(s,{factionMix:t,duration:720,ease:`outQuint`})}),c(()=>r.observer,e=>{let t=+!!e;b()?(s.fogBlend=t,l?.()):N(s,{fogBlend:t,duration:560,ease:`outCubic`})}),c(()=>r.revealTrigger,e=>{e&&(window.clearTimeout(u),o.value=O(`KMS REVEAL · GRAVITATIONAL COLLAPSE → FLAP TOKENOMICS LOCKED`,`KMS 揭晓瞬间 · 引力奇点坍缩 → 链上强制锁定胜出阵营税率`),b()?(s.flash=.65,l?.(),u=window.setTimeout(()=>{s.flash=0,o.value=``,l?.()},1400)):(N(s,{implode:[0,1,0],flash:[0,.25,1.4,0],shockwave:[0,0,1.8],duration:1800,ease:`inOutExpo`}),u=window.setTimeout(()=>{o.value=``},2400)))});let d=[];return y(()=>{let e=i.value;if(!e)return;let t=b(),n;try{n=new it({canvas:e,antialias:!1,alpha:!1,powerPreference:`high-performance`})}catch{return}n.outputColorSpace=F;let r=new ae,a=new tt(-1,1,1,-1,0,1),o=new oe().load(`/assets/nebula-skybox-360.jpg`,()=>{t&&j()});o.colorSpace=F,o.wrapS=G,o.wrapT=ue,o.minFilter=Z,o.magFilter=Z;let c={uResolution:{value:new X(1440,900)},uTime:{value:0},uYaw:{value:.22},uPitch:{value:.2},uMix:{value:s.factionMix},uFog:{value:s.fogBlend},uRatio:{value:s.ratio/100},uImplode:{value:0},uFlash:{value:0},uShockwave:{value:0},uCenterX:{value:.04},uSkyTex:{value:o}},u=new V({uniforms:c,depthTest:!1,depthWrite:!1,vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,fragmentShader:`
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
    `}),f=new U(2,2);r.add(new R(f,u));let p=new se(768,480,{minFilter:Z,magFilter:Z,depthBuffer:!1,stencilBuffer:!1}),m=new ae,h=new L({map:p.texture});m.add(new R(f,h));let g=()=>{let t=e.getBoundingClientRect(),r=Math.max(320,Math.round(t.width||1280)),i=Math.max(240,Math.round(t.height||720)),a=Math.min(window.devicePixelRatio||1,2);n.setPixelRatio(a),n.setSize(r,i,!1);let o=Math.max(400,Math.round(r*.85)),s=Math.max(240,Math.round(i*.85));p.setSize(o,s),c.uResolution.value.set(o,s),c.uCenterX.value=r>980?.02:0},_=!1,v=0,y=0,x=.22,S=.18,C=.22,w=.18,T=!0,E=0,D=e=>{_=!0,v=e.clientX,y=e.clientY},O=n=>{if(_)C-=(n.clientX-v)*.0065,w=Math.max(-.75,Math.min(.85,w+(n.clientY-y)*.005)),v=n.clientX,y=n.clientY,t&&T&&N();else{let r=e.getBoundingClientRect(),i=((n.clientX-r.left)/Math.max(1,r.width)-.5)*2,a=((n.clientY-r.top)/Math.max(1,r.height)-.5)*2;C=.22+i*.24,w=.18+a*.14,t&&T&&N()}},k=()=>{_=!1};e.addEventListener(`pointerdown`,D),window.addEventListener(`pointermove`,O,{passive:!0}),window.addEventListener(`pointerup`,k,{passive:!0});let A=0,j=()=>{t||(A+=.016,_||(C+=.001)),x+=(C-x)*.08,S+=(w-S)*.08,c.uTime.value=A,c.uYaw.value=x,c.uPitch.value=S,c.uMix.value=s.factionMix,c.uFog.value=s.fogBlend,c.uRatio.value=s.ratio/100,c.uImplode.value=s.implode,c.uFlash.value=s.flash,c.uShockwave.value=s.shockwave,n.setRenderTarget(p),n.render(r,a),n.setRenderTarget(null),n.render(m,a)};l=()=>{T&&!document.hidden&&j()};let M=()=>{E&&=(window.cancelAnimationFrame(E),0)},N=()=>{!T||document.hidden||E||(E=window.requestAnimationFrame(()=>{E=0,T&&!document.hidden&&(j(),t||N())}))},P=new IntersectionObserver(([e])=>{(T=!!e?.isIntersecting)?N():M()},{threshold:.01});P.observe(e);let I=new ResizeObserver(()=>{g(),N()});I.observe(e);let z=()=>{document.hidden?M():T&&N()};document.addEventListener(`visibilitychange`,z),g(),d.push(()=>{M(),e.removeEventListener(`pointerdown`,D),window.removeEventListener(`pointermove`,O),window.removeEventListener(`pointerup`,k),P.disconnect(),I.disconnect(),document.removeEventListener(`visibilitychange`,z),o.dispose(),p.dispose(),h.dispose(),f.dispose(),u.dispose(),n.dispose()})}),e(()=>{window.clearTimeout(u),d.forEach(e=>e()),d=[]}),(e,n)=>(v(),p(`div`,nn,[t(`canvas`,{ref_key:`canvasEl`,ref:i,id:`cipher-core-3d`,class:`hero-stage-canvas`,width:`1440`,height:`900`,"aria-label":`Full-bleed interactive ray-marched Schwarzschild gravitational-lensing black hole singularity`},null,512),o.value?(v(),p(`div`,rn,M(o.value),1)):k(``,!0)]))}},on={class:`universe-immersive`},sn={class:`webgl-hud-top`},cn={class:`floating-dossier`,id:`planet-inspector`,"aria-live":`polite`},ln={class:`dossier-head`},un={class:`dossier-name`,id:`pi-name`},dn={class:`dossier-metrics`},er={id:`pi-vote`},tr={id:`pi-tax`},nr={id:`pi-vault`},rr=[`href`,`target`,`rel`],ir={class:`vr-control-bar`},ar=[`aria-pressed`],or={class:`planet-pills`,role:`group`,"aria-label":`Select a planet`},sr=[`data-planet`,`aria-pressed`,`onClick`],cr={__name:`ThreeUniverseMap`,setup(n){let r=a(null),i=a(null),c=a(`fog-r3`),l=a(!0),u=[{id:`fog-r3`,name:`$FOG · Round-3`,type:`red`,pos:[-3.4,.5,.8],radius:.92,pillEn:`🔴 $FOG · Round-3 (Verified)`,pillZh:`🔴 $FOG · 第三轮（回执已验）`,tagEn:`VERIFIED RECEIPTS · BSC 97 · RED WON (v1.2.0)`,tagZh:`已验真回执 · BSC 97 · 红队胜出 (v1.2.0)`,voteEn:`RED 85 vs BLUE 40 · KMS verified`,voteZh:`红队 85 vs 蓝队 40 · KMS 已验签`,tax:`1% Buy / 3% Sell`,splitEn:`60% DEFLATION · 40% FogVault`,splitZh:`60% 回购销毁 · 40% FogVault`,liquidity:`1.60 tBNB + 800M FOG`,metricLabelEn:`TokenDock Reserve & Stealth Paid`,metricLabelZh:`TokenDock 锁仓与隐身领奖`,metricVal:`200M Docked · 10M FOG + 0.02 tBNB paid`,vaultBal:`—`,address:`0x6c8039B88B8CA474F21d004b7Cd5520E03C17777`,explorer:`https://testnet.bscscan.com/token/0x6c8039B88B8CA474F21d004b7Cd5520E03C17777`},{id:`fog-r1`,name:`$FOG · Round-1`,type:`fog`,pos:[-.2,-.75,1.9],radius:.82,pillEn:`⚪ $FOG · Round-1 (LIVE 97)`,pillZh:`⚪ $FOG · 第一轮（实网认购）`,tagEn:`LIVE BSC 97 · SEALED BIDDING`,tagZh:`BSC 97 实网 · 秘密认购进行中`,voteEn:`Sealed in Zama FHEVM · 1 encrypted bids`,voteZh:`Zama FHE 加密中 · 1 笔密文出价`,tax:`Locked until KMS reveal`,splitEn:`RED 1%/3% Burn OR BLUE 1%/1% LP`,splitZh:`开雾锁定：红 1%/3% 通缩 或 蓝 1%/1% 厚池`,liquidity:`0.10 tBNB cover deposited`,metricLabelEn:`Campaign State`,metricLabelZh:`实网状态`,metricVal:`Bidding open on FogLauncher v1.2.2`,vaultBal:`—`,address:w.launcher,explorer:`https://testnet.bscscan.com/address/${w.launcher}`},{id:`fog-r2`,name:`$FOG · Round-2`,type:`red`,pos:[-2.8,-1.75,-1.5],radius:.62,pillEn:`🔴 $FOG · Round-2 (Verified)`,pillZh:`🔴 $FOG · 第二轮（回执已验）`,tagEn:`VERIFIED RECEIPTS · BSC 97 · CLOSED LOOP`,tagZh:`已验真回执 · BSC 97 · 全闭环完成`,voteEn:`RED 70 vs BLUE 60 · KMS verified`,voteZh:`红队 70 vs 蓝队 60 · KMS 已验签`,tax:`2% Buy / 2% Sell (v1.1.x)`,splitEn:`Flap Pool Launch + FogVault`,splitZh:`Flap Pool Launch + FogVault`,liquidity:`1.56 tBNB + 800M FOG`,metricLabelEn:`Closed Loop Evidence`,metricLabelZh:`闭环实网凭证`,metricVal:`7777 token + ERC-5564 stealth claim`,vaultBal:`—`,address:`0x6934818e09B5e8626B075567b7F1572E20f97777`,explorer:`https://testnet.bscscan.com/token/0x6934818e09B5e8626B075567b7F1572E20f97777`},{id:`blue-aero`,name:`$AERO-FOG · Blue Model`,type:`blue`,pos:[3.2,-.65,1.1],radius:.96,pillEn:`🔵 $AERO-FOG · BLUE LP (SIM)`,pillZh:`🔵 $AERO-FOG · 蓝队厚池（演示）`,tagEn:`ILLUSTRATIVE · BLUE FACTION MODEL`,tagZh:`合成样例 · 蓝队厚池经济模型`,voteEn:`Sample: BLUE 64% vs RED 36%`,voteZh:`样例：蓝队 64% vs 红队 36%`,tax:`1% Buy / 1% Sell`,splitEn:`60% LP_BPS Auto-LP · 40% FogVault`,splitZh:`60% 自动注入 LP · 40% FogVault`,liquidity:`Sample: 18.4 BNB deep LP`,metricLabelEn:`Model Showcase`,metricLabelZh:`模型效果说明`,metricVal:`Low-friction LP compounding preset`,vaultBal:`—`,address:`Illustrative simulation (not deployed)`,explorer:`/judge`},{id:`red-ember`,name:`$EMBER-FOG · Red Model`,type:`red`,pos:[2.6,1.8,-1.6],radius:.78,pillEn:`🔴 $EMBER-FOG · RED BURN (SIM)`,pillZh:`🔴 $EMBER-FOG · 红队通缩（演示）`,tagEn:`ILLUSTRATIVE · RED FACTION MODEL`,tagZh:`合成样例 · 红队通缩燃烧模型`,voteEn:`Sample: RED 71% vs BLUE 29%`,voteZh:`样例：红队 71% vs 蓝队 29%`,tax:`1% Buy / 3% Sell`,splitEn:`60% DEFLATION Burn · 40% FogVault`,splitZh:`60% 回购燃烧 · 40% FogVault`,liquidity:`Sample: 12.2 BNB pool`,metricLabelEn:`Model Showcase`,metricLabelZh:`模型效果说明`,metricVal:`High-conviction deflation burn preset`,vaultBal:`—`,address:`Illustrative simulation (not deployed)`,explorer:`/judge`},{id:`fog-nebula`,name:`$NEBULA · Sealed Model`,type:`fog`,pos:[-.4,2.05,-2],radius:.68,pillEn:`⚪ $NEBULA · SEALED (SIM)`,pillZh:`⚪ $NEBULA · 密文认购（演示）`,tagEn:`ILLUSTRATIVE · ACTIVE FOG PHASE`,tagZh:`合成样例 · 秘密认购未开雾`,voteEn:`Sample: encrypted until KMS reveal`,voteZh:`样例：开雾前红蓝比分全盲`,tax:`TBD by KMS reveal`,splitEn:`Pending FHE tally`,splitZh:`等待 Zama KMS 验签揭晓`,liquidity:`Sample: 24 uniform 0.1 BNB covers`,metricLabelEn:`Privacy Guarantee`,metricLabelZh:`隐私保障`,metricVal:`Zero last-second whale score flips`,vaultBal:`—`,address:`Illustrative simulation (not deployed)`,explorer:`/privacy`}],m=f(()=>{let e=T.campaign;return u.map(t=>{if(t.id!==`fog-r1`||!e)return t;let n=Number(e.participantCount??1);return{...t,voteEn:`Sealed in Zama FHEVM · ${n} encrypted bids`,voteZh:`Zama FHE 加密中 · ${n} 笔密文出价`,vaultBal:g(e.vaultBalanceWei)}})}),h=f(()=>m.value.find(e=>e.id===c.value)||m.value[0]),_=f(()=>{let e=h.value.type;return e===`blue`?`rule-blue`:e===`fog`?`rule-fog`:`rule-red`}),x={lookX:0,lookY:0,lookZ:0,yaw:.12,pitch:.22,dist:9.8},S=null;function C(e){c.value=e,l.value=!1;let t=u.find(t=>t.id===e);if(!t)return;let n={lookX:t.pos[0],lookY:t.pos[1],lookZ:t.pos[2],dist:4.3,pitch:.16};b()?(Object.assign(x,n),S?.()):N(x,{...n,duration:920,ease:`outQuint`})}function E(){l.value=!0;let e={lookX:0,lookY:0,lookZ:0,dist:9.8,pitch:.22};b()?(Object.assign(x,e),S?.()):N(x,{...e,duration:820,ease:`outCubic`})}function D(){let e=i.value;e&&(document.fullscreenElement?document.exitFullscreen?.():e.requestFullscreen?.())}let k=()=>{};return y(()=>{let e=r.value;if(!e)return;let t=b(),n=new ae,i=new ne(48,1.75,.1,200);i.position.set(0,2.2,9.8);let a;try{a=ut(e,n,i,{bloomStrength:.42,bloomRadius:.42,bloomThreshold:.72,exposure:1.04})}catch{return}let o=$(n,a.renderer,`/assets/nebula-skybox-360.jpg`,.24),s=lt({count:4,spread:16,scale:8.5});n.add(s.group);let d=en({count:2200,minR:9,maxR:58,size:17.5});n.add(d.points),n.add(new at(1446436,.34));let f=new re(0xffbe7a,28,55,1.35);f.position.set(0,.3,-.5),n.add(f);let p=new et(0xff785a,1.25);p.position.set(-10,4,6),n.add(p);let m=new et(5158143,1.35);m.position.set(10,-2,6),n.add(m);let h={uTime:{value:0}},g=new R(new q(.42,48,48),new V({uniforms:h,vertexShader:`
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
        ${tn}
        void main() {
          float n = fbm3(vPos * 5.2 + vec3(uTime * 0.5, -uTime * 0.3, 0.0));
          float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.2);
          vec3 col = mix(vec3(1.4, 0.52, 0.16), vec3(2.4, 1.75, 0.95), n * 0.85 + fres * 0.45);
          gl_FragColor = vec4(col, 1.0);
        }
      `}));g.position.set(0,.3,-.5),n.add(g);let _=dt(`/assets/planet-red-volcanic.jpg`,{repeat:!1,srgb:!0}),v=dt(`/assets/planet-blue-oceanic.jpg`,{repeat:!1,srgb:!0}),y=dt(`/assets/planet-fog-nebula.jpg`,{repeat:!1,srgb:!0}),w=[],T=[];for(let e of u){let t=new st;t.position.set(e.pos[0],e.pos[1],e.pos[2]);let r=e.type===`blue`?v:e.type===`fog`?y:_,i=e.type===`blue`?1463752:e.type===`fog`?0x9c6428:0xd62d10,a=e.type===`blue`?new H(.28,.72,1.45):e.type===`fog`?new H(1.15,.78,.38):new H(1.35,.34,.16),o=new R(new q(e.radius,64,64),new nt({map:r,bumpMap:r,bumpScale:.055,emissiveMap:r,emissive:new Y(i),emissiveIntensity:e.type===`red`?.55:e.type===`blue`?.28:.22,roughness:e.type===`blue`?.32:.68,metalness:.12}));o.userData.planetId=e.id,t.add(o),T.push(o);let s=new R(new q(e.radius*1.035,48,48),new V({uniforms:{uColor:{value:a}},transparent:!0,depthWrite:!1,blending:2,side:0,vertexShader:`
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormal = normalize(mat3(modelMatrix) * normal);
            vView = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,fragmentShader:`
          varying vec3 vNormal;
          varying vec3 vView;
          uniform vec3 uColor;
          void main() {
            float ndv = max(dot(normalize(vNormal), normalize(vView)), 0.0);
            float rim = pow(1.0 - ndv, 3.6);
            gl_FragColor = vec4(uColor * 0.95, rim * 0.78);
          }
        `}));t.add(s);let c=new R(new q(e.radius*1.24,40,40),new V({uniforms:{uColor:{value:a}},transparent:!0,depthWrite:!1,blending:2,side:1,vertexShader:`
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormal = normalize(mat3(modelMatrix) * normal);
            vView = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,fragmentShader:`
          varying vec3 vNormal;
          varying vec3 vView;
          uniform vec3 uColor;
          void main() {
            float glow = pow(clamp(-dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 4.5);
            gl_FragColor = vec4(uColor * 0.45, glow * 0.42);
          }
        `}));t.add(c);let l=new ct(e.radius*1.28,e.radius*2.18,96,4);l.rotateX(Math.PI/2);let u=new V({uniforms:{uInner:{value:e.radius*1.28},uOuter:{value:e.radius*2.18},uColor:{value:a}},transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,fragmentShader:`
        varying vec3 vPos;
        uniform float uInner;
        uniform float uOuter;
        uniform vec3 uColor;
        void main() {
          float r = length(vPos.xz);
          float u = clamp((r - uInner) / max(0.01, uOuter - uInner), 0.0, 1.0);
          float fineBands = 0.5 + 0.5 * sin(u * 42.0) * 0.45 + 0.35 * sin(u * 13.0);
          float cassiniGap = 1.0 - smoothstep(0.56, 0.61, u) * (1.0 - smoothstep(0.64, 0.69, u)) * 0.85;
          float edgeFade = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.78, 1.0, u));
          float alpha = fineBands * cassiniGap * edgeFade * 0.48;
          gl_FragColor = vec4(uColor * 0.95, alpha);
        }
      `}),d=new R(l,u);d.rotation.x=.36,d.rotation.z=e.type===`blue`?-.32:.24,t.add(d);let f=new Float32Array(720);for(let t=0;t<240;t++){let n=Math.random()*Math.PI*2,r=e.radius*(1.32+Math.random()*.84);f[t*3]=Math.cos(n)*r,f[t*3+1]=(Math.random()-.5)*.04,f[t*3+2]=Math.sin(n)*r}let p=new rt;p.setAttribute(`position`,new le(f,3));let m=new z(p,new ee({color:i,size:.04,transparent:!0,opacity:.85,blending:2,depthWrite:!1}));m.rotation.copy(d.rotation),t.add(m);let h=Math.hypot(e.pos[0],e.pos[2]),g=[];for(let t=0;t<=96;t++){let n=t/96*Math.PI*2;g.push(new H(Math.cos(n)*h,e.pos[1]*.28,Math.sin(n)*h))}n.add(new Q(new rt().setFromPoints(g),new ie({color:i,transparent:!0,opacity:.18}))),n.add(t),w.push({id:e.id,group:t,sphere:o,rdPoints:m,baseY:e.pos[1],radius:e.radius})}let E=new R(new B(1.18,.022,16,96),new L({color:16763e3,transparent:!0,opacity:.92,blending:2,depthWrite:!1}));n.add(E);let D=new te,O=new X,A=!1,j=0,M=0,N=0,P=e=>{A=!0,j=0,M=e.clientX,N=e.clientY},F=e=>{if(!A)return;let n=e.clientX-M,r=e.clientY-N;(j+=Math.hypot(n,r))>4&&(l.value=!1),x.yaw-=n*.007,x.pitch=Math.max(-.95,Math.min(1.05,x.pitch+r*.0055)),M=e.clientX,N=e.clientY,t&&J()},I=t=>{if(A&&j<6){let n=e.getBoundingClientRect();O.x=(t.clientX-n.left)/Math.max(1,n.width)*2-1,O.y=-((t.clientY-n.top)/Math.max(1,n.height))*2+1,D.setFromCamera(O,i);let r=D.intersectObjects(T,!1);r.length>0&&r[0].object.userData.planetId&&C(r[0].object.userData.planetId)}A=!1},U=e=>{e.preventDefault(),l.value=!1,x.dist=Math.max(2.6,Math.min(18,x.dist+e.deltaY*.006)),t&&J()};e.addEventListener(`pointerdown`,P),window.addEventListener(`pointermove`,F,{passive:!0}),window.addEventListener(`pointerup`,I,{passive:!0}),e.addEventListener(`wheel`,U,{passive:!1});let W=!1,G=0,K=0,oe=new H,se=()=>{t||(K+=.016,l.value&&!A&&(x.yaw+=.0024)),h.uTime.value=K,d.uniforms.uTime.value=K,s.uniforms.uTime.value=K,o.skyDome.rotation.y=K*.008;for(let e of w)e.sphere.rotation.y=K*.24,e.rdPoints.rotation.y=K*.32,e.group.position.y=e.baseY+Math.sin(K*.8+e.radius*4)*.09,e.id===c.value&&(E.position.copy(e.group.position),E.scale.setScalar(e.radius*1.18));E.rotation.z=K*.9,E.rotation.x=Math.sin(K*.5)*.35,oe.set(x.lookX,x.lookY,x.lookZ),i.position.set(x.lookX+Math.sin(x.yaw)*Math.cos(x.pitch)*x.dist,x.lookY+Math.sin(x.pitch)*x.dist,x.lookZ+Math.cos(x.yaw)*Math.cos(x.pitch)*x.dist),i.lookAt(oe),s.faceCamera(i),a.render()},ce=()=>{G&&=(window.cancelAnimationFrame(G),0)},J=()=>{!W||document.hidden||G||(G=window.requestAnimationFrame(()=>{G=0,W&&!document.hidden&&(se(),t||J())}))};S=J;let ue=new IntersectionObserver(([e])=>{(W=!!e?.isIntersecting)?J():ce()},{threshold:.01});ue.observe(e);let de=new ResizeObserver(()=>{a.resize(),J()});de.observe(e);let tt=()=>{document.hidden?ce():W&&J()};document.addEventListener(`visibilitychange`,tt),a.resize(),k=()=>{ce(),e.removeEventListener(`pointerdown`,P),window.removeEventListener(`pointermove`,F),window.removeEventListener(`pointerup`,I),e.removeEventListener(`wheel`,U),ue.disconnect(),de.disconnect(),document.removeEventListener(`visibilitychange`,tt),d.dispose(),s.dispose(),o.dispose(),a.dispose()}}),e(()=>k()),(e,n)=>(v(),p(`div`,on,[t(`div`,{class:`webgl-box universe-canvas-wrap`,ref_key:`vrBox`,ref:i},[t(`div`,sn,[n[1]||=t(`span`,null,`RED 1%/3% BURN · BLUE 1%/1% LP · FOG SEALED`,-1),t(`span`,null,M(o(O)(`DRAG 360° VR · SCROLL ZOOM · CLICK PLANET`,`拖拽 360° VR · 滚轮缩放 · 点击星球`)),1)]),t(`canvas`,{ref_key:`canvasEl`,ref:r,id:`planetMapCanvas`,class:`universe-canvas universe-canvas-tall`,width:`1360`,height:`640`,"aria-label":`Interactive Three.js WebGL 360-degree VR cosmic nebula universe map of launched and sealed tokens`},null,512),t(`aside`,cn,[t(`div`,ln,[t(`span`,{class:d([`rule-pill`,_.value]),id:`pi-tag`},M(o(T).cn?h.value.tagZh:h.value.tagEn),3),t(`h3`,un,M(h.value.name),1)]),t(`div`,dn,[t(`div`,null,[t(`span`,null,M(o(O)(`Vote`,`投票`)),1),t(`strong`,er,M(o(T).cn?h.value.voteZh:h.value.voteEn),1)]),t(`div`,null,[t(`span`,null,M(o(O)(`Tax`,`税率`)),1),t(`strong`,tr,M(h.value.tax),1)]),t(`div`,null,[t(`span`,null,M(o(O)(`Vault`,`金库`)),1),t(`strong`,nr,M(h.value.vaultBal),1)])]),t(`a`,{class:`btn primary`,id:`pi-link`,href:h.value.explorer,target:h.value.explorer.startsWith(`http`)?`_blank`:null,rel:h.value.explorer.startsWith(`http`)?`noopener noreferrer`:null},[t(`span`,null,M(o(O)(`BscScan ↗`,`链上查验 ↗`)),1)],8,rr)]),t(`div`,ir,[t(`button`,{type:`button`,class:`mini-btn`,"aria-pressed":String(l.value),onClick:n[0]||=e=>l.value=!l.value},M(l.value?o(O)(`VR Cruise: ON`,`VR 巡航：开`):o(O)(`VR Cruise: OFF`,`VR 巡航：关`)),9,ar),t(`button`,{type:`button`,class:`mini-btn`,onClick:E},M(o(O)(`↺ Overview`,`↺ 全景`)),1),t(`button`,{type:`button`,class:`mini-btn reveal-glow-btn`,onClick:D},M(o(O)(`⛶ Fullscreen VR`,`⛶ 全屏 VR`)),1)]),t(`div`,or,[(v(!0),p(A,null,s(m.value,e=>(v(),p(`button`,{key:e.id,type:`button`,class:`planet-pill`,"data-planet":e.id,"aria-pressed":String(c.value===e.id),onClick:t=>C(e.id)},M(o(T).cn?e.pillZh:e.pillEn),9,sr))),128))])],512)]))}},lr={class:`chapter chapter-animate`,id:`cinema`,"aria-labelledby":`cinemaTitle`},ur={class:`section-head`},dr={class:`eyebrow`},ei={id:`cinemaTitle`},ti={class:`arena-btn-group`},ni={class:`glass-frame cinema-frame`},ri={class:`cinema-chapters`,role:`group`,"aria-label":`Demo film chapters`},ii=[`aria-pressed`,`onClick`],ai={__name:`CinemaTheater`,setup(e){let n=a(null),r=a(!1),i=a(!1),c=a(0),l=[{code:`01`,seek:0,en:`00:00 · Private Launch & 3D Core`,zh:`00:00 · 隐私认购与 3D 密文核`},{code:`02`,seek:37.4,en:`00:37 · Why Zama FHE Governance`,zh:`00:37 · 为何必须用 Zama FHE`},{code:`03`,seek:64.5,en:`01:05 · Universe History Map`,zh:`01:05 · 发射台历史星球地图`},{code:`04`,seek:94.6,en:`01:35 · 3D Arena & Tax Vault`,zh:`01:35 · 3D 沙盒与金库水晶`},{code:`05`,seek:121.3,en:`02:01 · Live Chain 97 Receipts`,zh:`02:01 · BSC 97 实网闭环回执`}];function u(){let e=n.value;e&&(e.paused?e.play().catch(()=>{}):e.pause())}function d(){let e=n.value;e&&(e.muted=!e.muted,i.value=e.muted,_(i.value?O(`Cinema audio muted`,`影片配音已静音`):O(`Cinema voiceover enabled`,`影片女声解说已开启`)))}function f(){let e=n.value?.currentTime||0,t=0;l.forEach((n,r)=>{e>=n.seek-.25&&(t=r)}),c.value=t}return(e,a)=>(v(),p(`section`,lr,[t(`div`,ur,[t(`div`,null,[t(`div`,dr,[a[2]||=t(`i`,{class:`sq`},null,-1),t(`span`,null,M(o(O)(`Interactive Demo Cinema · Narrated Walkthrough · Zero-Mock Loop`,`实机演示影院 · 女声双语字幕 · 零模拟闭环`)),1)]),t(`h2`,ei,M(o(O)(`Watch the full zero-mock BSC 97 launch in motion.`,`3 分钟看懂隐私认购、FHE 治理与实网原子发射。`)),1)]),t(`div`,ti,[t(`button`,{type:`button`,class:`btn primary`,id:`cinema-play-btn`,onClick:u},M(r.value?o(O)(`⏸ Pause Film`,`⏸ 暂停影片`):o(O)(`▶ Play Film`,`▶ 播放影片`)),1),t(`button`,{type:`button`,class:`btn`,id:`cinema-mute-btn`,onClick:d},M(i.value?o(O)(`🔇 Unmute Voiceover`,`🔇 开启女声解说`):o(O)(`🔊 Mute Audio`,`🔊 静音解说`)),1)])]),t(`div`,ni,[t(`video`,{ref_key:`videoEl`,ref:n,id:`demo-cinema-video`,class:`cinema-video`,controls:``,playsinline:``,preload:`metadata`,poster:`/media/cinema-poster.jpg`,onPlay:a[0]||=e=>r.value=!0,onPause:a[1]||=e=>r.value=!1,onTimeupdate:f},[...a[3]||=[t(`source`,{src:`/media/foglaunch-cinema.mp4`,type:`video/mp4`},null,-1)]],544)]),t(`div`,ri,[(v(),p(A,null,s(l,(e,r)=>t(`button`,{key:e.code,type:`button`,class:`chapter-chip`,"aria-pressed":String(c.value===r),onClick:t=>function(e,t){let r=n.value;r&&(r.currentTime=e,c.value=t,r.play().catch(()=>{}))}(e.seek,r)},[t(`em`,null,M(e.code),1),t(`span`,null,M(o(T).cn?e.zh:e.en),1)],8,ii)),64))])]))}},oi={class:`chapter chapter-wide chapter-animate`,id:`arena`,"aria-labelledby":`arenaTitle`},si={class:`section-head`},ci={class:`eyebrow`},li={id:`arenaTitle`},ui={class:`lens-control`,for:`fogLens`},di={class:`arena-toolbar`},ea={class:`arena-btn-group`},ta={class:`webgl-box arena-webgl-box`},na={class:`webgl-hud-hint`},ra={class:`arena-stats`},ia={class:`stat-tile`},aa={class:`stat-tile`},oa={class:`stat-tile`},sa={class:`stat-tile`},ca={__name:`TradeArena`,setup(n){let r=a(null),s=a(48),c=i({orders:22,vol:3.46,tax:.0692}),l=null;function d(e){let t=e===`sell`,n=e===`whale`?.32:e===`sell`?.14:.08;c.orders+=1,c.vol+=n,c.tax+=n*(t?.03:.01),l?.(e)}function f(){[`retail`,`whale`,`sell`,`retail`,`whale`,`retail`,`sell`,`whale`].forEach((e,t)=>window.setTimeout(()=>d(e),t*85))}let m=()=>{};return y(()=>{let e=r.value;if(!e)return;let t=b(),n=new ae;n.background=new Y(328968),n.fog=new ce(328968,.048);let i=new ne(40,2.4,.1,140);i.position.set(0,1.45,9.8),i.lookAt(0,-.1,0);let a;try{a=ut(e,n,i,{bloomStrength:.44,bloomRadius:.38,bloomThreshold:.68,exposure:1.08})}catch{return}let o=en({count:720,minR:12,maxR:48,size:12});n.add(o.points);let c=new ot(32,32,3876892,1446940);c.position.set(0,-2.15,0),n.add(c),n.add(new at(1579042,.85));let u=new re(0xffaa5c,22,26);u.position.set(-4.8,2.4,4.5),n.add(u);let d=new re(5158143,26,28);d.position.set(4.8,2.2,4.8),n.add(d);let f=new et(0xffe0c4,1.2);f.position.set(0,6,-5),n.add(f);let p=new st;p.position.set(6.2,0,0);let h=new P(.92,0),g=new R(h,new W({color:1445898,emissive:0xd97925,emissiveIntensity:.55,roughness:.14,metalness:.88,flatShading:!0}));p.add(g);let _=new I(new de(h),new ie({color:0xffd28e,transparent:!0,opacity:.82}));g.add(_);let v=new R(new B(1.32,.018,12,72),new L({color:16763e3,transparent:!0,opacity:.65,blending:2,depthWrite:!1}));p.add(v);let y=new R(new B(1.58,.012,12,72),new L({color:6469887,transparent:!0,opacity:.42,blending:2,depthWrite:!1}));y.rotation.x=Math.PI/2.2,p.add(y),n.add(p);let x={uTime:{value:0}},S=new st,C=new R(new U(.32,5.4,2,24),new V({uniforms:x,transparent:!0,depthWrite:!1,blending:2,side:2,vertexShader:`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,fragmentShader:`
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          float beam = exp(-pow((vUv.x - 0.5) * 7.5, 2.0));
          float halo = exp(-pow((vUv.x - 0.5) * 2.4, 2.0)) * 0.25;
          float scan = 0.78 + 0.22 * sin(vUv.y * 42.0 - uTime * 8.0);
          float vFade = smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));
          vec3 col = mix(vec3(1.1, 0.58, 0.18), vec3(2.2, 1.85, 1.25), beam);
          gl_FragColor = vec4(col * scan, (beam + halo) * vFade * 0.92);
        }
      `}));C.position.set(0,.1,1.6),S.add(C);let w=new R(new U(.08,6.5),new L({color:0xffcb80,transparent:!0,opacity:.7,blending:2,depthWrite:!1}));w.rotation.x=-Math.PI/2,w.position.set(0,-2.12,0),S.add(w),n.add(S);let T=new P(1,0),E=new de(new J(1.36,0)),D=new B(1.55,.032,8,48),O=[],k=(e,t=null)=>{let r=e===`sell`,i=e===`whale`,a=Math.random()>.44?`red`:`blue`,o=new st,s=new W({color:1446416,emissive:new Y(0xc87a36),emissiveIntensity:.32,roughness:.18,metalness:.78,flatShading:!0}),c=new R(T,s);o.add(c);let l=new ie({color:0xe6a15c,transparent:!0,opacity:.65,blending:2}),u=new I(E,l);o.add(u);let d=new L({color:0xff5a45,transparent:!0,opacity:0,blending:2,depthWrite:!1}),f=new R(D,d);f.rotation.x=Math.PI/2.6,o.add(f);let p=(Math.random()-.5)*2.55,m=(Math.random()-.5)*2.2;o.position.set(t??(r?5.2:-6.6),p,m),n.add(o),O.push({group:o,core:c,coreMat:s,cage:u,cageMat:l,gyro:f,gyroMat:d,kind:e,side:a,isSell:r,isWhale:i,vx:(r?-1:1)*(.022+Math.random()*.02),phase:Math.random()*Math.PI*2,baseY:p,trueRadius:i?.44:r?.28:.21,mevRadius:.21})},A=[`retail`,`whale`,`retail`,`sell`,`retail`,`whale`];for(let e=0;e<20;e++)k(A[e%A.length],-6.2+e/20*11.8);let j=new Float32Array(960),M=new Float32Array(320);for(let e=0;e<320;e++)j[e*3]=(Math.random()-.5)*13,j[e*3+1]=(Math.random()-.5)*2.8,j[e*3+2]=(Math.random()-.5)*2.4,M[e]=.028+Math.random()*.045;let N=new rt;N.setAttribute(`position`,new le(j,3));let F=new V({transparent:!0,depthWrite:!1,blending:2,vertexShader:`
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(16.0 / max(1.5, -mv.z), 1.5, 11.0);
        gl_Position = projectionMatrix * mv;
      }
    `,fragmentShader:`
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float g = exp(-d * d * 28.0);
        gl_FragColor = vec4(1.0, 0.72, 0.36, g * 0.65);
      }
    `});n.add(new z(N,F)),l=e=>{if(O.length>32){let e=O.shift();n.remove(e.group),e.coreMat.dispose(),e.cageMat.dispose(),e.gyroMat.dispose()}k(e,e===`sell`?5.2:-6.6),t&&$()};let ee=!1,H=0,te=n=>{let r=e.getBoundingClientRect();if(!r.width)return;let i=Math.max(15,Math.min(85,(n-r.left)/r.width*100));s.value=Math.round(i),H=(i-50)/50*.16,t&&$()},G=e=>{ee=!0,te(e.clientX)},q=e=>{ee&&te(e.clientX)},oe=()=>{ee=!1};e.addEventListener(`pointerdown`,G),window.addEventListener(`pointermove`,q,{passive:!0}),window.addEventListener(`pointerup`,oe,{passive:!0});let se=new Y(1446416),ue=new Y(0xd98e46),tt=new Y(0xff4a38),nt=new Y(3978495),it=new Y(0xffca5c),X=!1,Z=0,Q=0,ct=()=>{t||(Q+=.016);let e=(s.value-50)/50*5.6;S.position.x=e,x.uTime.value=Q,g.rotation.y=Q*.55,g.rotation.x=Math.sin(Q*.4)*.2,v.rotation.x=Q*.85,v.rotation.y=Q*.45,y.rotation.z=-Q*.65;for(let n of O)if(t||(n.group.position.x+=n.vx,n.group.position.y=n.baseY+Math.sin(Q*1.9+n.phase)*.1,n.core.rotation.y=Q*.9+n.phase,n.core.rotation.x=Q*.45+n.phase,n.cage.rotation.y=-Q*.55-n.phase,n.gyro.rotation.z=Q*1.6+n.phase,n.group.position.x>5.8&&(n.group.position.x=-6.6),n.group.position.x<-6.8&&(n.group.position.x=5.4)),n.group.position.x>=e){let e=n.isSell?it:n.side===`blue`?nt:tt;n.coreMat.color.lerp(e,.18),n.coreMat.emissive.lerp(e,.18),n.coreMat.emissiveIntensity=n.isWhale?1.35:.82,n.cageMat.color.lerp(e,.2),n.cageMat.opacity=n.isWhale?.88:.45,n.gyroMat.color.lerp(e,.22),n.gyroMat.opacity=n.isWhale?.72:.22;let t=K.lerp(n.group.scale.x,n.trueRadius,.16);n.group.scale.setScalar(t)}else{n.coreMat.color.lerp(se,.22),n.coreMat.emissive.lerp(ue,.22),n.coreMat.emissiveIntensity=.28,n.cageMat.color.lerp(ue,.22),n.cageMat.opacity=.62,n.gyroMat.opacity=K.lerp(n.gyroMat.opacity,0,.25);let e=K.lerp(n.group.scale.x,n.mevRadius,.22);n.group.scale.setScalar(e)}let n=N.getAttribute(`position`),r=n.array;for(let e=0;e<320;e++){let n=r[e*3]+(t?0:M[e]);n>6.1&&(n=-6.6),r[e*3]=n;let i=Math.max(0,(n-2.2)/4);r[e*3+1]*=1-i*.035,r[e*3+2]*=1-i*.035,n<=-6.5&&(r[e*3+1]=(Math.random()-.5)*2.8,r[e*3+2]=(Math.random()-.5)*2.4)}n.needsUpdate=!0,o.uniforms.uTime.value=Q,i.position.set(Math.sin(H)*9.8,1.45,Math.cos(H)*9.8),i.lookAt(0,-.1,0),a.render()},lt=()=>{Z&&=(window.cancelAnimationFrame(Z),0)},$=()=>{!X||document.hidden||Z||(Z=window.requestAnimationFrame(()=>{Z=0,X&&!document.hidden&&(ct(),t||$())}))},dt=new IntersectionObserver(([e])=>{(X=!!e?.isIntersecting)?$():lt()},{threshold:.01});dt.observe(e);let tn=new ResizeObserver(()=>{a.resize(),$()});tn.observe(e);let nn=()=>{document.hidden?lt():X&&$()};document.addEventListener(`visibilitychange`,nn),a.resize(),m=()=>{lt(),e.removeEventListener(`pointerdown`,G),window.removeEventListener(`pointermove`,q),window.removeEventListener(`pointerup`,oe),dt.disconnect(),tn.disconnect(),document.removeEventListener(`visibilitychange`,nn),o.dispose(),a.dispose()}}),e(()=>m()),(e,n)=>(v(),p(`section`,oi,[t(`div`,si,[t(`div`,null,[t(`div`,ci,[n[4]||=t(`i`,{class:`sq`},null,-1),t(`span`,null,M(o(O)(`Local WebGL 3D Simulation · Synthetic Orders`,`本地 3D 模拟 · 合成订单流`)),1)]),t(`h2`,li,M(o(O)(`Sweep the laser fog curtain.`,`拖动 3D 激光光幕透视密文深度。`)),1)]),t(`label`,ui,[t(`span`,null,M(o(O)(`Curtain`,`光幕`)),1),u(t(`input`,{id:`fogLens`,type:`range`,min:`15`,max:`85`,"onUpdate:modelValue":n[0]||=e=>s.value=e,"aria-label":`Drag 3D fog curtain`},null,512),[[h,s.value,void 0,{number:!0}]])])]),t(`div`,di,[t(`div`,ea,[t(`button`,{type:`button`,class:`btn primary`,id:`arena-btn-retail`,onClick:n[1]||=e=>d(`retail`)},M(o(O)(`+ Retail`,`+ 散户`)),1),t(`button`,{type:`button`,class:`btn`,id:`arena-btn-whale`,onClick:n[2]||=e=>d(`whale`)},M(o(O)(`+ Whale 3×`,`+ 鲸鱼 3×`)),1),t(`button`,{type:`button`,class:`btn`,id:`arena-btn-sell`,onClick:n[3]||=e=>d(`sell`)},M(o(O)(`+ Tax Sell`,`+ 含税卖单`)),1),t(`button`,{type:`button`,class:`btn`,id:`arena-btn-burst`,onClick:f},M(o(O)(`Burst 8`,`连发 8 单`)),1)])]),t(`div`,ta,[n[5]||=t(`div`,{class:`webgl-hud-top`},[t(`span`,null,`MEV SNIPER VIEW · UNIFORM 0.1 tBNB MONOLITHS`),t(`span`,null,`ILLUSTRATIVE SEALED FHE DEPTH · NOT CHAIN DATA`)],-1),t(`canvas`,{ref_key:`canvasEl`,ref:r,id:`arenaCanvas`,class:`arena-canvas`,width:`1160`,height:`460`,"aria-label":`Interactive Three.js WebGL 3D holographic laser scanner comparing uniform MEV capsules against sealed FHE order depth`},null,512),t(`div`,na,M(o(O)(`DRAG DIRECTLY ACROSS CANVAS TO SWEEP LASER SCANNER · CLICK BUTTONS TO INJECT FLOW`,`直接在 3D 画布上左右拖拽激光光幕 · 点击按钮注入鲸鱼/散户/含税订单流`)),1)]),t(`div`,ra,[t(`div`,ia,[t(`span`,null,M(o(O)(`Sample Orders`,`合成订单数`)),1),t(`strong`,null,M(c.orders),1)]),t(`div`,aa,[t(`span`,null,M(o(O)(`Public MEV Sees`,`科学家所见`)),1),n[6]||=t(`strong`,null,`0.100 tBNB`,-1)]),t(`div`,oa,[t(`span`,null,M(o(O)(`Sample Sealed Vol`,`合成密文成交`)),1),t(`strong`,null,M(c.vol.toFixed(2))+` tBNB`,1)]),t(`div`,sa,[t(`span`,null,M(o(O)(`Sample Vault Tax`,`合成金库税流`)),1),t(`strong`,null,M(c.tax.toFixed(4))+` tBNB`,1)])])]))}},la={class:`fhe-battle`,id:`fhe-simulator`},ua={class:`battle-header`},da={class:`battle-mode-switch`,role:`tablist`,"aria-label":`Governance privacy mode`},eo=[`aria-selected`],to=[`aria-selected`],no={class:`battle-actions`},ro={class:`battle-stage`},io={class:`battle-col`},ao={class:`battle-col-head`},oo={class:`rule-pill rule-red`},so={class:`meter-track`},co={class:`battle-note`},lo={class:`battle-col`},uo={class:`battle-col-head`},es={class:`rule-pill rule-blue`},ts={class:`meter-track`},ns={class:`battle-note`},rs={class:`battle-verdict-tag`},is={class:`battle-verdict-text`},as={__name:`FheAttackSim`,setup(e){let r=a(`fhe`),i=a(85),s=a(40),c=a(0),l=a(!1),u=a(`0x8f3a...euint64`),m=a(`0x2c91...euint64`),h=a(!1),g=0;function _(e){window.clearInterval(g),h.value=!0;let t=0;g=window.setInterval(()=>{t+=1;let n=Math.floor(4096+Math.random()*61439).toString(16),r=Math.floor(4096+Math.random()*61439).toString(16);u.value=`0x${n}...euint64`,m.value=`0x${r}...euint64`,t>=7&&(window.clearInterval(g),h.value=!1,e?.())},55)}let y=f(()=>r.value===`public`||l.value);function b(e){return`w-${Math.max(10,Math.min(90,Math.round(e/10)*10))}`}let x=f(()=>y.value?i.value/Math.max(1,i.value+s.value)*100:50),S=f(()=>y.value?s.value/Math.max(1,i.value+s.value)*100:50),C=f(()=>y.value?b(x.value):`w-sealed`),w=f(()=>y.value?b(S.value):`w-sealed`);function T(e){r.value=e,l.value=!1,i.value=85,s.value=40,c.value=0}function E(){c.value+=1,r.value===`public`?i.value>=s.value?s.value=i.value+120:i.value=s.value+120:(_(),i.value+=10)}function D(){l.value?l.value=!1:_(()=>{l.value=!0})}function A(){i.value=85,s.value=40,c.value=0,l.value=!1,u.value=`0x8f3a...euint64`,m.value=`0x2c91...euint64`}let j=f(()=>r.value===`public`&&c.value>0?`verdict-danger`:r.value===`fhe`&&l.value?`verdict-ok`:`verdict-sealed`),N=f(()=>r.value===`public`&&c.value>0?O(`HIJACKED`,`投票已被操控`):r.value===`public`?O(`VULNERABLE`,`明牌高危状态`):l.value?O(`KMS VERIFIED`,`KMS 验签锁定`):O(`BLINDED BY FHE`,`FHE 密文致盲`)),P=f(()=>r.value===`public`&&c.value>0?O(`Whale observed live scores and flipped the winning tokenomics in 1 block (${c.value}x). MEV bots immediately front-run the new tax preset.`,`大户实时看穿比分，在最后 1 个区块精准砸入翻盘票数（第 ${c.value} 次劫持），MEV 机器人同步抢跑新税率！`):r.value===`public`?O(`Everyone sees RED 85 vs BLUE 40 live. Click "Inject Whale Flip" to watch an attacker calculate the exact flip margin and hijack the token.`,`当前所有人都能看到红 85 : 蓝 40 的明牌比分。点击「模拟大户读秒翻盘」，亲眼看巨鲸如何一击劫持代币模型。`):l.value?O(`Deadline passed → Zama KMS verified aggregate (${i.value} vs ${s.value}). FogLauncher v1.2.2 enforces RED 1%/3% Burn on-chain and reverts tampered BLUE calls.`,`截止后 Zama KMS 仅揭晓三项汇总（红 ${i.value} vs 蓝 ${s.value}）。FogLauncher v1.2.2 链上强锁红队 1%/3% 通缩参数，篡改即回滚。`):c.value>0?O(`Attack #${c.value} fired BLIND: whale cannot see which side is ahead and is capped to a uniform 0.1 tBNB cover deposit. Click "Trigger Zama KMS Reveal" to inspect the verified outcome.`,`第 ${c.value} 次狙击完全致盲：巨鲸既看不到领先阵营，又受限于等额 0.1 tBNB 押金，无法精准翻盘。点击「触发 Zama KMS 开雾揭晓」查看最终锁定结果。`):O(`Live scores and individual Red/Blue choices stay sealed inside Zama euint64 ciphertexts. Try injecting a Whale Flip — then trigger KMS Reveal.`,`实时比分与所有人的红蓝选择全程封存于 Zama euint64 密文中。试着点击「模拟大户读秒翻盘」，再点击「触发 KMS 开雾揭晓」。`));return(e,a)=>(v(),p(`div`,la,[t(`div`,ua,[t(`div`,da,[t(`button`,{type:`button`,class:`tab`,role:`tab`,"aria-selected":String(r.value===`public`),onClick:a[0]||=e=>T(`public`)},[a[2]||=t(`i`,{class:`sq sq-red`},null,-1),t(`span`,null,M(o(O)(`Public Vote (Broken)`,`明牌投票（无 FHE）`)),1)],8,eo),t(`button`,{type:`button`,class:`tab`,role:`tab`,"aria-selected":String(r.value===`fhe`),onClick:a[1]||=e=>T(`fhe`)},[a[3]||=t(`i`,{class:`sq sq-ok`},null,-1),t(`span`,null,M(o(O)(`FogLaunch · Zama FHE Sealed`,`FogLaunch · Zama FHE 加密`)),1)],8,to)]),t(`div`,no,[t(`button`,{type:`button`,class:`btn`,id:`sim-whale-attack-btn`,onClick:E},M(o(O)(`Inject Whale Flip (+120)`,`模拟大户读秒翻盘 (+120)`)),1),r.value===`fhe`?(v(),p(`button`,{key:0,type:`button`,class:`btn primary`,id:`sim-kms-reveal-btn`,onClick:D},M(l.value?o(O)(`Re-Seal FHE Round`,`重新封雾模拟`):o(O)(`Trigger Zama KMS Reveal`,`触发 Zama KMS 开雾揭晓`)),1)):k(``,!0),t(`button`,{type:`button`,class:`mini-btn`,onClick:A},M(o(O)(`Reset`,`重置`)),1)])]),t(`div`,ro,[t(`div`,io,[t(`div`,ao,[t(`span`,oo,M(o(O)(`RED · DEFLATION BURN (1% / 3%)`,`红队 · 通缩燃烧（1% 买 / 3% 卖）`)),1),t(`strong`,{class:d([`battle-score`,{"cipher-flash":h.value}])},M(y.value?`${i.value} pts`:u.value),3)]),t(`div`,so,[t(`div`,{class:d([`meter-fill meter-red`,C.value])},null,2)]),t(`p`,co,[a[4]||=t(`code`,null,`60%`,-1),n(` `+M(o(O)(`DEFLATION burn + `,`回购燃烧 + `)),1),a[5]||=t(`code`,null,`40%`,-1),n(` `+M(o(O)(`FogVault stealth.`,`FogVault 隐身池。`)),1)])]),t(`div`,lo,[t(`div`,uo,[t(`span`,es,M(o(O)(`BLUE · DEEP LIQUIDITY (1% / 1%)`,`蓝队 · 低税厚池（1% 买 / 1% 卖）`)),1),t(`strong`,{class:d([`battle-score`,{"cipher-flash":h.value}])},M(y.value?`${s.value} pts`:m.value),3)]),t(`div`,ts,[t(`div`,{class:d([`meter-fill meter-blue`,w.value])},null,2)]),t(`p`,ns,[a[6]||=t(`code`,null,`60%`,-1),n(` `+M(o(O)(`LP_BPS auto-LP + `,`自动厚池 + `)),1),a[7]||=t(`code`,null,`40%`,-1),n(` `+M(o(O)(`FogVault stealth.`,`FogVault 隐身池。`)),1)])])]),t(`div`,{class:d([`battle-verdict`,j.value]),"aria-live":`polite`},[t(`span`,rs,M(N.value),1),t(`span`,is,M(P.value),1)],2)]))}},os={id:`main-content`},ss={class:`hero-stage-overlay`},cs={class:`hero-editorial`},ls={id:`title`},us={class:`title-accent`},ds={class:`hero-quick-bar`},ec={class:`btn`,href:`#universe`},tc={class:`console-bar`},nc={class:`tabs`,role:`tablist`,"aria-label":`Bid visibility`},rc=[`aria-selected`],ic=[`aria-selected`],ac={class:`live-mode-pill`},oc={id:`console-live-mode`},sc={class:`dock-body`},cc={key:0,id:`ownPanel`,role:`tabpanel`},lc={class:`bid-header`},uc={class:`bid-big`},dc={id:`percent`},el={class:`bid-quotes`},tl={class:`range-wrap`},nl=[`aria-label`],rl={class:`preset-row`},il={class:`preset-group`,role:`group`,"aria-label":`Quick bid presets`},al=[`aria-pressed`,`onClick`],ol={class:`cipher-handle-line`},sl={id:`cipher-preview-hex`},cl={key:1,id:`publicPanel`,class:`public-watcher`,role:`tabpanel`},ll={class:`watcher-grid`},ul={class:`faction-row`,role:`group`,"aria-label":`Faction`},dl=[`aria-pressed`],eu=[`aria-pressed`],tu={class:`action-row`},nu={class:`console-foot`},ru={id:`wallet-status-line`},iu={id:`nym-exit-ip`},au={id:`hero-vault`},ou={class:`hero-footline`},su={id:`hero-block`},cu={href:`#cinema`},lu={class:`chapter chapter-wide chapter-animate`,id:`universe`,"aria-labelledby":`universeTitle`},uu={class:`section-head`},du={class:`eyebrow`},ed={id:`universeTitle`},td={class:`btn`,href:`/judge`},nd={class:`chapter chapter-animate`,id:`governance`,"aria-labelledby":`govTitle`},rd={class:`section-head`},id={class:`eyebrow`},ad={id:`govTitle`},od={class:`btn`,href:`/privacy`},sd={class:`chapter chapter-animate`,id:`brand`,"aria-labelledby":`brandTitle`},cd={class:`section-head`},ld={class:`eyebrow`},ud={id:`brandTitle`},dd={class:`arena-btn-group`},ef={class:`btn`,href:`/privacy`},tf={class:`btn`,href:`/vault`},nf={class:`btn primary`,href:`/judge`};j({__name:`HomePage`,setup(e){let i=a(65),_=a(65),w=a(`red`),k=a(!1),j=a(0),P=a(`0x0febf30a0fed...19c9`),F={val:65};c(i,async e=>{let t=await x(`foglaunch:euint64:97:${e}:${w.value}`);P.value=`0x${t.slice(0,12)}...${t.slice(-4)}`,b()?_.value=e:N(F,{val:e,duration:280,ease:`outQuart`,onUpdate:()=>{_.value=F.val}})}),c(w,async()=>{let e=await x(`foglaunch:euint64:97:${i.value}:${w.value}`);P.value=`0x${e.slice(0,12)}...${e.slice(-4)}`});let I=f(()=>k.value?`theme-fog`:w.value===`blue`?`theme-blue`:`theme-red`),L=f(()=>T.campaign?`97 · ${String(T.campaign.phase||`LIVE`).toUpperCase()} (${T.campaign.participantCount??0})`:`BSC 97 · LIVE`),R=f(()=>T.campaign?g(T.campaign.vaultBalanceWei):`—`),z=f(()=>T.blockNumber?T.blockNumber.toLocaleString(`en-US`):`—`),B=f(()=>T.nymReport?.sourceIpCheck?.mixnetIp||`—`);return y(async()=>{m(),D();let e=await x(`foglaunch:euint64:97:${i.value}:${w.value}`);P.value=`0x${e.slice(0,12)}...${e.slice(-4)}`}),(e,a)=>(v(),p(A,null,[l(S,{active:`home`}),t(`main`,os,[t(`section`,{class:d([`hero hero-immersive`,I.value]),id:`launch`,"aria-labelledby":`title`},[l(an,{ratio:i.value,faction:w.value,observer:k.value,"reveal-trigger":j.value},null,8,[`ratio`,`faction`,`observer`,`reveal-trigger`]),a[22]||=t(`div`,{class:`hero-vignette`,"aria-hidden":`true`},null,-1),t(`div`,ss,[t(`div`,cs,[a[7]||=t(`div`,{class:`hero-kicker`},[t(`i`,{class:`sq sq-pulse`}),t(`span`,null,`FLAP × ZAMA FHEVM × NYM · v1.2.2`)],-1),t(`h1`,ls,[n(M(o(O)(`Bid in privacy.`,`隐私认购，`))+` `,1),t(`span`,us,M(o(O)(`Shape the token.`,`重塑代币基因。`)),1)]),t(`div`,ds,[t(`button`,{type:`button`,class:`btn primary`,id:`hero-sim-reveal-btn`,onClick:a[0]||=e=>j.value+=1},M(o(O)(`Simulate Fog Reveal`,`触发开雾坍缩`)),1),t(`a`,ec,M(o(O)(`3D VR Universe ↓`,`3D 宇宙星图 ↓`)),1)])]),t(`aside`,{class:d([`tactical-dock`,I.value]),id:`bids`},[t(`div`,tc,[t(`div`,nc,[t(`button`,{class:`tab`,id:`own`,type:`button`,role:`tab`,"aria-selected":String(!k.value),onClick:a[1]||=e=>k.value=!1},[a[8]||=t(`i`,{class:`sq`},null,-1),t(`span`,null,M(o(O)(`My bid`,`我的出价`)),1)],8,rc),t(`button`,{class:`tab`,id:`observer`,type:`button`,role:`tab`,"aria-selected":String(k.value),onClick:a[2]||=e=>k.value=!0},[a[9]||=t(`i`,{class:`sq sq-blue`},null,-1),t(`span`,null,M(o(O)(`Public`,`科学家视角`)),1)],8,ic)]),t(`span`,ac,[a[10]||=t(`i`,{class:`sq sq-pulse`},null,-1),t(`span`,oc,M(L.value),1)])]),t(`div`,sc,[k.value?(v(),p(`div`,cl,[a[15]||=t(`div`,{class:`watcher-price`},`0.1 tBNB`,-1),t(`div`,ll,[t(`div`,null,[t(`span`,null,M(o(O)(`Bid`,`出价`)),1),a[12]||=t(`strong`,null,`• • • •`,-1)]),t(`div`,null,[t(`span`,null,M(o(O)(`Side`,`阵营`)),1),a[13]||=t(`strong`,null,`• • • •`,-1)]),t(`div`,null,[a[14]||=t(`span`,null,`Nym`,-1),t(`strong`,null,M(B.value),1)])])])):(v(),p(`div`,cc,[t(`div`,lc,[t(`div`,uc,[t(`span`,dc,M(Math.round(_.value)),1),a[11]||=t(`em`,null,`%`,-1)]),t(`div`,el,[t(`strong`,null,M((_.value/1e3).toFixed(3))+` tBNB`,1),t(`span`,null,M(((100-_.value)/1e3).toFixed(3))+` `+M(o(O)(`refund`,`退回`)),1)])]),t(`div`,tl,[u(t(`input`,{id:`ratio`,class:`range-input`,type:`range`,min:`0`,max:`100`,step:`1`,"onUpdate:modelValue":a[3]||=e=>i.value=e,"aria-label":o(O)(`Bid percentage`,`出价比例`)},null,8,nl),[[h,i.value,void 0,{number:!0}]])]),t(`div`,rl,[t(`div`,il,[(v(),p(A,null,s([25,50,75,100],e=>t(`button`,{key:e,type:`button`,class:`preset-btn`,"aria-pressed":String(i.value===e),onClick:t=>i.value=e},M(e)+`% `,9,al)),64))]),t(`span`,ol,[t(`code`,sl,M(P.value),1)])])])),t(`div`,ul,[t(`button`,{type:`button`,class:`side side-red`,id:`red`,"aria-pressed":String(w.value===`red`),onClick:a[4]||=e=>w.value=`red`},[a[16]||=t(`i`,{class:`sq sq-red`},null,-1),t(`span`,null,M(o(O)(`Red · 1%/3%`,`红 · 1%/3% 燃烧`)),1)],8,dl),t(`button`,{type:`button`,class:`side side-blue`,id:`blue`,"aria-pressed":String(w.value===`blue`),onClick:a[5]||=e=>w.value=`blue`},[a[17]||=t(`i`,{class:`sq sq-blue`},null,-1),t(`span`,null,M(o(O)(`Blue · 1%/1%`,`蓝 · 1%/1% 厚池`)),1)],8,eu)]),t(`div`,tu,[t(`button`,{type:`button`,class:`btn primary`,id:`deposit-cover-btn`,onClick:a[6]||=(...e)=>o(C)&&o(C)(...e)},M(o(O)(`Deposit 0.1 tBNB`,`存入 0.1 tBNB`)),1)])]),t(`div`,nu,[t(`span`,ru,M(o(T).walletStatus||o(O)(`BSC 97 · Standard EVM`,`BSC 97 · 标准钱包`)),1),t(`span`,null,[a[18]||=n(`Nym `,-1),t(`strong`,iu,M(B.value),1),a[19]||=n(` · Vault `,-1),t(`strong`,au,M(R.value),1)])])],2)]),t(`div`,ou,[t(`span`,null,[a[20]||=t(`i`,{class:`sq`},null,-1),a[21]||=n(` BSC 97 · #`,-1),t(`strong`,su,M(z.value),1),n(` · `+M(o(O)(`Drag 360° Black Hole`,`拖拽 360° 环视黑洞`)),1)]),t(`a`,cu,M(o(O)(`Demo Film ↓`,`实机影片 ↓`)),1)])],2),t(`section`,lu,[t(`div`,uu,[t(`div`,null,[t(`div`,du,[a[23]||=t(`i`,{class:`sq`},null,-1),n(` `+M(o(O)(`360° VR Launchpad Universe`,`360° VR 宇宙发射星图`)),1)]),t(`h2`,ed,M(o(O)(`Every planet is a launched token.`,`每一颗星球，皆为实网代币。`)),1)]),t(`a`,td,M(o(O)(`Chain 97 Proofs ↗`,`实网凭证 ↗`)),1)]),l(cr)]),t(`section`,nd,[t(`div`,rd,[t(`div`,null,[t(`div`,id,[a[24]||=t(`i`,{class:`sq`},null,-1),n(` `+M(o(O)(`Whale Sniper vs Zama FHEVM`,`大户狙击 vs Zama FHE 攻防`)),1)]),t(`h2`,ad,M(o(O)(`Try to hijack the tokenomics.`,`亲手测试能否读秒翻盘。`)),1)]),t(`a`,od,M(o(O)(`4-Shield Tracer ↗`,`四层链路追踪 ↗`)),1)]),l(as)]),l(ca),l(ai),t(`section`,sd,[t(`div`,cd,[t(`div`,null,[t(`div`,ld,[a[25]||=t(`i`,{class:`sq`},null,-1),n(` `+M(o(O)(`Labs & Brand Kit`,`交互实验室与品牌资产`)),1)]),t(`h2`,ud,M(o(O)(`Explore the protocol.`,`直达实网验证与资产下载。`)),1)]),t(`div`,dd,[t(`a`,ef,M(o(O)(`Privacy ↗`,`隐私追踪 ↗`)),1),t(`a`,tf,M(o(O)(`Vault ↗`,`税收金库 ↗`)),1),t(`a`,nf,M(o(O)(`Judge 60s ↗`,`60 秒验真 ↗`)),1)])]),a[26]||=r(`<div class="brand-grid"><a class="brand-card" href="/assets/foglaunch-logo.png" download="FOG-LAUNCH-Logo.png"><img src="/assets/foglaunch-logo.png" alt="FOG LAUNCH official amber emblem" width="64" height="64"><span>Logo PNG ↓</span></a><a class="brand-card" href="/assets/foglaunch-transparent.png" download="FOG-LAUNCH-Transparent.png"><img src="/assets/foglaunch-transparent.png" alt="FOG LAUNCH transparent mark" width="64" height="64"><span>Transparent ↓</span></a><a class="brand-card" href="/assets/foglaunch-stacked.png" download="FOG-LAUNCH-Stacked.png"><img src="/assets/foglaunch-stacked.png" alt="FOG LAUNCH stacked lockup" width="64" height="64"><span>Stacked ↓</span></a><a class="brand-card" href="/assets/foglaunch-banner.jpg" download="FOG-LAUNCH-Banner.jpg"><img src="/assets/foglaunch-banner.jpg" alt="FOG LAUNCH widescreen banner" width="64" height="64"><span>Banner JPG ↓</span></a></div>`,1)])]),l(E)],64))}}).mount(`#app`);