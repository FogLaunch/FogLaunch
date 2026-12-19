// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {ERC5564Announcer} from "./ERC5564Announcer.sol";
import {IERC20Minimal, IFlapStrategy, IFlapTokenDock} from "./flap/IFlapPoolLaunch.sol";
import {UUPSBase} from "./upgrade/UUPSBase.sol";

/// @title FogVault
/// @notice UUPS-upgradeable Flap Pool Launch strategy & tax-revenue vault with EIP-712 stealth claims and Token Dock support.
contract FogVault is UUPSBase, IFlapStrategy {
    error ZeroAddress();
    error Unauthorized();
    error NothingToClaim();
    error AlreadyClaimed();
    error ExceedsBudget();
    error DistributionAlreadyInitialized();
    error TokenMismatch();
    error ExpiredVoucher();
    error InvalidSignature();
    error TransferFailed();

    uint256 public constant ERC5564_SCHEME_SECP256K1 = 1;
    bytes32 public constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 public constant TAX_CLAIM_TYPEHASH = keccak256(
        "TaxClaim(bytes32 claimId,address recipient,uint256 amount,uint256 deadline,bytes32 ephemeralPubKeyHash,bytes32 stealthMetadataHash)"
    );
    bytes32 public constant RESERVE_CLAIM_TYPEHASH = keccak256(
        "ReserveClaim(bytes32 claimId,address recipient,uint256 amount,uint256 deadline,bytes32 ephemeralPubKeyHash,bytes32 stealthMetadataHash)"
    );

    address public launcher;
    address public hub;
    address public guardian;
    address public tokenDockRouter;
    ERC5564Announcer public announcer;
    uint256 public claimBudget;

    address public owner;
    address public relayerSigner;
    address public taxToken;
    bool public distributionInitialized;
    bool public reserveDocked;

    uint256 public totalReserveAllocated;
    uint256 public totalReserveClaimed;
    uint256 public accountedQuote;
    uint256 public totalRevenueReceived;
    uint256 public claimed;

    mapping(bytes32 claimId => bool used) public claimUsed;

    event RevenueSynced(uint256 delta, uint256 totalRevenue);
    event TaxClaimPaid(bytes32 indexed claimId, address indexed stealthRecipient, uint256 amount);
    event ReserveClaimPaid(bytes32 indexed claimId, address indexed stealthRecipient, uint256 amount);
    event RelayerSignerUpdated(address indexed previousSigner, address indexed newSigner);
    event ClaimBudgetUpdated(uint256 previousBudget, uint256 newBudget);
    event EmergencyRescued(address indexed token, address indexed to, uint256 amount);

    modifier onlyOwnerOrGuardian() {
        if (msg.sender != owner && msg.sender != guardian) revert Unauthorized();
        _;
    }

    constructor() {
        _disableInitializers();
    }

    function initialize(
        address launcher_,
        address owner_,
        address relayerSigner_,
        address hub_,
        address guardian_,
        address tokenDockRouter_,
        address announcer_,
        uint256 claimBudget_
    ) external initializer supportedChain {
        if (launcher_ == address(0) || owner_ == address(0) || relayerSigner_ == address(0) || hub_ == address(0)) {
            revert ZeroAddress();
        }
        launcher = launcher_;
        owner = owner_;
        relayerSigner = relayerSigner_;
        hub = hub_;
        guardian = guardian_;
        tokenDockRouter = tokenDockRouter_;
        announcer = ERC5564Announcer(announcer_);
        claimBudget = claimBudget_;
    }

    function version() external pure virtual returns (string memory) {
        return "1.2.2";
    }

    function _authorizeUpgrade(address) internal view override onlyOwnerOrGuardian {}

    /// @notice Gas-minimal native revenue receiver (Flap Pool Launch spec: never SSTORE in receive so 2300-gas sends never revert).
    receive() external payable {}

    function syncRevenue() external returns (uint256 delta) {
        return _syncRevenue();
    }

    function _syncRevenue() internal returns (uint256 delta) {
        uint256 bal = address(this).balance;
        if (bal > accountedQuote) {
            delta = bal - accountedQuote;
            accountedQuote = bal;
            totalRevenueReceived += delta;
            emit RevenueSynced(delta, totalRevenueReceived);
        }
    }

    function setRelayerSigner(address newSigner) external onlyOwnerOrGuardian {
        if (newSigner == address(0)) revert ZeroAddress();
        address prev = relayerSigner;
        relayerSigner = newSigner;
        emit RelayerSignerUpdated(prev, newSigner);
    }

    function updateClaimBudget(uint256 newBudget) external onlyOwnerOrGuardian {
        if (newBudget < claimed) revert ExceedsBudget();
        uint256 prev = claimBudget;
        claimBudget = newBudget;
        emit ClaimBudgetUpdated(prev, newBudget);
    }

    function emergencyRescue(address token, address payable to, uint256 amount) external onlyOwnerOrGuardian nonReentrant {
        if (to == address(0) || amount == 0) revert ZeroAddress();
        if (token == address(0)) {
            _syncRevenue();
            if (amount > address(this).balance) revert ExceedsBudget();
            accountedQuote = address(this).balance - amount;
            (bool sent,) = to.call{value: amount}("");
            if (!sent) revert TransferFailed();
        } else {
            _safeTransfer(token, to, amount);
        }
        emit EmergencyRescued(token, to, amount);
    }

    /// @notice Flap Pool Launch `IStrategy` hook invoked by the Portal or Launcher upon token creation.
    function initializeDistribution(address token_, uint256 amount, bytes calldata, bytes32) external override nonReentrant {
        if (msg.sender != hub && msg.sender != launcher) revert Unauthorized();
        if (token_ == address(0) || amount == 0) revert TokenMismatch();
        if (distributionInitialized) revert DistributionAlreadyInitialized();

        distributionInitialized = true;
        taxToken = token_;

        uint256 beforeBal = IERC20Minimal(token_).balanceOf(address(this));
        _safeTransferFrom(token_, msg.sender, address(this), amount);
        uint256 received = IERC20Minimal(token_).balanceOf(address(this)) - beforeBal;
        if (received != amount) revert TransferFailed();

        totalReserveAllocated = amount;
        if (tokenDockRouter != address(0) && tokenDockRouter.code.length > 0) {
            _safeApprove(token_, tokenDockRouter, amount);
            IFlapTokenDock(tokenDockRouter).deposit(token_, amount);
            reserveDocked = true;
        }

        emit FlapDistributionInitialized(token_, amount);
    }

    /// @notice Claims a fixed-budget native tax reward to a fresh ERC-5564 stealth address using an EIP-712 voucher.
    function claimTaxWithVoucher(
        bytes32 claimId,
        address payable stealthRecipient,
        uint256 amount,
        uint256 deadline,
        bytes calldata signature,
        bytes calldata ephemeralPubKey,
        bytes calldata stealthMetadata
    ) external {
        _verifyVoucher(
            keccak256(
                abi.encode(
                    TAX_CLAIM_TYPEHASH,
                    claimId,
                    stealthRecipient,
                    amount,
                    deadline,
                    keccak256(ephemeralPubKey),
                    keccak256(stealthMetadata)
                )
            ),
            deadline,
            signature
        );
        _executeTaxClaim(claimId, stealthRecipient, amount, ephemeralPubKey, stealthMetadata);
    }

    /// @notice Owner/Guardian direct deterministic claim payout.
    function claimTaxDirect(
        bytes32 claimId,
        address payable stealthRecipient,
        uint256 amount,
        bytes calldata ephemeralPubKey,
        bytes calldata stealthMetadata
    ) external onlyOwnerOrGuardian {
        _executeTaxClaim(claimId, stealthRecipient, amount, ephemeralPubKey, stealthMetadata);
    }

    function _executeTaxClaim(
        bytes32 claimId,
        address payable stealthRecipient,
        uint256 amount,
        bytes calldata ephemeralPubKey,
        bytes calldata stealthMetadata
    ) internal nonReentrant {
        _syncRevenue();
        if (stealthRecipient == address(0) || stealthRecipient == address(this)) revert ZeroAddress();
        if (claimUsed[claimId]) revert AlreadyClaimed();
        if (amount == 0) revert NothingToClaim();
        if (claimed + amount > claimBudget || amount > address(this).balance) revert ExceedsBudget();

        claimUsed[claimId] = true;
        claimed += amount;
        accountedQuote -= amount;

        (bool sent,) = stealthRecipient.call{value: amount}("");
        if (!sent) revert TransferFailed();

        if (address(announcer) != address(0) && ephemeralPubKey.length > 0) {
            announcer.announce(ERC5564_SCHEME_SECP256K1, stealthRecipient, ephemeralPubKey, stealthMetadata);
        }

        emit TaxClaimPaid(claimId, stealthRecipient, amount);
    }

    /// @notice Claims reserved launch tokens to a fresh ERC-5564 stealth address using an EIP-712 voucher.
    function claimReserveWithVoucher(
        bytes32 claimId,
        address stealthRecipient,
        uint256 amount,
        uint256 deadline,
        bytes calldata signature,
        bytes calldata ephemeralPubKey,
        bytes calldata stealthMetadata
    ) external nonReentrant {
        _verifyVoucher(
            keccak256(
                abi.encode(
                    RESERVE_CLAIM_TYPEHASH,
                    claimId,
                    stealthRecipient,
                    amount,
                    deadline,
                    keccak256(ephemeralPubKey),
                    keccak256(stealthMetadata)
                )
            ),
            deadline,
            signature
        );
        if (stealthRecipient == address(0) || stealthRecipient == address(this)) revert ZeroAddress();
        if (claimUsed[claimId]) revert AlreadyClaimed();
        if (!distributionInitialized || amount == 0) revert NothingToClaim();
        if (totalReserveClaimed + amount > totalReserveAllocated) revert ExceedsBudget();

        claimUsed[claimId] = true;
        totalReserveClaimed += amount;

        uint256 recipientBalanceBefore = IERC20Minimal(taxToken).balanceOf(stealthRecipient);
        if (reserveDocked) {
            IFlapTokenDock(tokenDockRouter).withdraw(taxToken, amount, stealthRecipient);
        } else {
            _safeTransfer(taxToken, stealthRecipient, amount);
        }
        if (IERC20Minimal(taxToken).balanceOf(stealthRecipient) - recipientBalanceBefore != amount) {
            revert TransferFailed();
        }

        if (address(announcer) != address(0) && ephemeralPubKey.length > 0) {
            announcer.announce(ERC5564_SCHEME_SECP256K1, stealthRecipient, ephemeralPubKey, stealthMetadata);
        }

        emit ReserveClaimPaid(claimId, stealthRecipient, amount);
    }

    function domainSeparator() public view returns (bytes32) {
        return keccak256(
            abi.encode(DOMAIN_TYPEHASH, keccak256("FogVault"), keccak256("1"), block.chainid, address(this))
        );
    }

    function _verifyVoucher(bytes32 structHash, uint256 deadline, bytes calldata signature) internal view {
        if (block.timestamp > deadline) revert ExpiredVoucher();
        if (signature.length != 65) revert InvalidSignature();
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 32))
            v := byte(0, calldataload(add(signature.offset, 64)))
        }
        if (v != 27 && v != 28) revert InvalidSignature();
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) {
            revert InvalidSignature();
        }
        address recovered = ecrecover(digest, v, r, s);
        if (recovered == address(0) || recovered != relayerSigner) revert InvalidSignature();
    }

    function reserveBalance() external view returns (uint256) {
        if (!distributionInitialized || taxToken == address(0)) return 0;
        if (reserveDocked) {
            return IFlapTokenDock(tokenDockRouter).balanceOf(taxToken, address(this));
        }
        return IERC20Minimal(taxToken).balanceOf(address(this));
    }

    function _safeTransfer(address token, address to, uint256 value) internal {
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSelector(IERC20Minimal.transfer.selector, to, value));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }

    function _safeTransferFrom(address token, address from, address to, uint256 value) internal {
        (bool ok, bytes memory ret) =
            token.call(abi.encodeWithSelector(IERC20Minimal.transferFrom.selector, from, to, value));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }

    function _safeApprove(address token, address spender, uint256 value) internal {
        (bool ok, bytes memory ret) =
            token.call(abi.encodeWithSelector(IERC20Minimal.approve.selector, spender, value));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }

    function description() external pure returns (string memory) {
        return "FogVault: deterministic fixed-budget tax and reserve vault for FogLaunch with ERC-5564 stealth claims, zero hidden fees, and full balance-delta accounting.";
    }

    uint256[40] private __gap;
}
