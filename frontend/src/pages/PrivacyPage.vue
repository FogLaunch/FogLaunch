<template>
  <SiteHeader active="privacy" />
  <main id="main-content">
    <section class="sub-hero">
      <div class="hero-bg" aria-hidden="true">
        <video ref="bgVid" class="ambient-video" autoplay muted loop playsinline preload="auto" poster="/assets/scene-privacy-shields.webp">
          <source src="/media/privacy-shield-loop.mp4" type="video/mp4">
        </video>
        <div class="hero-wash"></div>
      </div>
      <div class="sub-hero-inner">
        <div class="eyebrow"><i class="sq"></i> {{ tr('PRIVACY ARCHITECTURE / 002', '隐私架构与边界 / 002') }}</div>
        <h1>{{ tr('Four cryptographic layers. Zero fake promises.', '四层真实密码学护盾，零虚假隐私承诺。') }}</h1>
        <p class="lead">
          {{ tr('Every layer explicitly separates what is hidden, what remains public by EVM design, and how judges verify it on BSC Testnet 97.', '每一层均明确划分“隐藏什么、链上仍公开什么、以及如何在 BSC 测试网 97 独立验证”。') }}
        </p>
      </div>
    </section>

    <section class="chapter">
      <div class="eyebrow"><i class="sq"></i> {{ tr('Interactive 3D Privacy Shields (Three.js WebGL)', '可拖拽 3D 同心隐私光盾（Three.js WebGL）') }}</div>
      <ThreeSubStage mode="shields" />
    </section>

    <section class="chapter">
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq"></i> {{ tr('Threat Model & Privacy Boundary Matrix', '四层隐私边界矩阵') }}</div>
          <h2>{{ tr('Filter by cryptographic layer.', '按密码学层级筛选核对。') }}</h2>
        </div>
      </div>
      <div class="filter-row" role="group" aria-label="Filter privacy layers">
        <button v-for="f in filters" :key="f.id" type="button" class="filter-chip" :aria-pressed="String(layerFilter === f.id)" @click="layerFilter = f.id">
          {{ fogStore.cn ? f.zh : f.en }}
        </button>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>{{ tr('Layer', '层级') }}</th>
              <th>{{ tr('Hidden', '隐藏内容') }}</th>
              <th>{{ tr('Public (By Design)', '公开边界') }}</th>
              <th>{{ tr('On-Chain / Verifiable Proof', '可验证证据') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in visibleRows" :key="row.id">
              <td><strong>{{ row.name }}</strong></td>
              <td>{{ fogStore.cn ? row.hiddenZh : row.hiddenEn }}</td>
              <td>{{ fogStore.cn ? row.publicZh : row.publicEn }}</td>
              <td class="good">{{ fogStore.cn ? row.proofZh : row.proofEn }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="chapter">
      <div class="two-col">
        <article class="panel-card card-gold">
          <div class="eyebrow"><i class="sq sq-ok"></i> {{ tr('LIVE NYM 5-HOP ROUTING REPORT', 'NYM 5 跳实测路由报告') }}</div>
          <h3>{{ tr('Exit IP', '出口 IP') }}: <code id="nym-report-exit">{{ exitIp }}</code></h3>
          <p>
            {{ tr('In the recorded Nym tunnel probe, destination services observed exit IP ', '在已记录的 Nym 隧道实测中，目标服务看到的出口 IP 为 ') }}<code>{{ exitIp }}</code>{{ tr(' with zero application bypasses and SHA-256 hashed setup hosts.', '，应用绕过数为 0，节点主机名全部经 SHA-256 脱敏。') }}
          </p>
          <div class="input-row">
            <button type="button" class="btn primary" id="export-report-btn" @click="downloadNymReport">
              {{ tr('Download Routing Report JSON ↓', '导出路由报告 JSON ↓') }}
            </button>
          </div>
          <pre class="code-box" id="nym-report-pre">{{ nymReportText }}</pre>
        </article>

        <article class="panel-card">
          <div class="eyebrow"><i class="sq"></i> {{ tr('SELECTIVE FHE AUDITOR DISCLOSURE', 'ZAMA FHE 审计员选择性披露') }}</div>
          <h3>{{ tr('Generate Chain 97 ACL Calldata', '生成 97 测试网 ACL 授权数据') }}</h3>
          <p>
            {{ tr('Participants can grant read-only FHE ACL to a judge or auditor via ', '参与者可通过 ') }}<code>FogFHEEngine.grantAuditorAccess(address)</code>{{ tr(' without disclosing their bid to the public.', ' 向特定评委或审计员单独开放密文只读权限。') }}
          </p>
          <div class="input-row">
            <input
              id="auditor-address-input"
              class="text-input"
              type="text"
              v-model="auditorAddr"
              placeholder="0x... auditor address"
              aria-label="Auditor EVM address"
            >
            <button type="button" class="btn primary" id="grant-auditor-btn" @click="buildCalldata">
              {{ tr('Prepare Calldata', '生成 Calldata') }}
            </button>
          </div>
          <div class="arena-btn-group">
            <button type="button" class="mini-btn" id="copy-auditor-btn" :disabled="!calldata" @click="copyText(calldata, 'ABI Calldata')">
              {{ tr('Copy Calldata', '复制 Calldata') }}
            </button>
            <button type="button" class="mini-btn" id="send-auditor-tx-btn" :disabled="!calldata" @click="sendAuditorGrantTx(calldata)">
              {{ tr('Send on BSC 97', '在 BSC 97 发送') }}
            </button>
          </div>
          <pre class="code-box" id="auditor-log">{{ auditorLog }}</pre>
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
  CONTRACTS_97,
  SEL_GRANT_AUDITOR,
  copyText,
  downloadNymReport,
  fogStore,
  isReducedMotion,
  loadNymReport,
  sendAuditorGrantTx,
  showToast,
  startChainPolling,
  tr,
} from '../lib/protocol.js';

const bgVid = ref(null);
const layerFilter = ref('all');
const auditorAddr = ref('');
const calldata = ref('');
const auditorLog = ref('Enter a 42-character 0x auditor address to generate exact Chain 97 calldata.');

const filters = [
  { id: 'all', en: 'All 4 Layers', zh: '全部 4 层' },
  { id: 'cover', en: '01 Cover', zh: '01 等额押金' },
  { id: 'fhe', en: '02 Zama FHE', zh: '02 Zama FHE' },
  { id: 'nym', en: '03 Nym Mixnet', zh: '03 Nym 混网' },
  { id: 'stealth', en: '04 ERC-5564', zh: '04 隐身领取' },
];

const rows = [
  {
    id: 'cover',
    name: '01 · Equal 0.1 tBNB Cover',
    hiddenEn: 'Real position size vs. whales & retail',
    hiddenZh: '真实认购规模，隐藏大户与散户差异',
    publicEn: 'Sender address & identical 0.1 tBNB deposit',
    publicZh: '发送者地址与统一的 0.1 tBNB 押金',
    proofEn: 'FogLauncher v1.2.2 depositCover() + equal unused cover claim',
    proofZh: 'FogLauncher v1.2.2 统一押金 + 发射后等额退回余款',
  },
  {
    id: 'fhe',
    name: '02 · Zama FHEVM Governance',
    hiddenEn: 'Individual bid %, Red/Blue choice, and live running score before deadline',
    hiddenZh: '个人比例、红蓝立场与截止前实时比分全程密文',
    publicEn: 'Ciphertext handles & KMS-verified final 3 aggregates after close',
    publicZh: '密文句柄与截标后 KMS 验签的三项汇总值',
    proofEn: 'FHE.checkSignatures + FogLauncher v1.2.2 enforced Flap feeConfigs',
    proofZh: 'FHE.checkSignatures + 合约链上强制执行胜出阵营 Flap 参数',
  },
  {
    id: 'nym',
    name: '03 · Nym 5-Hop Mixnet',
    hiddenEn: 'Client source IP & timing correlation on covered metadata requests',
    hiddenZh: '网络层真实源 IP 与时间关联特征',
    publicEn: 'Exit IPR address & public BSC wallet transactions',
    publicZh: 'Nym IPR 出口地址与公链广播交易',
    proofEn: 'Real 4-section Routing Report (0 app bypass, hashed setup hosts)',
    proofZh: '四段实测路由报告（0 绕过，节点主机名哈希脱敏）',
  },
  {
    id: 'stealth',
    name: '04 · ERC-5564 Stealth Vault',
    hiddenEn: 'Recipient view key & linkage back to main funding wallet',
    hiddenZh: '接收方查看密钥及与主钱包的关联链路',
    publicEn: 'Vault payout amount, stealth address, and Announcement log',
    publicZh: '金库出金金额、全新隐身地址与 Announcement 事件',
    proofEn: 'FogVault v1.2.2 EIP-712 binding ephemeralPubKeyHash + stealthMetadataHash',
    proofZh: 'FogVault v1.2.2 EIP-712 绑定临时公钥与元数据哈希防抢跑',
  },
];

const visibleRows = computed(() =>
  layerFilter.value === 'all' ? rows : rows.filter((r) => r.id === layerFilter.value),
);

const exitIp = computed(() => fogStore.nymReport?.sourceIpCheck?.mixnetIp || '—');
const nymReportText = computed(() =>
  fogStore.nymReport ? JSON.stringify(fogStore.nymReport, null, 2) : 'Loading Nym routing report...',
);

watch(auditorAddr, () => {
  calldata.value = '';
  auditorLog.value = tr('Generate calldata for the updated address.', '请为新地址重新生成授权数据。');
});

function buildCalldata() {
  const addr = auditorAddr.value.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr) || /^0x0{40}$/.test(addr)) {
    calldata.value = '';
    auditorLog.value = tr('Invalid EVM address. Enter a non-zero 42-character 0x address.', '地址格式无效，请输入非零 42 位 0x 地址。');
    return;
  }
  const encoded = `${SEL_GRANT_AUDITOR}${addr.slice(2).toLowerCase().padStart(64, '0')}`;
  calldata.value = encoded;
  auditorLog.value = `Target Proxy (BSC 97): ${CONTRACTS_97.fheEngine}\nFunction: FogFHEEngine.grantAuditorAccess(${addr})\nSelector: ${SEL_GRANT_AUDITOR}\nABI Calldata:\n${encoded}`;
  showToast(tr('ABI calldata prepared for Chain 97', '已生成 97 测试网 ACL 授权 Calldata'));
}

onMounted(() => {
  startChainPolling();
  loadNymReport();
  if (isReducedMotion()) bgVid.value?.pause();
});
</script>
