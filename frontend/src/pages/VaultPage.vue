<template>
  <SiteHeader active="vault" />
  <main id="main-content">
    <!-- FULL-BLEED 3D OBSIDIAN VAULT SANCTUARY DIRECTLY AT TOP -->
    <section class="sub-hero-3d">
      <div class="sub-hero-3d-head">
        <div>
          <div class="eyebrow"><i class="sq"></i> {{ tr('TAX VAULT / 003 · FOGVAULT v1.2.2 UUPS', '税收金库 / 003 · FOGVAULT v1.2.2 UUPS') }}</div>
          <h1>{{ tr('Anti-frontrun stealth treasury.', '防抢跑隐身税收金库。') }}</h1>
        </div>
        <div class="exit-badge">
          <span>{{ tr('LIVE VAULT BALANCE', '实网金库余额') }}</span>
          <strong id="vault-balance">{{ vaultBalance }}</strong>
        </div>
      </div>
      <ThreeSubStage mode="vault" />
      <div class="arena-stats">
        <div class="stat-tile"><span>{{ tr('Live Vault', '实时余额') }}</span><strong>{{ vaultBalance }}</strong></div>
        <div class="stat-tile"><span>{{ tr('Claimed', '已领取') }}</span><strong>{{ vaultClaimed }}</strong></div>
        <div class="stat-tile"><span>{{ tr('Budget Cap', '预算上限') }}</span><strong>{{ vaultBudget }}</strong></div>
        <div class="stat-tile"><span>{{ tr('Contract', '版本') }}</span><strong>v1.2.2 · UUPS</strong></div>
      </div>
    </section>

    <section class="chapter">
      <div class="two-col">
        <article class="panel-card" :class="simFaction === 'red' ? 'card-red' : 'card-blue'">
          <div class="eyebrow"><i class="sq"></i> {{ tr('FLAP TAX SPLIT SIMULATOR', 'FLAP 分税流向模拟器') }}</div>
          <div class="sim-controls">
            <div class="arena-btn-group">
              <button type="button" class="mini-btn" :aria-pressed="String(simFaction === 'red')" @click="simFaction = 'red'">{{ tr('RED · 1%/3%', '红 · 1%/3%') }}</button>
              <button type="button" class="mini-btn" :aria-pressed="String(simFaction === 'blue')" @click="simFaction = 'blue'">{{ tr('BLUE · 1%/1%', '蓝 · 1%/1%') }}</button>
              <button type="button" class="mini-btn" :aria-pressed="String(simDir === 'sell')" @click="simDir = simDir === 'sell' ? 'buy' : 'sell'">{{ simDir === 'sell' ? tr('SELL', '卖出') : tr('BUY', '买入') }}</button>
              <button v-for="amt in [0.5, 2, 10]" :key="amt" type="button" class="preset-btn" :aria-pressed="String(simTrade === amt)" @click="simTrade = amt">{{ amt }} tBNB</button>
            </div>
          </div>

          <div class="flow-bars">
            <div class="flow-row">
              <div class="flow-meta">
                <span>{{ simFaction === 'red' ? tr('60% DEFLATION Burn', '60% 回购销毁') : tr('60% LP_BPS Auto-LP', '60% 自动加池') }}</span>
                <strong>{{ (totalTax * 0.6).toFixed(4) }} tBNB</strong>
              </div>
              <div class="meter-track"><div class="meter-fill" :class="simFaction === 'red' ? 'meter-red w-60' : 'meter-blue w-60'"></div></div>
            </div>
            <div class="flow-row">
              <div class="flow-meta">
                <span>{{ tr('40% FogVault Stealth', '40% FogVault 隐身金库') }}</span>
                <strong>{{ (totalTax * 0.4).toFixed(4) }} tBNB</strong>
              </div>
              <div class="meter-track"><div class="meter-fill meter-gold w-40"></div></div>
            </div>
          </div>
        </article>

        <article class="panel-card card-gold">
          <div class="eyebrow"><i class="sq sq-ok"></i> {{ tr('v1.2.2 MEMPOOL STRIP DEFENSE', 'v1.2.2 内存池防抢跑拦截') }}</div>
          <div class="arena-btn-group">
            <button type="button" class="btn primary" @click="sniperResult = 'blocked'">{{ tr('Simulate Strip Attack', '模拟抢跑剥离攻击') }}</button>
            <button type="button" class="btn" @click="sniperResult = 'valid'">{{ tr('Intact Voucher', '完整合法凭证') }}</button>
          </div>
          <div class="battle-verdict" :class="sniperResult === 'blocked' ? 'verdict-danger' : 'verdict-ok'" aria-live="polite">
            <span class="battle-verdict-tag">{{ sniperResult === 'blocked' ? tr('REVERTED', '已拦截回滚') : tr('VERIFIED', '校验放行') }}</span>
            <span class="battle-verdict-text">
              {{ sniperResult === 'blocked'
                ? tr('InvalidVoucherSignature — stripped ephemeralPubKey broke EIP-712 hash binding.', 'InvalidVoucherSignature — 剥离临时公钥破坏 EIP-712 哈希绑定。')
                : tr('ephemeralPubKeyHash & stealthMetadataHash match → stealth payout sent.', '哈希绑定一致 → 奖金直达一次性隐身地址。')
              }}
            </span>
          </div>
        </article>
      </div>
    </section>

    <section class="chapter">
      <div class="two-col">
        <article class="panel-card card-gold">
          <div class="eyebrow"><i class="sq"></i> {{ tr('ERC-5564 VIEW-TAG RADAR (ILLUSTRATION ONLY)', 'ERC-5564 隐身格式与 8 条扫描雷达（仅演示）') }}</div>
          <div class="input-row">
            <button type="button" class="btn primary" id="gen-stealth-btn" @click="genStealth">{{ tr('Generate Illustration', '生成演示样例') }}</button>
            <button type="button" class="btn" id="scan-stealth-btn" :disabled="!stealthSample" @click="scanDemo">{{ tr('8-Row Scan', '8 条雷达扫描') }}</button>
            <button type="button" class="mini-btn" id="copy-stealth-btn" :disabled="!stealthSample" @click="copyText(stealthSample?.sampleAddress, tr('sample', '样例'))">{{ tr('Copy', '复制') }}</button>
          </div>
          <pre class="code-box" id="stealth-output">{{ stealthOutput }}</pre>
          <div v-if="scanRows.length" class="scan-list" id="scan-results">
            <div v-for="r in scanRows" :key="r.idx" class="scan-item" :class="{ match: r.isMatch }">
              <span>SAMPLE #{{ r.idx }} · {{ r.tag }} · {{ shortAddr(r.addr) }}</span>
              <strong>{{ r.isMatch ? tr('SAMPLE MATCH · NOT A CLAIM', '样例匹配 · 非真实领取') : tr('SAMPLE SKIP', '跳过') }}</strong>
            </div>
          </div>
        </article>

        <article class="panel-card">
          <div class="eyebrow"><i class="sq sq-blue"></i> {{ tr('TIE-BREAK & TERRITORY SEED SAMPLE', '平票规则与确定性种子演示') }}</div>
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
const simFaction = ref('red');
const simDir = ref('sell');
const simTrade = ref(2);
const sniperResult = ref('valid');

const taxRate = computed(() => {
  if (simFaction.value === 'red') return simDir.value === 'sell' ? 0.03 : 0.01;
  return 0.01;
});
const totalTax = computed(() => simTrade.value * taxRate.value);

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
}

onMounted(() => {
  startChainPolling();
  updateSeed();
  if (isReducedMotion()) bgVid.value?.pause();
});
</script>
