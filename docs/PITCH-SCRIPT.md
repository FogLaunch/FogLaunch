# FogLaunch — 3-Minute Video Pitch Script (BNB Privacy Hackathon)

**Total runtime:** ~2:45 (strictly under the 3:00 limit)  
**Open tabs before recording:**
1. `https://foglaunchpad.tech` (1440×900 desktop)
2. `https://foglaunchpad.tech/privacy`
3. `https://foglaunchpad.tech/vault`
4. `https://foglaunchpad.tech/judge`
5. Terminal window ready with `forge test --match-contract FogLaunchTest` (16/16 pass) and `FogLaunchForkTest` (1/1 pass)

---

## Shot-by-Shot Script

### 0:00–0:25 | The Hook (Tab 1: `/` Hero & Sealed-Bid Console)
- **Visual:** Open `https://foglaunchpad.tech` showing the obsidian horizon hero, live BSC Testnet 97 block ticking, and the sealed-bid console (`My bid` vs `Public view`).
- **Narration:**  
  "Every transparent token launch leaks whale bids, faction momentum, and claim wallets straight to MEV snipers. FogLaunch fixes that on BNB Chain Testnet by combining Flap Pool Launch and Tax Vault with Zama FHEVM, Nym Mixnet, and ERC-5564 stealth claims."

### 0:25–1:15 | Live Bid Console, Constellation & Four-Stage Pipeline (Tab 1: `/`)
- **Visual:** Click preset `75%`, toggle **Red / Blue**, show the live `euint64` handle preview, switch to **Public view** showing identical `0.1 tBNB` cover + Nym exit IP `185.47.253.194` + live Chain 97 handle `0xa7de2945...0500`, then click **Reveal totals** to watch the 42,700-star constellation condense into Crimson Red vs Cobalt Blue arms. Scroll through the parallax **Four-Stage Privacy Pipeline** (`Nym Mixnet Hop` animated canvas → `Zama FHEVM Sum` → `Flap Pool Launch` → `ERC-5564 Stealth`).
- **Narration:**  
  "Every bidder deposits the exact same 0.1 tBNB cover so public watchers cannot separate whales from small participants. True commitment ratios and factions stay encrypted as Zama `euint64` ciphertexts, while requests route through Nym Mixnet so source IPs never correlate with on-chain bids. At settlement, Zama KMS verifies only three aggregate totals—individual bids never touch plaintext."

### 1:15–1:55 | Privacy Boundary & Stealth Vault Scanner (Tab 2 `/privacy` → Tab 3 `/vault`)
- **Visual:** On `/privacy`, filter the Three-Question Privacy Matrix, show the live verified four-part Nym Routing Report (`sourceIpCheck.differ: true`, `appBypassHosts: []`), and generate real ABI calldata (`0x9e1b83f3`) for `grantAuditorAccess(address)`. Switch to `/vault`, click **1. Generate stealth address** then **2. Scan 8 announcements** to highlight the instant view-tag match, and adjust the deterministic zero-VRF territory seed.
- **Narration:**  
  "After settlement, `FogLauncher` invokes Flap's `launchTaxTokenV2` in one transaction—seeding liquidity, burning LP, and docking reserves into `TokenDockRouter`. Ongoing buy and sell tax feeds `FogVault` under balance-delta accounting, paying fixed-budget rewards to fresh ERC-5564 stealth addresses via domain-bound EIP-712 chain-97 vouchers, with permissionless 100% timeout refunds if a campaign ever expires."

### 1:55–2:45 | Live 60-Second Chain 97 Verification & Close (Tab 4 `/judge` → Terminal)
- **Visual:** On `/judge`, click **Run live Chain 97 probe** to verify live bytecode sizes and `v1.1.1` versions across all 4 deployed BSC 97 contracts (`FogLauncher`, `FogFHEEngine`, `FogVault`, `Flap Portal`), scroll past the live Zama FHEVM bid tx (`0x9b18...85de`) and stealth payout tx (`0xe73c...777b`), show the official amber `F` logo read back HTTP 200 from Flap's IPFS gateway, and flash the terminal (`16/16` unit/adversarial/KMS/UUPS tests + `1/1` live BSC 97 fork test).
- **Narration:**  
  "Every single claim is live and verifiable on BSC Testnet 97 right now at `foglaunchpad.tech`—private bids, public launch, and stealth post-launch rewards."
