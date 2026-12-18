#!/usr/bin/env python3
"""Generate 12 project-owned SVG visual assets for FogLaunch inside web/assets/."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "assets"
OUT.mkdir(parents=True, exist_ok=True)

# 1. Copy canonical brand mark into web/assets/
shutil.copyfile(ROOT / "assets" / "foglaunch-mark.svg", OUT / "foglaunch-mark.svg")

ASSETS = {
    "hero-theatre.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 420" role="img" aria-labelledby="t d">
  <title id="t">FogLaunch Star-Map Veil</title>
  <desc id="d">Concentric orbital radar showing crimson and cobalt faction trajectories behind an encrypted veil.</desc>
  <defs>
    <radialGradient id="gBg" cx="50%" cy="50%" r="60%"><stop offset="0%" stop-color="#112636"/><stop offset="100%" stop-color="#081018"/></radialGradient>
    <radialGradient id="gRed" cx="34%" cy="48%" r="28%"><stop offset="0%" stop-color="#ef476f" stop-opacity=".35"/><stop offset="100%" stop-color="#ef476f" stop-opacity="0"/></radialGradient>
    <radialGradient id="gBlue" cx="66%" cy="52%" r="28%"><stop offset="0%" stop-color="#118ab2" stop-opacity=".38"/><stop offset="100%" stop-color="#118ab2" stop-opacity="0"/></radialGradient>
    <linearGradient id="gRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ef476f"/><stop offset="50%" stop-color="#e9edf0" stop-opacity=".5"/><stop offset="100%" stop-color="#118ab2"/></linearGradient>
  </defs>
  <rect width="1200" height="420" fill="url(#gBg)"/>
  <rect width="1200" height="420" fill="url(#gRed)"/>
  <rect width="1200" height="420" fill="url(#gBlue)"/>
  <g stroke="#e9edf0" stroke-opacity=".08" stroke-width="1">
    <line x1="0" y1="70" x2="1200" y2="70"/><line x1="0" y1="140" x2="1200" y2="140"/><line x1="0" y1="210" x2="1200" y2="210"/><line x1="0" y1="280" x2="1200" y2="280"/><line x1="0" y1="350" x2="1200" y2="350"/>
    <line x1="150" y1="0" x2="150" y2="420"/><line x1="300" y1="0" x2="300" y2="420"/><line x1="450" y1="0" x2="450" y2="420"/><line x1="600" y1="0" x2="600" y2="420"/><line x1="750" y1="0" x2="750" y2="420"/><line x1="900" y1="0" x2="900" y2="420"/><line x1="1050" y1="0" x2="1050" y2="420"/>
  </g>
  <ellipse cx="600" cy="210" rx="430" ry="135" fill="none" stroke="url(#gRing)" stroke-width="1.5" transform="rotate(-8 600 210)"/>
  <ellipse cx="600" cy="210" rx="310" ry="110" fill="none" stroke="#118ab2" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="6 8" transform="rotate(14 600 210)"/>
  <ellipse cx="600" cy="210" rx="185" ry="74" fill="none" stroke="#ef476f" stroke-opacity=".6" stroke-width="1.2" transform="rotate(-22 600 210)"/>
  <circle cx="600" cy="210" r="56" fill="#081018" stroke="#e9edf0" stroke-opacity=".75" stroke-width="1.5"/>
  <circle cx="600" cy="210" r="24" fill="none" stroke="url(#gRing)" stroke-width="4"/>
  <circle cx="600" cy="210" r="6" fill="#e9edf0"/>
  <g font-family="ui-monospace,Consolas,monospace" font-size="12" fill="#e9edf0">
    <circle cx="320" cy="170" r="18" fill="#ef476f" fill-opacity=".22" stroke="#ef476f" stroke-width="1.5"/>
    <text x="320" y="174" text-anchor="middle">0x3f</text>
    <circle cx="880" cy="248" r="18" fill="#118ab2" fill-opacity=".24" stroke="#118ab2" stroke-width="1.5"/>
    <text x="880" y="252" text-anchor="middle">0x91</text>
    <circle cx="470" cy="296" r="14" fill="#82e0aa" fill-opacity=".18" stroke="#82e0aa" stroke-width="1.2"/>
    <text x="470" y="300" text-anchor="middle" font-size="10">0xb7</text>
    <circle cx="742" cy="126" r="14" fill="#e9edf0" fill-opacity=".12" stroke="#e9edf0" stroke-opacity=".55" stroke-width="1.2"/>
    <text x="742" y="130" text-anchor="middle" font-size="10">e64</text>
  </g>
</svg>""",

    "hero-privacy.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 380" role="img" aria-labelledby="t d">
  <title id="t">Three-Layer Privacy Boundary</title>
  <desc id="d">Visual schematic separating Nym network mixnet, Zama FHEVM ciphertext computation, and ERC-5564 stealth claims.</desc>
  <rect width="1200" height="380" fill="#081018"/>
  <g stroke="#e9edf0" stroke-opacity=".14" fill="#0d1821">
    <rect x="70" y="70" width="310" height="240" rx="14"/>
    <rect x="445" y="70" width="310" height="240" rx="14"/>
    <rect x="820" y="70" width="310" height="240" rx="14"/>
  </g>
  <path d="M380 190 H445 M755 190 H820" stroke="#82e0aa" stroke-width="2" stroke-dasharray="6 5"/>
  <circle cx="225" cy="165" r="46" fill="#118ab2" fill-opacity=".18" stroke="#118ab2" stroke-width="2"/>
  <path d="M195 165 Q225 130 255 165 Q225 200 195 165 Z" fill="none" stroke="#e9edf0" stroke-width="2"/>
  <rect x="556" y="122" width="88" height="86" rx="12" fill="#ef476f" fill-opacity=".16" stroke="#ef476f" stroke-width="2"/>
  <path d="M582 165 h36 M600 147 v36" stroke="#e9edf0" stroke-width="2.5"/>
  <polygon points="975,120 1022,148 1022,196 975,222 928,196 928,148" fill="#82e0aa" fill-opacity=".14" stroke="#82e0aa" stroke-width="2"/>
  <circle cx="975" cy="171" r="10" fill="#e9edf0"/>
  <g font-family="ui-monospace,Consolas,monospace" fill="#e9edf0" text-anchor="middle">
    <text x="225" y="255" font-size="14" font-weight="700">01 / NYM MIXNET</text>
    <text x="225" y="278" font-size="11" fill="#8b99a4">IP &amp; TIMING METADATA</text>
    <text x="600" y="255" font-size="14" font-weight="700">02 / ZAMA FHEVM</text>
    <text x="600" y="278" font-size="11" fill="#8b99a4">ENCRYPTED BID &amp; FACTION</text>
    <text x="975" y="255" font-size="14" font-weight="700">03 / ERC-5564 STEALTH</text>
    <text x="975" y="278" font-size="11" fill="#8b99a4">ONE-TIME CLAIM ADDRESSES</text>
  </g>
