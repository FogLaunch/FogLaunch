# FogLaunch Security Audit & Hardening Report (v1.1.0)

> Scope: `src/FogLauncher.sol`, `src/FogFHEEngine.sol`, `src/FogVault.sol`, `src/ERC5564Announcer.sol`, `src/upgrade/UUPSBase.sol`, `src/upgrade/ERC1967Proxy.sol`, `server/index.mjs`, `web/api/[...path].js`, `web/app.js`  
> Target Network: BNB Smart Chain Testnet (Chain ID 97)  
> Test Verification: `14/14` Foundry unit & adversarial tests + `1/1` live BSC Testnet 97 fork & UUPS upgrade test + `4/4` API security tests.

## Summary of Findings & Fixes

| ID | Severity | Component | Finding | Remediation (v1.1.0) | Regression Test |
|---|---|---|---|---|---|
| **F-01** | **Critical** | `server/index.mjs` & `web/api/[...path].js` | `POST /api/relayer/voucher` lacked caller authentication, allowing any remote caller to request valid EIP-712 claim vouchers once a signer key is configured; public edge proxy forwarded arbitrary methods/paths. | Enforced constant-time `Authorization: Bearer` validation (`crypto.timingSafeEqual`) with `cache-control: no-store` on `/api/relayer/voucher`, pruned `rateBuckets`, and restricted `web/api/[...path].js` to a strict read-only (`GET`/`HEAD`) allowlist. | `server/test.mjs` (`401` on unauthenticated `POST`) |
| **F-02** | **High** | `FogLauncher.sol` | Excess uniform deposits (`totalDeposits - totalPoolQuoteUsed`) had no recovery path once `phase == Phase.Launched`, locking unused cover indefinitely. | Added `sweepPostLaunchUnusedCover(address payable to, uint256 amount)` strictly gated to `phase == Phase.Launched` and `onlyOwnerOrGuardian` with `nonReentrant` (cannot touch active escrow or refund funds). | `test_excessCoverSweepBlockedBeforeLaunchAndAllowedAfter` |
| **F-03** | **High** | `FogLauncher.sol` | `launchOnFlap()` validated tax bounds but did not enforce exact match against initialized `tokenName`, `tokenSymbol`, `metadataCid`, `buyTaxBps`, `sellTaxBps`, or `distribution.strategy == address(vault)`. | Enforced exact hash equality on token metadata/name/symbol, exact tax equality, and mandatory `distribution.strategy == address(vault)` whenever `distribution.target != NONE`. | `test_launchOnFlapRejectsTamperedParamsOrDivertedStrategy` |
| **F-04** | **High** | `FogFHEEngine.sol` | `submitBid()` checked `hasDeposit(msg.sender)` but did not check `FogLauncher.biddingDeadline` or `FogLauncher.phase`, allowing late bids after expiry or during `Refunding`. | Added `FogLauncher.canSubmitBid(address)` enforcing `phase == Phase.Bidding && block.timestamp <= biddingDeadline && hasDeposit[participant]` and wired `FogFHEEngine.submitBid()` to enforce it. | `test_fheBlocksLateBidAfterDeadlineOrRefundMode` |
| **F-05** | **High** | `UUPSBase.sol`, `FogLauncher.sol`, `FogVault.sol` | External native/ERC-20 transfer paths (`refund`, `launchOnFlap`, `_executeTaxClaim`, `claimReserveWithVoucher`, `initializeDistribution`) lacked a dedicated reentrancy lock. | Added storage-layout-safe `nonReentrant` guard in `UUPSBase` using fixed isolated slot `_REENTRANCY_SLOT` (zero slot shift across UUPS upgrades) across all value-transferring entrypoints. | `test_reentrancyGuardBlocksMaliciousRefundAndTaxClaimReceivers` |
| **F-06** | **Medium** | `FogVault.sol` & `ERC1967Proxy.sol` | `FogVault.receive()` executed two `SSTORE`s + event log, and `ERC1967Proxy.receive()` executed cold `SLOAD` + `DELEGATECALL` (> 2,300 gas under EIP-2929), causing 2,300-gas `.transfer()`/`.send()` tax forwards to revert. | Emptied `receive() external payable {}` on both `FogVault` and `ERC1967Proxy`; balance-delta accounting syncs via `syncRevenue()` and claim entrypoints. | `test_vaultReceiveSucceedsWith2300GasTransfer` |
| **F-07** | **Medium** | `FogVault.sol` & `FogLauncher.sol` | Fixed initial `claimBudget` and immutable pre-launch `metadataCid` could not adapt to higher organic tax volume or updated verified IPFS metadata. | Added bounded `FogVault.updateClaimBudget(uint256)` (`newBudget >= claimed`) and pre-launch `FogLauncher.setMetadataCid(string)`. | `testFork_bsc97LiveDependenciesAndUupsProxies` |
| **F-08** | **Medium** | `web/app.js` | Wallet write paths (`depositCover`, `grantAuditorAccess`) trusted cached connection state without re-checking `eth_chainId === 97` immediately prior to sending. | Added `ensureTestnet97Ready()` pre-transaction check forcing BSC Testnet `0x61` before every `eth_sendTransaction`. | Manual & live verification |
| **F-09** | **Low** | `web/app.js`, `web/vercel.json`, `web/judge/index.html` | `/health` returned 404 via custom domain; bilingual toggle flattened nested `<code>` tags; Flap IPFS metadata referenced pre-brand icon. | Fixed `/health` same-origin proxy route, cloned original English DOM child nodes for lossless `EN ↔ 中文` toggling, and re-uploaded the official amber `F` emblem to Flap IPFS (`bafkreiexa2ly...veyxieu`). | Live Chrome & HTTP 200 verification |

## Live BSC Testnet 97 UUPS v1.0.0 → v1.1.0 Upgrade Receipts

All three live proxies were upgraded on-chain on BSC Testnet 97 while preserving 100% of existing state (`totalDeposits == 0.1 tBNB`, `participantCount == 1`, `vaultBalance == 0.03 tBNB`):

- **FogLauncher Proxy** (`0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90`) → Impl `0x7FbC29B6890f1872DBd8106Cb9eE780287330e19` (`v1.1.0`, `metadataCid` synced to `bafkreiexa2lydytwsqerqapjxrkiyddg4rbs2rxb2igcdmvosi4veyxieu`)  
  Tx: `0x498eec1806755274503d41174beeb98551933975cd17822edc596e0b1ae14548`
- **FogFHEEngine Proxy** (`0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B`) → Impl `0x6Bc4E6A2B6eFD689401AaDa843d2Cc8aA5D32bC2` (`v1.1.0`)  
  Tx: `0x1544474dff90862cda130bab62c73144e0af1431019f0549116ef66abc6d2706`
- **FogVault Proxy** (`0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2`) → Impl `0x9c844FABC42C9af5BCF04F4174B98C34C3153E78` (`v1.1.0`)  
  Tx: `0xd1bf0dc310d7db1ab121b765a97fe1534eb5b54e94fd98bf5242c4319f947d0d`
