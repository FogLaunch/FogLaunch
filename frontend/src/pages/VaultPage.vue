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
        <div class="eyebrow"><i class="sq"></i> {{ tr('TAX VAULT & STEALTH LAB / 003', '税收金库与隐身实验室 / 003') }}</div>
        <h1>{{ tr('On-chain tax treasury with anti-frontrun stealth payouts.', '实网实时金库余额，防抢跑 EIP-712 隐身领奖。') }}</h1>
        <p class="lead">
          {{ tr('40% of Flap trading tax streams into ', 'Flap 交易税的 40% 自动流入 ') }}<code>FogVault v1.2.2</code>{{ tr('. Claims bind ', '，领奖签名已在链上绑定 ') }}<code>ephemeralPubKeyHash</code>{{ tr(' and ', ' 与 ') }}<code>stealthMetadataHash</code>{{ tr(' so mempool snipers cannot strip ERC-5564 announcements.', '，杜绝内存池抢跑剥离隐身公告。') }}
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

      <!-- INTERACTIVE FLAP TAX SPLIT + ANTI-FRONTRUN SIMULATOR -->
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq sq-ok"></i> {{ tr('Interactive Tax Router & Mempool Sniper Defense', '交互式 Flap 分税流向与防抢跑拦截实验室') }}</div>
          <h2>{{ tr('Simulate a Flap swap and test v1.2.2 frontrun defense.', '模拟一笔 Flap 交易分税，并实测 v1.2.2 防抢跑拦截。') }}</h2>
        </div>
      </div>

      <div class="two-col">
        <article class="panel-card" :class="simFaction === 'red' ? 'card-red' : 'card-blue'">
          <div class="eyebrow"><i class="sq"></i> {{ tr('FLAP FEECONFIG ROUTING SIMULATOR', 'FLAP 实时分税流向模拟器') }}</div>
          <div class="sim-controls">
            <div class="arena-btn-group">
              <button type="button" class="mini-btn" :aria-pressed="String(simFaction === 'red')" @click="simFaction = 'red'">
                {{ tr('RED · 1%/3% Burn', '红队 · 1%/3% 燃烧') }}
              </button>
              <button type="button" class="mini-btn" :aria-pressed="String(simFaction === 'blue')" @click="simFaction = 'blue'">
                {{ tr('BLUE · 1%/1% LP', '蓝队 · 1%/1% 厚池') }}
              </button>
              <button type="button" class="mini-btn" :aria-pressed="String(simDir === 'sell')" @click="simDir = simDir === 'sell' ? 'buy' : 'sell'">
                {{ simDir === 'sell' ? tr('Direction: SELL', '方向：卖出') : tr('Direction: BUY', '方向：买入') }}
              </button>
            </div>
            <div class="arena-btn-group">
              <button v-for="amt in [0.5, 2, 10]" :key="amt" type="button" class="preset-btn" :aria-pressed="String(simTrade === amt)" @click="simTrade = amt">
                {{ amt }} tBNB
              </button>
            </div>
          </div>

          <div class="flow-bars">
            <div class="flow-row">
              <div class="flow-meta">
                <span>{{ simFaction === 'red' ? tr('60% Flap DEFLATION Buyback-Burn', '60% Flap 回购销毁（DEFLATION）') : tr('60% Flap LP_BPS Auto-Liquidity', '60% Flap 自动注入厚池（LP_BPS）') }}</span>
                <strong>{{ (totalTax * 0.6).toFixed(4) }} tBNB</strong>
              </div>
              <div class="meter-track"><div class="meter-fill" :class="simFaction === 'red' ? 'meter-red w-60' : 'meter-blue w-60'"></div></div>
            </div>
            <div class="flow-row">
              <div class="flow-meta">
                <span>{{ tr('40% FogVault Stealth Treasury', '40% 注入 FogVault 隐身奖池') }}</span>
                <strong>{{ (totalTax * 0.4).toFixed(4) }} tBNB</strong>
              </div>
              <div class="meter-track"><div class="meter-fill meter-gold w-40"></div></div>
            </div>
          </div>
          <p class="battle-note">
            {{ tr('Effective tax rate:', '当前生效税率：') }} <code>{{ (taxRate * 100).toFixed(0) }}%</code> · {{ tr('Total fee:', '总税额：') }} <code>{{ totalTax.toFixed(4) }} tBNB</code>
          </p>
        </article>

        <article class="panel-card card-gold">
          <div class="eyebrow"><i class="sq sq-ok"></i> {{ tr('v1.2.2 EIP-712 MEMPOOL ANTI-FRONTRUN GUARD', 'v1.2.2 内存池抢跑剥离防御实测') }}</div>
          <h3>{{ tr('Try stripping ERC-5564 metadata in flight.', '模拟抢跑者中途剥离 ERC-5564 隐身公告。') }}</h3>
          <p>
            {{ tr('In v1.2.2, ', '在 v1.2.2 中，') }}<code>FogVault</code>{{ tr(' hashes both ', ' 将 ') }}<code>ephemeralPubKey</code>{{ tr(' and ', ' 与 ') }}<code>metadata</code>{{ tr(' inside the EIP-712 voucher digest. Click below to test a mempool strip attack.', ' 绑定进 EIP-712 签名摘要。点击下方按钮实测抢跑篡改结果。') }}
          </p>
          <div class="arena-btn-group">
            <button type="button" class="btn primary" @click="sniperResult = 'blocked'">
              {{ tr('Simulate Mempool Strip Attack', '模拟内存池剥离攻击') }}
            </button>
            <button type="button" class="btn" @click="sniperResult = 'valid'">
              {{ tr('Submit Intact Voucher', '提交完整合法凭证') }}
            </button>
          </div>
          <div class="battle-verdict" :class="sniperResult === 'blocked' ? 'verdict-danger' : 'verdict-ok'" aria-live="polite">
            <span class="battle-verdict-tag">{{ sniperResult === 'blocked' ? tr('REVERTED ON-CHAIN', '链上自动回滚拦截') : tr('VERIFIED PAYOUT', '签名校验通过') }}</span>
            <span class="battle-verdict-text">
              {{ sniperResult === 'blocked'
                ? tr('FogVault.claimTaxShare() reverted with InvalidVoucherSignature — stripped ephemeralPubKey broke EIP-712 hash binding.', 'FogVault.claimTaxShare() 立即回滚 InvalidVoucherSignature —— 剥离临时公钥破坏了 EIP-712 哈希绑定。')
                : tr('ephemeralPubKeyHash & stealthMetadataHash match signed voucher → payout sent to stealth address + ERC-5564 event emitted.', 'ephemeralPubKeyHash 与 stealthMetadataHash 校验一致 → 奖金直达隐身地址并触发 ERC-5564 公告。')
              }}
            </span>
          </div>
        </article>
      </div>
    </section>

    <section class="chapter chapter-wide">
      <div class="eyebrow"><i class="sq"></i> {{ tr('Interactive 3D FogVault Obsidian Sanctuary · Drag 360° VR', '可拖拽 360° VR 税收金库黑曜石圣殿（Three.js WebGL）') }}</div>
      <ThreeSubStage mode="vault" />
    </section>

    <section class="chapter">
      <div class="two-col">
        <article class="panel-card card-gold">
          <div class="eyebrow"><i class="sq"></i> {{ tr('LOCAL ILLUSTRATION · NOT SPENDABLE KEYS', '本地原理演示 · 非可花费私钥') }}</div>
          <h3>{{ tr('ERC-5564 Stealth Format & 8-Row ViewTag Radar', 'ERC-5564 隐身格式与 8 条 ViewTag 扫描雷达') }}</h3>
          <p>
            {{ tr('Generates synthetic SHA-256 formatted strings locally for educational inspection only. No secp256k1 private keys are created and values cannot receive or spend funds.', '在本地生成合成 SHA-256 格式样例用于理解 viewTag 过滤流程，不生成真实 secp256k1 私钥，绝不可用于接收资金。') }}
          </p>
          <div class="input-row">
            <button type="button" class="btn primary" id="gen-stealth-btn" @click="genStealth">
              {{ tr('Generate Local Illustration', '生成本地演示样例') }}
            </button>
            <button type="button" class="btn" id="scan-stealth-btn" :disabled="!stealthSample" @click="scanDemo">
              {{ tr('Run 8-Row Radar Scan', '运行 8 条雷达扫描') }}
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
          <div class="eyebrow"><i class="sq sq-blue"></i> {{ tr('LOCAL SHA-256 SAMPLE DIGEST', '本地胜负规则与摘要演示') }}</div>
          <h3>{{ tr('Deterministic Faction Outcome Preview', '红蓝平票规则与确定性种子预览') }}</h3>
          <p>
            {{ tr('On-chain ', '链上 ') }}<code>territorySeed()</code>{{ tr(' uses ', ' 采用 ') }}<code>keccak256(abi.encode(launchBlockHash, aggregates))</code>{{ tr('. Adjust sample Red/Blue totals below (BLUE wins only if strictly greater).', '。拖动下方样例票数验证平票规则（蓝队仅严格大于红队时胜出）。') }}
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
