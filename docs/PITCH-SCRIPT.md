# FogLaunch — 3-Minute Video Pitch Script (BNB Privacy Hackathon)

**Total runtime:** ~2:45 (strictly under the 3:00 limit)  
**Open tabs before recording:**
1. `https://foglaunchpad.tech` (1440×900 desktop)
2. `https://foglaunchpad.tech/privacy`
3. `https://foglaunchpad.tech/vault`
4. `https://foglaunchpad.tech/judge`
5. Terminal window ready with `forge test --match-contract FogLaunchTest` and `FogLaunchForkTest`

---

## Shot-by-Shot Script

### 0:00–0:25 | The Hook (Tab 1: `/` Dual-View Cockpit)
- **Visual:** Show `https://foglaunchpad.tech`, scroll immediately to the side-by-side **Public Chain View** vs **My Private Cockpit**.
- **Narration:**  
  "Every token launch today leaks whale bids, faction momentum, and claim wallets directly to MEV snipers. FogLaunch fixes that on BNB Chain Testnet by pairing Flap's Pool Launch and Tax Vault with Zama FHEVM, Nym Mixnet, and ERC-5564 stealth claims—so the chain sees only uniform fog, while every rule stays 100% verifiable."

### 0:25–1:15 | Live Dual-View Interactive Walkthrough (Tab 1: `/`)
- **Visual:** Click **"Run 60s Interactive Walkthrough"** → slide bid ratio to **80%**, toggle **Crimson Red** → click **"Deposit 0.1 tBNB & Encrypt Bid"** → highlight the left **Public Chain View** showing identical `0.1 tBNB` cover + opaque `euint64` handle + Nym exit IP `185.47.253.194`.
- **Narration:**  
  "Notice how we close the `msg.value` leak: every bidder posts the exact same `0.1 tBNB` cover, while their true commitment ratio and faction stay encrypted under Zama FHEVM. Out-of-range attacks are sanitized homomorphically to zero across total, red, and blue accumulators. And requests enter through Nym Mixnet so client IPs never correlate with on-chain bids."

### 1:15–1:55 | Settlement, Flap Pool Launch & Stealth Vault (Tab 1 → Tab 3 `/vault`)
- **Visual:** Click **"Lift Fog & Flap Launch"** → show KMS aggregate disclosure (`totalBid`, `fairRate`, winning faction) + Flap `launchTaxTokenV2` pool seed + generated fresh ERC-5564 stealth address. Switch to `/vault` and click **"Generate Stealth Address"**.
- **Narration:**  
  "When bidding closes, Zama KMS signs decryption of only three aggregate numbers—individual bids never touch plaintext. `FogLauncher` calls Flap's `launchTaxTokenV2` in one transaction, burning LP and routing reserved supply into Flap's `TokenDockRouter`. Ongoing buy and sell tax feeds `FogVault`, paying deterministic fixed-budget rewards to fresh ERC-5564 stealth addresses via domain-bound EIP-712 vouchers—zero paid random draws, zero VRF bloat, and permissionless 100% timeout refunds if a launch ever expires."

### 1:55–2:30 | Real Proofs & Zero-Mock Discipline (Tab 2 `/privacy` → Tab 4 `/judge` → Terminal)
- **Visual:** Show `/privacy` live four-part Nym Routing Report (`sourceIpCheck.differ: true`, `appBypassHosts: []`) and Selective Auditor Disclosure ACL input. Switch to `/judge` showing live Flap IPFS gateway logo read-back (`HTTP 200`) and verified BSC 97 addresses. Flash terminal showing `FogLaunchTest` (8/8 pass) and `FogLaunchForkTest` against live BSC Testnet 97 (1/1 pass).
- **Narration:**  
  "Everything is backed by verifiable receipts: real Nym four-part routing report, real Flap gateway bare-CID upload read back on both gateways, and Foundry tests proving KMS tamper rejection, out-of-range sanitization, and live BSC Testnet 97 Flap `isScamWord` enforcement."

### 2:30–2:45 | Close
- **Visual:** Return to `/` showing live BSC 97 block ticking via Railway `/api/state`.
- **Narration:**  
  "FogLaunch brings verifiable privacy from the first bid to every post-launch tax claim on Flap and BNB Chain. Try the live 60-second walkthrough at `foglaunchpad.tech`."
