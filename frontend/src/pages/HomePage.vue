<template>
  <SiteHeader active="home" />
  <main id="main-content">
    <section class="hero" :class="themeClass" id="launch" aria-labelledby="title">
      <div class="hero-bg" aria-hidden="true">
        <video
          ref="heroVideo"
          class="ambient-video"
          autoplay
          muted
          loop
          playsinline
          preload="auto"
          poster="/media/hero-poster.jpg"
        >
          <source src="/media/hero-fog-loop.mp4" type="video/mp4">
        </video>
        <div class="hero-wash"></div>
        <div class="hero-grid-overlay"></div>
      </div>

      <div class="hero-inner">
        <div class="hero-head">
          <div class="hero-kicker">
            <i class="sq sq-pulse"></i>
            <span>{{ tr('BNB PRIVACY HACKATHON · FLAP × ZAMA FHEVM × NYM · LIVE v1.2.2', 'BNB 隐私黑客松 · FLAP × ZAMA FHEVM × NYM · 实网 v1.2.2') }}</span>
          </div>
          <h1 id="title">
            {{ tr('Bid in privacy.', '隐私认购，') }}
            <span class="title-accent">{{ tr('Shape the token.', '隐私治理代币的未来。') }}</span>
          </h1>
          <p class="hero-sub">
            {{ tr('Two factions. One token. No one knows which way it launches. Deposit 0.1 tBNB and cast a Zama FHE sealed vote to lock live Flap tokenomics on-chain.', '两大阵营，一枚代币。开雾之前，没人知道它将以何种方式诞生。每人存入等额 0.1 tBNB，通过 Zama FHE 加密投票决定发射税率与资金模型。') }}
          </p>
        </div>

        <div class="glass-frame console" :class="themeClass" id="bids">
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

          <div class="console-split">
            <div>
              <div v-if="!observer" id="ownPanel" role="tabpanel">
                <div class="bid-header">
                  <div class="bid-big">
                    <span id="percent">{{ Math.round(displayRatio) }}</span><em>%</em>
                  </div>
                  <div class="bid-quotes">
                    <strong>{{ (displayRatio / 1000).toFixed(3) }} tBNB</strong>
                    <span>{{ ((100 - displayRatio) / 1000).toFixed(3) }} {{ tr('tBNB back', 'tBNB 退回') }}</span>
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
                    {{ tr('euint64 preview', '本地密文句柄') }} <code id="cipher-preview-hex">{{ cipherHandle }}</code>
                  </span>
                </div>
              </div>

              <div v-else id="publicPanel" class="public-watcher" role="tabpanel">
                <div class="watcher-price">0.1 tBNB</div>
                <div class="watcher-grid">
                  <div><span>{{ tr('Bid', '出价') }}</span><strong>• • • • • •</strong></div>
                  <div><span>{{ tr('Faction', '阵营') }}</span><strong>• • • • • •</strong></div>
                  <div><span>{{ tr('Nym Exit IP', 'Nym 出口 IP') }}</span><strong>{{ nymExitIp }}</strong></div>
                </div>
                <div class="watcher-note">
                  {{ tr('MEV bots see uniform 0.1 tBNB cover only — zero bid size or Red/Blue leakage.', 'MEV / 科学家仅见等额 0.1 tBNB 押金，完全看不到认购额与红蓝立场。') }}
                </div>
              </div>

              <div class="faction-row" role="group" aria-label="Faction">
                <button type="button" class="side side-red" id="red" :aria-pressed="String(faction === 'red')" @click="faction = 'red'">
                  <i class="sq sq-red"></i>
                  <span>{{ tr('Red · Burn 1%/3%', '红队 · 1%/3% 燃烧') }}</span>
                </button>
                <button type="button" class="side side-blue" id="blue" :aria-pressed="String(faction === 'blue')" @click="faction = 'blue'">
                  <i class="sq sq-blue"></i>
                  <span>{{ tr('Blue · LP 1%/1%', '蓝队 · 1%/1% 厚池') }}</span>
                </button>
              </div>

              <div class="action-row">
                <button type="button" class="btn" id="deposit-cover-btn" @click="sendDepositCoverTx">
                  {{ tr('Deposit 0.1 tBNB', '存入 0.1 tBNB') }}
                </button>
                <a class="btn primary" href="#universe">
                  <span>{{ tr('Explore 3D Universe', '探索 3D 宇宙星图') }}</span>
                  <span aria-hidden="true">↓</span>
                </a>
              </div>

              <div class="rule-bar" id="faction-rule-bar" aria-live="polite">
                <span class="rule-pill" :class="faction === 'blue' ? 'rule-blue' : 'rule-red'">
                  {{ faction === 'blue' ? tr('BLUE WINS · DEEP LIQUIDITY', '蓝队胜出 · 低税厚池模型') : tr('RED WINS · DEFLATION BURN', '红队胜出 · 通缩燃烧模型') }}
                </span>
                <span class="rule-desc">
                  {{ faction === 'blue'
                    ? tr('1% Buy / 1% Sell · 60% Auto-LP (LP_BPS) + 40% FogVault (enforced on-chain by v1.2.2)', '1% 买税 / 1% 卖税 · 60% 自动注入 LP + 40% 进 FogVault（合约 v1.2.2 链上强制执行）')
                    : tr('1% Buy / 3% Sell · 60% Buyback-Burn (DEFLATION) + 40% FogVault (enforced on-chain by v1.2.2)', '1% 买税 / 3% 卖税 · 60% 回购销毁 (DEFLATION) + 40% 进 FogVault（合约 v1.2.2 链上强制执行）')
                  }}
                </span>
              </div>
            </div>

            <ThreeHeroCore :ratio="ratio" :faction="faction" :observer="observer" />
          </div>

          <div class="console-foot">
            <span id="wallet-status-line">{{ fogStore.walletStatus || tr('Standard EVM signer · BSC Testnet 97 only', '标准 EVM 钱包 · 仅限 BSC 测试网 97') }}</span>
            <span>Nym <strong id="nym-exit-ip">{{ nymExitIp }}</strong> · Vault <strong id="hero-vault">{{ vaultText }}</strong></span>
          </div>
        </div>
      </div>

      <div class="hero-footline">
        <span><i class="sq"></i> BSC Testnet · 97 · Block <strong id="hero-block">{{ blockText }}</strong></span>
        <a href="#cinema">{{ tr('Watch Demo Film ↓', '观看实机演示影片 ↓') }}</a>
      </div>
    </section>

    <div class="protocol-marquee" aria-hidden="true">
      <div class="marquee-track">
        <span>🔴 RED FACTION · 1% BUY / 3% SELL · 60% DEFLATION BURN</span>
        <span>🔵 BLUE FACTION · 1% BUY / 1% SELL · 60% AUTO-LP</span>
        <span>⚡ ZAMA FHEVM EUINT64 SEALED GOVERNANCE</span>
        <span>🛡️ FLAP POOL LAUNCH VANITY 7777 · ATOMIC</span>
        <span>🌐 NYM 5-HOP MIXNET · ZERO APP BYPASS</span>
        <span>👻 ERC-5564 STEALTH VAULT · EIP-712 BOUND v1.2.2</span>
        <span>🔴 RED FACTION · 1% BUY / 3% SELL · 60% DEFLATION BURN</span>
        <span>🔵 BLUE FACTION · 1% BUY / 1% SELL · 60% AUTO-LP</span>
        <span>⚡ ZAMA FHEVM EUINT64 SEALED GOVERNANCE</span>
        <span>🛡️ FLAP POOL LAUNCH VANITY 7777 · ATOMIC</span>
        <span>🌐 NYM 5-HOP MIXNET · ZERO APP BYPASS</span>
        <span>👻 ERC-5564 STEALTH VAULT · EIP-712 BOUND v1.2.2</span>
      </div>
    </div>

    <CinemaTheater />

    <section class="chapter chapter-animate" id="governance" aria-labelledby="govTitle">
      <div class="eyebrow">
        <i class="sq"></i>
        <span>{{ tr('Core Innovation · Private Launch × Private Governance', '核心创新 · 隐私发射 × 隐私治理') }}</span>
      </div>
      <h2 id="govTitle">{{ tr("Two factions decide the token's economic DNA.", '两大阵营，决定代币诞生的经济法则。') }}</h2>
      <p class="lead">
        {{ tr('Both Flap tokenomics presets are locked inside ', '开发者在发射前将两套 Flap 经济模型锁入 ') }}<code>FogLauncher v1.2.2</code>{{ tr('. Individual votes and running totals stay encrypted under Zama FHEVM until KMS reveal, when the contract enforces the matching Flap ', ' 合约。认购期间所有出价与实时比分由 Zama FHEVM 全程加密；开雾后合约按 KMS 验签胜出阵营强制执行对应 Flap ') }}<code>feeConfigs</code>{{ tr(' on-chain. An exact tie awards RED.', '，连项目方也无法篡改。平票归红队。') }}
      </p>

      <div class="scene-banner">
        <video
          ref="forgeVideo"
          autoplay
          muted
          loop
          playsinline
          preload="metadata"
          poster="/assets/scene-faction-forge.webp"
        >
          <source src="/media/forge-collision-loop.mp4" type="video/mp4">
        </video>
        <div class="scene-banner-scrim">
          <span class="scene-caption">{{ tr('RED DEFLATION VORTEX × BLUE LIQUIDITY WAVE → SINGLE ATOMIC FLAP TOKEN', '红队通缩漩涡 × 蓝队厚池光潮 → 原子铸造唯一 Flap 代币') }}</span>
          <a class="mini-btn" href="/judge">{{ tr('Verify v1.2.2 Receipts ↗', '核验 v1.2.2 实网回执 ↗') }}</a>
        </div>
      </div>

      <div class="two-col">
        <article class="panel-card card-red">
          <span class="rule-pill rule-red">{{ tr('RED FACTION · DEFLATION NEBULA', '红队胜出 · 红色星云') }}</span>
          <h3>{{ tr('Deflationary Burn (1% Buy / 3% Sell)', '通缩燃烧型（1% 买 / 3% 卖）') }}</h3>
          <p>
            <code>60%</code> {{ tr('routes to Flap ', '税收自动进入 Flap ') }}<code>DEFLATION</code> {{ tr('for continuous buyback-and-burn; ', '插槽执行回购销毁；') }}<code>40%</code> {{ tr('streams into ', '税收注入 ') }}<code>FogVault</code> {{ tr('for ERC-5564 stealth claims.', '供 ERC-5564 隐身领奖。') }}
          </p>
        </article>
        <article class="panel-card card-blue">
          <span class="rule-pill rule-blue">{{ tr('BLUE FACTION · DEEP LIQUIDITY', '蓝队胜出 · 蓝色星云') }}</span>
          <h3>{{ tr('Deep Liquidity (1% Buy / 1% Sell)', '低税厚池型（1% 买 / 1% 卖）') }}</h3>
          <p>
            <code>60%</code> {{ tr('routes to Flap ', '税收自动进入 Flap ') }}<code>LP_BPS</code> {{ tr('to auto-compound PancakeSwap V2 pool depth; ', '插槽持续增厚 PancakeSwap V2 深度；') }}<code>40%</code> {{ tr('streams into ', '税收注入 ') }}<code>FogVault</code> {{ tr('for ERC-5564 stealth claims.', '供 ERC-5564 隐身领奖。') }}
          </p>
        </article>
      </div>

      <div class="two-col">
        <article class="panel-card">
          <span class="eyebrow"><i class="sq sq-red"></i> {{ tr('PUBLIC GOVERNANCE (WITHOUT FHE)', '明牌投票的四大死穴') }}</span>
          <h3>{{ tr('Why Public Tokenomics Votes Break', '没有 FHE，投票形同虚设') }}</h3>
          <ul class="check-list">
            <li>{{ tr('Whales watch live scores and calculate exact last-second flip margins', '大户实时盯盘比分，读秒精准计算翻盘票数强行逆转') }}</li>
            <li>{{ tr('Deployers observe live gaps and shift funds to rig the outcome', '项目方根据公开差距临时调动资金操纵最终税率') }}</li>
            <li>{{ tr('Retail herds behind the visible leader instead of true conviction', '散户盲目跟风领先方，失去真实社区偏好表达') }}</li>
            <li>{{ tr('MEV bots front-run the winning tax regime before the pool opens', 'MEV 机器人提前预判通缩或厚池属性抢跑埋伏') }}</li>
          </ul>
        </article>
        <article class="panel-card card-gold">
          <span class="eyebrow"><i class="sq sq-ok"></i> FOGLAUNCH + ZAMA FHEVM v1.2.2</span>
          <h3>{{ tr('Sealed Until Reveal, Enforced On-Chain', '开雾前全盲，开雾即链上强执行') }}</h3>
          <ul class="check-list">
            <li>{{ tr('Private Launch: uniform 0.1 tBNB cover + encrypted bids hide position size', '隐私发射：等额 0.1 tBNB 押金 + 密文出价，隐藏真实买量') }}</li>
            <li>{{ tr('Private Governance: Red vs Blue votes accumulate in euint64 ciphertexts', '隐私治理：红蓝立场与实时比分全程 euint64 密文累加') }}</li>
            <li>{{ tr('Reveal Moment: Zama KMS verifies only final aggregates — zero last-second flips', '开雾瞬间：Zama KMS 仅揭晓三项汇总，杜绝读秒翻盘') }}</li>
            <li>{{ tr('Contract Enforced: ', '合约强锁：') }}<code>FogLauncher v1.2.2</code> {{ tr('reverts any launch violating the winning preset', '校验 Flap feeConfigs，违背胜出阵营直接回滚') }}</li>
          </ul>
        </article>
      </div>
    </section>

    <section class="chapter chapter-animate" id="universe" aria-labelledby="universeTitle">
      <div class="section-head">
        <div>
          <div class="eyebrow">
            <i class="sq"></i>
            <span>{{ tr('Three.js 3D Launchpad History Universe · Click Any Planet', 'Three.js 3D 发射平台历史星图 · 点击任意星球推进检视') }}</span>
          </div>
          <h2 id="universeTitle">{{ tr('Every planet is a launched or sealed token.', '每一颗星球，都是一枚真实发射或认购中的代币。') }}</h2>
        </div>
        <a class="btn" href="/judge">{{ tr('Inspect Live Chain 97 Receipts ↗', '查看全部实网闭环交易 ↗') }}</a>
      </div>
      <p class="lead">
        {{ tr('Red planets encode deflationary burn tokens, blue planets encode deep-liquidity tokens, and fog planets represent active sealed-bid campaigns. Planet size encodes liquidity; Fresnel aura encodes trading activity.', '红色星球代表通缩燃烧型代币，蓝色星球代表低税厚池型代币，迷雾星球代表秘密认购中项目。星球体积映射流动性，菲涅尔光晕映射活跃度。') }}
      </p>
      <ThreeUniverseMap />
    </section>

    <TradeArena />

    <section class="chapter chapter-animate" id="brand" aria-labelledby="brandTitle">
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq"></i> {{ tr('Official Brand Kit & Ecosystem Links', '官方视觉资产与生态入口') }}</div>
          <h2 id="brandTitle">{{ tr('Verify on-chain, inspect privacy, or download press kit.', '一键直达隐私架构、税收金库与 60 秒评委验真。') }}</h2>
        </div>
        <div class="arena-btn-group">
          <a class="btn" href="/privacy">{{ tr('Privacy & Nym Proof ↗', '隐私架构与 Nym 报告 ↗') }}</a>
          <a class="btn" href="/vault">{{ tr('Tax Vault & Stealth ↗', '税收金库与隐身工具 ↗') }}</a>
          <a class="btn primary" href="/judge">{{ tr('Judge 60s Pack ↗', '60 秒评委验真 ↗') }}</a>
        </div>
      </div>
      <div class="brand-grid">
        <a class="brand-card" href="/assets/foglaunch-logo.png" download="FOG-LAUNCH-Logo.png">
          <img src="/assets/foglaunch-logo.png" alt="FOG LAUNCH official amber emblem" width="68" height="68">
          <span>Logo PNG · 1000×1000 ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-transparent.png" download="FOG-LAUNCH-Transparent.png">
          <img src="/assets/foglaunch-transparent.png" alt="FOG LAUNCH transparent mark" width="68" height="68">
          <span>Transparent PNG ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-stacked.png" download="FOG-LAUNCH-Stacked.png">
          <img src="/assets/foglaunch-stacked.png" alt="FOG LAUNCH stacked lockup" width="68" height="68">
          <span>Stacked PNG ↓</span>
        </a>
        <a class="brand-card" href="/assets/foglaunch-banner.jpg" download="FOG-LAUNCH-Banner.jpg">
          <img src="/assets/foglaunch-banner.jpg" alt="FOG LAUNCH widescreen banner" width="68" height="68">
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
const cipherHandle = ref('0x0febf30a0fed...19c9');
const heroVideo = ref(null);
const forgeVideo = ref(null);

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

  if (isReducedMotion()) {
    heroVideo.value?.pause();
    forgeVideo.value?.pause();
  }
});
</script>
