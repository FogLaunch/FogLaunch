# FogLaunch

> **Privacy-Powered Flap Pool Launch & Tax Vault Mini App on BNB Smart Chain Testnet (Chain ID 97)**  
> Built for the **BNB Chain Privacy Hackathon** (Flap Track + Zama FHEVM + Nym Mixnet + ERC-5564 Stealth Claims)

- **Live Public Demo:** https://foglaunchpad.tech
- **Live Chain-97 State & Relayer Health API:** https://foglaunchpad.tech/health
- **Multi-Page Routes:** `/` (Sealed-Bid Console & Constellation) · `/privacy` (Privacy Boundary & Nym Report) · `/vault` (FogVault, verified stealth-claim receipts, and labeled local illustrations) · `/judge` (60-Second Judge Verification Pack)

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
   - An exact Red/Blue score tie awards RED.
   - After a successful launch, any unused equal-deposit cover is claimable in equal shares by depositors. Only division dust can be swept after every depositor claims.
   - If the campaign fails or expires past `launchDeadline`, **any participant** can permissionlessly unlock 100% full deposit refunds via `enableTimeoutRefunds()`.
3. **Post-Launch Tax Vault & ERC-5564 Stealth Claims (`FogVault` + `ERC5564Announcer`):**
   - Ongoing buy/sell tax revenue enters `FogVault` under Flap's balance-delta accounting spec with a fixed, auditable `claimBudget`.
   - Reserved tokens and deterministic tax rewards settle to fresh, one-time **ERC-5564 stealth addresses** authorized by domain-bound EIP-712 chain-97 vouchers with one-time `claimId` replay protection.

---

## Three-Question Privacy Boundary

| Layer | What Stays Private | When & Who Can See | How Anyone Verifies Trustlessly |
|---|---|---|---|
| **Nym Mixnet** | Client source IP and request timing between browser and relayer ingress. | The current Nym IPR exit IP is read from the routing report; direct IP is SHA-256 redacted. | Four-part Nym Routing Report (`/api/routing-report` & `evidence/phase-0/nym-routing-report.json`). |
| **Zama FHEVM 97** | Per-user bid ratio (`0–100`) and faction (`RED`/`BLUE`) stored as `euint64`. | Owner via FHE ACL; optional auditor via `grantAuditorAccess(auditor)`; public sees only 3 KMS-verified aggregates on settlement. | ZKPoK input proof on write + `FHE.checkSignatures` over `(totalBid, redScore, blueScore)` on settlement. |
| **ERC-5564 Stealth** | Recipient view key and the method for identifying an announcement stay with the recipient. | Recipient scans announcements locally using the valid view key. The chain still exposes the paying contract, recipient address, and amount. | EIP-712 chain-97 signature check, one-time `claimId`, fixed `claimBudget`, and `ERC5564Announcer` logs. |

---

## Live BSC Testnet 97 Contracts (UUPS Upgradeable, Chain ID 97)

