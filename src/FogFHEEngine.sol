// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {CoprocessorConfig} from "@fhevm/solidity/lib/Impl.sol";
import {UUPSBase} from "./upgrade/UUPSBase.sol";

interface IFogDepositLedger {
    function hasDeposit(address participant) external view returns (bool);
    function canSubmitBid(address participant) external view returns (bool);
}

/// @title FogFHEEngine
/// @notice UUPS-upgradeable Zama FHEVM engine for encrypted bid ratios, faction aggregates, and KMS-verified disclosure.
contract FogFHEEngine is UUPSBase {
    error OnlyLauncher();
    error Unauthorized();
    error DepositRequired();
    error BiddingClosed();
    error AlreadySubmitted();
    error SettlementAlreadyStarted();
    error SettlementNotReady();
    error CallerNotParticipant();
    error InvalidPublicDecryption();
    error NoVotes();
    error ZeroAddress();
    error ParticipantCapReached();

    uint64 public constant MAX_PERCENT = 100;
    uint8 public constant RED = 0;
    uint8 public constant BLUE = 1;
    uint256 public constant MAX_PARTICIPANTS = 512;

    address public owner;
    address public launcher;
    address public guardian;

    bool public biddingOpen;
    bool public settlementRequested;
    bool public settled;
    uint256 public participantCount;

    euint64 public encryptedTotalBid;
    euint64 public encryptedRedScore;
    euint64 public encryptedBlueScore;

    mapping(address participant => bool submitted) public hasSubmitted;
    mapping(address participant => euint64 bidPercent) private encryptedBidByParticipant;
    mapping(address participant => euint64 faction) private encryptedFactionByParticipant;

    uint64 public disclosedTotalBid;
    uint64 public disclosedRedScore;
    uint64 public disclosedBlueScore;
    uint64 public disclosedFairRate;
    uint8 public disclosedWinningFaction;

    event BidSubmitted(address indexed participant, bytes32 bidHandle, bytes32 factionHandle);
    event AuditorAccessGranted(address indexed participant, address indexed auditor);
    event SettlementRequested(bytes32 totalBidHandle, bytes32 redScoreHandle, bytes32 blueScoreHandle);
    event SettlementDisclosed(
        uint64 totalBid, uint64 redScore, uint64 blueScore, uint64 fairRate, uint8 winningFaction
    );

    modifier onlyLauncher() {
        if (msg.sender != launcher) revert OnlyLauncher();
        _;
    }

    modifier onlyOwnerOrGuardian() {
        if (msg.sender != owner && msg.sender != guardian) revert Unauthorized();
        _;
    }

    constructor() {
        _disableInitializers();
    }

    function initialize(
        address owner_,
        address launcher_,
        address guardian_,
        address aclAddress,
        address executorAddress,
        address kmsVerifierAddress
    ) external initializer supportedChain {
        if (owner_ == address(0) || launcher_ == address(0)) revert ZeroAddress();
        owner = owner_;
        launcher = launcher_;
        guardian = guardian_;
        biddingOpen = true;

        FHE.setCoprocessor(
            CoprocessorConfig({
                ACLAddress: aclAddress, CoprocessorAddress: executorAddress, KMSVerifierAddress: kmsVerifierAddress
            })
        );
        encryptedTotalBid = FHE.asEuint64(0);
        encryptedRedScore = FHE.asEuint64(0);
        encryptedBlueScore = FHE.asEuint64(0);
        FHE.allowThis(encryptedTotalBid);
        FHE.allowThis(encryptedRedScore);
        FHE.allowThis(encryptedBlueScore);
    }

    function version() external pure virtual returns (string memory) {
        return "1.2.1";
    }

    function _authorizeUpgrade(address) internal view override onlyOwnerOrGuardian {}

    /// @notice Direct participant submission; requires active bidding window and equal 0.1 tBNB cover in FogLauncher.
    function submitBid(externalEuint64 bidPercent, externalEuint64 faction, bytes calldata inputProof) external {
        if (!IFogDepositLedger(launcher).canSubmitBid(msg.sender)) revert DepositRequired();
        _submitBid(msg.sender, bidPercent, faction, inputProof);
    }

    function _submitBid(
        address participant,
        externalEuint64 bidPercent,
        externalEuint64 faction,
        bytes calldata inputProof
    ) internal {
        if (!biddingOpen || settlementRequested) revert BiddingClosed();
        if (hasSubmitted[participant]) revert AlreadySubmitted();
        if (participantCount >= MAX_PARTICIPANTS) revert ParticipantCapReached();

        euint64 bid = FHE.fromExternal(bidPercent, inputProof);
        euint64 side = FHE.fromExternal(faction, inputProof);

        ebool bidInRange = FHE.le(bid, MAX_PERCENT);
        ebool factionIsRed = FHE.eq(side, uint64(RED));
        ebool factionIsBlue = FHE.eq(side, uint64(BLUE));
        ebool factionValid = FHE.or(factionIsRed, factionIsBlue);
        ebool valid = FHE.and(bidInRange, factionValid);

        euint64 zero = FHE.asEuint64(0);
        euint64 cleanBid = FHE.select(valid, bid, zero);
        euint64 cleanSide = FHE.select(valid, side, zero);
        ebool validRed = FHE.and(valid, factionIsRed);
        ebool validBlue = FHE.and(valid, factionIsBlue);

        encryptedBidByParticipant[participant] = cleanBid;
        encryptedFactionByParticipant[participant] = cleanSide;
        encryptedTotalBid = FHE.add(encryptedTotalBid, cleanBid);
        encryptedRedScore = FHE.add(encryptedRedScore, FHE.select(validRed, cleanBid, zero));
        encryptedBlueScore = FHE.add(encryptedBlueScore, FHE.select(validBlue, cleanBid, zero));

        FHE.allowThis(cleanBid);
        FHE.allowThis(cleanSide);
        FHE.allow(cleanBid, participant);
        FHE.allow(cleanSide, participant);
        FHE.allowThis(encryptedTotalBid);
        FHE.allowThis(encryptedRedScore);
        FHE.allowThis(encryptedBlueScore);

        hasSubmitted[participant] = true;
        participantCount += 1;
        emit BidSubmitted(participant, euint64.unwrap(cleanBid), euint64.unwrap(cleanSide));
    }

    /// @notice Selective disclosure: allows a participant to grant read-only FHE ACL to an auditor or judge.
    function grantAuditorAccess(address auditor) external {
        if (auditor == address(0)) revert ZeroAddress();
        if (!hasSubmitted[msg.sender]) revert CallerNotParticipant();
        FHE.allow(encryptedBidByParticipant[msg.sender], auditor);
        FHE.allow(encryptedFactionByParticipant[msg.sender], auditor);
        emit AuditorAccessGranted(msg.sender, auditor);
    }

    function closeBidding() external onlyLauncher {
        if (!biddingOpen || settlementRequested) revert SettlementAlreadyStarted();
        biddingOpen = false;
        settlementRequested = true;
        FHE.makePubliclyDecryptable(encryptedTotalBid);
        FHE.makePubliclyDecryptable(encryptedRedScore);
        FHE.makePubliclyDecryptable(encryptedBlueScore);
        emit SettlementRequested(
            euint64.unwrap(encryptedTotalBid), euint64.unwrap(encryptedRedScore), euint64.unwrap(encryptedBlueScore)
        );
    }

    /// @notice Verifies KMS signatures over all three disclosed aggregates and derives fair rate and winner on-chain.
    function finalizeSettlement(uint64 totalBid, uint64 redScore, uint64 blueScore, bytes calldata decryptionProof)
        external
        onlyLauncher
    {
        if (!settlementRequested || settled) revert SettlementNotReady();
        if (totalBid == 0) revert NoVotes();
        if (uint256(redScore) + uint256(blueScore) != uint256(totalBid)) revert InvalidPublicDecryption();
        if (uint256(totalBid) > participantCount * uint256(MAX_PERCENT)) revert InvalidPublicDecryption();

        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(encryptedTotalBid);
        handles[1] = euint64.unwrap(encryptedRedScore);
        handles[2] = euint64.unwrap(encryptedBlueScore);

        bytes memory cleartexts = abi.encode(totalBid, redScore, blueScore);
        FHE.checkSignatures(handles, cleartexts, decryptionProof);

        disclosedTotalBid = totalBid;
        disclosedRedScore = redScore;
        disclosedBlueScore = blueScore;
        // RED wins an exact tie; BLUE must have a strictly greater score.
        disclosedWinningFaction = blueScore > redScore ? BLUE : RED;
        disclosedFairRate = participantCount == 0 ? 0 : uint64(uint256(totalBid) / participantCount);
        settled = true;

        emit SettlementDisclosed(
            disclosedTotalBid, disclosedRedScore, disclosedBlueScore, disclosedFairRate, disclosedWinningFaction
        );
    }

    function encryptedBidOf(address participant) external view returns (euint64) {
        if (!hasSubmitted[participant]) revert CallerNotParticipant();
        return encryptedBidByParticipant[participant];
    }

    function encryptedFactionOf(address participant) external view returns (euint64) {
        if (!hasSubmitted[participant]) revert CallerNotParticipant();
        return encryptedFactionByParticipant[participant];
    }

    uint256[40] private __gap;
}
