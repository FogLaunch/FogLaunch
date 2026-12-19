<template>
  <div class="fhe-battle" id="fhe-simulator">
    <div class="battle-header">
      <div class="battle-mode-switch" role="tablist" aria-label="Governance privacy mode">
        <button
          type="button"
          class="tab"
          role="tab"
          :aria-selected="String(mode === 'public')"
          @click="switchMode('public')"
        >
          <i class="sq sq-red"></i>
          <span>{{ tr('Public Vote (Broken)', '明牌投票（无 FHE）') }}</span>
        </button>
        <button
          type="button"
          class="tab"
          role="tab"
          :aria-selected="String(mode === 'fhe')"
          @click="switchMode('fhe')"
        >
          <i class="sq sq-ok"></i>
          <span>{{ tr('FogLaunch · Zama FHE Sealed', 'FogLaunch · Zama FHE 加密') }}</span>
        </button>
      </div>

      <div class="battle-actions">
        <button type="button" class="btn" id="sim-whale-attack-btn" @click="launchWhaleAttack">
          {{ tr('Inject Whale Flip (+120)', '模拟大户读秒翻盘 (+120)') }}
        </button>
        <button
          v-if="mode === 'fhe'"
          type="button"
          class="btn primary"
          id="sim-kms-reveal-btn"
          @click="toggleReveal"
        >
          {{ revealed ? tr('Re-Seal FHE Round', '重新封雾模拟') : tr('Trigger Zama KMS Reveal', '触发 Zama KMS 开雾揭晓') }}
        </button>
        <button type="button" class="mini-btn" @click="resetSim">
          {{ tr('Reset', '重置') }}
        </button>
      </div>
    </div>

    <div class="battle-stage">
      <div class="battle-col">
        <div class="battle-col-head">
          <span class="rule-pill rule-red">{{ tr('RED · DEFLATION BURN (1% / 3%)', '红队 · 通缩燃烧（1% 买 / 3% 卖）') }}</span>
          <strong class="battle-score" :class="{ 'cipher-flash': scrambling }">
            {{ showScores ? `${redScore} pts` : cipherRed }}
          </strong>
        </div>
        <div class="meter-track">
          <div class="meter-fill meter-red" :class="redWidthClass"></div>
        </div>
        <p class="battle-note">
          <code>60%</code> {{ tr('DEFLATION burn + ', '回购燃烧 + ') }}<code>40%</code> {{ tr('FogVault stealth.', 'FogVault 隐身池。') }}
        </p>
      </div>

      <div class="battle-col">
        <div class="battle-col-head">
          <span class="rule-pill rule-blue">{{ tr('BLUE · DEEP LIQUIDITY (1% / 1%)', '蓝队 · 低税厚池（1% 买 / 1% 卖）') }}</span>
          <strong class="battle-score" :class="{ 'cipher-flash': scrambling }">
            {{ showScores ? `${blueScore} pts` : cipherBlue }}
          </strong>
        </div>
        <div class="meter-track">
          <div class="meter-fill meter-blue" :class="blueWidthClass"></div>
        </div>
        <p class="battle-note">
          <code>60%</code> {{ tr('LP_BPS auto-LP + ', '自动厚池 + ') }}<code>40%</code> {{ tr('FogVault stealth.', 'FogVault 隐身池。') }}
        </p>
      </div>
    </div>

    <div class="battle-verdict" :class="verdictClass" aria-live="polite">
      <span class="battle-verdict-tag">{{ verdictTag }}</span>
      <span class="battle-verdict-text">{{ verdictText }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { tr } from '../lib/protocol.js';

const mode = ref('fhe');
const redScore = ref(85);
const blueScore = ref(40);
const whaleHits = ref(0);
const revealed = ref(false);
const cipherRed = ref('0x8f3a...euint64');
const cipherBlue = ref('0x2c91...euint64');
const scrambling = ref(false);
let scrambleTimer = 0;

function runScrambleCascade(onDone) {
  window.clearInterval(scrambleTimer);
  scrambling.value = true;
  let ticks = 0;
  scrambleTimer = window.setInterval(() => {
    ticks += 1;
    const h1 = Math.floor(0x1000 + Math.random() * 0xefff).toString(16);
    const h2 = Math.floor(0x1000 + Math.random() * 0xefff).toString(16);
    cipherRed.value = `0x${h1}...euint64`;
    cipherBlue.value = `0x${h2}...euint64`;
    if (ticks >= 7) {
      window.clearInterval(scrambleTimer);
      scrambling.value = false;
      onDone?.();
    }
  }, 55);
}

const showScores = computed(() => mode.value === 'public' || revealed.value);

function bucketClass(pct) {
  const b = Math.max(10, Math.min(90, Math.round(pct / 10) * 10));
  return `w-${b}`;
}

const redPct = computed(() => {
  if (!showScores.value) return 50;
  return (redScore.value / Math.max(1, redScore.value + blueScore.value)) * 100;
});

const bluePct = computed(() => {
  if (!showScores.value) return 50;
  return (blueScore.value / Math.max(1, redScore.value + blueScore.value)) * 100;
});

const redWidthClass = computed(() => (showScores.value ? bucketClass(redPct.value) : 'w-sealed'));
const blueWidthClass = computed(() => (showScores.value ? bucketClass(bluePct.value) : 'w-sealed'));

function switchMode(next) {
  mode.value = next;
  revealed.value = false;
  redScore.value = 85;
  blueScore.value = 40;
  whaleHits.value = 0;
}

function launchWhaleAttack() {
  whaleHits.value += 1;
  if (mode.value === 'public') {
    // Attacker sees live score and injects exact flip margin to hijack the losing side
    if (redScore.value >= blueScore.value) {
      blueScore.value = redScore.value + 120;
    } else {
      redScore.value = blueScore.value + 120;
    }
  } else {
    // Under Zama FHEVM, attacker cannot see live score and only mutates blind ciphertext handles
    runScrambleCascade();
    // Even if whale blindly bids on one random side, real cap is uniform 0.1 tBNB cover!
    redScore.value += 10;
  }
}

function toggleReveal() {
  if (!revealed.value) {
    runScrambleCascade(() => {
      revealed.value = true;
    });
  } else {
    revealed.value = false;
  }
}

function resetSim() {
  redScore.value = 85;
  blueScore.value = 40;
  whaleHits.value = 0;
  revealed.value = false;
  cipherRed.value = '0x8f3a...euint64';
  cipherBlue.value = '0x2c91...euint64';
}

const verdictClass = computed(() => {
  if (mode.value === 'public' && whaleHits.value > 0) return 'verdict-danger';
  if (mode.value === 'fhe' && revealed.value) return 'verdict-ok';
  return 'verdict-sealed';
});

const verdictTag = computed(() => {
  if (mode.value === 'public' && whaleHits.value > 0) return tr('HIJACKED', '投票已被操控');
  if (mode.value === 'public') return tr('VULNERABLE', '明牌高危状态');
  if (revealed.value) return tr('KMS VERIFIED', 'KMS 验签锁定');
  return tr('BLINDED BY FHE', 'FHE 密文致盲');
});

const verdictText = computed(() => {
  if (mode.value === 'public' && whaleHits.value > 0) {
    return tr(
      `Whale observed live scores and flipped the winning tokenomics in 1 block (${whaleHits.value}x). MEV bots immediately front-run the new tax preset.`,
      `大户实时看穿比分，在最后 1 个区块精准砸入翻盘票数（第 ${whaleHits.value} 次劫持），MEV 机器人同步抢跑新税率！`
    );
  }
  if (mode.value === 'public') {
    return tr(
      'Everyone sees RED 85 vs BLUE 40 live. Click "Inject Whale Flip" to watch an attacker calculate the exact flip margin and hijack the token.',
      '当前所有人都能看到红 85 : 蓝 40 的明牌比分。点击「模拟大户读秒翻盘」，亲眼看巨鲸如何一击劫持代币模型。'
    );
  }
  if (revealed.value) {
    return tr(
      `Deadline passed → Zama KMS verified aggregate (${redScore.value} vs ${blueScore.value}). FogLauncher v1.2.2 enforces RED 1%/3% Burn on-chain and reverts tampered BLUE calls.`,
      `截止后 Zama KMS 仅揭晓三项汇总（红 ${redScore.value} vs 蓝 ${blueScore.value}）。FogLauncher v1.2.2 链上强锁红队 1%/3% 通缩参数，篡改即回滚。`
    );
  }
  if (whaleHits.value > 0) {
    return tr(
      `Attack #${whaleHits.value} fired BLIND: whale cannot see which side is ahead and is capped to a uniform 0.1 tBNB cover deposit. Click "Trigger Zama KMS Reveal" to inspect the verified outcome.`,
      `第 ${whaleHits.value} 次狙击完全致盲：巨鲸既看不到领先阵营，又受限于等额 0.1 tBNB 押金，无法精准翻盘。点击「触发 Zama KMS 开雾揭晓」查看最终锁定结果。`
    );
  }
  return tr(
    'Live scores and individual Red/Blue choices stay sealed inside Zama euint64 ciphertexts. Try injecting a Whale Flip — then trigger KMS Reveal.',
    '实时比分与所有人的红蓝选择全程封存于 Zama euint64 密文中。试着点击「模拟大户读秒翻盘」，再点击「触发 KMS 开雾揭晓」。'
  );
});
</script>