| Contract | Live BSC Testnet 97 Address | Type |
|---|---|---|
| **FogLauncher (Proxy)** | `0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90` | ERC-1967 UUPS Proxy (`v1.2.2`) |
| **FogFHEEngine (Proxy)** | `0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B` | ERC-1967 UUPS Proxy (`v1.2.1`) |
| **FogVault (Proxy)** | `0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2` | ERC-1967 UUPS Proxy (`v1.2.2`) |
| **ERC5564Announcer** | `0x83f96715910f4FC5AAD9F9E1719e9A28411eeC98` | Stealth Discovery Announcer |
| FogLauncher Impl (`v1.2.2`) | `0x0b69aA2589B51b55836599b6C81B9a2BA1796A00` | Hardened UUPS Implementation |
| FogFHEEngine Impl (`v1.2.1`) | `0xC4F9B0D36C9D2200f8f243FFaFb48d077B50a25a` | Hardened UUPS Implementation |
| FogVault Impl (`v1.2.2`) | `0x41c6EB15157673651fA1A9C634c0d991c40bbF59` | Hardened UUPS Implementation |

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
| **UUPS `v1.1.3` Upgrade (`FogLauncher`)** | Live 97 | `0x9e0d527a50a65b004a5024c4ba77c456417a0616daeadbbfb15296f17f47bd38` |
| **UUPS `v1.1.3` Upgrade (`FogFHEEngine`)** | Live 97 | `0x5c230bc1f2c1b69e6a62a7a97013739dfc680b76a4e2983bf0591ebbe0774c7f` |
| **UUPS `v1.1.3` Upgrade (`FogVault`)** | Live 97 | `0xde447d98b9afddde5fabbf3dc8eabb423fa92df914dc3aee14707062bd85658e` |
| **UUPS `v1.1.4` Upgrade (`FogLauncher`)** | Live 97 | `0x6fee4bf13c39e26a5a04d578d7d17f7d9b2a5a09bf29fc5d56a88d08845329d0` |
| **UUPS `v1.1.4` Upgrade (`FogFHEEngine`)** | Live 97 | `0x507ff3c8d7c9b602e8a5326edaf2264586af4dc04fe46ad9cac3e6780fad6651` |
| **UUPS `v1.1.4` Upgrade (`FogVault`)** | Live 97 | `0x89f773955c5e4db078c37d47ebe35eab4e991a21a2b792f0adcbddac10a58c50` |
| **UUPS `v1.1.5` Upgrade (`FogLauncher`)** | Live 97 | `0xff65242f8066126c4a11675723193bf2546a8596af7838deb09497683d5d263d` |
| **UUPS `v1.1.5` Upgrade (`FogFHEEngine`)** | Live 97 | `0xfa7e2fce5a65150ceac660b6a5fd09931bfb2f29da0eff4552f88fa14227eb7a` |
| **UUPS `v1.1.5` Upgrade (`FogVault`)** | Live 97 | `0xd9ed97311d2d7fd55dbbb0082d1222f7802db1990254d75b0efaf2ace6c48df8` |
| **UUPS `v1.2.0` Upgrade (`FogLauncher`)** | Live 97 · block 149308455 | `0xf0ae9339a27ad975bb997f018a3ed0370ea80e060b8fce0fe3c7fae5e159a943` |
| **UUPS `v1.2.0` Upgrade (`FogFHEEngine`)** | Live 97 · block 149308455 | `0x99b09e28752a73e02874e784536f67be5a0ade1dd3b2a0b1eec34b024d07d117` |
| **UUPS `v1.2.0` Upgrade (`FogVault`)** | Live 97 · block 149308455 | `0x609d449a309db1883660d9a93346079e90ea8732d207ca1a943fe1160bd9b25b` |
| **UUPS `v1.2.1` Upgrade (`FogLauncher`)** | Live 97 · block 149373159 | `0xd65181a5b51e0e717ed835af2701cdc23554096ce01aacead3f5493957f94611` |
| **UUPS `v1.2.1` Upgrade (`FogFHEEngine`)** | Live 97 · block 149373159 | `0x88479d92689b344a929bda171e8d170cf3c74093785de0d18f5d16c4596a48ea` |
| **UUPS `v1.2.2` Upgrade (`FogLauncher`)** | Live 97 · block 149381370 | `0x7a6787bbbbf116e5e0f0aefea2eb2bb72876b61d82112f50621a5faef89935e7` |
| **UUPS `v1.2.2` Upgrade (`FogVault`)** | Live 97 · block 149381370 | `0x2e4bdb99ef7480dd7d6a6c10896a6aee741677eab62f78768b4741022d329f54` |

### Round-3 `v1.2.0` FHE-Governed Tokenomics Closed Loop (Zero Mocks, BSC Testnet 97)

> **Bid in privacy. Shape the token. Two factions. One token. No one knows which way it launches.**

`FogLauncher v1.2.0` locks both Flap tokenomics presets on-chain before bidding starts and **reverts any launch call that violates the Zama KMS-verified winning faction**:
- **RED Wins (`faction == 0`)**: `1% Buy / 3% Sell` · `60% DEFLATION` (buyback-burn) + `40% MARKETING → FogVault`
- **BLUE Wins (`faction == 1`)**: `1% Buy / 1% Sell` · `60% LP_BPS` (auto-liquidity) + `40% MARKETING → FogVault`

