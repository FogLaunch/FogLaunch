# FogLaunch Interface Design System

## Visual Direction
- **Theme**: Obsidian Horizon & Sealed Constellation (architectural 1px hairlines, warm blush typography, beveled amber-gold emblem).
- **Color Tokens**:
  - `--base`: `#0e0b0c` (deep obsidian ground)
  - `--panel`: `#110f10`, `--paper`: `#120f10` (console and architectural cards)
  - `--blush`: `#f3cbca` (display headings), `--light`: `#f4cec5`, `--ink`: `#e8c6c3`, `--muted`: `#baa3a4`
  - `--line`: `#493a39`, `--fine`: `#31292a`, `--edge`: `#674e49` (1px borders)
  - `--gold`: `#f1a362` (beveled `F` emblem, primary CTA, active route & slider accent)
  - `--red`: `#fa8177` (Red faction), `--blue`: `#92b7f2` (Blue faction)
- **Typography**:
  - Self-hosted variable `Geist` (`/fonts/geist.woff2`) and `Geist Mono` (`/fonts/geist-mono.woff2`) under SIL OFL 1.1 (`/fonts/OFL.txt`).
  - Uppercase monospace eyebrows, navigation, buttons, and telemetry paired with tight-tracked blush display headlines.
- **Security & CSP**:
  - Zero inline `<style>`, zero `style=""` attributes, zero inline `<script>`, zero `on*=` attributes.
  - Strict `Content-Security-Policy` with `font-src 'self'`, `style-src 'self'`, `script-src 'self'`.
  - Slider fill rendered via native `<progress>` element and starfield rendered via `<canvas>` to guarantee zero CSP attribute violations.
- **Routes**:
  - `/` (`web/index.html`): Hero horizon + sealed-bid console (`My bid` / `Public view`) + interactive 42,700-star faction constellation + FAQ accordion + Brand kit.
  - `/privacy` (`web/privacy/index.html`): Three-layer privacy boundary matrix + architecture diagram + live Nym Routing Report viewer + Zama FHE ACL selective auditor tool.
  - `/vault` (`web/vault/index.html`): Flap Pool Launch + TokenDockRouter + FogVault rules + live Chain 97 balance + client-side Web Crypto ERC-5564 stealth address generator.
  - `/judge` (`web/judge/index.html`): 60-second judge verification registry with deployed BSC 97 UUPS proxies, live transaction hashes, reproducible test commands, and Flap IPFS gateway proof.