</svg>""",

    "hero-vault.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 380" role="img" aria-labelledby="t d">
  <title id="t">FogVault Tax and Token Dock Flywheel</title>
  <desc id="d">Diagram of Flap Pool Launch seeding LP and routing reserved supply through TokenDockRouter into FogVault stealth claims.</desc>
  <rect width="1200" height="380" fill="#081018"/>
  <defs><linearGradient id="vLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ef476f"/><stop offset="50%" stop-color="#118ab2"/><stop offset="100%" stop-color="#82e0aa"/></linearGradient></defs>
  <path d="M120 190 C320 90, 480 290, 680 190 S980 110, 1080 190" fill="none" stroke="url(#vLine)" stroke-width="3" opacity=".85"/>
  <g fill="#0d1821" stroke-width="2">
    <circle cx="170" cy="175" r="54" stroke="#ef476f"/>
    <circle cx="470" cy="215" r="54" stroke="#118ab2"/>
    <circle cx="770" cy="165" r="54" stroke="#e9edf0"/>
    <circle cx="1030" cy="185" r="54" stroke="#82e0aa"/>
  </g>
  <g font-family="ui-monospace,Consolas,monospace" text-anchor="middle" fill="#e9edf0" font-size="12">
    <text x="170" y="172" font-weight="700">FLAP PORTAL</text><text x="170" y="191" fill="#8b99a4" font-size="10">launchTaxTokenV2</text>
    <text x="470" y="212" font-weight="700">TOKEN DOCK</text><text x="470" y="231" fill="#8b99a4" font-size="10">pl-v1 Reserve</text>
    <text x="770" y="162" font-weight="700">FOG VAULT</text><text x="770" y="181" fill="#8b99a4" font-size="10">Balance-Delta Tax</text>
    <text x="1030" y="182" font-weight="700">STEALTH OUT</text><text x="1030" y="201" fill="#8b99a4" font-size="10">EIP-712 + ERC-5564</text>
  </g>
</svg>""",

    "hero-judge.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 380" role="img" aria-labelledby="t d">
  <title id="t">60-Second Judge Verification Track</title>
  <desc id="d">Four checkpoint timeline from BSC 97 RPC verification through Flap metadata, Nym Routing Report, and Foundry FHEVM proofs.</desc>
  <rect width="1200" height="380" fill="#081018"/>
  <line x1="120" y1="190" x2="1080" y2="190" stroke="#e9edf0" stroke-opacity=".22" stroke-width="2"/>
  <g font-family="ui-monospace,Consolas,monospace" text-anchor="middle">
    <circle cx="180" cy="190" r="34" fill="#0d1821" stroke="#82e0aa" stroke-width="2.5"/><text x="180" y="195" fill="#82e0aa" font-size="13" font-weight="700">15s</text>
    <text x="180" y="255" fill="#e9edf0" font-size="12">BSC 97 LIVE READ</text>
    <circle cx="460" cy="190" r="34" fill="#0d1821" stroke="#118ab2" stroke-width="2.5"/><text x="460" y="195" fill="#118ab2" font-size="13" font-weight="700">30s</text>
    <text x="460" y="255" fill="#e9edf0" font-size="12">NYM ROUTING REPORT</text>
    <circle cx="740" cy="190" r="34" fill="#0d1821" stroke="#ef476f" stroke-width="2.5"/><text x="740" y="195" fill="#ef476f" font-size="13" font-weight="700">45s</text>
    <text x="740" y="255" fill="#e9edf0" font-size="12">ZAMA FHEVM + FLAP</text>
    <circle cx="1020" cy="190" r="34" fill="#0d1821" stroke="#e9edf0" stroke-width="2.5"/><text x="1020" y="195" fill="#e9edf0" font-size="13" font-weight="700">60s</text>
    <text x="1020" y="255" fill="#e9edf0" font-size="12">STEALTH CLAIM VERIFY</text>
  </g>