Live BSC Testnet 97 Round-3 proof (`evidence/phase-5/bsc-97-v120-governed-loop.json`):
- **Encrypted Votes + KMS Proof**: RED `85` vs BLUE `40` → **RED WON** (`0xee8695231cb713c8f809cb24ba2580d81f8ec6b8f7acd55ec83b082f5072c4f2`)
- **On-Chain Enforcement**: Attempting to pass BLUE params (`1%/1% · LP_BPS`) reverted on-chain (`InvalidLaunchParams`)
- **Atomic Flap Launch (`RED` Enforced)**: Tx `0x657d8d8d9aebe90dffae2713a16617c8b7044c2ff296a660be49b274b4a48ce8` · Vanity `7777` Token `0x6c8039B88B8CA474F21d004b7Cd5520E03C17777` · PancakeSwap V2 Pool `0xd8429D394E8f9EDFD3Cba40653632326b8126c9b` (`1.6 tBNB` + `800M FOG` LP burned + `200M FOG` TokenDock)
- **ERC-5564 Stealth Claims**: `10,000,000 FOG` (`0x1705243b...854cc`) & `0.02 tBNB` (`0x19681d2b...ff67f`)

### Round-2 Full End-to-End Closed Loop (Zero Mocks, BSC Testnet 97)

While Round-1 (`0x1a230C...`) remains in active `Bidding` so judges can test live `depositCover()`, Round-2 (`0xf0BE0e...`) executed every single stage on BSC Testnet 97 (`evidence/phase-4/bsc-97-full-closed-loop.json`):

| Stage | On-Chain Artifact / Tx Hash | Verified Outcome |
|---|---|---|
| **Round-2 UUPS `v1.1.5` Proxies** | Launcher `0xf0BE0eb1B73E057518F641629e5e4317e7a487EE` · FHE `0x5cd6e273C3E44bccCc43c7F48563dA016544Ea2F` · Vault `0x60E49F902d0308c529C20E49B07F1DEc6B1c9e48` | 16 × `0.1 tBNB` uniform cover (`1.6 tBNB` escrowed) |
| **Zama FHE Encrypted Bids + Auditor ACL** | `0xc4295415601c9788ee7ae60ee9ede2ca18022aa7ea9013521c894f140179c642` · `0x8349a21d1e26497b44f3a1ebc2d183417ead40d551bb5f3b08e96b1cc78c93c5` · `0xd711519dc591d523431db72a57c9e861aacbc4ea2b827f6798c6f4e68c4ed2c8` | 2 live encrypted bids + selective compliance disclosure |
| **Zama KMS Threshold Decryption & Settlement** | `0x5b0103f5cff3898636b92dc522e2149b329f336f59b0126ca5fb85a506b617f5` → `0x5e0bdd82bf95ebd92290530f2a75a74aa0b22a26c1b789aaa5f65805bd374e3f` | `totalBid=135`, `RED=80`, `BLUE=55`, `fairRate=67%`, KMS proof verified on-chain |
| **Atomic Flap Pool Launch (`launchTaxTokenV2`)** | Tx `0x8f17678fb1d1b046514fe9137330c196087c17ad477a430a5f569ebb086ac3fe` · Token `0x9A755681ec5CCCfF0C75BE7f9699892988AE7777` · Pool `0x86B92f645bb23A5905Ecbe55b528AD8FF03ea74f` | `1.6 tBNB` + `800M FOG` V2 pool + LP burned + `200M FOG` docked in `TokenDockRouter` |
| **ERC-5564 Stealth Reserve Claim** | `0x7c52442f7eff996305e391cc0639a543cd63d6410d839a3567ccfc45eccfdb99` | `10,000,000 FOG` → fresh stealth `0x8f6e6711...d432` (viewTag `0xf7`) |
| **ERC-5564 Stealth Tax Claim** | `0x63956f76df04e983e633a83893620491f008027fbcab2709ccb89f954f307127` | `0.02 tBNB` → fresh stealth `0x48155deb...86dd` (viewTag `0xa6`) |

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
| Flap Verified Metadata CID | `bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu` |
| Flap Verified Image CID | `bafkreiak27kuoar6y5u4mugwkfj6pjhcyb62irgv4in3ioyg4cwwbsdl6e` |

---

## Reproducible Verification

```bash
# 1. Install Node dependencies
pnpm install --frozen-lockfile

# 2. Run Foundry unit, red-team adversarial, UUPS upgrade, FHEVM KMS, and Flap launch/stealth-claim tests
forge test -vv --match-contract FogLaunchTest

# 3. Run live BSC Testnet 97 fork test (verifies live Flap Portal, TokenDock, ScamWord gate, Zama contracts)
forge test -vv --match-contract FogLaunchForkTest --fork-url https://bsc-testnet.bnbchain.org

# 4. Run Railway Relayer & multi-RPC API test suite
node --test server/test.mjs test/edge-proxy.test.mjs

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
