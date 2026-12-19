// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {FogLauncher} from "../src/FogLauncher.sol";
import {FogVault} from "../src/FogVault.sol";

/// @title UpgradeFogLaunch97
/// @notice Upgrades the existing BSC Testnet 97 Launcher and Vault proxies to v1.2.2 (F-39 + F-40 hardening; FogFHEEngine remains v1.2.1).
contract UpgradeFogLaunch97 is Script {
    uint256 internal constant TESTNET_CHAIN_ID = 97;

    address payable internal constant LAUNCHER_PROXY_97 = payable(0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90);
    address payable internal constant VAULT_PROXY_97 = payable(0xaC794Cde2DBBD391c811dDa3e32Aa137117bC6F2);

    function run() external {
        require(block.chainid == TESTNET_CHAIN_ID, "FogLaunch: BSC Testnet 97 only");
        uint256 privateKey = vm.envUint("FOGLAUNCH_PRIVATE_KEY");

        vm.startBroadcast(privateKey);

        FogLauncher newLauncherImpl = new FogLauncher();
        FogVault newVaultImpl = new FogVault();
        FogLauncher(LAUNCHER_PROXY_97).upgradeToAndCall(address(newLauncherImpl), "");
        FogVault(VAULT_PROXY_97).upgradeToAndCall(address(newVaultImpl), "");

        vm.stopBroadcast();

        console2.log("FogLauncherImplV1_2_2:", address(newLauncherImpl));
        console2.log("FogVaultImplV1_2_2:", address(newVaultImpl));
    }
}
