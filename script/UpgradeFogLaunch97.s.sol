// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {FogFHEEngine} from "../src/FogFHEEngine.sol";
import {FogLauncher} from "../src/FogLauncher.sol";
import {FogVault} from "../src/FogVault.sol";

/// @title UpgradeFogLaunch97
/// @notice Upgrades the live BSC Testnet 97 UUPS proxies from v1.0.0 to v1.1.0 and syncs the verified official Flap metadata CID.
contract UpgradeFogLaunch97 is Script {
    uint256 internal constant TESTNET_CHAIN_ID = 97;

    address payable internal constant LAUNCHER_PROXY_97 = payable(0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90);
    address internal constant FHE_PROXY_97 = 0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B;
    address payable internal constant VAULT_PROXY_97 = payable(0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2);

    string internal constant OFFICIAL_METADATA_CID = "bafkreiexa2lydytwsqerqapjxrkiyddg4rbs2rxb2igcdmvosi4veyxieu";

    function run() external {
        require(block.chainid == TESTNET_CHAIN_ID, "FogLaunch: BSC Testnet 97 only");
        uint256 privateKey = vm.envUint("FOGLAUNCH_PRIVATE_KEY");

        vm.startBroadcast(privateKey);

        FogLauncher newLauncherImpl = new FogLauncher();
        FogFHEEngine newFheImpl = new FogFHEEngine();
        FogVault newVaultImpl = new FogVault();

        FogLauncher(LAUNCHER_PROXY_97).upgradeToAndCall(
            address(newLauncherImpl),
            abi.encodeCall(FogLauncher.setMetadataCid, (OFFICIAL_METADATA_CID))
        );
        FogFHEEngine(FHE_PROXY_97).upgradeToAndCall(address(newFheImpl), "");
        FogVault(VAULT_PROXY_97).upgradeToAndCall(address(newVaultImpl), "");

        vm.stopBroadcast();

        console2.log("FogLauncherImplV1_1:", address(newLauncherImpl));
        console2.log("FogFHEEngineImplV1_1:", address(newFheImpl));
        console2.log("FogVaultImplV1_1:", address(newVaultImpl));
    }
}
