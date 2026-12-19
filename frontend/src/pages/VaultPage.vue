<template>
  <SiteHeader active="vault" />
  <main id="main-content">
    <section class="sub-hero">
      <div class="hero-bg" aria-hidden="true">
        <video ref="bgVid" class="ambient-video" autoplay muted loop playsinline preload="auto" poster="/assets/scene-vault-crystal.webp">
          <source src="/media/vault-crystal-loop.mp4" type="video/mp4">
        </video>
        <div class="hero-wash"></div>
      </div>
      <div class="sub-hero-inner">
        <div class="eyebrow"><i class="sq"></i> {{ tr('TAX VAULT & STEALTH CLAIMS / 003', '税收金库与隐身领取 / 003') }}</div>
        <h1>{{ tr('On-chain tax treasury with anti-frontrun stealth payouts.', '实网实时金库余额，防抢跑 EIP-712 隐身领奖。') }}</h1>
        <p class="lead">
          {{ tr('40% of Flap trading tax streams into ', 'Flap 交易税的 40% 自动流入 ') }}<code>FogVault v1.2.2</code>{{ tr('. Claims bind ', '，领奖签名现已在链上绑定 ') }}<code>ephemeralPubKeyHash</code>{{ tr(' and ', ' 与 ') }}<code>stealthMetadataHash</code>{{ tr(' so mempool observers cannot strip ERC-5564 announcements.', '，杜绝内存池抢跑剥离隐身公告。') }}
        </p>
      </div>
    </section>

    <section class="chapter">
      <div class="arena-stats">
        <div class="stat-tile">
          <span>{{ tr('Live Vault Balance', '实网金库余额') }}</span>
          <strong id="vault-balance">{{ vaultBalance }}</strong>
        </div>
        <div class="stat-tile">
          <span>{{ tr('Claimed Total', '已领取总额') }}</span>
          <strong>{{ vaultClaimed }}</strong>
        </div>
        <div class="stat-tile">
          <span>{{ tr('Claim Budget Cap', '领取预算上限') }}</span>
          <strong>{{ vaultBudget }}</strong>
        </div>
        <div class="stat-tile">
          <span>{{ tr('Live Vault Version', '实网金库版本') }}</span>
          <strong>v1.2.2 · UUPS</strong>
        </div>
      </div>
    </section>

    <section class="chapter">
      <div class="eyebrow"><i class="sq"></i> {{ tr('Interactive 3D FogVault Crystal (Three.js WebGL)', '可拖拽 3D 税收金库水晶（Three.js WebGL）') }}</div>
      <ThreeSubStage mode="vault" />
    </section>

    <section class="chapter">
      <div class="two-col">
        <article class="panel-card card-gold">
          <div class="eyebrow"><i class="sq"></i> {{ tr('LOCAL ILLUSTRATION · NOT SPENDABLE KEYS', '本地原理演示 · 非可花费私钥') }}</div>
          <h3>{{ tr('ERC-5564 Stealth Format & Scan Demo', 'ERC-5564 隐身格式与扫描示意') }}</h3>
          <p>
            {{ tr('Generates synthetic SHA-256 formatted strings locally for educational inspection only. No secp256k1 private keys are created and values cannot receive or spend funds.', '在本地生成合成 SHA-256 格式样例用于理解 viewTag 过滤流程，不生成真实 secp256k1 私钥，绝不可用于接收资金。') }}
          </p>
          <div class="input-row">
            <button type="button" class="btn primary" id="gen-stealth-btn" @click="genStealth">
              {{ tr('Generate Local Illustration', '生成本地演示样例') }}
            </button>
            <button type="button" class="btn" id="scan-stealth-btn" :disabled="!stealthSample" @click="scanDemo">
              {{ tr('Simulate 8-Row Scan', '模拟 8 条扫描') }}
            </button>
            <button type="button" class="mini-btn" id="copy-stealth-btn" :disabled="!stealthSample" @click="copyText(stealthSample?.sampleAddress, tr('sample value', '样例值'))">
              {{ tr('Copy Sample', '复制样例') }}
            </button>
          </div>
          <pre class="code-box" id="stealth-output">{{ stealthOutput }}</pre>
          <div v-if="scanRows.length" class="scan-list" id="scan-results">
            <div v-for="r in scanRows" :key="r.idx" class="scan-item" :class="{ match: r.isMatch }">
              <span>SAMPLE #{{ r.idx }} · TAG {{ r.tag }} · {{ shortAddr(r.addr) }}</span>
              <strong>{{ r.isMatch ? tr('SAMPLE MATCH · NOT A CLAIM', '样例匹配 · 非真实领取') : tr('SAMPLE SKIP', '样例跳过') }}</strong>
            </div>
          </div>
        </article>

        <article class="panel-card">
          <div class="eyebrow"><i class="sq sq-blue"></i> {{ tr('LOCAL SHA-256 SAMPLE DIGEST', '本地 SHA-256 哈希预览') }}</div>
          <h3>{{ tr('Deterministic Faction Outcome Preview', '红蓝胜负规则与摘要示意') }}</h3>
          <p>
            {{ tr('On-chain ', '链上 ') }}<code>territorySeed()</code>{{ tr(' uses ', ' 采用 ') }}<code>keccak256(abi.encode(launchBlockHash, aggregates))</code>{{ tr('. Adjust sample Red/Blue totals below to verify the tie-breaking rule (BLUE wins only if strictly greater).', '。拖动下方样例票数可直观验证胜负规则（蓝队仅在严格大于红队时胜出，平票归红队）。') }}
          </p>
          <div class="input-row">
            <input id="seed-red-input" class="text-input" type="number" min="0" max="50000" v-model.number="redSample" aria-label="Sample red score">
            <input id="seed-blue-input" class="text-input" type="number" min="0" max="50000" v-model.number="blueSample" aria-label="Sample blue score">
          </div>
          <pre class="code-box" id="territory-seed-out">{{ seedPreview }}</pre>
        </article>
      </div>
    </section>
  </main>
  <SiteFooter />
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import SiteHeader from '../components/SiteHeader.vue';
import SiteFooter from '../components/SiteFooter.vue';
import ThreeSubStage from '../components/ThreeSubStage.vue';
import {
  copyText,
  fogStore,
  formatWeiToBnb,
  isReducedMotion,
  sha256Hex,
  shortAddr,
  showToast,
  startChainPolling,
  tr,
} from '../lib/protocol.js';

