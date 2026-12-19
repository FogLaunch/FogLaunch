// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console2} from "forge-std/Script.sol";
import {FogFHEEngine} from "../src/FogFHEEngine.sol";
import {FogLauncher} from "../src/FogLauncher.sol";

/// @title UpgradeFogLaunch97
/// @notice Candidate v1.2.1 upgrade for the existing BSC Testnet 97 Launcher and FHE proxies. This script has not been executed.
contract UpgradeFogLaunch97 is Script {
    uint256 internal constant TESTNET_CHAIN_ID = 97;

    address payable internal constant LAUNCHER_PROXY_97 = payable(0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90);
    address internal constant FHE_PROXY_97 = 0xB3596273aD2EbB7755ff11f3da6EcFF10C346f0B;
    function run() external {
        require(block.chainid == TESTNET_CHAIN_ID, "FogLaunch: BSC Testnet 97 only");
        uint256 privateKey = vm.envUint("FOGLAUNCH_PRIVATE_KEY");

        vm.startBroadcast(privateKey);

        FogLauncher newLauncherImpl = new FogLauncher();
        FogFHEEngine newFheImpl = new FogFHEEngine();
        FogLauncher(LAUNCHER_PROXY_97).upgradeToAndCall(address(newLauncherImpl), "");
        FogFHEEngine(FHE_PROXY_97).upgradeToAndCall(address(newFheImpl), "");

        vm.stopBroadcast();

        console2.log("FogLauncherImplV1_2_1:", address(newLauncherImpl));
        console2.log("FogFHEEngineImplV1_2_1:", address(newFheImpl));
    }
}
