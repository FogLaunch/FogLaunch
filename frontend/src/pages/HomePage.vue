<template>
  <SiteHeader active="home" />
  <main id="main-content">
    <!-- FULL-BLEED 100DVH RAY-MARCHED GARGANTUA BLACK HOLE STAGE -->
    <section class="hero hero-immersive" :class="themeClass" id="launch" aria-labelledby="title">
      <ThreeHeroCore :ratio="ratio" :faction="faction" :observer="observer" :reveal-trigger="revealCount" />
      <div class="hero-vignette" aria-hidden="true"></div>

      <div class="hero-stage-overlay">
        <div class="hero-editorial">
          <div class="hero-kicker">
            <i class="sq sq-pulse"></i>
            <span>FLAP × ZAMA FHEVM × NYM · v1.2.2</span>
          </div>
          <h1 id="title">
            {{ tr('Bid in privacy.', '隐私认购，') }}
            <span class="title-accent">{{ tr('Shape the token.', '重塑代币基因。') }}</span>
          </h1>
          <div class="hero-quick-bar">
            <button type="button" class="btn primary" id="hero-sim-reveal-btn" @click="revealCount += 1">
              {{ tr('Simulate Fog Reveal', '触发开雾坍缩') }}
            </button>
            <a class="btn" href="#universe">
              {{ tr('3D VR Universe ↓', '3D 宇宙星图 ↓') }}
            </a>
          </div>
        </div>

        <!-- Minimal Floating Tactical Bid Dock -->
        <aside class="tactical-dock" :class="themeClass" id="bids">
          <div class="console-bar">
            <div class="tabs" role="tablist" aria-label="Bid visibility">
              <button class="tab" id="own" type="button" role="tab" :aria-selected="String(!observer)" @click="observer = false">
                <i class="sq"></i>
                <span>{{ tr('My bid', '我的出价') }}</span>
              </button>
              <button class="tab" id="observer" type="button" role="tab" :aria-selected="String(observer)" @click="observer = true">
                <i class="sq sq-blue"></i>
                <span>{{ tr('Public', '科学家视角') }}</span>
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
                  <span>{{ ((100 - displayRatio) / 1000).toFixed(3) }} {{ tr('refund', '退回') }}</span>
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
                <div><span>{{ tr('Bid', '出价') }}</span><strong>• • • •</strong></div>
                <div><span>{{ tr('Side', '阵营') }}</span><strong>• • • •</strong></div>
                <div><span>Nym</span><strong>{{ nymExitIp }}</strong></div>
              </div>
            </div>

            <div class="faction-row" role="group" aria-label="Faction">
              <button type="button" class="side side-red" id="red" :aria-pressed="String(faction === 'red')" @click="faction = 'red'">
                <i class="sq sq-red"></i>
                <span>{{ tr('Red · 1%/3%', '红 · 1%/3% 燃烧') }}</span>
              </button>
              <button type="button" class="side side-blue" id="blue" :aria-pressed="String(faction === 'blue')" @click="faction = 'blue'">
                <i class="sq sq-blue"></i>
                <span>{{ tr('Blue · 1%/1%', '蓝 · 1%/1% 厚池') }}</span>
              </button>
            </div>

            <div class="action-row">
              <button type="button" class="btn primary" id="deposit-cover-btn" @click="sendDepositCoverTx">
                {{ tr('Deposit 0.1 tBNB', '存入 0.1 tBNB') }}
              </button>
            </div>
          </div>

          <div class="console-foot">
            <span id="wallet-status-line">{{ fogStore.walletStatus || tr('BSC 97 · Standard EVM', 'BSC 97 · 标准钱包') }}</span>
            <span>Nym <strong id="nym-exit-ip">{{ nymExitIp }}</strong> · Vault <strong id="hero-vault">{{ vaultText }}</strong></span>
          </div>
        </aside>
      </div>

      <div class="hero-footline">
        <span><i class="sq"></i> BSC 97 · #<strong id="hero-block">{{ blockText }}</strong> · {{ tr('Drag 360° Black Hole', '拖拽 360° 环视黑洞') }}</span>
        <a href="#cinema">{{ tr('Demo Film ↓', '实机影片 ↓') }}</a>
      </div>
    </section>

    <!-- FULL-WIDTH 360° VR COSMIC NEBULA UNIVERSE -->
    <section class="chapter chapter-wide chapter-animate" id="universe" aria-labelledby="universeTitle">
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq"></i> {{ tr('360° VR Launchpad Universe', '360° VR 宇宙发射星图') }}</div>
          <h2 id="universeTitle">{{ tr('Every planet is a launched token.', '每一颗星球，皆为实网代币。') }}</h2>
        </div>
        <a class="btn" href="/judge">{{ tr('Chain 97 Proofs ↗', '实网凭证 ↗') }}</a>
      </div>
      <ThreeUniverseMap />
    </section>

    <!-- INTERACTIVE WHALE SNIPER vs ZAMA FHE LAB (ZERO PROSE WALL) -->
    <section class="chapter chapter-animate" id="governance" aria-labelledby="govTitle">
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq"></i> {{ tr('Whale Sniper vs Zama FHEVM', '大户狙击 vs Zama FHE 攻防') }}</div>
          <h2 id="govTitle">{{ tr('Try to hijack the tokenomics.', '亲手测试能否读秒翻盘。') }}</h2>
        </div>
        <a class="btn" href="/privacy">{{ tr('4-Shield Tracer ↗', '四层链路追踪 ↗') }}</a>
      </div>
      <FheAttackSim />
    </section>

    <!-- FULL-WIDTH 3D LASER WORMHOLE ARENA -->
    <TradeArena />

    <!-- FULL-WIDTH NARRATED DEMO FILM CINEMA -->
    <CinemaTheater />

    <!-- MINIMAL EXPLORER & PRESS KIT -->
    <section class="chapter chapter-animate" id="brand" aria-labelledby="brandTitle">
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq"></i> {{ tr('Labs & Brand Kit', '交互实验室与品牌资产') }}</div>
          <h2 id="brandTitle">{{ tr('Explore the protocol.', '直达实网验证与资产下载。') }}</h2>
        </div>
        <div class="arena-btn-group">
          <a class="btn" href="/privacy">{{ tr('Privacy ↗', '隐私追踪 ↗') }}</a>
          <a class="btn" href="/vault">{{ tr('Vault ↗', '税收金库 ↗') }}</a>
          <a class="btn primary" href="/judge">{{ tr('Judge 60s ↗', '60 秒验真 ↗') }}</a>
        </div>
      </div>
      <div class="brand-grid">
        <a class="brand-card" href="/assets/foglaunch-logo.png" download="FOG-LAUNCH-Logo.png">
          <img src="/assets/foglaunch-logo.png" alt="FOG LAUNCH official amber emblem" width="64" height="64">
          <span>Logo PNG ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-transparent.png" download="FOG-LAUNCH-Transparent.png">
          <img src="/assets/foglaunch-transparent.png" alt="FOG LAUNCH transparent mark" width="64" height="64">
          <span>Transparent ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-stacked.png" download="FOG-LAUNCH-Stacked.png">
          <img src="/assets/foglaunch-stacked.png" alt="FOG LAUNCH stacked lockup" width="64" height="64">
          <span>Stacked ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-banner.jpg" download="FOG-LAUNCH-Banner.jpg">
          <img src="/assets/foglaunch-banner.jpg" alt="FOG LAUNCH widescreen banner" width="64" height="64">
          <span>Banner JPG ↓</span>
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
