# FogLaunch

> **Privacy-Powered Flap Pool Launch & Tax Vault Mini App on BNB Smart Chain Testnet (Chain ID 97)**  
> Built for the **BNB Chain Privacy Hackathon** (Flap Track + Zama FHEVM + Nym Mixnet + ERC-5564 Stealth Claims)

- **Live Public Demo:** https://foglaunchpad.tech
- **Live Chain-97 State & Relayer Health API:** https://foglaunchpad.tech/health
- **Multi-Page Routes:** `/` (Sealed-Bid Console & Constellation) · `/privacy` (Privacy Boundary & Nym Report) · `/vault` (FogVault & ERC-5564 Stealth Scanner) · `/judge` (60-Second Judge Verification Pack)

---

## Why FogLaunch?

Standard meme and community token launches leak everything in the public mempool: whale deposit sizes, faction momentum, and claim wallets are trivial for MEV bots and cluster trackers to exploit.

**FogLaunch** closes the full lifecycle across **Flap Pool Launch (`pl-v1`)** and a **Tax Vault** while isolating three distinct privacy surfaces:

1. **Pre-Launch Equal Deposit Cover + Zama FHEVM (`FogLauncher` + `FogFHEEngine`):**
   - Every participant deposits an identical `0.1 tBNB` cover so public watchers cannot distinguish whales from small bidders by `msg.value`.
   - True bid commitment ratio (`0–100%`) and faction choice (`0 = Red`, `1 = Blue`) are encrypted client-side as Zama `euint64` ciphertexts. Out-of-range inputs are sanitized to zero across total, red, and blue accumulators.
   - Network requests traverse **Nym Mixnet** to separate client source IP metadata from on-chain actions.
2. **One-Transaction Settlement & Flap Pool Launch (`launchTaxTokenV2`):**
   - When bidding closes, Zama KMS signs public decryption of **only three aggregates** (`totalBid`, `redScore`, `blueScore`). Individual bids remain encrypted under FHE ACL (with optional participant-controlled selective disclosure via `grantAuditorAccess(address)`).
   - `FogLauncher` verifies the KMS signature, derives the fair allocation rate and winning faction deterministically on-chain, and invokes Flap's `launchTaxTokenV2` in a single transaction—creating the tax token, seeding Pancake V2 liquidity, burning LP, and routing reserved supply into `FogVault` via `initializeDistribution` + Flap's `TokenDockRouter`.
   - If the campaign fails or expires past `launchDeadline`, **any participant** can permissionlessly unlock 100% full deposit refunds via `enableTimeoutRefunds()`.
3. **Post-Launch Tax Vault & ERC-5564 Stealth Claims (`FogVault` + `ERC5564Announcer`):**
   - Ongoing buy/sell tax revenue enters `FogVault` under Flap's balance-delta accounting spec with a fixed, auditable `claimBudget`.
   - Reserved tokens and deterministic tax rewards settle to fresh, one-time **ERC-5564 stealth addresses** authorized by domain-bound EIP-712 chain-97 vouchers with one-time `claimId` replay protection.

---

## Three-Question Privacy Boundary

| Layer | What Stays Private | When & Who Can See | How Anyone Verifies Trustlessly |
|---|---|---|---|
| **Nym Mixnet** | Client source IP and request timing between browser and relayer ingress. | Relayer sees only Nym IPR exit IP (`185.47.253.194`); direct IP is SHA-256 redacted. | Four-part Nym Routing Report (`/api/routing-report` & `evidence/phase-0/nym-routing-report.json`). |
| **Zama FHEVM 97** | Per-user bid ratio (`0–100`) and faction (`RED`/`BLUE`) stored as `euint64`. | Owner via FHE ACL; optional auditor via `grantAuditorAccess(auditor)`; public sees only 3 KMS-verified aggregates on settlement. | ZKPoK input proof on write + `FHE.checkSignatures` over `(totalBid, redScore, blueScore)` on settlement. |
| **ERC-5564 Stealth** | Link between a user's funding wallet and their fresh token/tax receiving wallet. | Recipient scans announcements locally using their view key. Public sees relayer tx, announcement event, and payout amount. | EIP-712 chain-97 signature check, one-time `claimId`, fixed `claimBudget`, and `ERC5564Announcer` logs. |

---

## Live BSC Testnet 97 Contracts (UUPS Upgradeable, Chain ID 97)

| Contract | Live BSC Testnet 97 Address | Type |
|---|---|---|
| **FogLauncher (Proxy)** | `0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90` | ERC-1967 UUPS Proxy (`v1.1.2`) |
| **FogFHEEngine (Proxy)** | `0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B` | ERC-1967 UUPS Proxy (`v1.1.2`) |
| **FogVault (Proxy)** | `0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2` | ERC-1967 UUPS Proxy (`v1.1.2`) |
| **ERC5564Announcer** | `0x83f96715910f4FC5AAD9F9E1719e9A28411eeC98` | Stealth Discovery Announcer |
| FogLauncher Impl (`v1.1.2`) | `0x8D3B4200e2A45B75260B1647888379047E0bee70` | Hardened UUPS Implementation |
| FogFHEEngine Impl (`v1.1.2`) | `0x6b52ffC6861A38cb779dC099FfD69A4be6fb1C1C` | Hardened UUPS Implementation |
| FogVault Impl (`v1.1.2`) | `0x73343b948f8e27FDC1F7BCdfC39E356b725A464c` | Hardened UUPS Implementation |