</svg>""",

    "visual-split-public.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240" role="img" aria-labelledby="t d">
  <title id="t">Public Chain View Telemetry</title>
  <desc id="d">Identical 0.1 tBNB deposits and opaque ciphertext handles as seen by MEV watchers.</desc>
  <rect width="600" height="240" rx="10" fill="#0b161f"/>
  <g stroke="#118ab2" stroke-opacity=".35" fill="#118ab2" fill-opacity=".12">
    <rect x="28" y="32" width="160" height="72" rx="8"/>
    <rect x="220" y="32" width="160" height="72" rx="8"/>
    <rect x="412" y="32" width="160" height="72" rx="8"/>
  </g>
  <g font-family="ui-monospace,Consolas,monospace" fill="#e9edf0" font-size="12">
    <text x="44" y="60">0.1 tBNB COVER</text><text x="44" y="84" fill="#8b99a4">handle: 0x3f..a1</text>
    <text x="236" y="60">0.1 tBNB COVER</text><text x="236" y="84" fill="#8b99a4">handle: 0x91..e4</text>
    <text x="428" y="60">0.1 tBNB COVER</text><text x="428" y="84" fill="#8b99a4">handle: 0xb7..09</text>
    <rect x="28" y="136" width="544" height="72" rx="8" fill="#081018" stroke="#ef476f" stroke-opacity=".45"/>
    <text x="48" y="166" fill="#ef476f">MEV / WATCHER INFERENCE: BLOCKED</text>
    <text x="48" y="190" fill="#8b99a4">Individual bid %, faction side, and client IP are absent from public calldata.</text>
  </g>
</svg>""",

    "visual-split-private.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240" role="img" aria-labelledby="t d">
  <title id="t">Private Cockpit Decrypted View</title>
  <desc id="d">Local participant view showing decrypted bid ratio, chosen faction, and stealth claim readiness.</desc>
  <rect width="600" height="240" rx="10" fill="#12141e"/>
  <rect x="28" y="28" width="250" height="184" rx="10" fill="#081018" stroke="#ef476f" stroke-opacity=".6"/>
  <rect x="304" y="28" width="268" height="84" rx="10" fill="#081018" stroke="#118ab2" stroke-opacity=".5"/>
  <rect x="304" y="128" width="268" height="84" rx="10" fill="#081018" stroke="#82e0aa" stroke-opacity=".5"/>
  <g font-family="ui-monospace,Consolas,monospace" fill="#e9edf0">
    <text x="48" y="62" font-size="11" fill="#ef476f">FHE ACL / OWNER ONLY</text>
    <text x="48" y="132" font-size="52" font-weight="700">80%</text>
    <text x="48" y="182" font-size="11" fill="#8b99a4">0.08 tBNB ALLOC + 0.02 REFUND</text>
    <text x="324" y="60" font-size="11" fill="#118ab2">NYM EXIT ROUTE</text>
    <text x="324" y="88" font-size="13">185.47.253.194 (VERIFIED)</text>
    <text x="324" y="160" font-size="11" fill="#82e0aa">ERC-5564 STEALTH TARGET</text>
    <text x="324" y="188" font-size="12">Fresh one-time receive address</text>
  </g>
