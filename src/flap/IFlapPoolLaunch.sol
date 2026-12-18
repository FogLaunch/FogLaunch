// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @notice Canonical Flap Pool Launch v2 interfaces for BNB Chain Testnet (chain 97).
interface IFlapPortal {
    enum FeeSlotType {
        NONE,
        DEFLATION,
        LP_BPS,
        MARKETING,
        VAULT,
        DIVIDEND
    }

    struct FeeConfig {
        FeeSlotType feeType;
        uint16 bps;
        bytes configData;
    }

    enum DistributionTarget {
        NONE,
        EXPLICIT,
        VAULT
    }

    struct Distribution {
        DistributionTarget target;
        address strategy;
        uint128 amount;
        bytes configData;
    }

    struct CreatorBuyParams {
        uint256 minOutputAmount;
        bytes permitData;
    }

    struct CreateTaxTokenParams {
        string name;
        string symbol;
        string meta;
        uint256 totalSupply;
        bytes32 salt;
        address quoteToken;
        uint8 dexId;
        uint256 poolQuote;
        uint256 poolToken;
        uint16 buyTaxRate;
        uint16 sellTaxRate;
        uint32 taxDuration;
        uint32 antiFarmerDuration;
        FeeConfig[] feeConfigs;
        uint8 antiSniperMode;
        uint32 exemptWindow;
        address[] exemptAddrs;
        uint256 creatorBuyQuote;
        bytes32 extensionID;
        bytes extensionData;
        address commissionReceiver;
    }

    function launchTaxTokenV2(
        CreateTaxTokenParams calldata p,
        Distribution calldata distribution,
        CreatorBuyParams calldata creatorBuy
    ) external payable returns (address token, address pool);

    function SALT_LOCK_FEE() external view returns (uint256);

    function lockSalt(bytes32 salt, uint8 kind) external payable;
}

interface IFlapStrategy {
    event FlapDistributionInitialized(address token, uint256 amount);

    function initializeDistribution(address token, uint256 amount, bytes calldata configData, bytes32 salt) external;
}

interface IFlapTokenDock {
    function deposit(address token, uint256 amount) external;
    function withdraw(address token, uint256 amount, address to) external;
    function balanceOf(address token, address owner) external view returns (uint256);
    function totalReserved(address token) external view returns (uint256);
}

interface IFlapScamWordChecker {
    function isScamWord(string calldata name, string calldata symbol) external view returns (bool nameBad, bool symbolBad);
}

interface IERC20Minimal {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
    function approve(address spender, uint256 value) external returns (bool);
}
