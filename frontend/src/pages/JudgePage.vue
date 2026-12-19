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
        <div class="eyebrow"><i class="sq"></i> {{ tr('JUDGE WALKTHROUGH / 004 · BSC TESTNET 97', '60 秒评委验真包 / 004 · BSC 测试网 97') }}</div>
        <h1>{{ tr('Verify every claim in sixty seconds.', '60 秒实网核验每一条链上声明。') }}</h1>
        <p class="lead">
          {{ tr('Run a live in-browser BSC Testnet 97 bytecode & version probe below, or click any deployed UUPS proxy address and zero-mock closed-loop receipt to inspect it directly on BscScan Testnet.', '点击下方按钮在浏览器内实时读取 BSC 测试网 97 合约字节码与版本号，或直接跳转 BscScan 核对全部零模拟闭环交易回执。') }}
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

      <div class="eyebrow"><i class="sq"></i> {{ tr('LIVE PROXIES & v1.2.2 UUPS UPGRADE RECEIPTS', '实网代理地址与 v1.2.2 UUPS 升级回执') }}</div>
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

    <section class="chapter">
      <div class="eyebrow"><i class="sq sq-ok"></i> {{ tr('ZERO-MOCK BSC TESTNET 97 CLOSED LOOPS', '零模拟 BSC 97 实网完整闭环') }}</div>
      <h2>{{ tr('Round-3 FHE-Governed RED Win + Round-2 Full Loop', '第三轮 FHE 隐私治理红队胜出 + 第二轮全流程闭环') }}</h2>
      <p class="lead">
        {{ tr('While Round-1 stays live in active ', '在保留第一轮处于 ') }}<code>Bidding</code>{{ tr(' so judges can test ', ' 供评委实时测试 ') }}<code>depositCover()</code>{{ tr(', Round-3 executed the full FHE-governed launch on BSC Testnet 97 — rejecting tampered BLUE params on-chain and minting vanity ', ' 的同时，第三轮已在实网跑通完整治理闭环：链上拦截错误蓝队参数，强制按红队 1%/3% 通缩燃烧模型铸造 ') }}<code>7777</code>{{ tr(' token with 200M TokenDock + ERC-5564 stealth claims.', ' 靓号税币并完成 2 亿锁仓与隐身领奖。') }}
      </p>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>{{ tr('Lifecycle Stage', '生命周期阶段') }}</th>
              <th>{{ tr('On-Chain Address / Tx Hash', '链上地址 / 交易哈希') }}</th>
              <th>{{ tr('Verified Result', '实网验证结果') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in closedLoops" :key="row.stage">
              <td><strong>{{ row.stage }}</strong></td>
              <td>
                <code>{{ row.val }}</code>
                <div class="cell-actions">
                  <button type="button" class="mini-btn" @click="copyText(row.val, row.stage)">{{ tr('Copy', '复制') }}</button>
                  <a class="mini-btn" :href="row.url" target="_blank" rel="noopener noreferrer">BscScan ↗</a>
                </div>
              </td>
              <td class="good">{{ row.result }}</td>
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
  { stage: 'Round-3 · RED-Governed Token (7777)', val: '0x6c8039B88B8CA474F21d004b7Cd5520E03C17777', url: 'https://testnet.bscscan.com/token/0x6c8039B88B8CA474F21d004b7Cd5520E03C17777', result: 'RED 85 vs BLUE 40 · 1%/3% · 60% Burn + 40% Vault' },
  { stage: 'Round-3 · Atomic Flap Launch Tx', val: '0x657d8d8d9aebe90dffae2713a16617c8b7044c2ff296a660be49b274b4a48ce8', url: 'https://testnet.bscscan.com/tx/0x657d8d8d9aebe90dffae2713a16617c8b7044c2ff296a660be49b274b4a48ce8', result: 'Tampered BLUE reverted · 1.6 tBNB + 800M FOG + 200M Dock' },
  { stage: 'Round-3 · Zama KMS Settlement Tx', val: '0xee8695231cb713c8f809cb24ba2580d81f8ec6b8f7acd55ec83b082f5072c4f2', url: 'https://testnet.bscscan.com/tx/0xee8695231cb713c8f809cb24ba2580d81f8ec6b8f7acd55ec83b082f5072c4f2', result: 'KMS proof verified on-chain · 10M FOG + 0.02 tBNB stealth paid' },
  { stage: 'Round-2 · Vanity FOG Token (7777)', val: '0x9A755681ec5CCCfF0C75BE7f9699892988AE7777', url: 'https://testnet.bscscan.com/token/0x9A755681ec5CCCfF0C75BE7f9699892988AE7777', result: '1.6 tBNB + 800M LP burned · 200M docked' },
  { stage: 'Round-2 · ERC-5564 Stealth Claim', val: '0x7c52442f7eff996305e391cc0639a543cd63d6410d839a3567ccfc45eccfdb99', url: 'https://testnet.bscscan.com/tx/0x7c52442f7eff996305e391cc0639a543cd63d6410d839a3567ccfc45eccfdb99', result: '10,000,000 FOG → stealth address (tag 0xf7)' },
];

onMounted(() => {
  startChainPolling();
  runLiveJudgeProbe();
  if (isReducedMotion()) bgVid.value?.pause();
});
</script>
