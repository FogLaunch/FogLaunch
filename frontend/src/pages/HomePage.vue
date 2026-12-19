<template>
  <SiteHeader active="home" />
  <main id="main-content">
    <!-- FULL-BLEED 100DVH INTERACTIVE 3D NEBULA SINGULARITY STAGE -->
    <section class="hero hero-immersive" :class="themeClass" id="launch" aria-labelledby="title">
      <ThreeHeroCore :ratio="ratio" :faction="faction" :observer="observer" :reveal-trigger="revealCount" />
      <div class="hero-vignette" aria-hidden="true"></div>

      <div class="hero-stage-overlay">
        <div class="hero-editorial">
          <div class="hero-kicker">
            <i class="sq sq-pulse"></i>
            <span>{{ tr('BNB PRIVACY HACKATHON · FLAP × ZAMA FHEVM × NYM · LIVE v1.2.2', 'BNB 隐私黑客松 · FLAP × ZAMA FHEVM × NYM · 实网 v1.2.2') }}</span>
          </div>
          <h1 id="title">
            {{ tr('Bid in privacy.', '隐私认购，') }}
            <span class="title-accent">{{ tr('Shape the token.', '隐私治理代币的未来。') }}</span>
          </h1>
          <p class="hero-sub">
            {{ tr('Two factions. One token. No one knows which way it launches. Drag the 3D nebula, dial your sealed Zama FHE bid, and watch the singularity react live.', '两大阵营，一枚代币。开雾之前，没人知道它将以何种方式诞生。拖拽 360° 3D 星云奇点，调校你的 Zama FHE 加密出价与阵营立场。') }}
          </p>

          <div class="hero-quick-bar">
            <button type="button" class="btn primary" id="hero-sim-reveal-btn" @click="revealCount += 1">
              {{ tr('Simulate Fog Reveal', '触发 3D 开雾坍缩') }}
            </button>
            <a class="btn" href="#universe">
              {{ tr('Enter 3D VR Universe ↓', '进入 3D VR 宇宙星图 ↓') }}
            </a>
            <a class="btn" href="#cinema">
              {{ tr('Watch Demo Film', '观看实机影片') }}
            </a>
          </div>
        </div>

        <!-- Sleek Floating Tactical Bid Dock -->
        <aside class="tactical-dock" :class="themeClass" id="bids">
          <div class="console-bar">
            <div class="tabs" role="tablist" aria-label="Bid visibility">
              <button class="tab" id="own" type="button" role="tab" :aria-selected="String(!observer)" @click="observer = false">
                <i class="sq"></i>
                <span>{{ tr('My bid', '我的出价') }}</span>
              </button>
              <button class="tab" id="observer" type="button" role="tab" :aria-selected="String(observer)" @click="observer = true">
                <i class="sq sq-blue"></i>
                <span>{{ tr('Public view', '科学家视角') }}</span>
              </button>
            </div>
            <span class="live-mode-pill">
              <i class="sq sq-pulse"></i>
              <span id="console-live-mode">{{ liveModeText }}</span>
            </span>
          </div>

          <div class="dock-body">
            <div v-if="!observer" id="ownPanel" role="tabpanel">
              <div class="bid-header">
                <div class="bid-big">
                  <span id="percent">{{ Math.round(displayRatio) }}</span><em>%</em>
                </div>
                <div class="bid-quotes">
                  <strong>{{ (displayRatio / 1000).toFixed(3) }} tBNB</strong>
                  <span>{{ ((100 - displayRatio) / 1000).toFixed(3) }} {{ tr('tBNB refund', 'tBNB 退回') }}</span>
                </div>
              </div>
              <div class="range-wrap">
                <input
                  id="ratio"
                  class="range-input"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  v-model.number="ratio"
                  :aria-label="tr('Bid percentage', '出价比例')"
                >
              </div>
              <div class="preset-row">
                <div class="preset-group" role="group" aria-label="Quick bid presets">
                  <button
                    v-for="p in [25, 50, 75, 100]"
                    :key="p"
                    type="button"
                    class="preset-btn"
                    :aria-pressed="String(ratio === p)"
                    @click="ratio = p"
                  >
                    {{ p }}%
                  </button>
                </div>
                <span class="cipher-handle-line">
                  <code id="cipher-preview-hex">{{ cipherHandle }}</code>
                </span>
              </div>
            </div>

            <div v-else id="publicPanel" class="public-watcher" role="tabpanel">
              <div class="watcher-price">0.1 tBNB</div>
              <div class="watcher-grid">
                <div><span>{{ tr('Bid', '出价') }}</span><strong>• • • • • •</strong></div>
                <div><span>{{ tr('Faction', '阵营') }}</span><strong>• • • • • •</strong></div>
                <div><span>{{ tr('Nym Exit', 'Nym 出口') }}</span><strong>{{ nymExitIp }}</strong></div>
              </div>
              <div class="watcher-note">
                {{ tr('MEV bots see uniform 0.1 tBNB cover only — zero size or faction leakage.', 'MEV 仅见等额 0.1 tBNB 押金，完全看不到买量与红蓝阵营。') }}
              </div>
            </div>

            <div class="faction-row" role="group" aria-label="Faction">
              <button type="button" class="side side-red" id="red" :aria-pressed="String(faction === 'red')" @click="faction = 'red'">
                <i class="sq sq-red"></i>
                <span>{{ tr('Red · 1%/3% Burn', '红队 · 1%/3% 燃烧') }}</span>
              </button>
              <button type="button" class="side side-blue" id="blue" :aria-pressed="String(faction === 'blue')" @click="faction = 'blue'">
                <i class="sq sq-blue"></i>
                <span>{{ tr('Blue · 1%/1% LP', '蓝队 · 1%/1% 厚池') }}</span>
              </button>
            </div>

            <div class="action-row">
              <button type="button" class="btn primary" id="deposit-cover-btn" @click="sendDepositCoverTx">
                {{ tr('Deposit 0.1 tBNB on BSC 97', '在 BSC 97 存入 0.1 tBNB') }}
              </button>
            </div>

            <div class="rule-bar" id="faction-rule-bar" aria-live="polite">
              <span class="rule-pill" :class="faction === 'blue' ? 'rule-blue' : 'rule-red'">
                {{ faction === 'blue' ? tr('BLUE WINS · DEEP LIQUIDITY', '蓝队胜出 · 低税厚池模型') : tr('RED WINS · DEFLATION BURN', '红队胜出 · 通缩燃烧模型') }}
              </span>
              <span class="rule-desc">
                {{ faction === 'blue'
                  ? tr('1% Buy / 1% Sell · 60% Auto-LP + 40% FogVault · enforced by v1.2.2', '1% 买 / 1% 卖 · 60% 自动注入 LP + 40% FogVault · v1.2.2 链上锁死')
                  : tr('1% Buy / 3% Sell · 60% Buyback-Burn + 40% FogVault · enforced by v1.2.2', '1% 买 / 3% 卖 · 60% 回购销毁 + 40% FogVault · v1.2.2 链上锁死')
                }}
              </span>
            </div>
          </div>

          <div class="console-foot">
            <span id="wallet-status-line">{{ fogStore.walletStatus || tr('EVM signer · BSC 97', 'EVM 钱包 · BSC 97') }}</span>
            <span>Nym <strong id="nym-exit-ip">{{ nymExitIp }}</strong> · Vault <strong id="hero-vault">{{ vaultText }}</strong></span>
          </div>
        </aside>
      </div>

      <div class="hero-footline">
        <span><i class="sq"></i> BSC Testnet · 97 · Block <strong id="hero-block">{{ blockText }}</strong> · {{ tr('Drag 360° Background to Orbit Singularity', '拖拽任意背景 360° 环视星云奇点') }}</span>
        <a href="#governance">{{ tr('Test Whale Attack Simulator ↓', '体验大户狙击攻防模拟 ↓') }}</a>
      </div>
    </section>

    <div class="protocol-marquee" aria-hidden="true">
      <div class="marquee-track">
        <span>RED FACTION · 1% BUY / 3% SELL · 60% DEFLATION BURN</span>
        <span>BLUE FACTION · 1% BUY / 1% SELL · 60% AUTO-LP</span>
        <span>ZAMA FHEVM EUINT64 SEALED GOVERNANCE</span>
        <span>FLAP POOL LAUNCH VANITY 7777 · ATOMIC</span>
        <span>NYM 5-HOP MIXNET · ZERO APP BYPASS</span>
        <span>ERC-5564 STEALTH VAULT · EIP-712 BOUND v1.2.2</span>
        <span>RED FACTION · 1% BUY / 3% SELL · 60% DEFLATION BURN</span>
        <span>BLUE FACTION · 1% BUY / 1% SELL · 60% AUTO-LP</span>
        <span>ZAMA FHEVM EUINT64 SEALED GOVERNANCE</span>
        <span>FLAP POOL LAUNCH VANITY 7777 · ATOMIC</span>
        <span>NYM 5-HOP MIXNET · ZERO APP BYPASS</span>
        <span>ERC-5564 STEALTH VAULT · EIP-712 BOUND v1.2.2</span>
      </div>
    </div>

    <!-- INTERACTIVE WHALE ATTACK vs ZAMA FHE GOVERNANCE LAB -->
    <section class="chapter chapter-animate" id="governance" aria-labelledby="govTitle">
      <div class="section-head">
        <div>
          <div class="eyebrow">
            <i class="sq"></i>
            <span>{{ tr('Interactive Attack Lab · Private Launch × Private Governance', '交互攻防实验室 · 隐私发射 × 隐私治理') }}</span>
          </div>
          <h2 id="govTitle">{{ tr('Try to hijack the launch — with and without Zama FHE.', '亲手模拟大户读秒翻盘：对比明牌投票与 Zama FHE 加密治理。') }}</h2>
        </div>
        <a class="btn" href="/judge">{{ tr('Verify v1.2.2 Receipts ↗', '核验 v1.2.2 实网回执 ↗') }}</a>
      </div>
      <p class="lead">
        {{ tr('Both Flap tokenomics presets are locked inside ', '两套 Flap 经济模型在发币前即锁死于 ') }}<code>FogLauncher v1.2.2</code>{{ tr('. Test how a whale flips a public vote in 1 block — then switch to Zama FHE Sealed mode where live scores stay encrypted until KMS reveal.', '。点击下方按钮亲测明牌投票如何被大户一击劫持，再切换至 Zama FHE 加密模式感受全盲开雾锁定。') }}
      </p>

      <FheAttackSim />
    </section>

    <!-- 360° VR COSMIC NEBULA UNIVERSE -->
    <section class="chapter chapter-wide chapter-animate" id="universe" aria-labelledby="universeTitle">
      <div class="section-head">
        <div>
          <div class="eyebrow">
            <i class="sq"></i>
            <span>{{ tr('360° VR Cosmic Launchpad Universe · Click Any Planet', '360° VR 宇宙发射星图 · 点击任意星球推进检视') }}</span>
          </div>
          <h2 id="universeTitle">{{ tr('Every planet is a launched or sealed token.', '每一颗星球，都是一枚真实发射或认购中的代币。') }}</h2>
        </div>
        <a class="btn" href="/judge">{{ tr('Inspect Live Chain 97 Receipts ↗', '查看全部实网闭环交易 ↗') }}</a>
      </div>
      <p class="lead">
        {{ tr('Volcanic red worlds encode deflationary burn tokens, sapphire worlds encode deep-liquidity tokens, and veiled amber worlds mark active sealed-bid campaigns. Drag 360°, scroll to zoom, or enter Fullscreen VR.', '火山熔岩红星代表通缩燃烧型代币，蓝宝石海洋星代表低税厚池型代币，鎏金迷雾星代表秘密认购中项目。支持 360° 自由环视、滚轮缩放与全屏 VR。') }}
      </p>
      <ThreeUniverseMap />
    </section>

    <!-- 3D VOLUMETRIC WORMHOLE TRADE ARENA -->
    <TradeArena />

    <!-- NARRATED DEMO FILM CINEMA -->
    <CinemaTheater />

    <!-- ECOSYSTEM EXPLORER & PRESS KIT -->
    <section class="chapter chapter-animate" id="brand" aria-labelledby="brandTitle">
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq"></i> {{ tr('Deep-Dive Interactive Labs & Press Kit', '深入四大交互实验室与官方视觉资产') }}</div>
          <h2 id="brandTitle">{{ tr('Trace packets, test stealth payouts, or verify chain 97.', '追踪加密链路、演练隐身领奖，或 60 秒独立验真。') }}</h2>
        </div>
        <div class="arena-btn-group">
          <a class="btn" href="/privacy">{{ tr('Privacy Packet Tracer ↗', '隐私链路追踪器 ↗') }}</a>
          <a class="btn" href="/vault">{{ tr('Tax Vault & Stealth Lab ↗', '税收金库实验室 ↗') }}</a>
          <a class="btn primary" href="/judge">{{ tr('Judge 60s Verifier ↗', '60 秒评委验真台 ↗') }}</a>
        </div>
      </div>
      <div class="brand-grid">
        <a class="brand-card" href="/assets/foglaunch-logo.png" download="FOG-LAUNCH-Logo.png">
          <img src="/assets/foglaunch-logo.png" alt="FOG LAUNCH official amber emblem" width="64" height="64">
          <span>Logo PNG · 1000×1000 ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-transparent.png" download="FOG-LAUNCH-Transparent.png">
          <img src="/assets/foglaunch-transparent.png" alt="FOG LAUNCH transparent mark" width="64" height="64">
          <span>Transparent PNG ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-stacked.png" download="FOG-LAUNCH-Stacked.png">
          <img src="/assets/foglaunch-stacked.png" alt="FOG LAUNCH stacked lockup" width="64" height="64">
          <span>Stacked PNG ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-banner.jpg" download="FOG-LAUNCH-Banner.jpg">
          <img src="/assets/foglaunch-banner.jpg" alt="FOG LAUNCH widescreen banner" width="64" height="64">
          <span>Banner JPG · 1500×500 ↓</span>
        </a>
      </div>
    </section>
  </main>
  <SiteFooter />
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { animate } from 'animejs';
import SiteHeader from '../components/SiteHeader.vue';
import SiteFooter from '../components/SiteFooter.vue';
import ThreeHeroCore from '../components/ThreeHeroCore.vue';
import ThreeUniverseMap from '../components/ThreeUniverseMap.vue';
import CinemaTheater from '../components/CinemaTheater.vue';
import TradeArena from '../components/TradeArena.vue';
import FheAttackSim from '../components/FheAttackSim.vue';
import {
  fogStore,
  formatWeiToBnb,
  isReducedMotion,
  loadNymReport,
  sendDepositCoverTx,
  sha256Hex,
  startChainPolling,
  tr,
} from '../lib/protocol.js';

