<template>
  <SiteHeader active="privacy" />
  <main id="main-content">
    <!-- FULL-BLEED 3D PRIVACY SHIELDS DIRECTLY AT TOP OF VIEWPORT -->
    <section class="sub-hero-3d">
      <div class="sub-hero-3d-head">
        <div>
          <div class="eyebrow"><i class="sq"></i> {{ tr('PRIVACY / 002 · FOUR CRYPTOGRAPHIC SHIELDS', '隐私架构 / 002 · 四层密码学护盾') }}</div>
          <h1>{{ tr('Four shields. Zero fake promises.', '四层真实护盾，零虚假承诺。') }}</h1>
        </div>
        <div class="exit-badge">
          <span>{{ tr('NYM EXIT IP', 'NYM 出口 IP') }}</span>
          <code id="nym-report-exit">{{ exitIp }}</code>
        </div>
      </div>
      <ThreeSubStage mode="shields" />
    </section>

    <!-- INTERACTIVE 4-STAGE CRYPTOGRAPHIC PACKET TRACER -->
    <section class="chapter">
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq sq-ok"></i> {{ tr('Interactive Packet Tracer', '交互式加密链路追踪') }}</div>
          <h2>{{ tr('Attacker view vs on-chain proof.', '科学家视角 vs 链上验真。') }}</h2>
        </div>
        <button type="button" class="btn primary" id="trace-packet-btn" @click="runPacketTrace">
          {{ tracing ? tr('Tracing...', '穿行中...') : tr('Fire Encrypted Packet', '发射加密包') }}
        </button>
      </div>

      <div class="trace-steps" role="tablist" aria-label="Cryptographic packet stages">
        <button
          v-for="(s, idx) in traceStages"
          :key="s.id"
          type="button"
          class="trace-step"
          :class="{ active: activeStage === idx, passed: traceProgress > idx }"
          role="tab"
          :aria-selected="String(activeStage === idx)"
          @click="activeStage = idx"
        >
          <span class="trace-num">{{ s.num }}</span>
          <strong>{{ fogStore.cn ? s.titleZh : s.titleEn }}</strong>
        </button>
      </div>

      <div class="trace-diff">
        <div class="diff-pane diff-attacker">
          <span class="rule-pill rule-red">{{ tr('MEV / ATTACKER SEES', '科学家所见') }}</span>
          <h3>{{ fogStore.cn ? currentStage.atkTitleZh : currentStage.atkTitleEn }}</h3>
          <pre class="code-box">{{ currentStage.atkPayload }}</pre>
        </div>
        <div class="diff-pane diff-verified">
          <span class="rule-pill rule-blue">{{ tr('CHAIN 97 PROOF', '链上实测凭证') }}</span>
          <h3>{{ fogStore.cn ? currentStage.proTitleZh : currentStage.proTitleEn }}</h3>
          <pre class="code-box">{{ currentStage.proPayload }}</pre>
        </div>
      </div>
    </section>

    <!-- NYM 5-HOP CHAIN + COLLAPSIBLE TECH SPECS & AUDITOR ACL -->
    <section class="chapter">
      <div class="section-head">
        <div>
          <div class="eyebrow"><i class="sq sq-ok"></i> {{ tr('Nym 5-Hop Mixnet Telemetry', 'Nym 5 跳实测遥测') }}</div>
          <h2>{{ tr('0 App Bypasses · Hashed Setup Hosts', '零应用绕过 · 节点脱敏') }}</h2>
        </div>
        <div class="arena-btn-group">
          <button type="button" class="btn" @click="showRawNym = !showRawNym">
            {{ showRawNym ? tr('Hide JSON', '收起 JSON') : tr('Raw JSON', '展开 JSON') }}
          </button>
          <button type="button" class="btn primary" id="export-report-btn" @click="downloadNymReport">
            {{ tr('Download JSON ↓', '导出 JSON ↓') }}
          </button>
        </div>
      </div>

      <div class="hop-chain">
        <div class="hop-node"><span>01</span><strong>{{ tr('Client', '发起端') }}</strong><small>Sphinx</small></div>
        <div class="hop-node"><span>02</span><strong>{{ tr('Entry', '入口网关') }}</strong><small>SHA-256</small></div>
        <div class="hop-node"><span>03–04</span><strong>{{ tr('Mixnet', '混币层') }}</strong><small>Cover Jitter</small></div>
        <div class="hop-node hop-exit"><span>05 · EXIT</span><strong>{{ exitIp }}</strong><small>0 Bypasses</small></div>
      </div>

      <pre v-if="showRawNym" class="code-box" id="nym-report-pre">{{ nymReportText }}</pre>

      <details class="spec-drawer">
        <summary>{{ tr('Privacy Boundary Matrix & Selective FHE Auditor ACL ▾', '展开完整隐私边界矩阵与 Zama FHE 审计员授权工具 ▾') }}</summary>
        <div class="two-col auditor-split">
          <article class="panel-card">
            <div class="filter-row" role="group" aria-label="Filter privacy layers">
              <button
                v-for="f in filters"
                :key="f.id"
                type="button"
                class="filter-chip"
                :aria-label="fogStore.cn ? f.zh : f.en"
                :aria-pressed="String(layerFilter === f.id)"
                @click="layerFilter = f.id"
              >
                {{ fogStore.cn ? f.zh : f.en }}
              </button>
            </div>
            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>{{ tr('Layer', '层级') }}</th>
                    <th>{{ tr('Hidden', '隐藏') }}</th>
                    <th>{{ tr('Public', '公开边界') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in visibleRows" :key="row.id">
                    <td><strong>{{ row.name }}</strong></td>
                    <td>{{ fogStore.cn ? row.hiddenZh : row.hiddenEn }}</td>
                    <td>{{ fogStore.cn ? row.publicZh : row.publicEn }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>

          <article class="panel-card card-gold">
            <h3>{{ tr('Auditor ACL Calldata (BSC 97)', '审计员只读 ACL 授权') }}</h3>
            <div class="input-row">
              <input id="auditor-address-input" class="text-input" type="text" v-model="auditorAddr" placeholder="0x... auditor address" aria-label="Auditor EVM address">
              <button type="button" class="btn primary" id="grant-auditor-btn" aria-label="Prepare auditor ACL calldata" @click="buildCalldata">{{ tr('Prepare', '生成') }}</button>
            </div>
            <div class="arena-btn-group">
              <button type="button" class="mini-btn" id="copy-auditor-btn" aria-label="Copy auditor calldata" :disabled="!calldata" @click="copyText(calldata, 'ABI Calldata')">{{ tr('Copy', '复制') }}</button>
              <button type="button" class="mini-btn" id="send-auditor-tx-btn" aria-label="Send auditor grant on BSC 97" :disabled="!calldata" @click="sendAuditorGrantTx(calldata)">{{ tr('Send on 97', 'BSC 97 发送') }}</button>
            </div>
            <pre class="code-box" id="auditor-log">{{ auditorLog }}</pre>
          </article>
        </div>
      </details>
    </section>
  </main>
  <SiteFooter />
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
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
const showRawNym = ref(false);
const activeStage = ref(0);
const traceProgress = ref(1);
const tracing = ref(false);
const auditorLog = ref('Enter a 42-character 0x auditor address to generate exact Chain 97 calldata.');

const traceStages = [
  {
    id: 'cover',
    num: '01',
    titleEn: 'Uniform 0.1 tBNB Cover',
    titleZh: '等额 0.1 tBNB 押金壳',
    subEn: 'Blinds whale vs retail size',
    subZh: '抹平大户与散户金额差异',
    atkTitleEn: 'Every wallet looks identical on BSCScan',
    atkTitleZh: '链上浏览器看到所有人金额完全相同',
    atkDescEn: 'Whales and small buyers both submit 0.1000 tBNB via depositCover(). Mempool bots cannot rank position size.',
    atkDescZh: '无论真实认购 10% 还是 100%，链上押金均为 0.1000 tBNB，科学家完全无法区分大户与散户。',
    atkPayload: 'tx.value     = 0.1000 tBNB (UNIFORM)\nbidAmount    = [SEALED · UNKNOWN]\nfactionChoice= [SEALED · UNKNOWN]',
    proTitleEn: 'Exact refund conservation enforced in FogLauncher v1.2.2',
    proTitleZh: 'FogLauncher v1.2.2 链上守恒退款与防尘埃套利',
    proDescEn: 'Unused cover returns equally after atomic Flap launch; permissionless timeout refund guarantees 100% principal safety.',
    proDescZh: '发射后未使用押金按份等额退回；若超时未发币，任何参与者可无许可 100% 领回本金。',
    proPayload: 'contract: FogLauncher v1.2.2 (UUPS)\nmethod:   depositCover() + claimUnusedCover()\nfuzzTest: 512/512 conservation invariants PASS',
  },
  {
    id: 'fhe',
    num: '02',
    titleEn: 'Zama FHEVM euint64 Seal',
    titleZh: 'Zama FHEVM 密文投票',
    subEn: 'Encrypted scores until KMS',
    subZh: '开雾前红蓝比分全程密文',
    atkTitleEn: 'Zero live score visibility — sniper flips fail blind',
    atkTitleZh: '无实时比分可盯盘，读秒翻盘彻底失效',
    atkDescEn: 'Individual bids and running RED vs BLUE scores accumulate homomorphically as euint64 handles inside FogFHEEngine.',
    atkDescZh: '每笔出价比例与红蓝倾向都在 FogFHEEngine 内以 euint64 同态密文累加，截止前连部署者都看不到比分。',
    atkPayload: 'redScoreHandle  = 0x91e4...a82c (euint64)\nblueScoreHandle = 0x3b70...1f09 (euint64)\nwinningFaction  = null (SEALED UNTIL DEADLINE)',
    proTitleEn: 'KMS signature check locks Flap feeConfigs on-chain',
    proTitleZh: 'KMS 验签结果直接锁定 Flap 税率与资金分配',
    proDescEn: 'After bidding closes, Zama KMS verifies only the 3 final totals. FogLauncher reverts any launch deviating from the winning preset.',
    proDescZh: '截止后仅揭晓三项汇总，合约校验 Flap feeConfigs：红胜锁 1%/3% 燃烧，蓝胜锁 1%/1% 厚池。',
    proPayload: 'proof:  FHE.checkSignatures(handles, abiEncoded, kmsProof)\nround3: RED 85 vs BLUE 40 → tampered BLUE reverted on BSC 97',
  },
  {
    id: 'nym',
    num: '03',
    titleEn: 'Nym 5-Hop Mixnet',
    titleZh: 'Nym 5 跳混币网络',
    subEn: 'Breaks client IP correlation',
    subZh: '切断源 IP 与提交时间关联',
    atkTitleEn: 'Origin IP hidden behind 5-hop Sphinx mixnet',
    atkTitleZh: '真实源 IP 被 5 跳洋葱路由彻底抹除',
    atkDescEn: 'Covered metadata & gateway traffic exits via Nym Mixnet exit node instead of exposing your residential or VPS IP.',
    atkDescZh: '元数据与探测请求经 Nym 混币隧道转发，目标服务端仅见出口节点 IP，无法反推真实发起者位置。',
    atkPayload: 'observedClientIp = 185.246.188.202 (NYM EXIT)\ndirectBaselineIp = [DIFFERENT · UNLINKED]\nappBypassCount   = 0',
    proTitleEn: 'Signed 4-section Routing Report published publicly',
    proTitleZh: '公开 4 段式实测路由报告（节点主机名哈希脱敏）',
    proDescEn: 'Verified exit IP mismatch against direct baseline, zero application bypasses, and SHA-256 hashed setup hosts.',
    proDescZh: '报告实测对比直连与混币出口 IP 差异，确认 0 应用绕过，且不泄露敏感节点主机名。',
    proPayload: 'report: /evidence/nym-routing-report.json\nstatus: VERIFIED · 0 bypasses · hashed setup hosts',
  },
  {
    id: 'stealth',
    num: '04',
    titleEn: 'ERC-5564 Stealth Vault',
    titleZh: 'ERC-5564 隐身领奖',
    subEn: 'Unlinks tax claims from wallet',
    subZh: '切断分红领取与主钱包关联',
    atkTitleEn: 'Payout lands in fresh zero-history stealth address',
    atkTitleZh: '税池分红直达零历史新隐身地址',
    atkDescEn: '40% of Flap trading tax streams into FogVault. Claimants receive payouts to one-time stealth addresses with viewTag scanning.',
    atkDescZh: 'Flap 交易税 40% 进入 FogVault，领奖资金直接打入一次性隐身地址，外部无法将领奖与大户主钱包关联。',
    atkPayload: 'recipient = 0xFRESH_STEALTH_ADDR (0 prior txs)\nviewTag   = 0xf7 (ERC-5564 Announcement)\nmainWallet= [UNLINKED ON-CHAIN]',
    proTitleEn: 'v1.2.2 EIP-712 binding stops mempool metadata stripping',
    proTitleZh: 'v1.2.2 EIP-712 绑定哈希彻底阻断内存池抢跑剥离',
    proDescEn: 'FogVault v1.2.2 binds keccak256(ephemeralPubKey) and keccak256(metadata) directly into the signed voucher digest.',
    proDescZh: 'FogVault v1.2.2 将 ephemeralPubKeyHash 与 stealthMetadataHash 写入签名摘要，抢跑篡改立即回滚。',
    proPayload: 'vault: FogVault v1.2.2 (0xaC79...C6F2)\npaid:  10M FOG + 0.02 tBNB stealth claim verified on BSC 97',
  },
];

const currentStage = computed(() => traceStages[activeStage.value] || traceStages[0]);

let traceTimers = [];
function runPacketTrace() {
  traceTimers.forEach((id) => window.clearTimeout(id));
  traceTimers = [];
  tracing.value = true;
  activeStage.value = 0;
  traceProgress.value = 1;
  [1, 2, 3].forEach((step) => {
    const id = window.setTimeout(() => {
      activeStage.value = step;
      traceProgress.value = step + 1;
      if (step === 3) tracing.value = false;
    }, step * 680);
    traceTimers.push(id);
  });
}

const filters = [
  { id: 'all', en: 'All 4 Layers', zh: '全部四层' },
  { id: 'cover', en: '01 Cover', zh: '01 等额押金' },
  { id: 'fhe', en: '02 Zama FHE', zh: '02 Zama FHE' },
  { id: 'nym', en: '03 Nym Mixnet', zh: '03 Nym 混币网' },
  { id: 'stealth', en: '04 ERC-5564', zh: '04 隐身领奖' },
];

const rows = [
  {
    id: 'cover',
    name: '01 · Equal 0.1 tBNB Cover',
    hiddenEn: 'Real position size vs. whales & retail',
    hiddenZh: '真实认购比例与大户/散户仓位差异',
    publicEn: 'Sender address & identical 0.1 tBNB deposit',
    publicZh: '发送地址与统一 0.1 tBNB 押金',
  },
  {
    id: 'fhe',
    name: '02 · Zama FHEVM Governance',
    hiddenEn: 'Individual bid %, Red/Blue choice, and live score before deadline',
    hiddenZh: '个人出价、红蓝立场及截止前实时比分',
    publicEn: 'Ciphertext handles & KMS-verified final 3 aggregates after close',
    publicZh: '密文句柄及截止后 KMS 验签三项汇总',
  },
  {
    id: 'nym',
    name: '03 · Nym 5-Hop Mixnet',
    hiddenEn: 'Client source IP & timing correlation on covered metadata requests',
    hiddenZh: '受保护元数据请求的真实源 IP 与时间特征',
    publicEn: 'Exit IP address & public BSC wallet transactions',
    publicZh: '混币出口 IP 与公开 BSC 链上交易',
  },
  {
    id: 'stealth',
    name: '04 · ERC-5564 Stealth Vault',
    hiddenEn: 'Recipient view key & linkage back to main funding wallet',
    hiddenZh: '领奖者视图私钥及与主钱包的链上关联',
    publicEn: 'Vault payout amount, stealth address, and Announcement log',
    publicZh: '出金数额、一次性隐身地址与公告事件',
  },
];

const visibleRows = computed(() => (layerFilter.value === 'all' ? rows : rows.filter((r) => r.id === layerFilter.value)));
const exitIp = computed(() => fogStore.nymReport?.sourceIpCheck?.mixnetIp || '—');
const nymReportText = computed(() => (fogStore.nymReport ? JSON.stringify(fogStore.nymReport, null, 2) : 'Loading Nym routing report...'));

function buildCalldata() {
  const addr = auditorAddr.value.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(addr)) {
    calldata.value = '';
    auditorLog.value = 'Invalid EVM address. Expected 0x followed by 40 hex characters.';
    showToast(tr('Enter a valid 0x auditor address', '请输入有效的 0x 审计员地址'));
    return;
  }
  const encoded = `${SEL_GRANT_AUDITOR}${addr.slice(2).toLowerCase().padStart(64, '0')}`;
  calldata.value = encoded;
  auditorLog.value = `Target: FogFHEEngine (${CONTRACTS_97.fheEngine})\nMethod: grantAuditorAccess(address)\nChain:  BSC Testnet 97\nData:   ${encoded}`;
  showToast(tr('Auditor ACL calldata ready', '审计员 ACL Calldata 已生成'));
}

onMounted(() => {
  startChainPolling();
  loadNymReport();
  if (isReducedMotion()) bgVid.value?.pause();
});

onUnmounted(() => {
  traceTimers.forEach((id) => window.clearTimeout(id));
});
</script>
