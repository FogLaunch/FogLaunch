// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {Test} from "forge-std/Test.sol";
import {euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ERC5564Announcer} from "../src/ERC5564Announcer.sol";
import {FogFHEEngine} from "../src/FogFHEEngine.sol";
import {FogLauncher} from "../src/FogLauncher.sol";
import {FogVault} from "../src/FogVault.sol";
import {IFlapScamWordChecker} from "../src/flap/IFlapPoolLaunch.sol";
import {ERC1967Proxy} from "../src/upgrade/ERC1967Proxy.sol";

/// @notice Fork verification of UUPS proxy deployment against live BSC Testnet 97 contracts.
contract FogLaunchForkTest is Test {
    address internal constant LIVE_PARTICIPANT = 0xA6aE2E0bb36017E0bCC526616fdCFe18c41Cd7aC;
    bytes32 internal constant LIVE_TAX_CLAIM_ID =
        0xddb6a55bd968ca2f8798731a6002330f351f78a8faa46289e44732321adfebed;
    address internal constant FLAP_PORTAL_97 = 0x000042108465206185A077Edc3F3fd2b49060000;
    address internal constant FLAP_DOCK_97 = 0x000048E888aBf09f690a952E1b386b2D031a0000;
    address internal constant FLAP_SCAM_WORD_97 = 0x5CfbE713d070e87F67D1bc84312B7eB8Fe4F2B5E;
    address internal constant FLAP_GUARDIAN_97 = 0x00004d58290854c5E9880F4b5B1993c6Ad8b0000;
    address internal constant ZAMA_ACL_97 = 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36;
    address internal constant ZAMA_EXECUTOR_97 = 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08;
    address internal constant ZAMA_KMS_97 = 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB;

    function testFork_bsc97LiveDependenciesAndUupsProxies() public {
        if (block.chainid == 31337) {
            vm.skip(true);
        }
        assertEq(block.chainid, 97, "Expected BSC Testnet 97");

        assertGt(FLAP_PORTAL_97.code.length, 0, "Flap Portal missing on 97");
        assertGt(FLAP_DOCK_97.code.length, 0, "TokenDockRouter missing on 97");
        assertGt(FLAP_SCAM_WORD_97.code.length, 0, "ScamWord module missing on 97");

        (bool badName, bool badSymbol) = IFlapScamWordChecker(FLAP_SCAM_WORD_97).isScamWord("FogLaunch", "USDT");
        assertTrue(badName || badSymbol, "Expected live 97 scam-word check to flag USDT");

        ERC5564Announcer announcer = new ERC5564Announcer();
        FogLauncher launcherImpl = new FogLauncher();
        FogFHEEngine fheImpl = new FogFHEEngine();
        FogVault vaultImpl = new FogVault();

        uint64 n = vm.getNonce(address(this));
        address predictedLauncher = vm.computeCreateAddress(address(this), n + 2);

        address fheProxy = address(
            new ERC1967Proxy(
                address(fheImpl),
                abi.encodeCall(
                    FogFHEEngine.initialize,
                    (address(this), predictedLauncher, FLAP_GUARDIAN_97, ZAMA_ACL_97, ZAMA_EXECUTOR_97, ZAMA_KMS_97)
                )
            )
        );
        address vaultProxy = address(
            new ERC1967Proxy(
                address(vaultImpl),
                abi.encodeCall(
                    FogVault.initialize,
                    (
                        predictedLauncher,
                        address(this),
                        address(this),
                        FLAP_PORTAL_97,
                        FLAP_GUARDIAN_97,
                        FLAP_DOCK_97,
                        address(announcer),
                        5 ether
                    )
                )
            )
        );

        address launcherProxy = address(
            new ERC1967Proxy(
                address(launcherImpl),
                abi.encodeCall(
                    FogLauncher.initialize,
                    (
                        FogLauncher.InitParams({
                            owner: address(this),
                            relayer: address(this),
                            guardian: FLAP_GUARDIAN_97,
                            flapPortal: FLAP_PORTAL_97,
                            scamWordChecker: FLAP_SCAM_WORD_97,
                            fheProxy: fheProxy,
                            vaultProxy: vaultProxy,
                            announcer: address(announcer),
                            name: "FogLaunch",
                            symbol: "FOG",
                            metadataCid: "bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu",
                            buyTaxBps: 200,
                            sellTaxBps: 200,
                            biddingDuration: 7 days,
                            launchGraceDuration: 7 days
                        })
                    )
                )
            )
        );
        assertEq(launcherProxy, predictedLauncher);
        assertEq(FogLauncher(payable(launcherProxy)).version(), "1.2.2");
        assertEq(FogVault(payable(vaultProxy)).version(), "1.2.2");
        assertEq(FogLauncher(payable(launcherProxy)).implementation(), address(launcherImpl));

        // Compare every campaign state field around a UUPS upgrade on the BSC Testnet 97 fork.
        FogLauncher liveLauncher = FogLauncher(payable(0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90));
        FogFHEEngine liveFhe = FogFHEEngine(0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B);
        FogVault liveVault = FogVault(payable(0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2));
        assertGt(address(liveLauncher).code.length, 0, "Launcher proxy missing");
        assertGt(address(liveFhe).code.length, 0, "Engine proxy missing");
        assertGt(address(liveVault).code.length, 0, "Vault proxy missing");
        string memory currentVersion = liveLauncher.version();
        assertTrue(
            keccak256(bytes(currentVersion)) == keccak256("1.1.2")
                || keccak256(bytes(currentVersion)) == keccak256("1.1.3")
                || keccak256(bytes(currentVersion)) == keccak256("1.1.4")
                || keccak256(bytes(currentVersion)) == keccak256("1.1.5")
                || keccak256(bytes(currentVersion)) == keccak256("1.2.0")
                || keccak256(bytes(currentVersion)) == keccak256("1.2.1")
                || keccak256(bytes(currentVersion)) == keccak256("1.2.2"),
            "unexpected pre-upgrade version"
        );
        bytes32 launcherStateBefore = _launcherStateFingerprint(liveLauncher);
        bytes32 fheStateBefore = _fheStateFingerprint(liveFhe);
        bytes32 vaultStateBefore = _vaultStateFingerprint(liveVault);

        address liveOwner = liveLauncher.owner();

        vm.startPrank(liveOwner);
        liveLauncher.upgradeToAndCall(
            address(launcherImpl),
            abi.encodeCall(
                FogLauncher.setMetadataCid,
                ("bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu")
            )
        );
        liveVault.upgradeToAndCall(address(vaultImpl), "");
        vm.stopPrank();

        assertEq(liveLauncher.implementation(), address(launcherImpl));
        assertEq(liveVault.implementation(), address(vaultImpl));
        assertEq(liveLauncher.version(), "1.2.2");
        assertEq(liveFhe.version(), "1.2.1");
        assertEq(liveVault.version(), "1.2.2");
        assertFalse(liveLauncher.hasClaimedUnusedCover(LIVE_PARTICIPANT));
        assertEq(liveLauncher.totalUnusedCoverClaimed(), 0);
        assertEq(liveLauncher.unusedCoverClaimCount(), 0);
        assertEq(liveLauncher.totalUnusedDustSwept(), 0);
        assertEq(_launcherStateFingerprint(liveLauncher), launcherStateBefore, "launcher state changed");
        assertEq(_fheStateFingerprint(liveFhe), fheStateBefore, "FHE state changed");
        assertEq(_vaultStateFingerprint(liveVault), vaultStateBefore, "vault state changed");
    }

    function _launcherStateFingerprint(FogLauncher liveLauncher) private view returns (bytes32) {
        return keccak256(
            abi.encode(
                liveLauncher.getCampaignState(),
                liveLauncher.owner(),
                liveLauncher.relayer(),
                liveLauncher.guardian(),
                liveLauncher.flapPortal(),
                liveLauncher.scamWordChecker(),
                address(liveLauncher.fhe()),
                address(liveLauncher.vault()),
                address(liveLauncher.announcer()),
                liveLauncher.tokenName(),
                liveLauncher.tokenSymbol(),
                liveLauncher.metadataCid(),
                liveLauncher.buyTaxBps(),
                liveLauncher.sellTaxBps(),
                liveLauncher.totalPoolQuoteUsed(),
                liveLauncher.hasDeposit(LIVE_PARTICIPANT),
                liveLauncher.hasRefunded(LIVE_PARTICIPANT),
                address(liveLauncher).balance
            )
        );
    }

    function _fheStateFingerprint(FogFHEEngine liveFhe) private view returns (bytes32) {
        bool hasBid = liveFhe.hasSubmitted(LIVE_PARTICIPANT);
        bytes32 participantHandles;
        if (hasBid) {
            participantHandles = keccak256(
                abi.encode(
                    euint64.unwrap(liveFhe.encryptedBidOf(LIVE_PARTICIPANT)),
                    euint64.unwrap(liveFhe.encryptedFactionOf(LIVE_PARTICIPANT))
                )
            );
        }
        return keccak256(
            abi.encode(
                liveFhe.owner(),
                liveFhe.launcher(),
                liveFhe.guardian(),
                liveFhe.biddingOpen(),
                liveFhe.settlementRequested(),
                liveFhe.settled(),
                liveFhe.participantCount(),
                euint64.unwrap(liveFhe.encryptedTotalBid()),
                euint64.unwrap(liveFhe.encryptedRedScore()),
                euint64.unwrap(liveFhe.encryptedBlueScore()),
                hasBid,
                participantHandles,
                liveFhe.disclosedTotalBid(),
                liveFhe.disclosedRedScore(),
                liveFhe.disclosedBlueScore(),
                liveFhe.disclosedFairRate(),
                liveFhe.disclosedWinningFaction()
            )
        );
    }

    function _vaultStateFingerprint(FogVault liveVault) private view returns (bytes32) {
        return keccak256(
            abi.encode(
                liveVault.launcher(),
                liveVault.hub(),
                liveVault.guardian(),
                liveVault.tokenDockRouter(),
                address(liveVault.announcer()),
                liveVault.claimBudget(),
                liveVault.owner(),
                liveVault.relayerSigner(),
                liveVault.taxToken(),
                liveVault.distributionInitialized(),
                liveVault.reserveDocked(),
                liveVault.totalReserveAllocated(),
                liveVault.totalReserveClaimed(),
                liveVault.accountedQuote(),
                liveVault.totalRevenueReceived(),
                liveVault.claimed(),
                liveVault.claimUsed(LIVE_TAX_CLAIM_ID),
                liveVault.reserveBalance(),
                address(liveVault).balance
            )
        );
    }
}