const ratio = ref(65);
const displayRatio = ref(65);
const faction = ref('red');
const observer = ref(false);
const revealCount = ref(0);
const cipherHandle = ref('0x0febf30a0fed...19c9');

const tickerObj = { val: 65 };
watch(ratio, async (next) => {
  const digest = await sha256Hex(`foglaunch:euint64:97:${next}:${faction.value}`);
  cipherHandle.value = `0x${digest.slice(0, 12)}...${digest.slice(-4)}`;
  if (isReducedMotion()) {
    displayRatio.value = next;
    return;
  }
  animate(tickerObj, {
    val: next,
    duration: 280,
    ease: 'outQuart',
    onUpdate: () => {
      displayRatio.value = tickerObj.val;
    },
  });
});

watch(faction, async () => {
  const digest = await sha256Hex(`foglaunch:euint64:97:${ratio.value}:${faction.value}`);
  cipherHandle.value = `0x${digest.slice(0, 12)}...${digest.slice(-4)}`;
});

const themeClass = computed(() =>
  observer.value ? 'theme-fog' : faction.value === 'blue' ? 'theme-blue' : 'theme-red',
);

const liveModeText = computed(() => {
  if (!fogStore.campaign) return 'BSC 97 · LIVE';
  const phase = String(fogStore.campaign.phase || 'LIVE').toUpperCase();
  return `97 · ${phase} (${fogStore.campaign.participantCount ?? 0})`;
});

const vaultText = computed(() =>
  fogStore.campaign ? formatWeiToBnb(fogStore.campaign.vaultBalanceWei) : '—',
);

const blockText = computed(() =>
  fogStore.blockNumber ? fogStore.blockNumber.toLocaleString('en-US') : '—',
);

const nymExitIp = computed(() => fogStore.nymReport?.sourceIpCheck?.mixnetIp || '—');

onMounted(async () => {
  startChainPolling();
  loadNymReport();
  const digest = await sha256Hex(`foglaunch:euint64:97:${ratio.value}:${faction.value}`);
  cipherHandle.value = `0x${digest.slice(0, 12)}...${digest.slice(-4)}`;
});
</script>
