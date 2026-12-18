// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {Test} from "forge-std/Test.sol";
import {ERC5564Announcer} from "../src/ERC5564Announcer.sol";
import {FogFHEEngine} from "../src/FogFHEEngine.sol";
import {FogLauncher} from "../src/FogLauncher.sol";
import {FogVault} from "../src/FogVault.sol";
import {IFlapScamWordChecker} from "../src/flap/IFlapPoolLaunch.sol";
import {ERC1967Proxy} from "../src/upgrade/ERC1967Proxy.sol";

/// @notice Fork verification of UUPS proxy deployment against live BSC Testnet 97 contracts.
contract FogLaunchForkTest is Test {
    address internal constant FLAP_PORTAL_97 = 0x000042108465206185A077Edc3F3fd2b49060000;
    address internal constant FLAP_DOCK_97 = 0x000048E888aBf09f690a952E1b386b2D031a0000;
    address internal constant FLAP_SCAM_WORD_97 = 0x5CfbE713d070e87F67D1bc84312B7eB8Fe4F2B5E;
    address internal constant FLAP_GUARDIAN_97 = 0x00004d58290854c5E9880F4b5B1993c6Ad8b0000;
    address internal constant ZAMA_ACL_97 = 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36;
    address internal constant ZAMA_EXECUTOR_97 = 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08;
    address internal constant ZAMA_KMS_97 = 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB;

    function testFork_bsc97LiveDependenciesAndUupsProxies() public {
        if (block.chainid != 97) return;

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
                            metadataCid: "bafkreiexa2lydytwsqerqapjxrkiyddg4rbs2rxb2igcdmvosi4veyxieu",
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
        assertEq(FogLauncher(payable(launcherProxy)).version(), "1.1.0");
        assertEq(FogLauncher(payable(launcherProxy)).implementation(), address(launcherImpl));

        // Simulate live UUPS V1.0.0 -> V1.1.0 upgrade against already-deployed BSC Testnet 97 proxies
        FogLauncher liveLauncher = FogLauncher(payable(0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90));
        FogFHEEngine liveFhe = FogFHEEngine(0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B);
        FogVault liveVault = FogVault(payable(0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2));
        if (address(liveLauncher).code.length > 0) {
            address liveOwner = liveLauncher.owner();
            uint256 prevDeposits = liveLauncher.totalDeposits();
            uint256 prevParticipants = liveFhe.participantCount();
            uint256 prevClaimed = liveVault.claimed();

            vm.startPrank(liveOwner);
            liveLauncher.upgradeToAndCall(
                address(launcherImpl),
                abi.encodeCall(
                    FogLauncher.setMetadataCid,
                    ("bafkreiexa2lydytwsqerqapjxrkiyddg4rbs2rxb2igcdmvosi4veyxieu")
                )
            );
            liveFhe.upgradeToAndCall(address(fheImpl), "");
            liveVault.upgradeToAndCall(address(vaultImpl), "");
            vm.stopPrank();

            assertEq(liveLauncher.version(), "1.1.0");
            assertEq(liveFhe.version(), "1.1.0");
            assertEq(liveVault.version(), "1.1.0");
            assertEq(liveLauncher.totalDeposits(), prevDeposits);
            assertEq(liveFhe.participantCount(), prevParticipants);
            assertEq(liveVault.claimed(), prevClaimed);
            assertEq(liveLauncher.metadataCid(), "bafkreiexa2lydytwsqerqapjxrkiyddg4rbs2rxb2igcdmvosi4veyxieu");
        }
    }
}