</svg>""",

    "visual-faction-red.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-labelledby="t d">
  <title id="t">Crimson Tide Fleet Emblem</title>
  <desc id="d">Geometric crimson crescent and orbital emblem for Red Faction.</desc>
  <rect width="240" height="240" rx="28" fill="#120d14"/>
  <circle cx="120" cy="120" r="82" fill="none" stroke="#ef476f" stroke-width="3" stroke-dasharray="10 6"/>
  <polygon points="120,46 176,156 120,132 64,156" fill="#ef476f" fill-opacity=".24" stroke="#ef476f" stroke-width="3"/>
  <circle cx="120" cy="112" r="10" fill="#e9edf0"/>
</svg>""",

    "visual-faction-blue.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-labelledby="t d">
  <title id="t">Cobalt Veil Fleet Emblem</title>
  <desc id="d">Geometric cobalt diamond and ring emblem for Blue Faction.</desc>
  <rect width="240" height="240" rx="28" fill="#0b151e"/>
  <circle cx="120" cy="120" r="82" fill="none" stroke="#118ab2" stroke-width="3" stroke-dasharray="6 8"/>
  <polygon points="120,44 186,120 120,196 54,120" fill="#118ab2" fill-opacity=".22" stroke="#118ab2" stroke-width="3"/>
  <circle cx="120" cy="120" r="12" fill="#e9edf0"/>
