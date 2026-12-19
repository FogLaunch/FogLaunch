// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {ERC5564Announcer} from "./ERC5564Announcer.sol";
import {FogFHEEngine} from "./FogFHEEngine.sol";
import {FogVault} from "./FogVault.sol";
import {IFlapPortal, IFlapScamWordChecker} from "./flap/IFlapPoolLaunch.sol";
import {UUPSBase} from "./upgrade/UUPSBase.sol";

/// @title FogLauncher
/// @notice UUPS-upgradeable campaign coordinator for equal 0.1 tBNB cover, FHE bids, Flap Pool Launch, and guaranteed refunds.
contract FogLauncher is UUPSBase {
    error WrongChain();
    error Unauthorized();
    error InvalidTax();
    error InvalidName();
    error InvalidSymbol();
    error BlacklistedNameOrSymbol();
    error InvalidDeposit();
    error WindowClosed();
    error DeadlineNotReached();
    error AlreadyDeposited();
    error NotDeposited();
    error NotSettled();
    error AlreadyLaunched();
    error LaunchFailed();
    error RefundFailed();
    error InsufficientPoolQuote();
    error InvalidSchedule();
    error InvalidLaunchParams();
    error InvalidVanitySalt();
    error ExcessCoverUnavailable();

    uint256 public constant TESTNET_CHAIN_ID = 97;
    uint256 public constant LOCAL_CHAIN_ID = 31337;
    uint256 public constant STANDARD_DEPOSIT = 0.1 ether;
    uint16 public constant MIN_TAX_BPS = 100;
    uint16 public constant MAX_TAX_BPS = 1000;
    uint256 public constant MAX_GAS_CAP = 16_777_216;
    address internal constant FLAP_PORTAL_97 = 0x000042108465206185A077Edc3F3fd2b49060000;

    /// @notice FHE-governed RED preset: Deflationary Burn (1% buy / 3% sell · 60% DEFLATION + 40% FogVault).
    uint16 public constant RED_BUY_TAX_BPS = 100;
    uint16 public constant RED_SELL_TAX_BPS = 300;
    /// @notice FHE-governed BLUE preset: Deep Liquidity (1% buy / 1% sell · 60% LP_BPS + 40% FogVault).
    uint16 public constant BLUE_BUY_TAX_BPS = 100;
    uint16 public constant BLUE_SELL_TAX_BPS = 100;
    uint16 public constant PRIMARY_FEE_SLOT_BPS = 6000;
    uint16 public constant VAULT_FEE_SLOT_BPS = 4000;
    address internal constant FLAP_TOKEN_IMPLEMENTATION_97 = 0x7777c57ff7dc441c1715b2e36fa581c48B782222;
    bytes2 public constant REQUIRED_TOKEN_SUFFIX = 0x7777;
    uint256 public constant TOTAL_TOKEN_SUPPLY = 1_000_000_000 ether;
    uint256 public constant POOL_TOKEN_ALLOCATION = 800_000_000 ether;
    uint256 public constant VAULT_TOKEN_ALLOCATION = 200_000_000 ether;
    uint32 public constant TAX_DURATION = 365 days;
    uint32 public constant ANTI_FARMER_DURATION = 0;

    struct TokenomicsPreset {
        uint8 faction;
        uint16 buyTaxBps;
        uint16 sellTaxBps;
        IFlapPortal.FeeSlotType primarySlot;
        uint16 primaryBps;
        uint16 vaultBps;
    }

    enum Phase {
        Bidding,
        Settled,
        Launched,
        Refunding
    }

    struct InitParams {
        address owner;
        address relayer;
        address guardian;
        address flapPortal;
        address scamWordChecker;
        address fheProxy;
        address vaultProxy;
        address announcer;
        string name;
        string symbol;
        string metadataCid;
        uint16 buyTaxBps;
        uint16 sellTaxBps;
        uint256 biddingDuration;
        uint256 launchGraceDuration;
    }

    struct CampaignState {
        Phase phase;
        uint256 participantCount;
        uint256 totalDeposits;
        uint256 biddingDeadline;
        uint256 launchDeadline;
        address launchedToken;
        address launchedPool;
        bytes32 launchBlockHash;
        uint64 disclosedTotalBid;
        uint64 disclosedRedScore;
        uint64 disclosedBlueScore;
        uint64 disclosedFairRate;
        uint8 disclosedWinningFaction;
        address vaultAddress;
        uint256 vaultBalance;
        uint256 vaultClaimed;
        uint256 vaultClaimBudget;
        address fheAddress;
        address announcerAddress;
    }

    Phase public phase;
    address public owner;
    address public relayer;
    address public guardian;
    address public flapPortal;
    address public scamWordChecker;
    FogFHEEngine public fhe;
    FogVault public vault;
    ERC5564Announcer public announcer;

    string public tokenName;
    string public tokenSymbol;
    string public metadataCid;
    uint16 public buyTaxBps;
    uint16 public sellTaxBps;
    uint256 public biddingDeadline;
    uint256 public launchDeadline;

    uint256 public totalDeposits;
    uint256 public totalPoolQuoteUsed;
    address public launchedToken;
    address public launchedPool;
    bytes32 public launchBlockHash;

    mapping(address participant => bool deposited) public hasDeposit;
    mapping(address participant => bool refunded) public hasRefunded;
    mapping(address participant => bool claimedUnusedCover) public hasClaimedUnusedCover;
    uint256 public totalUnusedCoverClaimed;
    uint256 public unusedCoverClaimCount;
    uint256 public totalUnusedDustSwept;

    event DepositCovered(address indexed participant, uint256 amount);
    event RefundModeEnabled(address indexed caller, string reason);
    event Refunded(address indexed participant, uint256 amount);
    event RelayerUpdated(address indexed previousRelayer, address indexed newRelayer);
    event MetadataCidUpdated(string previousCid, string newCid);
    event UnusedCoverSwept(address indexed to, uint256 amount);
    event UnusedCoverClaimed(address indexed participant, uint256 amount);
    event TokenomicsEnforced(
        uint8 indexed winningFaction,
        uint16 buyTaxBps,
        uint16 sellTaxBps,
        IFlapPortal.FeeSlotType primarySlot,
        uint16 primaryBps,
        uint16 vaultBps
    );
    event LaunchExecuted(
        address indexed portal,
        address indexed token,
        address indexed pool,
        uint256 poolQuote,
        bytes32 territorySeed
    );

    modifier onlyOwnerOrGuardian() {
        if (msg.sender != owner && msg.sender != guardian) revert Unauthorized();
        _;
    }

    modifier onlyAuthorizedOperator() {
        if (msg.sender != owner && msg.sender != relayer && msg.sender != guardian) revert Unauthorized();
        _;
    }

    constructor() {
        _disableInitializers();
    }

    function initialize(InitParams calldata cfg) external initializer {
        if (block.chainid != TESTNET_CHAIN_ID && block.chainid != LOCAL_CHAIN_ID) revert WrongChain();
        if (
            cfg.owner == address(0) || cfg.flapPortal == address(0) || cfg.relayer == address(0)
                || cfg.fheProxy == address(0) || cfg.vaultProxy == address(0) || cfg.announcer == address(0)
        ) revert InvalidName();
        if (block.chainid == TESTNET_CHAIN_ID && cfg.flapPortal != FLAP_PORTAL_97) revert InvalidLaunchParams();
        if (bytes(cfg.name).length == 0 || bytes(cfg.name).length > 32) revert InvalidName();
        if (bytes(cfg.symbol).length == 0 || bytes(cfg.symbol).length > 12) revert InvalidSymbol();
        if (cfg.buyTaxBps > MAX_TAX_BPS || cfg.sellTaxBps > MAX_TAX_BPS) revert InvalidTax();
        if (cfg.buyTaxBps < MIN_TAX_BPS && cfg.sellTaxBps < MIN_TAX_BPS) revert InvalidTax();
        if (cfg.biddingDuration == 0 || cfg.launchGraceDuration == 0) revert InvalidSchedule();

        if (cfg.scamWordChecker != address(0) && cfg.scamWordChecker.code.length > 0) {
            (bool badName, bool badSymbol) =
                IFlapScamWordChecker(cfg.scamWordChecker).isScamWord(cfg.name, cfg.symbol);
            if (badName || badSymbol) revert BlacklistedNameOrSymbol();
        }

        owner = cfg.owner;
        relayer = cfg.relayer;
        guardian = cfg.guardian;
        flapPortal = cfg.flapPortal;
        scamWordChecker = cfg.scamWordChecker;
        fhe = FogFHEEngine(cfg.fheProxy);
        vault = FogVault(payable(cfg.vaultProxy));
        announcer = ERC5564Announcer(cfg.announcer);
        tokenName = cfg.name;
        tokenSymbol = cfg.symbol;
        metadataCid = cfg.metadataCid;
        buyTaxBps = cfg.buyTaxBps;
        sellTaxBps = cfg.sellTaxBps;
        biddingDeadline = block.timestamp + cfg.biddingDuration;
        launchDeadline = biddingDeadline + cfg.launchGraceDuration;
    }

    function version() external pure virtual returns (string memory) {
        return "1.2.2";
    }

    /// @notice Immutable RED faction tokenomics preset locked before bidding begins.
    function redPreset() public pure returns (TokenomicsPreset memory) {
        return TokenomicsPreset({
            faction: 0,
            buyTaxBps: RED_BUY_TAX_BPS,
            sellTaxBps: RED_SELL_TAX_BPS,
            primarySlot: IFlapPortal.FeeSlotType.DEFLATION,
            primaryBps: PRIMARY_FEE_SLOT_BPS,
            vaultBps: VAULT_FEE_SLOT_BPS
        });
    }

    /// @notice Immutable BLUE faction tokenomics preset locked before bidding begins.
    function bluePreset() public pure returns (TokenomicsPreset memory) {
        return TokenomicsPreset({
            faction: 1,
            buyTaxBps: BLUE_BUY_TAX_BPS,
            sellTaxBps: BLUE_SELL_TAX_BPS,
            primarySlot: IFlapPortal.FeeSlotType.LP_BPS,
            primaryBps: PRIMARY_FEE_SLOT_BPS,
            vaultBps: VAULT_FEE_SLOT_BPS
        });
    }

    function predictedFlapTokenAddress(bytes32 salt) public pure returns (address) {
        bytes memory proxyInitCode = abi.encodePacked(
            hex"3d602d80600a3d3981f3",
            hex"363d3d373d3d3d363d73",
            FLAP_TOKEN_IMPLEMENTATION_97,
            hex"5af43d82803e903d91602b57fd5bf3"
        );
        bytes32 digest = keccak256(
            abi.encodePacked(bytes1(0xff), FLAP_PORTAL_97, salt, keccak256(proxyInitCode))
        );
        return address(uint160(uint256(digest)));
    }

    /// @notice Returns the KMS-enforced winning preset once settled (reverts before settlement).
    function activeWinningPreset() public view returns (TokenomicsPreset memory) {
        if (phase != Phase.Settled && phase != Phase.Launched) revert NotSettled();
        return fhe.disclosedWinningFaction() == 1 ? bluePreset() : redPreset();
    }

    function _authorizeUpgrade(address) internal view override onlyOwnerOrGuardian {}

    receive() external payable {}

    function setRelayer(address newRelayer) external onlyOwnerOrGuardian {
        if (newRelayer == address(0)) revert InvalidName();
        address prev = relayer;
        relayer = newRelayer;
        emit RelayerUpdated(prev, newRelayer);
    }

    function setMetadataCid(string calldata newCid) external onlyOwnerOrGuardian {
        if (phase == Phase.Launched) revert AlreadyLaunched();
        if (bytes(newCid).length == 0) revert InvalidName();
        string memory prev = metadataCid;
        metadataCid = newCid;
        emit MetadataCidUpdated(prev, newCid);
    }

    /// @notice Returns true only while bidding is open, FHE engine accepts bids, within deadline, and cover is deposited.
    function canSubmitBid(address participant) external view returns (bool) {
        return phase == Phase.Bidding && fhe.biddingOpen() && block.timestamp <= biddingDeadline && hasDeposit[participant];
    }

    /// @notice Deposits the uniform 0.1 tBNB cover so public observers cannot infer bid sizes from msg.value.
    function depositCover() external payable nonReentrant {
        if (phase != Phase.Bidding || !fhe.biddingOpen() || block.timestamp > biddingDeadline) revert WindowClosed();
        if (msg.value != STANDARD_DEPOSIT) revert InvalidDeposit();
        if (hasDeposit[msg.sender]) revert AlreadyDeposited();
        hasDeposit[msg.sender] = true;
        totalDeposits += msg.value;
        emit DepositCovered(msg.sender, msg.value);
    }

    /// @notice Closes bidding and requests Zama KMS public decryption of the 3 aggregate handles only.
    function closeBidding() external onlyAuthorizedOperator {
        if (phase != Phase.Bidding) revert WindowClosed();
        if (block.timestamp <= biddingDeadline) revert DeadlineNotReached();
        fhe.closeBidding();
    }

    /// @notice Verifies the Zama KMS decryption proof and locks disclosed aggregate results.
    function finalizeSettlement(uint64 totalBid, uint64 redScore, uint64 blueScore, bytes calldata decryptionProof)
        external
        onlyAuthorizedOperator
    {
        if (phase != Phase.Bidding || block.timestamp > launchDeadline) revert WindowClosed();
        fhe.finalizeSettlement(totalBid, redScore, blueScore, decryptionProof);
        phase = Phase.Settled;
    }

    /// @notice Owner/Guardian manual abort before launch: guarantees 100% refund of every 0.1 tBNB deposit.
    function startRefunds() external onlyOwnerOrGuardian {
        if (phase != Phase.Bidding && phase != Phase.Settled) revert AlreadyLaunched();
        phase = Phase.Refunding;
        emit RefundModeEnabled(msg.sender, "operator_abort");
    }

    /// @notice Permissionless safety hatch: any user can unlock 100% refunds once launchDeadline passes without launch.
    function enableTimeoutRefunds() external {
        if (phase != Phase.Bidding && phase != Phase.Settled) revert AlreadyLaunched();
        if (block.timestamp <= launchDeadline) revert DeadlineNotReached();
        phase = Phase.Refunding;
        emit RefundModeEnabled(msg.sender, "launch_timeout");
    }

    /// @notice Pull-based full deposit refund whenever the launch is aborted or expires.
    function refund() external nonReentrant {
        if (phase != Phase.Refunding) revert WindowClosed();
        if (!hasDeposit[msg.sender] || hasRefunded[msg.sender]) revert NotDeposited();
        hasRefunded[msg.sender] = true;
        hasDeposit[msg.sender] = false;
        totalDeposits -= STANDARD_DEPOSIT;
        (bool sent,) = payable(msg.sender).call{value: STANDARD_DEPOSIT}("");
        if (!sent) revert RefundFailed();
        emit Refunded(msg.sender, STANDARD_DEPOSIT);
    }

    /// @notice Executes the single-transaction Flap Pool Launch enforcing the FHE-governed winning faction tokenomics.
    function launchOnFlap(
        IFlapPortal.CreateTaxTokenParams calldata params,
        IFlapPortal.Distribution calldata distribution,
        IFlapPortal.CreatorBuyParams calldata creatorBuy
    ) external onlyOwnerOrGuardian nonReentrant returns (address token, address pool) {
        if (phase != Phase.Settled) revert NotSettled();
        if (block.timestamp > launchDeadline) revert WindowClosed();
        uint256 requiredQuote = params.poolQuote + params.creatorBuyQuote;
        if (params.poolQuote == 0 || requiredQuote > address(this).balance || requiredQuote > totalDeposits) {
            revert InsufficientPoolQuote();
        }
        if (params.buyTaxRate > MAX_TAX_BPS || params.sellTaxRate > MAX_TAX_BPS) revert InvalidTax();
        if (params.buyTaxRate < MIN_TAX_BPS && params.sellTaxRate < MIN_TAX_BPS) revert InvalidTax();

        TokenomicsPreset memory win = activeWinningPreset();
        if (
            params.quoteToken != address(0)
                || keccak256(bytes(params.name)) != keccak256(bytes(tokenName))
                || keccak256(bytes(params.symbol)) != keccak256(bytes(tokenSymbol))
                || keccak256(bytes(params.meta)) != keccak256(bytes(metadataCid))
                || params.buyTaxRate != win.buyTaxBps
                || params.sellTaxRate != win.sellTaxBps
                || params.taxDuration != TAX_DURATION
                || params.antiFarmerDuration != ANTI_FARMER_DURATION
                || params.creatorBuyQuote != 0
                || params.totalSupply != TOTAL_TOKEN_SUPPLY
                || params.poolToken != POOL_TOKEN_ALLOCATION
                || params.dexId != 0
                || params.commissionReceiver != address(0)
                || params.extensionID != bytes32(0)
                || params.extensionData.length != 0
                || params.antiSniperMode != 0
                || params.exemptWindow != 0
                || params.exemptAddrs.length != 0
        ) revert InvalidLaunchParams();
        if (bytes2(uint16(uint160(predictedFlapTokenAddress(params.salt)))) != REQUIRED_TOKEN_SUFFIX) {
            revert InvalidVanitySalt();
        }
        if (params.feeConfigs.length != 2) revert InvalidLaunchParams();
        if (
            params.feeConfigs[0].feeType != win.primarySlot
                || params.feeConfigs[0].bps != win.primaryBps
                || params.feeConfigs[0].configData.length != 0
        ) revert InvalidLaunchParams();
        if (
            params.feeConfigs[1].feeType != IFlapPortal.FeeSlotType.MARKETING
                || params.feeConfigs[1].bps != win.vaultBps
                || keccak256(params.feeConfigs[1].configData) != keccak256(abi.encode(address(vault)))
        ) revert InvalidLaunchParams();
        // The launch always reserves supply in FogVault. Allowing NONE would let an operator
        // keep the same fee preset while silently removing the ERC-5564 reserve leg.
        if (
            distribution.target != IFlapPortal.DistributionTarget.EXPLICIT
                || distribution.strategy != address(vault)
                || distribution.amount != VAULT_TOKEN_ALLOCATION
                || distribution.configData.length != 0
                || params.poolToken > type(uint256).max - distribution.amount
                || params.poolToken + distribution.amount != params.totalSupply
                || creatorBuy.minOutputAmount != 0
                || creatorBuy.permitData.length != 0
        ) revert InvalidLaunchParams();
        if (uint256(params.feeConfigs[0].bps) + uint256(params.feeConfigs[1].bps) != 10_000) {
            revert InvalidLaunchParams();
        }

        phase = Phase.Launched;
        buyTaxBps = win.buyTaxBps;
        sellTaxBps = win.sellTaxBps;
        totalPoolQuoteUsed = requiredQuote;

        (token, pool) = IFlapPortal(flapPortal).launchTaxTokenV2{value: requiredQuote, gas: MAX_GAS_CAP - 2_300}(
            params, distribution, creatorBuy
        );
        if (token == address(0) || pool == address(0)) revert LaunchFailed();

        launchedToken = token;
        launchedPool = pool;
        launchBlockHash = blockhash(block.number - 1);

        emit TokenomicsEnforced(
            win.faction, win.buyTaxBps, win.sellTaxBps, win.primarySlot, win.primaryBps, win.vaultBps
        );
        emit LaunchExecuted(flapPortal, token, pool, requiredQuote, territorySeed());
    }

    /// @notice Returns an equal share of unused cover to each depositor after a successful launch.
    function claimPostLaunchUnusedCover() external nonReentrant {
        if (phase != Phase.Launched) revert NotSettled();
        if (!hasDeposit[msg.sender] || hasClaimedUnusedCover[msg.sender]) revert NotDeposited();

        uint256 depositorCount = totalDeposits / STANDARD_DEPOSIT;
        uint256 unusedCover = totalDeposits > totalPoolQuoteUsed ? totalDeposits - totalPoolQuoteUsed : 0;
        uint256 participantShare = unusedCover / depositorCount;
        hasClaimedUnusedCover[msg.sender] = true;
        unusedCoverClaimCount += 1;
        totalUnusedCoverClaimed += participantShare;
        if (participantShare > 0) {
            (bool sent,) = payable(msg.sender).call{value: participantShare}("");
            if (!sent) revert RefundFailed();
        }
        emit UnusedCoverClaimed(msg.sender, participantShare);
    }

    /// @notice Recovers only rounding dust after every depositor's equal unused-cover share is claimed.
    function sweepPostLaunchUnusedCover(address payable to, uint256 amount) external onlyOwnerOrGuardian nonReentrant {
        if (phase != Phase.Launched) revert NotSettled();
        uint256 depositorCount = totalDeposits / STANDARD_DEPOSIT;
        uint256 unusedCover = totalDeposits > totalPoolQuoteUsed ? totalDeposits - totalPoolQuoteUsed : 0;
        uint256 participantShare = unusedCover / depositorCount;
        uint256 roundingDust = unusedCover % depositorCount;
        uint256 remainingDust = roundingDust > totalUnusedDustSwept ? roundingDust - totalUnusedDustSwept : 0;
        if (
            to == address(0) || amount == 0 || unusedCoverClaimCount != depositorCount
                || totalUnusedCoverClaimed != participantShare * depositorCount
                || amount > remainingDust || amount > address(this).balance
        ) {
            revert ExcessCoverUnavailable();
        }
        totalUnusedDustSwept += amount;
        (bool sent,) = to.call{value: amount}("");
        if (!sent) revert RefundFailed();
        emit UnusedCoverSwept(to, amount);
    }

    /// @notice Deterministic territory seed derived solely from finalized block hash and KMS-verified aggregates (zero VRF).
    function territorySeed() public view returns (bytes32) {
        if (phase != Phase.Launched) return bytes32(0);
        return keccak256(
            abi.encode(
                launchBlockHash,
                fhe.disclosedTotalBid(),
                fhe.disclosedRedScore(),
                fhe.disclosedBlueScore(),
                fhe.disclosedWinningFaction()
            )
        );
    }

    /// @notice Single-call live state snapshot for the frontend registry poller (zero hardcoded CA).
    function getCampaignState() external view returns (CampaignState memory s) {
        s.phase = phase;
        s.participantCount = fhe.participantCount();
        s.totalDeposits = totalDeposits;
        s.biddingDeadline = biddingDeadline;
        s.launchDeadline = launchDeadline;
        s.launchedToken = launchedToken;
        s.launchedPool = launchedPool;
        s.launchBlockHash = launchBlockHash;
        s.disclosedTotalBid = fhe.disclosedTotalBid();
        s.disclosedRedScore = fhe.disclosedRedScore();
        s.disclosedBlueScore = fhe.disclosedBlueScore();
        s.disclosedFairRate = fhe.disclosedFairRate();
        s.disclosedWinningFaction = fhe.disclosedWinningFaction();
        s.vaultAddress = address(vault);
        s.vaultBalance = address(vault).balance;
        s.vaultClaimed = vault.claimed();
        s.vaultClaimBudget = vault.claimBudget();
        s.fheAddress = address(fhe);
        s.announcerAddress = address(announcer);
    }

    uint256[36] private __gap;
}