const bgVid = ref(null);
const stealthSample = ref(null);
const stealthOutput = ref('Click "Generate Local Illustration" to preview synthetic ERC-5564 structure (illustrative only; cannot receive funds).');
const scanRows = ref([]);
const redSample = ref(85);
const blueSample = ref(40);
const seedPreview = ref('Computing illustrative SHA-256 sample...');

const vaultBalance = computed(() => formatWeiToBnb(fogStore.campaign?.vaultBalanceWei));
const vaultClaimed = computed(() => formatWeiToBnb(fogStore.campaign?.vaultClaimedWei));
const vaultBudget = computed(() => formatWeiToBnb(fogStore.campaign?.vaultClaimBudgetWei));

async function updateSeed() {
  const r = Number(redSample.value) || 0;
  const b = Number(blueSample.value) || 0;
  const winner = b > r ? 'BLUE (1) · 1%/1% AUTO-LP' : 'RED (0) · 1%/3% BURN';
  const digest = await sha256Hex(`foglaunch:territory:97:${r + b}:${r}:${b}:${winner}`);
  seedPreview.value = `Illustrative winner: ${winner}\nSample total: ${r + b}\nLocal SHA-256 sample digest (not the on-chain territorySeed):\n0x${digest}`;
}

watch([redSample, blueSample], updateSeed);

async function genStealth() {
  const rand = new Uint8Array(32);
  crypto.getRandomValues(rand);
  const seed = Array.from(rand).map((b) => b.toString(16).padStart(2, '0')).join('');
  const h = await sha256Hex(`foglaunch:erc5564:97:${seed}`);
  const sampleAddress = `0x${h.slice(0, 40)}`;
  const sampleEphemeralValue = `0x02${(await sha256Hex(`ephem:${seed}`)).slice(0, 64)}`;
  const sampleTag = `0x${h.slice(40, 42)}`;
  stealthSample.value = { sampleAddress, sampleEphemeralValue, sampleTag };
  stealthOutput.value = JSON.stringify({
    illustrationOnly: true,
    sampleAddress,
    sampleEphemeralValue,
    sampleTag,
    note: 'Illustrative strings only — not a valid ERC-5564 payload. No secp256k1 keys were created and cannot receive or spend funds.',
  }, null, 2);
  showToast(tr(`Illustration generated (${sampleTag})`, `已生成示意值（标签 ${sampleTag}）`));
}

async function scanDemo() {
  if (!stealthSample.value) return;
  const rows = [];
  for (let i = 0; i < 8; i++) {
    const isMatch = i === 3;
    const h = await sha256Hex(`foglaunch:sample-announcement:${i}`);
    rows.push({
      idx: i + 1,
      isMatch,
      tag: isMatch ? stealthSample.value.sampleTag : `0x${h.slice(0, 2)}`,
      addr: isMatch ? stealthSample.value.sampleAddress : `0x${h.slice(2, 42)}`,
    });
  }
  scanRows.value = rows;
  showToast(tr('Simulated 8 synthetic rows (1 sample match)', '已模拟 8 条合成样例行（1 条示意匹配）'));
}

onMounted(() => {
  startChainPolling();
  updateSeed();
  if (isReducedMotion()) bgVid.value?.pause();
});
</script>