</svg>""",

    "visual-architecture.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 360" role="img" aria-labelledby="t d">
  <title id="t">FogLaunch End-to-End Architecture</title>
  <desc id="d">Architecture flow from browser client through Nym Mixnet, Railway Relayer, FogLauncher, Zama FHEVM, Flap Portal, TokenDockRouter, FogVault, and ERC-5564.</desc>
  <rect width="1100" height="360" rx="14" fill="#0b151f"/>
  <g fill="#081018" stroke-width="1.6" font-family="ui-monospace,Consolas,monospace">
    <rect x="30" y="130" width="150" height="96" rx="10" stroke="#e9edf0"/>
    <text x="105" y="168" fill="#e9edf0" font-size="12" text-anchor="middle" font-weight="700">WEB COCKPIT</text>
    <text x="105" y="192" fill="#8b99a4" font-size="10" text-anchor="middle">Vercel / EIP-1193</text>

    <rect x="220" y="45" width="175" height="92" rx="10" stroke="#118ab2"/>
    <text x="307" y="83" fill="#118ab2" font-size="12" text-anchor="middle" font-weight="700">NYM MIXNET</text>
    <text x="307" y="106" fill="#8b99a4" font-size="10" text-anchor="middle">mixFetch + Routing Report</text>

    <rect x="220" y="215" width="175" height="92" rx="10" stroke="#ef476f"/>
    <text x="307" y="253" fill="#ef476f" font-size="12" text-anchor="middle" font-weight="700">ZAMA FHEVM 97</text>
    <text x="307" y="276" fill="#8b99a4" font-size="10" text-anchor="middle">euint64 + KMS Proof</text>

    <rect x="445" y="130" width="185" height="96" rx="10" stroke="#e9edf0"/>
    <text x="537" y="168" fill="#e9edf0" font-size="12" text-anchor="middle" font-weight="700">FOG LAUNCHER</text>
    <text x="537" y="192" fill="#8b99a4" font-size="10" text-anchor="middle">0.1 tBNB + Timeout Refund</text>

    <rect x="680" y="45" width="180" height="92" rx="10" stroke="#82e0aa"/>
    <text x="770" y="83" fill="#82e0aa" font-size="12" text-anchor="middle" font-weight="700">FLAP PORTAL 97</text>
    <text x="770" y="106" fill="#8b99a4" font-size="10" text-anchor="middle">launchTaxTokenV2 + LP Burn</text>

    <rect x="680" y="215" width="180" height="92" rx="10" stroke="#118ab2"/>
    <text x="770" y="253" fill="#118ab2" font-size="12" text-anchor="middle" font-weight="700">FOG VAULT + DOCK</text>
    <text x="770" y="276" fill="#8b99a4" font-size="10" text-anchor="middle">TokenDock + Tax Budget</text>

    <rect x="905" y="130" width="165" height="96" rx="10" stroke="#82e0aa"/>
    <text x="987" y="168" fill="#82e0aa" font-size="12" text-anchor="middle" font-weight="700">ERC-5564 STEALTH</text>
    <text x="987" y="192" fill="#8b99a4" font-size="10" text-anchor="middle">Fresh Claim Addresses</text>
  </g>
  <g stroke="#e9edf0" stroke-opacity=".45" stroke-width="1.8" fill="none">
    <path d="M180 165 L220 100"/><path d="M180 190 L220 255"/>
    <path d="M395 100 L445 160"/><path d="M395 255 L445 195"/>
    <path d="M630 160 L680 100"/><path d="M630 195 L680 255"/>
    <path d="M860 100 L905 160"/><path d="M860 255 L905 195"/>
  </g>
</svg>""",

    "visual-stealth-flow.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 260" role="img" aria-labelledby="t d">
  <title id="t">ERC-5564 Stealth Claim Discovery</title>
  <desc id="d">How a one-time stealth address is derived, funded via EIP-712 voucher, announced on-chain, and scanned locally.</desc>
  <rect width="900" height="260" rx="12" fill="#0b151f"/>
  <g fill="#081018" stroke-width="1.6" font-family="ui-monospace,Consolas,monospace" text-anchor="middle">
    <rect x="30" y="65" width="185" height="130" rx="10" stroke="#ef476f"/>
    <text x="122" y="112" fill="#ef476f" font-size="12" font-weight="700">1. DERIVE KEYS</text>
    <text x="122" y="138" fill="#8b99a4" font-size="10">Spend + View Keys</text>
    <text x="122" y="158" fill="#8b99a4" font-size="10">Generated Locally</text>

    <rect x="248" y="65" width="185" height="130" rx="10" stroke="#118ab2"/>
    <text x="340" y="112" fill="#118ab2" font-size="12" font-weight="700">2. EIP-712 VOUCHER</text>
    <text x="340" y="138" fill="#8b99a4" font-size="10">Chain 97 Domain Bound</text>
    <text x="340" y="158" fill="#8b99a4" font-size="10">One-Time claimId</text>

    <rect x="466" y="65" width="185" height="130" rx="10" stroke="#e9edf0"/>
    <text x="558" y="112" fill="#e9edf0" font-size="12" font-weight="700">3. VAULT PAYOUT</text>
    <text x="558" y="138" fill="#8b99a4" font-size="10">TokenDock / Tax BNB</text>
    <text x="558" y="158" fill="#8b99a4" font-size="10">+ Announcer Event</text>

    <rect x="684" y="65" width="185" height="130" rx="10" stroke="#82e0aa"/>
    <text x="776" y="112" fill="#82e0aa" font-size="12" font-weight="700">4. LOCAL SCAN</text>
    <text x="776" y="138" fill="#8b99a4" font-size="10">Match View Tag</text>
    <text x="776" y="158" fill="#8b99a4" font-size="10">Zero Main-EOA Reuse</text>
  </g>
  <path d="M215 130 H248 M433 130 H466 M651 130 H684" stroke="#82e0aa" stroke-width="2"/>
