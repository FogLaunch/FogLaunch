// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {ERC5564Announcer} from "../src/ERC5564Announcer.sol";
import {FogFHEEngine} from "../src/FogFHEEngine.sol";
import {FogLauncher} from "../src/FogLauncher.sol";
import {FogVault} from "../src/FogVault.sol";
import {ERC1967Proxy} from "../src/upgrade/ERC1967Proxy.sol";

/// @title DeployFogLaunch
/// @notice Deploys UUPS implementations + ERC-1967 proxies for FogLauncher, FogFHEEngine, and FogVault on BSC Testnet 97.
contract DeployFogLaunch is Script {
    uint256 internal constant TESTNET_CHAIN_ID = 97;
    uint256 internal constant LOCAL_CHAIN_ID = 31337;

    address internal constant FLAP_POOL_LAUNCH_PORTAL = 0x000042108465206185A077Edc3F3fd2b49060000;
    address internal constant FLAP_TOKEN_DOCK_ROUTER = 0x000048E888aBf09f690a952E1b386b2D031a0000;
    address internal constant FLAP_SCAM_WORD_97 = 0x5CfbE713d070e87F67D1bc84312B7eB8Fe4F2B5E;
    address internal constant FLAP_GUARDIAN_97 = 0x00004d58290854c5E9880F4b5B1993c6Ad8b0000;

    address internal constant ZAMA_ACL_97 = 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36;
    address internal constant ZAMA_EXECUTOR_97 = 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08;
    address internal constant ZAMA_KMS_97 = 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB;

    string internal constant DEFAULT_METADATA_CID = "bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu";

    struct Deployment {
        address announcer;
        address launcherImpl;
        address launcherProxy;
        address fheImpl;
        address fheProxy;
        address vaultImpl;
        address vaultProxy;
    }

    function run() external returns (Deployment memory d) {
        if (block.chainid != TESTNET_CHAIN_ID && block.chainid != LOCAL_CHAIN_ID) {
            revert("FogLaunch: chain 97 or local fork only");
        }
        uint256 privateKey = vm.envUint("FOGLAUNCH_PRIVATE_KEY");
        address deployer = vm.addr(privateKey);
        address relayer = vm.envOr("FOGLAUNCH_RELAYER_ADDRESS", deployer);
        string memory name = vm.envOr("FOGLAUNCH_TOKEN_NAME", string("FogLaunch"));
        string memory symbol = vm.envOr("FOGLAUNCH_TOKEN_SYMBOL", string("FOG"));
        string memory metaCid = vm.envOr("FOGLAUNCH_METADATA_CID", DEFAULT_METADATA_CID);
        uint16 buyTaxBps = uint16(vm.envOr("FOGLAUNCH_BUY_TAX_BPS", uint256(200)));
        uint16 sellTaxBps = uint16(vm.envOr("FOGLAUNCH_SELL_TAX_BPS", uint256(200)));
        uint256 claimBudget = vm.envOr("FOGLAUNCH_CLAIM_BUDGET_WEI", uint256(5 ether));
        uint256 biddingDuration = vm.envOr("FOGLAUNCH_BIDDING_DURATION_SEC", uint256(7 days));
        uint256 launchGraceDuration = vm.envOr("FOGLAUNCH_LAUNCH_GRACE_SEC", uint256(7 days));

        address acl = block.chainid == LOCAL_CHAIN_ID ? address(0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D) : ZAMA_ACL_97;
        address exec =
            block.chainid == LOCAL_CHAIN_ID ? address(0xe3a9105a3a932253A70F126eb1E3b589C643dD24) : ZAMA_EXECUTOR_97;
        address kms = block.chainid == LOCAL_CHAIN_ID ? address(0x901F8942346f7AB3a01F6D7613119Bca447Bb030) : ZAMA_KMS_97;

        uint64 startNonce = vm.getNonce(deployer);
        // Nonce layout:
        // +0: announcer, +1: launcherImpl, +2: fheImpl, +3: vaultImpl,
        // +4: fheProxy, +5: vaultProxy, +6: launcherProxy (all atomically initialized in constructors)
        address predictedLauncherProxy = vm.computeCreateAddress(deployer, startNonce + 6);

        vm.startBroadcast(privateKey);

        d.announcer = address(new ERC5564Announcer());
        d.launcherImpl = address(new FogLauncher());
        d.fheImpl = address(new FogFHEEngine());
        d.vaultImpl = address(new FogVault());

        d.fheProxy = address(
            new ERC1967Proxy(
                d.fheImpl,
                abi.encodeCall(FogFHEEngine.initialize, (deployer, predictedLauncherProxy, FLAP_GUARDIAN_97, acl, exec, kms))
            )
        );
        d.vaultProxy = address(
            new ERC1967Proxy(
                d.vaultImpl,
                abi.encodeCall(
                    FogVault.initialize,
                    (
                        predictedLauncherProxy,
                        deployer,
                        relayer,
                        FLAP_POOL_LAUNCH_PORTAL,
                        FLAP_GUARDIAN_97,
                        FLAP_TOKEN_DOCK_ROUTER,
                        d.announcer,
                        claimBudget
                    )
                )
            )
        );
        d.launcherProxy = address(
            new ERC1967Proxy(
                d.launcherImpl,
                abi.encodeCall(
                    FogLauncher.initialize,
                    (
                        FogLauncher.InitParams({
                            owner: deployer,
                            relayer: relayer,
                            guardian: FLAP_GUARDIAN_97,
                            flapPortal: FLAP_POOL_LAUNCH_PORTAL,
                            scamWordChecker: FLAP_SCAM_WORD_97,
                            fheProxy: d.fheProxy,
                            vaultProxy: d.vaultProxy,
                            announcer: d.announcer,
                            name: name,
                            symbol: symbol,
                            metadataCid: metaCid,
                            buyTaxBps: buyTaxBps,
                            sellTaxBps: sellTaxBps,
                            biddingDuration: biddingDuration,
                            launchGraceDuration: launchGraceDuration
                        })
                    )
                )
            )
        );

        vm.stopBroadcast();

        require(d.launcherProxy == predictedLauncherProxy, "launcher proxy prediction mismatch");

        console2.log("ERC5564Announcer:", d.announcer);
        console2.log("FogLauncherProxy:", d.launcherProxy);
        console2.log("FogLauncherImpl:", d.launcherImpl);
        console2.log("FogFHEEngineProxy:", d.fheProxy);
        console2.log("FogFHEEngineImpl:", d.fheImpl);
        console2.log("FogVaultProxy:", d.vaultProxy);
        console2.log("FogVaultImpl:", d.vaultImpl);
    }
}
