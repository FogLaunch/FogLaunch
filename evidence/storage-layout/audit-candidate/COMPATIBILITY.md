# UUPS audit candidate storage compatibility

Source: `src/FogLauncher.sol`, `src/FogFHEEngine.sol`, and `src/FogVault.sol` after the unused-cover claim change.

| Proxy | Existing named fields compared with deployed v1.2.0 snapshot | Result |
|---|---:|---|
| FogLauncher | 25 of 25 fields retain the same slot, offset, and byte size | Pass |
| FogFHEEngine | 20 of 20 fields retain the same slot, offset, and byte size | Pass |
| FogVault | 19 of 19 fields retain the same slot, offset, and byte size | Pass |

The FogLauncher candidate adds `hasClaimedUnusedCover` at slot 62, `totalUnusedCoverClaimed` at slot 63, and `unusedCoverClaimCount` at slot 64. These entries consume three slots from the prior `uint256[40]` reserved gap, which becomes `uint256[37]` starting at slot 65. The other proxy layouts are unchanged. This comparison covers storage locations. The candidate remains unupgraded on BSC Testnet 97.