</svg>""",

    "visual-flap-lifecycle.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 240" role="img" aria-labelledby="t d">
  <title id="t">Flap Pool Launch to Tax Vault Flywheel</title>
  <desc id="d">Lifecycle from uniform deposit bidding to single-tx Pool Launch, LP burn, and continuous balance-delta tax vault funding.</desc>
  <rect width="900" height="240" rx="12" fill="#0b151f"/>
  <g font-family="ui-monospace,Consolas,monospace">
    <rect x="30" y="45" width="250" height="150" rx="10" fill="#081018" stroke="#ef476f"/>
    <text x="52" y="82" fill="#ef476f" font-size="12" font-weight="700">PHASE 1 / PRE-LAUNCH</text>
    <text x="52" y="112" fill="#e9edf0" font-size="11">- Equal 0.1 tBNB cover</text>
    <text x="52" y="134" fill="#e9edf0" font-size="11">- FHE encrypted ratio &amp; side</text>
    <text x="52" y="156" fill="#e9edf0" font-size="11">- 100% timeout refund guarantee</text>

    <rect x="325" y="45" width="250" height="150" rx="10" fill="#081018" stroke="#118ab2"/>
    <text x="347" y="82" fill="#118ab2" font-size="12" font-weight="700">PHASE 2 / ONE-TX LAUNCH</text>
    <text x="347" y="112" fill="#e9edf0" font-size="11">- KMS verifies 3 aggregates</text>
    <text x="347" y="134" fill="#e9edf0" font-size="11">- Flap launchTaxTokenV2</text>
    <text x="347" y="156" fill="#e9edf0" font-size="11">- Pancake V2 LP burned + Dock</text>

    <rect x="620" y="45" width="250" height="150" rx="10" fill="#081018" stroke="#82e0aa"/>
    <text x="642" y="82" fill="#82e0aa" font-size="12" font-weight="700">PHASE 3 / TAX FLYWHEEL</text>
    <text x="642" y="112" fill="#e9edf0" font-size="11">- Buy/Sell tax enters FogVault</text>
    <text x="642" y="134" fill="#e9edf0" font-size="11">- Fixed deterministic cap</text>
    <text x="642" y="156" fill="#e9edf0" font-size="11">- Stealth claims + territory</text>
  </g>
  <path d="M280 120 H325 M575 120 H620" stroke="#e9edf0" stroke-width="2"/>
</svg>""",
}

for name, content in ASSETS.items():
    (OUT / name).write_text(content.strip() + "\n", encoding="utf-8")

print(f"Generated {len(ASSETS) + 1} assets in {OUT}")
