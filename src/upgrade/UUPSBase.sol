// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @title UUPSBase
/// @notice EIP-1822 / ERC-1967 UUPS upgradeable base with initializer protection and proxiableUUID check.
abstract contract UUPSBase {
    error AlreadyInitialized();
    error MustBeCalledThroughProxy();
    error MustNotBeCalledThroughProxy();
    error InvalidUpgradeTarget();
    error UpgradeCallFailed();
    error Reentrancy();
    error UnsupportedChain();

    uint256 internal constant _TESTNET_CHAIN_ID = 97;
    uint256 internal constant _LOCAL_CHAIN_ID = 31337;

    /// @dev bytes32(uint256(keccak256("eip1967.proxy.implementation")) - 1)
    bytes32 internal constant _IMPLEMENTATION_SLOT =
        0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc;

    /// @dev bytes32(uint256(keccak256("foglaunch.reentrancy.guard.v1")) - 1)
    bytes32 internal constant _REENTRANCY_SLOT =
        0x5c36c0f73a951404a33a5bb424b4e65a3ec17c91243fb54f7be6d869043a4001;

    address private immutable __self = address(this);
    uint8 private _initialized;

    event Upgraded(address indexed implementation);

    modifier initializer() {
        if (_initialized != 0) revert AlreadyInitialized();
        _initialized = 1;
        _;
    }

    modifier supportedChain() {
        if (block.chainid != _TESTNET_CHAIN_ID && block.chainid != _LOCAL_CHAIN_ID) revert UnsupportedChain();
        _;
    }

    modifier onlyProxy() {
        if (address(this) == __self) revert MustBeCalledThroughProxy();
        address currentImpl;
        assembly ("memory-safe") {
            currentImpl := sload(_IMPLEMENTATION_SLOT)
        }
        if (currentImpl != __self) revert MustBeCalledThroughProxy();
        _;
    }

    modifier notDelegated() {
        if (address(this) != __self) revert MustNotBeCalledThroughProxy();
        _;
    }

    modifier nonReentrant() {
        uint256 locked;
        assembly ("memory-safe") {
            locked := sload(_REENTRANCY_SLOT)
        }
        if (locked == 1) revert Reentrancy();
        assembly ("memory-safe") {
            sstore(_REENTRANCY_SLOT, 1)
        }
        _;
        assembly ("memory-safe") {
            sstore(_REENTRANCY_SLOT, 0)
        }
    }

    function _disableInitializers() internal {
        _initialized = type(uint8).max;
    }

    function proxiableUUID() external view notDelegated returns (bytes32) {
        return _IMPLEMENTATION_SLOT;
    }

    function implementation() external view returns (address impl) {
        assembly ("memory-safe") {
            impl := sload(_IMPLEMENTATION_SLOT)
        }
    }

    function upgradeToAndCall(address newImplementation, bytes calldata data)
        external
        payable
        onlyProxy
        supportedChain
    {
        _authorizeUpgrade(newImplementation);
        if (data.length == 0 && msg.value > 0) revert UpgradeCallFailed();
        if (newImplementation == address(0) || newImplementation.code.length == 0) revert InvalidUpgradeTarget();
        try UUPSBase(newImplementation).proxiableUUID() returns (bytes32 slot) {
            if (slot != _IMPLEMENTATION_SLOT) revert InvalidUpgradeTarget();
        } catch {
            revert InvalidUpgradeTarget();
        }
        assembly ("memory-safe") {
            sstore(_IMPLEMENTATION_SLOT, newImplementation)
        }
        emit Upgraded(newImplementation);
        if (data.length > 0) {
            (bool ok, bytes memory ret) = newImplementation.delegatecall(data);
            if (!ok) {
                assembly ("memory-safe") {
                    revert(add(ret, 32), mload(ret))
                }
            }
        }
    }

    function _authorizeUpgrade(address newImplementation) internal virtual;

    uint256[40] private __uupsGap;
}
