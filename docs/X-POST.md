# FogLaunch — X (Twitter) Launch Thread Draft

## Post 1 (Main HackQuest Submission Post)

Public mempools turn token launches into MEV sniper buffets.

Introducing **FogLaunch** — our submission for the **BNB Chain Privacy Hackathon** (Flap Track + Zama FHEVM + Nym Mixnet):

- Equal `0.1 tBNB` deposit cover hides whale bid sizes
- Zama FHEVM (`euint64`) encrypts bid ratios & Red/Blue factions on BSC Testnet 97
- Nym Mixnet isolates client IP metadata (verified 4-part Routing Report)
- One-tx Flap `launchTaxTokenV2` seeds V2 LP, burns LP & docks reserve in `TokenDockRouter`
- `FogVault` routes ongoing tax rewards to fresh ERC-5564 stealth addresses

Try the live 60s dual-view walkthrough: https://foglaunchpad.tech

#BNBChain #BNBPrivacyHackathon #Flap #Zama #Nym #HackQuest

---

## Post 2 (Privacy Boundary & Receipts Reply)

Verified privacy behavior has linked receipts; local illustrations are labeled:

1. **Public Chain View vs Private Cockpit**: Watchers see uniform `0.1 tBNB` cover + opaque ciphertext handles. Only 3 KMS-verified aggregates disclose at settlement; individual bids stay private under FHE ACL (with optional selective auditor disclosure).
2. **Safety Guarantees**: Permissionless 100% timeout refunds if a launch never fires, live Flap BSC 97 `isScamWord` gating, fixed claim budgets, and EIP-712 one-time stealth vouchers. Public chain senders, recipient addresses, and claim amounts remain visible.
3. **Live API & Judge Pack**: https://foglaunchpad.tech/judge