### Verified Live BSC Testnet 97 Transactions

| Action | Block | BscScan Testnet Receipt |
|---|---:|---|
| Deploy `FogLauncher` UUPS Proxy | `149146123` | `0x7a5f3dfd37318274a7dd76219d0bb14be0b6e2924e499438c8ca613561352975` |
| Deploy `FogFHEEngine` UUPS Proxy | `149146123` | `0x8fb9a60f0fd19d8f81ce27c7667b53df3d8f3682256e9b6e2016f7c124ada0d8` |
| Deploy `FogVault` UUPS Proxy | `149146123` | `0x4a64c3c364b73aae306c037143b8d80691f8bdd11fae0babebfad860913342a0` |
| Equal Cover `depositCover(0.1 tBNB)` | `149146240` | `0x689324a42b05ddde22817ec72c687e830f69c6433e3c1891866d13801cb65a20` |
| **Live Zama FHEVM `submitBid(75%, RED)`** | `149146578` | `0x9b1834e1e98fd526b80b07a65b7a393640d43b80a67f27d7f7d3c65b186485de` |
| Fund `FogVault` (`0.05 tBNB` test tax) | `149146250` | `0x0fecb733bf2210d71c61c86c08467f554f3fa93e72d91355e77cc1b94d2890b3` |
| **EIP-712 Stealth Claim (`0.02 tBNB` → fresh ERC-5564)** | `149146261` | `0xe73c99042705ca973042fe2877ca788cfbeca6829d39b08886a445b9076d777b` |
| **UUPS `v1.1.2` Upgrade (`FogLauncher` + Official Logo CID)** | Live 97 | `0xb404f94deff5ddec9c353f35c961ccd818c24d03ad9ba3c55baaacef6df5c223` |
| **UUPS `v1.1.2` Upgrade (`FogFHEEngine`)** | Live 97 | `0x4c9cf131b93aed36bd6045fe5c18c98051e3063d5c0e234e1bdd4c2f4fd30625` |
| **UUPS `v1.1.2` Upgrade (`FogVault`)** | Live 97 | `0x845377d6a12c1b81cb542a6cb62c2ad164b8fac97a269689332ea08b99752408` |

See the complete audit & hardening report in [`docs/SECURITY-AUDIT.md`](docs/SECURITY-AUDIT.md).

## Verified BSC Testnet 97 Infrastructure

| Component | Verified BSC Testnet 97 Address / CID |
|---|---|
| Flap Pool Launch Portal | `0x000042108465206185A077Edc3F3fd2b49060000` |
| Flap TokenDockRouter | `0x000048E888aBf09f690a952E1b386b2D031a0000` |
| Flap ScamWord Module | `0x5CfbE713d070e87F67D1bc84312B7eB8Fe4F2B5E` |
| Flap Guardian (97) | `0x00004d58290854c5E9880F4b5B1993c6Ad8b0000` |
| Zama ACL / Executor / KMS | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` / `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` / `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` |
| Zama `cUSDCMock` (ERC-7984) | `0xbD875FBC6048461f703691793049Da082CeF9e78` |
| Flap Verified Metadata CID | `bafkreiexa2lydytwsqerqapjxrkiyddg4rbs2rxb2igcdmvosi4veyxieu` |
| Flap Verified Image CID | `bafkreiak27kuoar6y5u4mugwkfj6pjhcyb62irgv4in3ioyg4cwwbsdl6e` |

---

## Reproducible Verification

```bash
# 1. Install Node dependencies
pnpm install

# 2. Run Foundry unit, red-team adversarial, UUPS upgrade, FHEVM KMS, and Flap launch/stealth-claim tests (20/20)
forge test -vv --match-contract FogLaunchTest

# 3. Run live BSC Testnet 97 fork test (verifies live Flap Portal, TokenDock, ScamWord gate, Zama contracts)
forge test -vv --match-contract FogLaunchForkTest --fork-url https://bsc-testnet.bnbchain.org

# 4. Run Railway Relayer & multi-RPC API test suite (4/4)
node --test server/test.mjs

# 5. Run frontend static/CSP/asset checks
./check-frontend

# 6. Optional read-only Phase 0 probes
pnpm probe:bsc
pnpm probe:flap
pnpm probe:nym
```

## Deploying Contracts to BSC Testnet 97 (Wallet-Agnostic)

FogLaunch has no vendor wallet lock-in and strictly rejects BSC mainnet (`chainId == 56`). Provide any funded BSC Testnet 97 EVM private key in a local ignored `.env` file (see `.env.example`):

```bash
set -a && . ./.env && set +a
forge script script/DeployFogLaunch.s.sol:DeployFogLaunch \
  --rpc-url https://bsc-testnet.bnbchain.org \
  --broadcast --legacy
```

Once `FOGLAUNCH_LAUNCHER_ADDRESS` is set in Railway environment variables, every open browser tab automatically discovers the deployed contracts and live launched token CA within 3 seconds without a Vercel redeploy.

## License

Contracts use MIT / BSD-3-Clause-Clear (per `@fhevm/solidity` dependency).
