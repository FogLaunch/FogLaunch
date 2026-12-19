# FogLaunch — Marketing & Submission Copy Kit

> Live Demo: https://foglaunchpad.tech  
> Judge Pack: https://foglaunchpad.tech/judge  
> Network: BNB Smart Chain Testnet (Chain ID 97)

---

## 1. X (Twitter) — Single Punchy Post (English, Ready for HackQuest Submission)

```text
Public mempools turn token launches into MEV sniper buffets.

We built FogLaunch for the #BNBPrivacyHackathon — combining Flap Pool Launch & Tax Vault with Zama FHEVM, Nym Mixnet, and ERC-5564 stealth claims on BSC Testnet 97:

• Uniform 0.1 tBNB cover hides whale bid sizes on-chain
• Encrypted bid ratios & Red/Blue factions computed via Zama FHEVM
• Client IP metadata isolated via Nym Mixnet (verified 4-part Routing Report)
• Single-tx Flap launchTaxTokenV2 seeds V2 pool, burns LP & docks reserve
• FogVault routes ongoing tax rewards to fresh ERC-5564 stealth addresses

Let the chain see the fog. Keep the bid behind it.

Try the 60s dual-view walkthrough: https://foglaunchpad.tech

@BNBCHAIN @flapdotsh @zama_fhe @nymproject @HackQuest_
```

---

## 2. X (Twitter) — 3-Post Thread (English, Deeper Story + Receipts)

### Post 1/3 (Hook)
```text
Every transparent token launch leaks the same three things before block 1:
1. Who the whales are (from msg.value)
2. Which side is about to fill the cap
3. Which wallets claim and dump

Meet FogLaunch — our Privacy-Powered Flap Pool Launch & Tax Vault Mini App for the #BNBPrivacyHackathon.

Live on BSC Testnet 97: https://foglaunchpad.tech
```

### Post 2/3 (How It Works — Zero Fake Privacy)
```text
How FogLaunch actually closes the leaks — with receipts:

• Equal 0.1 tBNB deposit cover so public watchers see identical deposits
• Zama FHEVM (euint64) encrypts your true 0–100% bid ratio & faction, sanitizing out-of-range inputs to zero
• Nym Mixnet isolates client IP metadata (verified exit IPR + 0 clearnet bypass)
• Settlement decrypts ONLY 3 KMS-verified aggregates before Flap launchTaxTokenV2 burns LP and docks reserved tokens
```

### Post 3/3 (Post-Launch Flywheel & Judge CTA)
```text
The launch is only scene one.

Buy & sell tax feeds FogVault under Flap balance-delta accounting with fixed deterministic budgets — paying reserve tokens and tax rewards to fresh ERC-5564 stealth addresses via domain-bound EIP-712 vouchers.

Zero paid random draws. Permissionless 100% timeout refunds if a launch expires. Optional auditor ACL disclosure.

Verify every layer in 60 seconds: https://foglaunchpad.tech/judge
```

---

## 3. 中文社群 / Telegram / 微信群推广文案

### 短版（发群 / 转发）
```text
发币最烦什么？钱包刚打钱就被科学家盯上，大户仓位、池子进度、领币地址全裸奔。

我们给 BNB Privacy Hackathon（Flap 赛道）做了个隐私发射 Mini App —— FogLaunch（雾海暗标）：
1. 发币前拉黑帘子：所有人统一交 0.1 tBNB 标准押金掩护，真实买币比例（0–100%）和红蓝阵营走 Zama FHE 全同态加密 + Nym 混网藏 IP；
2. 开雾一笔成池：Zama KMS 只公布 3 个汇总数，单人出价永不泄密，合约直接调 Flap Pool Launch（launchTaxTokenV2）建池烧 LP、余量进 Token Dock；
3. 发币后税收隐身领：买卖税持续进 FogVault，用一次性 EIP-712 凭证把代币和税池 BNB 打进全新 ERC-5564 隐身地址，不连回主钱包；超时没发成还能无许可 100% 全额退款。

打开就能玩 60 秒双屏对比（左边看科学家眼里的全乱码，右边看你自己的透视舱）：
https://foglaunchpad.tech
```

---

## 4. HackQuest 提交表直填文案（English）

### Project Name
`FogLaunch`

### One-Line Tagline (≤ 120 chars)
`Privacy-powered Flap Pool Launch & Tax Vault on BSC Testnet 97 with Zama FHEVM, Nym Mixnet, and ERC-5564 stealth claims.`

### Short Description
`FogLaunch reduces pre-launch bid-size leakage on BNB Chain. Participants post a uniform 0.1 tBNB cover while encrypting their bid ratio (0–100%) and Red/Blue faction under Zama FHEVM. At settlement, Zama KMS verifies three aggregate totals before FogLauncher executes a single-transaction Flap Pool Launch, burns LP, docks reserved supply via TokenDockRouter, and pays tax-vault rewards to fresh ERC-5564 payout addresses. The chain still exposes transaction senders, recipient addresses, and amounts.`

### Key Highlights (Bullet List for HackQuest)
- **True `msg.value` Privacy**: Uniform `0.1 tBNB` cover paired with `euint64` encrypted bid ratio and faction prevents whales from leaking position size in the public mempool.
- **Full Flap Pool Launch (`pl-v1`) + Tax Vault Lifecycle**: Enforces 100–1,000 bps tax bounds, checks Flap's live BSC 97 `isScamWord` module, uses Flap gateway bare-CID metadata (verified HTTP 200 on both gateways), docks reserve via `TokenDockRouter`, and runs balance-delta tax accounting.
- **Verifiable Multi-Layer Privacy Receipts**: A redacted four-part Nym Routing Report (`sourceIpCheck.differ: true`, zero clearnet app bypass), real FHEVM KMS signature & tamper-rejection tests, selective auditor ACL disclosure (`grantAuditorAccess`), and links to verified ERC-5564 claim receipts. Browser-side key-shaped strings are explicitly labeled as non-spendable illustrations.
- **Safety First**: Wallet-agnostic standard EVM signer (chain 97 enforced, mainnet 56 rejected), fixed deterministic claim budgets (zero paid random draws), EIP-712 one-time claim vouchers, and permissionless 100% timeout refunds if a launch expires.
- **60-Second Judge Experience**: Public chain receipts and the local bidder interface at https://foglaunchpad.tech, with dedicated `/privacy`, `/vault`, and `/judge` pages.
