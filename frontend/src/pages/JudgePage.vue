<template>
  <SiteHeader active="judge" />
  <main id="main-content">
    <section class="sub-hero">
      <div class="hero-bg" aria-hidden="true">
        <video ref="bgVid" class="ambient-video" autoplay muted loop playsinline preload="auto" poster="/assets/scene-faction-forge.webp">
          <source src="/media/forge-collision-loop.mp4" type="video/mp4">
        </video>
        <div class="hero-wash"></div>
      </div>
      <div class="sub-hero-inner">
        <div class="eyebrow"><i class="sq"></i> {{ tr('JUDGE MISSION CONTROL / 004 · BSC TESTNET 97', '60 秒评委实网指挥台 / 004 · BSC 测试网 97') }}</div>
        <h1>{{ tr('Verify every claim in sixty seconds.', '60 秒实网核验每一条链上声明。') }}</h1>
        <p class="lead">
          {{ tr('Trigger live in-browser BSC Testnet 97 bytecode & version RPC probes below, and step through the verified Round-3 zero-mock closed-loop storyboard.', '点击下方一键触发浏览器内 BSC 测试网 97 字节码与版本号实时探针，并逐步检视第三轮零模拟实网闭环里程碑。') }}
        </p>
        <div class="arena-btn-group">
          <button type="button" class="btn primary" id="run-live-probe-btn" :disabled="fogStore.probing" @click="runLiveJudgeProbe">
            {{ fogStore.probing ? tr('Querying BSC 97...', '正在读取 BSC 97...') : tr('Run Live Chain 97 Probe ↗', '运行 BSC 97 实时探针 ↗') }}
          </button>
          <a class="btn" href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noopener noreferrer">{{ tr('BSC 97 Faucet ↗', '领水 Faucet ↗') }}</a>
          <a class="btn" href="/evidence/nym-routing-report.json" target="_blank" rel="noopener noreferrer">{{ tr('Nym Report JSON ↗', 'Nym 报告 JSON ↗') }}</a>
        </div>
      </div>
    </section>

    <!-- LIVE RPC PROBE DECK + VISUAL CLOSED-LOOP STORYBOARD -->
    <section class="chapter">
      <div class="probe-grid">
        <article class="probe-card">
          <span class="eyebrow"><i class="sq"></i> UUPS PROXY 01</span>
          <h3>FogLauncher</h3>
          <p class="probe-status" :class="{ verified: fogStore.probes.launcher.verified }" id="probe-launcher">
            {{ fogStore.probes.launcher.text }}
          </p>
        </article>
        <article class="probe-card">
          <span class="eyebrow"><i class="sq"></i> UUPS PROXY 02</span>
          <h3>FogFHEEngine</h3>
          <p class="probe-status" :class="{ verified: fogStore.probes.fhe.verified }" id="probe-fhe">
            {{ fogStore.probes.fhe.text }}
          </p>
        </article>
        <article class="probe-card">
          <span class="eyebrow"><i class="sq"></i> UUPS PROXY 03</span>
          <h3>FogVault</h3>
          <p class="probe-status" :class="{ verified: fogStore.probes.vault.verified }" id="probe-vault">
            {{ fogStore.probes.vault.text }}
          </p>
        </article>
        <article class="probe-card">
          <span class="eyebrow"><i class="sq"></i> FLAP PORTAL 97</span>
          <h3>Flap Pool Launch</h3>
          <p class="probe-status" :class="{ verified: fogStore.probes.flap.verified }" id="probe-flap">
            {{ fogStore.probes.flap.text }}
          </p>
        </article>
      </div>

      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq sq-ok"></i> {{ tr('ZERO-MOCK CLOSED-LOOP STORYBOARD · BSC 97', '零模拟实网闭环里程碑 · BSC 97') }}</div>
          <h2>{{ tr('Round-3 FHE RED Win + Round-2 Full Loop', '第三轮 FHE 隐私治理红队胜出 + 第二轮全闭环') }}</h2>
        </div>
      </div>

      <div class="milestone-grid">
        <article v-for="(m, idx) in closedLoops" :key="m.stage" class="milestone-card">
          <div class="milestone-top">
            <span class="trace-num">0{{ idx + 1 }}</span>
            <span class="milestone-badge">{{ m.tag }}</span>
          </div>
          <h3>{{ m.stage }}</h3>
          <p class="milestone-result">{{ m.result }}</p>
          <code class="milestone-hash">{{ shortHash(m.val) }}</code>
          <div class="cell-actions">
            <button type="button" class="mini-btn" @click="copyText(m.val, m.stage)">{{ tr('Copy', '复制') }}</button>
            <a class="mini-btn" :href="m.url" target="_blank" rel="noopener noreferrer">BscScan ↗</a>
          </div>
        </article>
      </div>
    </section>

    <!-- COMPACT SWISS LEDGER OF LIVE PROXIES & v1.2.2 UPGRADES -->
    <section class="chapter">
      <div class="eyebrow"><i class="sq"></i> {{ tr('LIVE UUPS PROXIES & v1.2.2 UPGRADE RECEIPTS', '实网 UUPS 代理地址与 v1.2.2 升级回执账本') }}</div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>{{ tr('Component', '组件') }}</th>
              <th>{{ tr('Address / Transaction Hash', '链上地址 / 交易哈希') }}</th>
              <th>{{ tr('Status', '状态') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in liveRecords" :key="item.label">
              <td><strong>{{ item.label }}</strong></td>
              <td>
                <code>{{ item.val }}</code>
                <div class="cell-actions">
                  <button type="button" class="mini-btn" :data-copy="item.val" @click="copyText(item.val, item.label)">{{ tr('Copy', '复制') }}</button>
                  <a class="mini-btn" :href="item.url" target="_blank" rel="noopener noreferrer">BscScan ↗</a>
                </div>
              </td>
              <td class="good">{{ item.status }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
  <SiteFooter />
</template>

<script setup>
import { onMounted, ref } from 'vue';
import SiteHeader from '../components/SiteHeader.vue';
import SiteFooter from '../components/SiteFooter.vue';
import { CONTRACTS_97, copyText, fogStore, isReducedMotion, runLiveJudgeProbe, startChainPolling, tr } from '../lib/protocol.js';

const bgVid = ref(null);

function shortHash(v) {
  if (!v || v.length <= 24) return v;
  return `${v.slice(0, 14)}…${v.slice(-10)}`;
}

const liveRecords = [
  { label: 'FogLauncher (UUPS Proxy)', val: CONTRACTS_97.launcher, url: `https://testnet.bscscan.com/address/${CONTRACTS_97.launcher}`, status: 'Live on chain 97 (v1.2.2 · UUPS)' },
  { label: 'FogFHEEngine (UUPS Proxy)', val: CONTRACTS_97.fheEngine, url: `https://testnet.bscscan.com/address/${CONTRACTS_97.fheEngine}`, status: 'Live on chain 97 (v1.2.1 · UUPS)' },
  { label: 'FogVault (UUPS Proxy)', val: CONTRACTS_97.vault, url: `https://testnet.bscscan.com/address/${CONTRACTS_97.vault}`, status: 'Live on chain 97 (v1.2.2 · UUPS)' },
  { label: 'ERC5564Announcer', val: CONTRACTS_97.announcer, url: `https://testnet.bscscan.com/address/${CONTRACTS_97.announcer}`, status: 'Live on chain 97' },
  { label: 'FogLauncher v1.2.2 Upgrade Tx', val: '0x7a6787bbbbf116e5e0f0aefea2eb2bb72876b61d82112f50621a5faef89935e7', url: 'https://testnet.bscscan.com/tx/0x7a6787bbbbf116e5e0f0aefea2eb2bb72876b61d82112f50621a5faef89935e7', status: 'Block 149381370 · Verified' },
  { label: 'FogVault v1.2.2 Upgrade Tx', val: '0x2e4bdb99ef7480dd7d6a6c10896a6aee741677eab62f78768b4741022d329f54', url: 'https://testnet.bscscan.com/tx/0x2e4bdb99ef7480dd7d6a6c10896a6aee741677eab62f78768b4741022d329f54', status: 'Block 149381370 · Verified' },
  { label: 'FogFHEEngine v1.2.1 Upgrade Tx', val: '0x88479d92689b344a929bda171e8d170cf3c74093785de0d18f5d16c4596a48ea', url: 'https://testnet.bscscan.com/tx/0x88479d92689b344a929bda171e8d170cf3c74093785de0d18f5d16c4596a48ea', status: 'Block 149373159 · Verified' },
  { label: 'Flap Bare Metadata CID (IPFS)', val: 'bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu', url: 'https://flap.mypinata.cloud/ipfs/bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu', status: 'HTTP 200 on dual gateways' },
];

const closedLoops = [
  { tag: 'VANITY 7777', stage: 'Round-3 · RED-Governed Token', val: '0x6c8039B88B8CA474F21d004b7Cd5520E03C17777', url: 'https://testnet.bscscan.com/token/0x6c8039B88B8CA474F21d004b7Cd5520E03C17777', result: 'RED 85 vs BLUE 40 · 1%/3% Burn · 60% DEFLATION + 40% FogVault' },
  { tag: 'ON-CHAIN GUARD', stage: 'Round-3 · Atomic Flap Launch Tx', val: '0x657d8d8d9aebe90dffae2713a16617c8b7044c2ff296a660be49b274b4a48ce8', url: 'https://testnet.bscscan.com/tx/0x657d8d8d9aebe90dffae2713a16617c8b7044c2ff296a660be49b274b4a48ce8', result: 'Tampered BLUE reverted · 1.6 tBNB + 800M FOG + 200M TokenDock' },
  { tag: 'ZAMA KMS', stage: 'Round-3 · KMS Settlement & Stealth', val: '0xee8695231cb713c8f809cb24ba2580d81f8ec6b8f7acd55ec83b082f5072c4f2', url: 'https://testnet.bscscan.com/tx/0xee8695231cb713c8f809cb24ba2580d81f8ec6b8f7acd55ec83b082f5072c4f2', result: 'KMS aggregate proof verified · 10M FOG + 0.02 tBNB stealth paid' },
  { tag: 'CLOSED LOOP 2', stage: 'Round-2 · Vanity FOG Token (7777)', val: '0x9A755681ec5CCCff0C75BE7f9699892988AE7777', url: 'https://testnet.bscscan.com/token/0x9A755681ec5CCCff0C75BE7f9699892988AE7777', result: '1.6 tBNB + 800M LP burned · 200M TokenDock reserve' },
  { tag: 'ERC-5564', stage: 'Round-2 · Stealth Payout Proof', val: '0x7c52442f7eff996305e391cc0639a543cd63d6410d839a3567ccfc45eccfdb99', url: 'https://testnet.bscscan.com/tx/0x7c52442f7eff996305e391cc0639a543cd63d6410d839a3567ccfc45eccfdb99', result: '10,000,000 FOG → fresh zero-history stealth address (tag 0xf7)' },
  { tag: 'LIVE ROUND 1', stage: 'Round-1 · Active Sealed Bidding', val: CONTRACTS_97.launcher, url: `https://testnet.bscscan.com/address/${CONTRACTS_97.launcher}`, result: 'Open on FogLauncher v1.2.2 for live judge depositCover() testing' },
];

onMounted(() => {
  startChainPolling();
  runLiveJudgeProbe();
  if (isReducedMotion()) bgVid.value?.pause();
});
</script>
