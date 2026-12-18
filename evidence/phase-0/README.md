# Phase 0 evidence

Status: read-only probes passed. Signed chain operations remain pending a generic EVM signer with BSC Testnet 97 funds.

| Probe | Status | Evidence |
| --- | --- | --- |
| BSC Testnet 97 RPC and bytecode | Pass | `bsc-read.json` records chain ID 97, Flap Portal and TokenDockRouter bytecode, Zama registry and `cUSDCMock` bytecode, and the deployed coprocessor storage read from `cUSDCMock`. |
| Flap metadata upload and read-back | Pass | `flap-gateway.json` records the raw metadata CID, image CID, HTTP 200 from both configured gateways, content types, sizes, and SHA-256 hashes. |
| Nym Mixnet request | Pass | `nym-routing-report.json` records a differing mixnet exit IP, direct baseline hash, no app bypass connections, and three latency samples. |
| Zama BSC 97 encrypted write and decrypt callback | Pending | Requires an externally funded standard EVM signer. No transaction hash is claimed. |
| Flap `launchTaxTokenV2` testnet transaction | Pending | Requires the same signer and a verified launch parameter set. No token CA or launch receipt is claimed. |

The Zama BSC 97 `cUSDCMock` proxy storage confirms the active ACL, executor, and KMS verifier addresses used by the deployment manifest. The project rejects chain ID 56 in deployment code.
