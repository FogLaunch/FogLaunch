// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {Test} from "forge-std/Test.sol";
import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {FheType} from "@fhevm/host-contracts/contracts/shared/FheType.sol";
import {FhevmTest} from "forge-fhevm/src/FhevmTest.sol";
import {ERC5564Announcer} from "../src/ERC5564Announcer.sol";
import {FogFHEEngine} from "../src/FogFHEEngine.sol";
import {FogLauncher} from "../src/FogLauncher.sol";
import {FogVault} from "../src/FogVault.sol";
import {IFlapPortal, IFlapScamWordChecker, IFlapStrategy, IFlapTokenDock} from "../src/flap/IFlapPoolLaunch.sol";
import {ERC1967Proxy} from "../src/upgrade/ERC1967Proxy.sol";
import {UUPSBase} from "../src/upgrade/UUPSBase.sol";

contract FogLauncherV2 is FogLauncher {
    function version() external pure override returns (string memory) {
        return "2.0.0";
    }
}

contract FogVaultV2 is FogVault {
    function version() external pure override returns (string memory) {
        return "2.0.0";
    }
}

contract FogFHEEngineV2 is FogFHEEngine {
    function version() external pure override returns (string memory) {
        return "2.0.0";
    }
}

contract MockERC20 {
    string public name;
    string public symbol;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    constructor(string memory name_, string memory symbol_, address to, uint256 supply) {
        name = name_;
        symbol = symbol_;
        balanceOf[to] = supply;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        require(balanceOf[msg.sender] >= value, "bal");
        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        require(balanceOf[from] >= value, "bal");
        require(allowance[from][msg.sender] >= value, "allow");
        allowance[from][msg.sender] -= value;
        balanceOf[from] -= value;
        balanceOf[to] += value;
        return true;
    }
}

contract MockTokenDock is IFlapTokenDock {
    mapping(address => mapping(address => uint256)) public override balanceOf;
    mapping(address => uint256) public override totalReserved;

    function deposit(address token, uint256 amount) external override {
        require(MockERC20(token).transferFrom(msg.sender, address(this), amount), "dock deposit");
        balanceOf[token][msg.sender] += amount;
        totalReserved[token] += amount;
    }

    function withdraw(address token, uint256 amount, address to) external override {
        require(balanceOf[token][msg.sender] >= amount, "dock bal");
        balanceOf[token][msg.sender] -= amount;
        totalReserved[token] -= amount;
        require(MockERC20(token).transfer(to, amount), "dock withdraw");
    }
}

contract MockScamWordChecker is IFlapScamWordChecker {
    function isScamWord(string calldata name_, string calldata symbol_)
        external
        pure
        override
        returns (bool nameBad, bool symbolBad)
    {
        bytes32 nh = keccak256(bytes(name_));
        bytes32 sh = keccak256(bytes(symbol_));
        nameBad = (nh == keccak256("Tether") || nh == keccak256("USDT"));
        symbolBad = (sh == keccak256("USDT") || sh == keccak256("BTC"));
    }
}

contract MockFlapPortal {
    address public lastToken;
    address public lastPool;
    uint256 public lastQuoteValue;
    uint256 public lastCallGas;

    function launchTaxTokenV2(
        IFlapPortal.CreateTaxTokenParams calldata p,
        IFlapPortal.Distribution calldata distribution,
        IFlapPortal.CreatorBuyParams calldata
    ) external payable returns (address token, address pool) {
        require(msg.value == p.poolQuote + p.creatorBuyQuote, "bad native value");
        lastCallGas = gasleft();
        lastQuoteValue = msg.value;
        MockERC20 deployed = new MockERC20(p.name, p.symbol, address(this), p.totalSupply);
        token = address(deployed);
        pool = address(0x000000000000000000000000000000000000bEEF);
        lastToken = token;
        lastPool = pool;

        if (distribution.target == IFlapPortal.DistributionTarget.EXPLICIT && distribution.amount > 0) {
            deployed.approve(distribution.strategy, distribution.amount);
            IFlapStrategy(distribution.strategy)
                .initializeDistribution(token, distribution.amount, distribution.configData, p.salt);
        }
    }
}

contract MockVoidERC20 {
    mapping(address => uint256) public balanceOf;

    constructor(address to, uint256 supply) {
        balanceOf[to] = supply;
    }

    function transfer(address to, uint256 value) external {
        require(balanceOf[msg.sender] >= value, "bal");
        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;
    }
}

contract MockFeeOnTransferERC20 {
    mapping(address => uint256) public balanceOf;
    uint256 internal constant FEE_BPS = 1_000;

    constructor(uint256 supply) {
        balanceOf[address(this)] = supply;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[address(this)][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "bal");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount * (10_000 - FEE_BPS) / 10_000;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(balanceOf[from] >= amount, "bal");
        require(allowance[from][msg.sender] >= amount, "allow");
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function initializeVaultReserve(FogVault vault, uint256 amount) external {
        allowance[address(this)][address(vault)] = amount;
        vault.initializeDistribution(address(this), amount, "", bytes32(0));
    }

    mapping(address => mapping(address => uint256)) public allowance;
}

contract ReentrantRefundAttacker {
    FogLauncher public target;
    bool public attempted;

    constructor(FogLauncher target_) {
        target = target_;
    }

    function deposit() external payable {
        target.depositCover{value: msg.value}();
    }

    function attackRefund() external {
        target.refund();
    }

    receive() external payable {
        if (!attempted) {
            attempted = true;
            target.refund();
        }
    }
}

contract ReentrantVaultAttacker {
    FogVault public vault;
    bytes32 public secondClaimId;
    bool public reentered;
    bool public reenterSucceeded;

    constructor(FogVault vault_, bytes32 secondClaimId_) {
        vault = vault_;
        secondClaimId = secondClaimId_;
    }

    receive() external payable {
        if (!reentered) {
            reentered = true;
            try vault.claimTaxDirect(secondClaimId, payable(address(this)), 0.01 ether, "", "") {
                reenterSucceeded = true;
            } catch {
                reenterSucceeded = false;
            }
        }
    }
}

contract FogLaunchTest is FhevmTest {
    FogLauncher internal launcher;
    FogLauncher internal launcherImpl;
    FogFHEEngine internal fheImpl;
    FogVault internal vaultImpl;
    ERC5564Announcer internal announcer;
    MockFlapPortal internal mockPortal;
    MockTokenDock internal mockDock;
    MockScamWordChecker internal mockScam;

    address internal relayer;
    uint256 internal relayerPrivateKey;
    address internal guardian = address(0x4D58);
    address internal alice = address(0xA11CE);
    address internal bob = address(0xB0B);
    address internal attacker = address(0xBAD);
    address internal auditor = address(0xA0D17);
    address internal stealthAlice = address(0x57EA171);
    bytes32 internal constant VANITY_7777_SALT =
        0x77babad892d183d883902f5b38b870018877f96cd4b19513a89bf5ac0001d8cb;
    bytes32 internal constant ROUND_3_VANITY_SALT =
        0xc4a7c81db52b28d03fc35b9bc2fefe1a0e37622d93e211d0d830a8c000002a00;

    function setUp() public override {
        super.setUp();
        (relayer, relayerPrivateKey) = makeAddrAndKey("FogLaunch test relayer");
        mockPortal = new MockFlapPortal();
        mockDock = new MockTokenDock();
        mockScam = new MockScamWordChecker();
        announcer = new ERC5564Announcer();
        launcherImpl = new FogLauncher();
        fheImpl = new FogFHEEngine();
        vaultImpl = new FogVault();
        launcher = _deploySuite("FogLaunch", "FOG", 200, 200);
    }

    function _deploySuite(string memory name_, string memory symbol_, uint16 buyTax_, uint16 sellTax_)
        internal
        returns (FogLauncher)
    {
        uint64 n = vm.getNonce(address(this));
        address predictedLauncher = vm.computeCreateAddress(address(this), n + 2);

        address fheProxy = address(
            new ERC1967Proxy(
                address(fheImpl),
                abi.encodeCall(
                    FogFHEEngine.initialize,
                    (address(this), predictedLauncher, guardian, address(_acl), address(_executor), address(_kmsVerifier))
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
                        relayer,
                        address(mockPortal),
                        guardian,
                        address(mockDock),
                        address(announcer),
                        2 ether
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
                            relayer: relayer,
                            guardian: guardian,
                            flapPortal: address(mockPortal),
                            scamWordChecker: address(mockScam),
                            fheProxy: fheProxy,
                            vaultProxy: vaultProxy,
                            announcer: address(announcer),
                            name: name_,
                            symbol: symbol_,
                            metadataCid: "bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu",
                            buyTaxBps: buyTax_,
                            sellTaxBps: sellTax_,
                            biddingDuration: 1 hours,
                            launchGraceDuration: 1 hours
                        })
                    )
                )
            )
        );
        assertEq(launcherProxy, predictedLauncher);
        return FogLauncher(payable(launcherProxy));
    }

    function _signVoucher(FogVault vault, bytes32 structHash) internal view returns (bytes memory) {
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", vault.domainSeparator(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(relayerPrivateKey, digest);
        return abi.encodePacked(r, s, v);
    }

    function _closeBiddingAfterDeadline() internal {
        if (block.timestamp <= launcher.biddingDeadline()) vm.warp(launcher.biddingDeadline() + 1);
        launcher.closeBidding();
    }

    function _encryptBid(address user, address engineAddr, uint256 pct, uint256 faction)
        internal
        returns (externalEuint64 bidExt, externalEuint64 factionExt, bytes memory proof)
    {
        uint256[] memory values = new uint256[](2);
        values[0] = pct;
        values[1] = faction;
        FheType[] memory types = new FheType[](2);
        types[0] = FheType.Uint64;
        types[1] = FheType.Uint64;
        (bytes32[] memory handles, bytes memory inputProof) = encrypt(values, types, user, engineAddr);
        return (externalEuint64.wrap(handles[0]), externalEuint64.wrap(handles[1]), inputProof);
    }

    function test_uupsUpgradePreservesStateAndBlocksUnauthorized() public {
        address fheAddr = address(launcher.fhe());
        address vaultAddr = address(launcher.vault());
        // Raw implementations cannot be initialized directly
        vm.expectRevert(UUPSBase.AlreadyInitialized.selector);
        launcherImpl.initialize(
            FogLauncher.InitParams({
                owner: address(this),
                relayer: relayer,
                guardian: guardian,
                flapPortal: address(mockPortal),
                scamWordChecker: address(mockScam),
                fheProxy: fheAddr,
                vaultProxy: vaultAddr,
                announcer: address(announcer),
                name: "FogLaunch",
                symbol: "FOG",
                metadataCid: "cid",
                buyTaxBps: 200,
                sellTaxBps: 200,
                biddingDuration: 1 hours,
                launchGraceDuration: 1 hours
            })
        );

        // Deposit state before upgrade
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        launcher.depositCover{value: 0.1 ether}();
        assertEq(launcher.version(), "1.2.2");
        assertEq(launcher.vault().version(), "1.2.2");
        assertEq(launcher.fhe().version(), "1.2.1");

        FogLauncherV2 newLauncherImpl = new FogLauncherV2();
        FogVaultV2 newVaultImpl = new FogVaultV2();
        FogFHEEngineV2 newFheImpl = new FogFHEEngineV2();

        // Unauthorized attacker cannot upgrade any of the 3 proxies
        FogVault v = launcher.vault();
        FogFHEEngine f = launcher.fhe();
        vm.startPrank(attacker);
        vm.expectRevert(FogLauncher.Unauthorized.selector);
        launcher.upgradeToAndCall(address(newLauncherImpl), "");
        vm.expectRevert(FogVault.Unauthorized.selector);
        v.upgradeToAndCall(address(newVaultImpl), "");
        vm.expectRevert(FogFHEEngine.Unauthorized.selector);
        f.upgradeToAndCall(address(newFheImpl), "");
        vm.stopPrank();

        // Owner upgrades all 3 UUPS proxies seamlessly while preserving state
        launcher.upgradeToAndCall(address(newLauncherImpl), "");
        v.upgradeToAndCall(address(newVaultImpl), "");
        f.upgradeToAndCall(address(newFheImpl), "");

        assertEq(launcher.version(), "2.0.0");
        assertEq(v.version(), "2.0.0");
        assertEq(f.version(), "2.0.0");
        assertEq(launcher.totalDeposits(), 0.1 ether);
        assertTrue(launcher.hasDeposit(alice));
        assertEq(launcher.tokenSymbol(), "FOG");
    }

    function test_constructorRejectsMainnetChain56() public {
        address fheAddr = address(launcher.fhe());
        address vaultAddr = address(launcher.vault());
        vm.chainId(56);
        bytes memory initData = abi.encodeCall(
            FogLauncher.initialize,
            (
                FogLauncher.InitParams({
                    owner: address(this),
                    relayer: relayer,
                    guardian: guardian,
                    flapPortal: address(mockPortal),
                    scamWordChecker: address(mockScam),
                    fheProxy: fheAddr,
                    vaultProxy: vaultAddr,
                    announcer: address(announcer),
                    name: "FogLaunch",
                    symbol: "FOG",
                    metadataCid: "cid",
                    buyTaxBps: 200,
                    sellTaxBps: 200,
                    biddingDuration: 1 hours,
                    launchGraceDuration: 1 hours
                })
            )
        );
        vm.expectRevert(FogLauncher.WrongChain.selector);
        new ERC1967Proxy(address(launcherImpl), initData);
    }

    function test_testnetLauncherCannotUseUnverifiedFlapPortal() public {
        vm.chainId(97);
        bytes memory initData = abi.encodeCall(
            FogLauncher.initialize,
            (
                FogLauncher.InitParams({
                    owner: address(this),
                    relayer: relayer,
                    guardian: guardian,
                    flapPortal: address(mockPortal),
                    scamWordChecker: address(mockScam),
                    fheProxy: address(launcher.fhe()),
                    vaultProxy: address(launcher.vault()),
                    announcer: address(announcer),
                    name: "FogLaunch",
                    symbol: "FOG",
                    metadataCid: "cid",
                    buyTaxBps: 100,
                    sellTaxBps: 300,
                    biddingDuration: 1 hours,
                    launchGraceDuration: 1 hours
                })
            )
        );

        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        new ERC1967Proxy(address(launcherImpl), initData);
    }

    function test_constructorValidatesTaxLowerAndUpperBounds() public {
        address fheAddr = address(launcher.fhe());
        address vaultAddr = address(launcher.vault());
        bytes memory lowTaxInit = abi.encodeCall(
            FogLauncher.initialize,
            (
                FogLauncher.InitParams({
                    owner: address(this),
                    relayer: relayer,
                    guardian: guardian,
                    flapPortal: address(mockPortal),
                    scamWordChecker: address(mockScam),
                    fheProxy: fheAddr,
                    vaultProxy: vaultAddr,
                    announcer: address(announcer),
                    name: "FogLaunch",
                    symbol: "FOG",
                    metadataCid: "cid",
                    buyTaxBps: 50,
                    sellTaxBps: 50,
                    biddingDuration: 1 hours,
                    launchGraceDuration: 1 hours
                })
            )
        );
        vm.expectRevert(FogLauncher.InvalidTax.selector);
        new ERC1967Proxy(address(launcherImpl), lowTaxInit);

        bytes memory highTaxInit = abi.encodeCall(
            FogLauncher.initialize,
            (
                FogLauncher.InitParams({
                    owner: address(this),
                    relayer: relayer,
                    guardian: guardian,
                    flapPortal: address(mockPortal),
                    scamWordChecker: address(mockScam),
                    fheProxy: fheAddr,
                    vaultProxy: vaultAddr,
                    announcer: address(announcer),
                    name: "FogLaunch",
                    symbol: "FOG",
                    metadataCid: "cid",
                    buyTaxBps: 200,
                    sellTaxBps: 1500,
                    biddingDuration: 1 hours,
                    launchGraceDuration: 1 hours
                })
            )
        );
        vm.expectRevert(FogLauncher.InvalidTax.selector);
        new ERC1967Proxy(address(launcherImpl), highTaxInit);
    }

    function test_constructorRejectsScamWordNameOrSymbol() public {
        address fheAddr = address(launcher.fhe());
        address vaultAddr = address(launcher.vault());
        bytes memory scamInit = abi.encodeCall(
            FogLauncher.initialize,
            (
                FogLauncher.InitParams({
                    owner: address(this),
                    relayer: relayer,
                    guardian: guardian,
                    flapPortal: address(mockPortal),
                    scamWordChecker: address(mockScam),
                    fheProxy: fheAddr,
                    vaultProxy: vaultAddr,
                    announcer: address(announcer),
                    name: "FogLaunch",
                    symbol: "USDT",
                    metadataCid: "cid",
                    buyTaxBps: 200,
                    sellTaxBps: 200,
                    biddingDuration: 1 hours,
                    launchGraceDuration: 1 hours
                })
            )
        );
        vm.expectRevert(FogLauncher.BlacklistedNameOrSymbol.selector);
        new ERC1967Proxy(address(launcherImpl), scamInit);
    }

    function test_unauthorizedAttackerCannotGriefOrCloseOrDrain() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        launcher.depositCover{value: 0.1 ether}();

        FogVault v = launcher.vault();
        vm.startPrank(attacker);
        vm.expectRevert(FogLauncher.Unauthorized.selector);
        launcher.startRefunds();

        vm.expectRevert(FogLauncher.Unauthorized.selector);
        launcher.closeBidding();

        vm.expectRevert(FogVault.Unauthorized.selector);
        v.claimTaxDirect(keccak256("steal"), payable(attacker), 0.1 ether, "", "");
        vm.stopPrank();
    }

    function testFuzz_taxClaimPreservesBudgetAndRevenue(uint96 fundingSeed, uint96 payoutSeed) public {
        FogVault vault = launcher.vault();
        uint256 budget = vault.claimBudget();
        uint256 funding = bound(fundingSeed, 1, 2 * budget);
        uint256 payout = bound(payoutSeed, 1, funding < budget ? funding : budget);
        vm.deal(address(vault), funding);
        bytes32 claimId = keccak256(abi.encode(funding, payout));
        uint256 deadline = block.timestamp + 1 hours;
        bytes32 structHash = keccak256(
            abi.encode(
                vault.TAX_CLAIM_TYPEHASH(), claimId, stealthAlice, payout, deadline, keccak256(""), keccak256("")
            )
        );
        bytes memory signature = _signVoucher(vault, structHash);
        uint256 beforeBalance = stealthAlice.balance;

        vault.claimTaxWithVoucher(claimId, payable(stealthAlice), payout, deadline, signature, "", "");
        vault.syncRevenue();
        assertEq(stealthAlice.balance - beforeBalance, payout);
        assertTrue(vault.claimUsed(claimId));
        assertEq(vault.claimed(), payout);
        assertLe(vault.claimed(), vault.claimBudget());
        assertEq(vault.accountedQuote(), address(vault).balance);
        assertEq(vault.totalRevenueReceived(), funding);
        assertEq(vault.claimed() + vault.accountedQuote(), funding);
    }

    function testFuzz_refundsConserveCover(uint8 countSeed, uint8 firstSeed) public {
        uint256 count = bound(countSeed, 1, 16);
        uint256 first = bound(firstSeed, 0, count - 1);
        uint256 cover = launcher.STANDARD_DEPOSIT();
        for (uint256 i; i < count; ++i) {
            address participant = address(uint160(0x10000 + i));
            vm.deal(participant, cover);
            vm.prank(participant);
            launcher.depositCover{value: cover}();
        }
        vm.warp(launcher.launchDeadline() + 1);
        launcher.enableTimeoutRefunds();
        for (uint256 i; i < count; ++i) {
            address participant = address(uint160(0x10000 + (first + i) % count));
            vm.prank(participant);
            launcher.refund();
            assertEq(participant.balance, cover);
            assertEq(launcher.totalDeposits(), (count - i - 1) * cover);
            assertEq(address(launcher).balance, launcher.totalDeposits());
        }
    }

    function test_permissionlessTimeoutRefundGuaranteesFullRecovery() public {
        vm.deal(alice, 1 ether);
        vm.deal(bob, 1 ether);
        vm.prank(alice);
        launcher.depositCover{value: 0.1 ether}();
        vm.prank(bob);
        launcher.depositCover{value: 0.1 ether}();

        vm.prank(alice);
        vm.expectRevert(FogLauncher.DeadlineNotReached.selector);
        launcher.enableTimeoutRefunds();

        vm.warp(launcher.launchDeadline() + 1);
        vm.prank(alice);
        launcher.enableTimeoutRefunds();

        uint256 aliceBefore = alice.balance;
        vm.prank(alice);
        launcher.refund();
        assertEq(alice.balance, aliceBefore + 0.1 ether);

        vm.prank(alice);
        vm.expectRevert(FogLauncher.NotDeposited.selector);
        launcher.refund();

        uint256 bobBefore = bob.balance;
        vm.prank(bob);
        launcher.refund();
        assertEq(bob.balance, bobBefore + 0.1 ether);
        assertEq(launcher.totalDeposits(), 0);
    }

    function test_outOfRangeBidCannotRigFactionScores() public {
        vm.deal(alice, 1 ether);
        vm.deal(attacker, 1 ether);

        FogFHEEngine fhe = launcher.fhe();
        (externalEuint64 badBid, externalEuint64 badFaction, bytes memory badProof) =
            _encryptBid(attacker, address(fhe), 999_999, 0);
        vm.prank(attacker);
        vm.expectRevert(FogFHEEngine.DepositRequired.selector);
        fhe.submitBid(badBid, badFaction, badProof);

        vm.startPrank(attacker);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(badBid, badFaction, badProof);
        vm.stopPrank();

        (externalEuint64 validBid, externalEuint64 validFaction, bytes memory validProof) =
            _encryptBid(alice, address(fhe), 35, 1);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(validBid, validFaction, validProof);
        vm.stopPrank();

        assertEq(decrypt(fhe.encryptedTotalBid()), 35);
        assertEq(decrypt(fhe.encryptedRedScore()), 0);
        assertEq(decrypt(fhe.encryptedBlueScore()), 35);
    }

    function test_selectiveDisclosureAuditorAccess() public {
        vm.deal(alice, 1 ether);
        FogFHEEngine fhe = launcher.fhe();
        (externalEuint64 bidExt, externalEuint64 sideExt, bytes memory proof) = _encryptBid(alice, address(fhe), 60, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(bidExt, sideExt, proof);
        vm.stopPrank();

        vm.prank(attacker);
        vm.expectRevert(FogFHEEngine.CallerNotParticipant.selector);
        fhe.grantAuditorAccess(auditor);

        vm.prank(alice);
        vm.expectEmit(true, true, false, false);
        emit FogFHEEngine.AuditorAccessGranted(alice, auditor);
        fhe.grantAuditorAccess(auditor);
    }

    function test_endToEndEncryptedBidSettlementFlapLaunchAndStealthClaims() public {
        vm.deal(alice, 1 ether);
        vm.deal(bob, 1 ether);
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();

        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 80, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();

        (externalEuint64 bBid, externalEuint64 bSide, bytes memory bProof) = _encryptBid(bob, address(fhe), 30, 1);
        vm.startPrank(bob);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(bBid, bSide, bProof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory decryptionProof) = publicDecrypt(handles);
        uint64 totalBid = uint64(clearVals[0]);
        uint64 redScore = uint64(clearVals[1]);
        uint64 blueScore = uint64(clearVals[2]);
        assertEq(totalBid, 110);
        assertEq(redScore, 80);
        assertEq(blueScore, 30);

        vm.expectRevert(FogFHEEngine.InvalidPublicDecryption.selector);
        launcher.finalizeSettlement(110, 90, 30, decryptionProof);

        vm.expectRevert();
        launcher.finalizeSettlement(110, 30, 80, decryptionProof);

        launcher.finalizeSettlement(totalBid, redScore, blueScore, decryptionProof);
        assertEq(uint8(launcher.phase()), uint8(FogLauncher.Phase.Settled));
        assertEq(fhe.disclosedWinningFaction(), 0);
        assertEq(fhe.disclosedFairRate(), 55);

        IFlapPortal.FeeConfig[] memory fees = new IFlapPortal.FeeConfig[](2);
        fees[0] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.DEFLATION, bps: 6000, configData: ""
        });
        fees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(address(vault))
        });
        address[] memory emptyExempt = new address[](0);
        IFlapPortal.CreateTaxTokenParams memory params = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: "bafkreihivblxqmo7uwg7bdqqryhqeqgqwrfvom56r52lsc4wpwyvsjcnyu",
            totalSupply: 1_000_000_000 ether,
            salt: bytes32(uint256(7777)),
            quoteToken: address(0),
            dexId: 0,
            poolQuote: 0.11 ether,
            poolToken: 800_000_000 ether,
            buyTaxRate: 100,
            sellTaxRate: 300,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: fees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: emptyExempt,
            creatorBuyQuote: 0,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory dist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory cBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});

        vm.expectRevert(FogLauncher.InvalidVanitySalt.selector);
        launcher.launchOnFlap(params, dist, cBuy);
        params.salt = VANITY_7777_SALT;
        assertEq(launcher.predictedFlapTokenAddress(params.salt), address(0x9A755681ec5CCCfF0C75BE7f9699892988AE7777));
        assertEq(
            launcher.predictedFlapTokenAddress(ROUND_3_VANITY_SALT),
            address(0x6c8039B88B8CA474F21d004b7Cd5520E03C17777)
        );

        (address token, address pool) = launcher.launchOnFlap(params, dist, cBuy);
        assertTrue(token != address(0));
        assertTrue(pool != address(0));
        assertEq(mockPortal.lastQuoteValue(), 0.11 ether);
        assertLe(mockPortal.lastCallGas(), launcher.MAX_GAS_CAP());
        assertEq(vault.reserveBalance(), 200_000_000 ether);
        assertTrue(vault.reserveDocked());

        bytes32 reserveClaimId = keccak256("alice-reserve-1");
        uint256 deadline = block.timestamp + 10 minutes;
        bytes32 reserveHash = keccak256(
            abi.encode(
                vault.RESERVE_CLAIM_TYPEHASH(),
                reserveClaimId,
                stealthAlice,
                100_000 ether,
                deadline,
                keccak256(hex"02abcd"),
                keccak256(hex"01")
            )
        );
        bytes memory reserveSig = _signVoucher(vault, reserveHash);

        vm.expectEmit(true, true, true, true, address(launcher.announcer()));
        emit ERC5564Announcer.Announcement(1, stealthAlice, address(vault), hex"02abcd", hex"01");
        vault.claimReserveWithVoucher(
            reserveClaimId, stealthAlice, 100_000 ether, deadline, reserveSig, hex"02abcd", hex"01"
        );
        assertEq(MockERC20(token).balanceOf(stealthAlice), 100_000 ether);

        vm.deal(address(this), 1 ether);
        (bool ok,) = address(vault).call{value: 0.5 ether}("");
        assertTrue(ok);

        bytes32 taxClaimId = keccak256("alice-tax-epoch-1");
        bytes32 taxHash = keccak256(
            abi.encode(
                vault.TAX_CLAIM_TYPEHASH(),
                taxClaimId,
                stealthAlice,
                0.25 ether,
                deadline,
                keccak256(hex"03ef01"),
                keccak256(hex"02")
            )
        );
        bytes memory taxSig = _signVoucher(vault, taxHash);

        uint256 stealthBefore = stealthAlice.balance;
        vault.claimTaxWithVoucher(
            taxClaimId, payable(stealthAlice), 0.25 ether, deadline, taxSig, hex"03ef01", hex"02"
        );
        assertEq(stealthAlice.balance, stealthBefore + 0.25 ether);
        assertEq(vault.claimed(), 0.25 ether);

        FogLauncher.CampaignState memory state = launcher.getCampaignState();
        assertEq(uint8(state.phase), uint8(FogLauncher.Phase.Launched));
        assertEq(state.launchedToken, token);
        assertEq(state.vaultBalance, 0.25 ether);
    }

    function test_vaultReceiveSucceedsWith2300GasTransfer() public {
        FogVault vault = launcher.vault();
        vm.deal(address(this), 1 ether);
        // .transfer() forwards exactly 2300 gas — would revert if receive() performs SSTORE
        payable(address(vault)).transfer(0.05 ether);
        assertEq(address(vault).balance, 0.05 ether);
        uint256 delta = vault.syncRevenue();
        assertEq(delta, 0.05 ether);
        assertEq(vault.totalRevenueReceived(), 0.05 ether);
    }

    function test_fheBlocksLateBidAfterDeadlineOrRefundMode() public {
        FogFHEEngine fhe = launcher.fhe();
        vm.deal(alice, 1 ether);
        vm.deal(bob, 1 ether);

        vm.prank(alice);
        launcher.depositCover{value: 0.1 ether}();
        vm.prank(bob);
        launcher.depositCover{value: 0.1 ether}();

        // Advance past biddingDeadline -> canSubmitBid becomes false
        vm.warp(launcher.biddingDeadline() + 1);
        assertFalse(launcher.canSubmitBid(alice));
        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 50, 0);
        vm.prank(alice);
        vm.expectRevert(FogFHEEngine.DepositRequired.selector);
        fhe.submitBid(aBid, aSide, aProof);

        // Even within deadline, Refunding phase blocks bids
        FogLauncher l2 = _deploySuite("FogLaunch", "FOG", 200, 200);
        FogFHEEngine f2 = l2.fhe();
        vm.prank(bob);
        l2.depositCover{value: 0.1 ether}();
        l2.startRefunds();
        assertFalse(l2.canSubmitBid(bob));
        (externalEuint64 bBid, externalEuint64 bSide, bytes memory bProof) = _encryptBid(bob, address(f2), 40, 1);
        vm.prank(bob);
        vm.expectRevert(FogFHEEngine.DepositRequired.selector);
        f2.submitBid(bBid, bSide, bProof);
    }

    function test_launchOnFlapRejectsTamperedParamsOrDivertedStrategy() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        vm.deal(alice, 1 ether);
        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 60, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory proof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);

        IFlapPortal.FeeConfig[] memory fees = new IFlapPortal.FeeConfig[](0);
        address[] memory emptyExempt = new address[](0);
        IFlapPortal.CreateTaxTokenParams memory badMeta = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: "tampered-cid",
            totalSupply: 1_000_000_000 ether,
            salt: VANITY_7777_SALT,
            quoteToken: address(0),
            dexId: 0,
            poolQuote: 0.06 ether,
            poolToken: 800_000_000 ether,
            buyTaxRate: 200,
            sellTaxRate: 200,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: fees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: emptyExempt,
            creatorBuyQuote: 0,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory okDist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory cBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});

        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(badMeta, okDist, cBuy);

        // Correct meta, but diverted strategy -> must revert
        badMeta.meta = launcher.metadataCid();
        IFlapPortal.Distribution memory badDist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: attacker,
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(badMeta, badDist, cBuy);
    }

    function _launchThreeDepositorCampaign(uint256 poolQuote) internal returns (FogVault vault) {
        FogFHEEngine fhe = launcher.fhe();
        vault = launcher.vault();
        vm.deal(alice, 1 ether);
        vm.deal(bob, 1 ether);
        vm.deal(attacker, 1 ether);
        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 60, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();
        vm.prank(bob);
        launcher.depositCover{value: 0.1 ether}();
        vm.prank(attacker);
        launcher.depositCover{value: 0.1 ether}();

        // Must revert before Launched
        vm.expectRevert(FogLauncher.NotSettled.selector);
        launcher.sweepPostLaunchUnusedCover(payable(alice), 0.04 ether);

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory proof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);

        vm.expectRevert(FogLauncher.NotSettled.selector);
        launcher.sweepPostLaunchUnusedCover(payable(stealthAlice), 1);

        IFlapPortal.FeeConfig[] memory fees = new IFlapPortal.FeeConfig[](2);
        fees[0] = IFlapPortal.FeeConfig({feeType: IFlapPortal.FeeSlotType.DEFLATION, bps: 6000, configData: ""});
        fees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(address(vault))
        });
        address[] memory emptyExempt = new address[](0);
        IFlapPortal.CreateTaxTokenParams memory params = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: launcher.metadataCid(),
            totalSupply: 1_000_000_000 ether,
            salt: VANITY_7777_SALT,
            quoteToken: address(0),
            dexId: 0,
            poolQuote: poolQuote,
            poolToken: 800_000_000 ether,
            buyTaxRate: 100,
            sellTaxRate: 300,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: fees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: emptyExempt,
            creatorBuyQuote: 0,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory dist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory cBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});
        launcher.launchOnFlap(params, dist, cBuy);
    }

    function test_unusedCoverReturnsEquallyAndOnlyRoundingDustCanBeSwept() public {
        _launchThreeDepositorCampaign(0.2 ether);

        // Each depositor gets an equal share. The operator cannot sweep it before claims.
        vm.expectRevert(FogLauncher.ExcessCoverUnavailable.selector);
        launcher.sweepPostLaunchUnusedCover(payable(stealthAlice), 0.04 ether);

        uint256 perParticipant = uint256(0.1 ether) / 3;
        uint256 aliceBefore = alice.balance;
        vm.prank(alice);
        launcher.claimPostLaunchUnusedCover();
        assertEq(alice.balance, aliceBefore + perParticipant);

        vm.expectRevert(FogLauncher.ExcessCoverUnavailable.selector);
        launcher.sweepPostLaunchUnusedCover(payable(stealthAlice), 1);

        uint256 bobBefore = bob.balance;
        vm.prank(bob);
        launcher.claimPostLaunchUnusedCover();
        assertEq(bob.balance, bobBefore + perParticipant);

        uint256 attackerBefore = attacker.balance;
        vm.prank(attacker);
        launcher.claimPostLaunchUnusedCover();
        assertEq(attacker.balance, attackerBefore + perParticipant);
        assertEq(launcher.totalUnusedCoverClaimed(), perParticipant * 3);
        assertEq(address(launcher).balance, 1);

        uint256 dustBefore = stealthAlice.balance;
        launcher.sweepPostLaunchUnusedCover(payable(stealthAlice), 1);
        assertEq(stealthAlice.balance, dustBefore + 1);
        assertEq(address(launcher).balance, 0);

        vm.prank(alice);
        vm.expectRevert(FogLauncher.NotDeposited.selector);
        launcher.claimPostLaunchUnusedCover();
    }

    function testUnusedCoverSmallerThanParticipantCountWaitsForAllClaims() public {
        _launchThreeDepositorCampaign(0.3 ether - 2);
        uint256 aliceBefore = alice.balance;
        uint256 bobBefore = bob.balance;
        uint256 attackerBefore = attacker.balance;

        vm.expectRevert(FogLauncher.ExcessCoverUnavailable.selector);
        launcher.sweepPostLaunchUnusedCover(payable(stealthAlice), 2);

        vm.prank(alice);
        launcher.claimPostLaunchUnusedCover();
        vm.prank(bob);
        launcher.claimPostLaunchUnusedCover();
        vm.prank(attacker);
        launcher.claimPostLaunchUnusedCover();

        assertEq(alice.balance, aliceBefore);
        assertEq(bob.balance, bobBefore);
        assertEq(attacker.balance, attackerBefore);
        assertEq(launcher.unusedCoverClaimCount(), 3);
        assertEq(launcher.totalUnusedCoverClaimed(), 0);
        assertEq(address(launcher).balance, 2);

        launcher.sweepPostLaunchUnusedCover(payable(stealthAlice), 2);
        assertEq(address(launcher).balance, 0);
    }

    function test_reentrancyGuardBlocksMaliciousRefundAndTaxClaimReceivers() public {
        // 1. Reentrant refund attempt fails
        ReentrantRefundAttacker badRefund = new ReentrantRefundAttacker(launcher);
        vm.deal(address(badRefund), 1 ether);
        badRefund.deposit{value: 0.1 ether}();
        launcher.startRefunds();
        vm.expectRevert(FogLauncher.RefundFailed.selector);
        badRefund.attackRefund();

        // 2. Reentrant tax claim attempt fails inside nested call
        FogVault vault = launcher.vault();
        vm.deal(address(vault), 0.2 ether);
        ReentrantVaultAttacker badVault = new ReentrantVaultAttacker(vault, keccak256("reenter-2"));
        // Even if guardian/owner calls claimTaxDirect to a malicious contract, reentrancy is blocked
        vault.claimTaxDirect(keccak256("reenter-1"), payable(address(badVault)), 0.05 ether, "", "");
        assertTrue(badVault.reentered());
        assertFalse(badVault.reenterSucceeded());
        assertEq(vault.claimed(), 0.05 ether);
    }

    function test_launchOnFlapRejectsNonNativeQuoteToken() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        vm.deal(alice, 1 ether);
        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 60, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory proof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);

        IFlapPortal.FeeConfig[] memory fees = new IFlapPortal.FeeConfig[](0);
        address[] memory emptyExempt = new address[](0);
        IFlapPortal.CreateTaxTokenParams memory badQuote = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: launcher.metadataCid(),
            totalSupply: 1_000_000_000 ether,
            salt: bytes32(uint256(7777)),
            quoteToken: address(0x1234),
            dexId: 0,
            poolQuote: 0.06 ether,
            poolToken: 800_000_000 ether,
            buyTaxRate: 200,
            sellTaxRate: 200,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: fees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: emptyExempt,
            creatorBuyQuote: 0,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory dist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory cBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(badQuote, dist, cBuy);
    }

    function test_vaultRejectsSelfRecipientClaimInflation() public {
        FogVault vault = launcher.vault();
        vm.deal(address(vault), 0.1 ether);
        vm.expectRevert(FogVault.ZeroAddress.selector);
        vault.claimTaxDirect(keccak256("self-claim"), payable(address(vault)), 0.05 ether, "", "");
    }

    function test_vaultRejectsLegacyVZeroSignatureEncoding() public {
        FogVault vault = launcher.vault();
        bytes32 claimId = keccak256("strict-v");
        uint256 deadline = block.timestamp + 10 minutes;
        bytes32 structHash = keccak256(
            abi.encode(
                vault.TAX_CLAIM_TYPEHASH(), claimId, stealthAlice, 0.01 ether, deadline, keccak256(""), keccak256("")
            )
        );
        bytes memory signature = _signVoucher(vault, structHash);
        signature[64] = bytes1(uint8(signature[64]) - 27);

        vm.deal(address(vault), 0.02 ether);
        uint256 recipientBefore = stealthAlice.balance;
        vm.expectRevert(FogVault.InvalidSignature.selector);
        vault.claimTaxWithVoucher(
            claimId, payable(stealthAlice), 0.01 ether, deadline, signature, "", ""
        );
        assertEq(stealthAlice.balance, recipientBefore);
    }

    function test_vaultDomainRejectsCrossChainVoucherReplay() public {
        FogVault vault = launcher.vault();
        bytes32 claimId = keccak256("cross-chain-replay");
        uint256 deadline = block.timestamp + 10 minutes;
        bytes32 structHash = keccak256(
            abi.encode(
                vault.TAX_CLAIM_TYPEHASH(), claimId, stealthAlice, 0.01 ether, deadline, keccak256(""), keccak256("")
            )
        );
        bytes memory signature = _signVoucher(vault, structHash);

        vm.deal(address(vault), 0.02 ether);
        uint256 recipientBefore = stealthAlice.balance;
        vm.chainId(56);
        vm.expectRevert(FogVault.InvalidSignature.selector);
        vault.claimTaxWithVoucher(
            claimId, payable(stealthAlice), 0.01 ether, deadline, signature, "", ""
        );
        assertEq(stealthAlice.balance, recipientBefore);
    }

    function test_depositCoverBlockedImmediatelyAfterCloseBidding() public {
        vm.deal(alice, 1 ether);
        vm.deal(bob, 1 ether);
        vm.prank(alice);
        launcher.depositCover{value: 0.1 ether}();

        _closeBiddingAfterDeadline();
        // Phase is still Bidding before finalizeSettlement, but fhe.biddingOpen is now false -> deposit MUST revert!
        vm.prank(bob);
        vm.expectRevert(FogLauncher.WindowClosed.selector);
        launcher.depositCover{value: 0.1 ether}();
    }

    function test_launchOnFlapRejectsZeroPoolQuote() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        vm.deal(alice, 1 ether);
        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 60, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory proof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);

        IFlapPortal.FeeConfig[] memory fees = new IFlapPortal.FeeConfig[](0);
        address[] memory emptyExempt = new address[](0);
        IFlapPortal.CreateTaxTokenParams memory zeroPool = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: launcher.metadataCid(),
            totalSupply: 1_000_000_000 ether,
            salt: bytes32(uint256(7777)),
            quoteToken: address(0),
            dexId: 0,
            poolQuote: 0,
            poolToken: 800_000_000 ether,
            buyTaxRate: 200,
            sellTaxRate: 200,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: fees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: emptyExempt,
            creatorBuyQuote: 0.05 ether,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory dist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory cBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});
        vm.expectRevert(FogLauncher.InsufficientPoolQuote.selector);
        launcher.launchOnFlap(zeroPool, dist, cBuy);

        zeroPool.poolQuote = 0.11 ether;
        zeroPool.creatorBuyQuote = 0;
        vm.expectRevert(FogLauncher.InsufficientPoolQuote.selector);
        launcher.launchOnFlap(zeroPool, dist, cBuy);
    }

    function test_launchOnFlapRequiresExplicitVaultReserveAndExactSupplySplit() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        vm.deal(alice, 1 ether);
        (externalEuint64 bid, externalEuint64 side, bytes memory proof) = _encryptBid(alice, address(fhe), 60, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(bid, side, proof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory decryptProof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), decryptProof);

        IFlapPortal.FeeConfig[] memory fees = new IFlapPortal.FeeConfig[](2);
        fees[0] = IFlapPortal.FeeConfig({feeType: IFlapPortal.FeeSlotType.DEFLATION, bps: 6000, configData: ""});
        fees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(address(vault))
        });
        IFlapPortal.CreateTaxTokenParams memory params = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: launcher.metadataCid(),
            totalSupply: 1_000_000_000 ether,
            salt: VANITY_7777_SALT,
            quoteToken: address(0),
            dexId: 0,
            poolQuote: 0.06 ether,
            poolToken: 800_000_000 ether,
            buyTaxRate: 100,
            sellTaxRate: 300,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: fees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: new address[](0),
            creatorBuyQuote: 0,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory none = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.NONE, strategy: address(0), amount: 0, configData: ""
        });
        IFlapPortal.CreatorBuyParams memory creatorBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});

        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, none, creatorBuy);

        IFlapPortal.Distribution memory wrongSplit = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(300_000_000 ether),
            configData: ""
        });
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, wrongSplit, creatorBuy);

        IFlapPortal.Distribution memory validReserve = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        params.poolToken = 800_000_000 ether;
        params.creatorBuyQuote = 0.01 ether;
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, validReserve, creatorBuy);

        params.creatorBuyQuote = 0;
        creatorBuy.permitData = hex"1234";
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, validReserve, creatorBuy);

        creatorBuy.permitData = "";
        params.taxDuration = 30 days;
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, validReserve, creatorBuy);

        params.taxDuration = 365 days;
        params.antiFarmerDuration = 1 days;
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, validReserve, creatorBuy);

        params.antiFarmerDuration = 0;
        params.poolToken -= 1;
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, validReserve, creatorBuy);

        params.poolToken = 800_000_000 ether;
        validReserve.amount -= 1;
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, validReserve, creatorBuy);
    }

    function test_zeroVoteSettlementIsRejected() public {
        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(launcher.fhe().encryptedTotalBid());
        handles[1] = euint64.unwrap(launcher.fhe().encryptedRedScore());
        handles[2] = euint64.unwrap(launcher.fhe().encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory decryptProof) = publicDecrypt(handles);
        vm.expectRevert(FogFHEEngine.NoVotes.selector);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), decryptProof);
    }

    function test_closeBiddingCannotRevealBeforeDeadline() public {
        vm.expectRevert(FogLauncher.DeadlineNotReached.selector);
        launcher.closeBidding();

        vm.warp(launcher.biddingDeadline() + 1);
        launcher.closeBidding();
        assertFalse(launcher.fhe().biddingOpen());
    }

    function test_launchOnFlapRejectsUncommittedCreatorBuyQuote() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        vm.deal(alice, 1 ether);
        (externalEuint64 bid, externalEuint64 side, bytes memory proof) = _encryptBid(alice, address(fhe), 60, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(bid, side, proof);
        vm.stopPrank();
        _closeBiddingAfterDeadline();

        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory decryptProof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), decryptProof);

        IFlapPortal.FeeConfig[] memory fees = new IFlapPortal.FeeConfig[](2);
        fees[0] = IFlapPortal.FeeConfig({feeType: IFlapPortal.FeeSlotType.DEFLATION, bps: 6000, configData: ""});
        fees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(address(vault))
        });
        IFlapPortal.CreateTaxTokenParams memory params = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: launcher.metadataCid(),
            totalSupply: 1_000_000_000 ether,
            salt: bytes32(uint256(7777)),
            quoteToken: address(0),
            dexId: 0,
            poolQuote: 0.06 ether,
            poolToken: 800_000_000 ether,
            buyTaxRate: 100,
            sellTaxRate: 300,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: fees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: new address[](0),
            creatorBuyQuote: 0.01 ether,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory reserve = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory creatorBuy = IFlapPortal.CreatorBuyParams({
            minOutputAmount: 0, permitData: ""
        });

        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(params, reserve, creatorBuy);
    }

    function test_equalFactionScoresAwardRed() public {
        FogFHEEngine fhe = launcher.fhe();
        vm.deal(alice, 1 ether);
        vm.deal(bob, 1 ether);
        (externalEuint64 aliceBid, externalEuint64 aliceSide, bytes memory aliceProof) =
            _encryptBid(alice, address(fhe), 50, 0);
        (externalEuint64 bobBid, externalEuint64 bobSide, bytes memory bobProof) =
            _encryptBid(bob, address(fhe), 50, 1);

        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aliceBid, aliceSide, aliceProof);
        vm.stopPrank();
        vm.startPrank(bob);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(bobBid, bobSide, bobProof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory decryptProof) = publicDecrypt(handles);
        assertEq(clearVals[0], 100);
        assertEq(clearVals[1], 50);
        assertEq(clearVals[2], 50);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), decryptProof);

        assertEq(fhe.disclosedWinningFaction(), fhe.RED());
        assertEq(launcher.activeWinningPreset().faction, fhe.RED());
    }

    function test_vaultSafelyRescuesNonStandardVoidReturnErc20() public {
        FogVault vault = launcher.vault();
        MockVoidERC20 legacyToken = new MockVoidERC20(address(vault), 1_000 ether);
        vault.emergencyRescue(address(legacyToken), payable(stealthAlice), 400 ether);
        assertEq(legacyToken.balanceOf(stealthAlice), 400 ether);
        assertEq(legacyToken.balanceOf(address(vault)), 600 ether);
    }

    function test_feeOnTransferReserveClaimIsRejected() public {
        uint256 reserveAmount = 100 ether;
        MockFeeOnTransferERC20 feeToken = new MockFeeOnTransferERC20(1_000 ether);
        FogVault vault = FogVault(
            payable(
                address(
                    new ERC1967Proxy(
                        address(vaultImpl),
                        abi.encodeCall(
                            FogVault.initialize,
                            (
                                address(launcher),
                                address(this),
                                relayer,
                                address(feeToken),
                                guardian,
                                address(0),
                                address(announcer),
                                2 ether
                            )
                        )
                    )
                )
            )
        );
        feeToken.initializeVaultReserve(vault, reserveAmount);

        bytes32 claimId = keccak256("fee-on-transfer-reserve");
        uint256 deadline = block.timestamp + 10 minutes;
        bytes32 structHash = keccak256(
            abi.encode(
                vault.RESERVE_CLAIM_TYPEHASH(),
                claimId,
                stealthAlice,
                reserveAmount,
                deadline,
                keccak256(""),
                keccak256("")
            )
        );
        bytes memory signature = _signVoucher(vault, structHash);

        uint256 recipientBefore = feeToken.balanceOf(stealthAlice);
        vm.expectRevert(FogVault.TransferFailed.selector);
        vault.claimReserveWithVoucher(claimId, stealthAlice, reserveAmount, deadline, signature, "", "");
        assertEq(feeToken.balanceOf(stealthAlice), recipientBefore);
        assertEq(vault.totalReserveClaimed(), 0);
    }

    function test_uupsUpgradeRejectsAccidentalEthWithEmptyCalldata() public {
        FogFHEEngine fhe = launcher.fhe();
        FogFHEEngineV2 nextImpl = new FogFHEEngineV2();
        vm.deal(address(this), 1 ether);
        vm.expectRevert(UUPSBase.UpgradeCallFailed.selector);
        fhe.upgradeToAndCall{value: 0.1 ether}(address(nextImpl), "");
    }

    function test_uupsUpgradeRejectsMainnetChain56() public {
        FogLauncherV2 nextImpl = new FogLauncherV2();
        vm.chainId(56);
        vm.expectRevert(UUPSBase.UnsupportedChain.selector);
        launcher.upgradeToAndCall(address(nextImpl), "");
    }

    function test_blueFactionWinEnforcesLowTaxDeepLiquidityTokenomics() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        vm.deal(alice, 1 ether);
        vm.deal(bob, 1 ether);

        // Alice bids 25% RED, Bob bids 90% BLUE -> BLUE wins (90 > 25)
        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 25, 0);
        (externalEuint64 bBid, externalEuint64 bSide, bytes memory bProof) = _encryptBid(bob, address(fhe), 90, 1);

        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();

        vm.startPrank(bob);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(bBid, bSide, bProof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory proof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);

        assertEq(fhe.disclosedWinningFaction(), 1);
        FogLauncher.TokenomicsPreset memory win = launcher.activeWinningPreset();
        assertEq(win.faction, 1);
        assertEq(win.buyTaxBps, 100);
        assertEq(win.sellTaxBps, 100);
        assertEq(uint8(win.primarySlot), uint8(IFlapPortal.FeeSlotType.LP_BPS));

        IFlapPortal.FeeConfig[] memory redFees = new IFlapPortal.FeeConfig[](2);
        redFees[0] = IFlapPortal.FeeConfig({feeType: IFlapPortal.FeeSlotType.DEFLATION, bps: 6000, configData: ""});
        redFees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(address(vault))
        });
        address[] memory emptyExempt = new address[](0);
        IFlapPortal.CreateTaxTokenParams memory p = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: launcher.metadataCid(),
            totalSupply: 1_000_000_000 ether,
            salt: VANITY_7777_SALT,
            quoteToken: address(0),
            dexId: 0,
            poolQuote: 0.11 ether,
            poolToken: 800_000_000 ether,
            buyTaxRate: 100,
            sellTaxRate: 300, // RED sell tax must be rejected when BLUE won!
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: redFees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: emptyExempt,
            creatorBuyQuote: 0,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory dist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory cBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});

        // Attempting RED tokenomics after BLUE won must revert
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(p, dist, cBuy);

        // Switching to BLUE taxes but keeping RED DEFLATION slot must still revert
        p.sellTaxRate = 100;
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(p, dist, cBuy);

        // Exact BLUE preset (1% / 1%, 60% LP_BPS + 40% FogVault) succeeds
        IFlapPortal.FeeConfig[] memory blueFees = new IFlapPortal.FeeConfig[](2);
        blueFees[0] = IFlapPortal.FeeConfig({feeType: IFlapPortal.FeeSlotType.LP_BPS, bps: 6000, configData: ""});
        blueFees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(address(vault))
        });
        p.feeConfigs = blueFees;
        p.salt = VANITY_7777_SALT;
        (address token, address pool) = launcher.launchOnFlap(p, dist, cBuy);
        assertTrue(token != address(0) && pool != address(0));
        assertEq(launcher.buyTaxBps(), 100);
        assertEq(launcher.sellTaxBps(), 100);
    }

    function test_redFactionWinRejectsWrongPresetOrDivertedFeeVault() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        vm.deal(alice, 1 ether);
        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 80, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory proof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);

        IFlapPortal.FeeConfig[] memory badVaultFees = new IFlapPortal.FeeConfig[](2);
        badVaultFees[0] = IFlapPortal.FeeConfig({feeType: IFlapPortal.FeeSlotType.DEFLATION, bps: 6000, configData: ""});
        badVaultFees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(attacker)
        });
        address[] memory emptyExempt = new address[](0);
        IFlapPortal.CreateTaxTokenParams memory p = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: launcher.metadataCid(),
            totalSupply: 1_000_000_000 ether,
            salt: VANITY_7777_SALT,
            quoteToken: address(0),
            dexId: 0,
            poolQuote: 0.06 ether,
            poolToken: 800_000_000 ether,
            buyTaxRate: 100,
            sellTaxRate: 300,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: badVaultFees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: emptyExempt,
            creatorBuyQuote: 0,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory dist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory cBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});

        // Diverting the 40% MARKETING fee slot away from FogVault must revert
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(p, dist, cBuy);

        badVaultFees[1].feeType = IFlapPortal.FeeSlotType.DEFLATION;
        badVaultFees[1].configData = "";
        p.feeConfigs = badVaultFees;
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(p, dist, cBuy);

        // Wrong 50/50 split must revert
        badVaultFees[0].bps = 5000;
        badVaultFees[1].feeType = IFlapPortal.FeeSlotType.MARKETING;
        badVaultFees[1].bps = 5000;
        badVaultFees[1].configData = abi.encode(address(vault));
        p.feeConfigs = badVaultFees;
        vm.expectRevert(FogLauncher.InvalidLaunchParams.selector);
        launcher.launchOnFlap(p, dist, cBuy);
    }

    function test_launchAndFinalizeRevertAfterLaunchDeadline() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        vm.deal(alice, 1 ether);
        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 80, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory proof) = publicDecrypt(handles);

        // Warp past launchDeadline before finalizeSettlement
        uint256 snap = vm.snapshotState();
        vm.warp(launcher.launchDeadline() + 1);
        vm.expectRevert(FogLauncher.WindowClosed.selector);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);
        vm.revertToState(snap);

        // Finalize within grace window, then warp past launchDeadline before launchOnFlap
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);
        vm.warp(launcher.launchDeadline() + 1);

        IFlapPortal.FeeConfig[] memory redFees = new IFlapPortal.FeeConfig[](2);
        redFees[0] = IFlapPortal.FeeConfig({feeType: IFlapPortal.FeeSlotType.DEFLATION, bps: 6000, configData: ""});
        redFees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(address(vault))
        });
        address[] memory emptyExempt = new address[](0);
        IFlapPortal.CreateTaxTokenParams memory p = IFlapPortal.CreateTaxTokenParams({
            name: "FogLaunch",
            symbol: "FOG",
            meta: launcher.metadataCid(),
            totalSupply: 1_000_000_000 ether,
            salt: VANITY_7777_SALT,
            quoteToken: address(0),
            dexId: 0,
            poolQuote: 0.08 ether,
            poolToken: 800_000_000 ether,
            buyTaxRate: 100,
            sellTaxRate: 300,
            taxDuration: 365 days,
            antiFarmerDuration: 0,
            feeConfigs: redFees,
            antiSniperMode: 0,
            exemptWindow: 0,
            exemptAddrs: emptyExempt,
            creatorBuyQuote: 0,
            extensionID: bytes32(0),
            extensionData: "",
            commissionReceiver: address(0)
        });
        IFlapPortal.Distribution memory dist = IFlapPortal.Distribution({
            target: IFlapPortal.DistributionTarget.EXPLICIT,
            strategy: address(vault),
            amount: uint128(200_000_000 ether),
            configData: ""
        });
        IFlapPortal.CreatorBuyParams memory cBuy = IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""});

        vm.expectRevert(FogLauncher.WindowClosed.selector);
        launcher.launchOnFlap(p, dist, cBuy);
    }

    function test_sweepUnusedDustCannotExceedRoundingDustEvenWithUnsolicitedBalance() public {
        FogFHEEngine fhe = launcher.fhe();
        FogVault vault = launcher.vault();
        address charlie = address(0xC003);
        vm.deal(alice, 1 ether);
        vm.deal(bob, 1 ether);
        vm.deal(charlie, 1 ether);

        (externalEuint64 aBid, externalEuint64 aSide, bytes memory aProof) = _encryptBid(alice, address(fhe), 70, 0);
        vm.startPrank(alice);
        launcher.depositCover{value: 0.1 ether}();
        fhe.submitBid(aBid, aSide, aProof);
        vm.stopPrank();
        vm.prank(bob);
        launcher.depositCover{value: 0.1 ether}();
        vm.prank(charlie);
        launcher.depositCover{value: 0.1 ether}();

        _closeBiddingAfterDeadline();
        bytes32[] memory handles = new bytes32[](3);
        handles[0] = euint64.unwrap(fhe.encryptedTotalBid());
        handles[1] = euint64.unwrap(fhe.encryptedRedScore());
        handles[2] = euint64.unwrap(fhe.encryptedBlueScore());
        (uint256[] memory clearVals, bytes memory proof) = publicDecrypt(handles);
        launcher.finalizeSettlement(uint64(clearVals[0]), uint64(clearVals[1]), uint64(clearVals[2]), proof);

        // totalDeposits = 0.3 ether (3 depositors), poolQuote = 0.2 ether - 1 wei -> unusedCover = 0.1 ether + 1 wei
        // participantShare = (0.1 ether + 1) / 3, roundingDust = 2 wei
        uint256 poolQuote = 0.2 ether - 1;
        IFlapPortal.FeeConfig[] memory redFees = new IFlapPortal.FeeConfig[](2);
        redFees[0] = IFlapPortal.FeeConfig({feeType: IFlapPortal.FeeSlotType.DEFLATION, bps: 6000, configData: ""});
        redFees[1] = IFlapPortal.FeeConfig({
            feeType: IFlapPortal.FeeSlotType.MARKETING, bps: 4000, configData: abi.encode(address(vault))
        });
        address[] memory emptyExempt = new address[](0);
        launcher.launchOnFlap(
            IFlapPortal.CreateTaxTokenParams({
                name: "FogLaunch",
                symbol: "FOG",
                meta: launcher.metadataCid(),
                totalSupply: 1_000_000_000 ether,
                salt: VANITY_7777_SALT,
                quoteToken: address(0),
                dexId: 0,
                poolQuote: poolQuote,
                poolToken: 800_000_000 ether,
                buyTaxRate: 100,
                sellTaxRate: 300,
                taxDuration: 365 days,
                antiFarmerDuration: 0,
                feeConfigs: redFees,
                antiSniperMode: 0,
                exemptWindow: 0,
                exemptAddrs: emptyExempt,
                creatorBuyQuote: 0,
                extensionID: bytes32(0),
                extensionData: "",
                commissionReceiver: address(0)
            }),
            IFlapPortal.Distribution({
                target: IFlapPortal.DistributionTarget.EXPLICIT,
                strategy: address(vault),
                amount: uint128(200_000_000 ether),
                configData: ""
            }),
            IFlapPortal.CreatorBuyParams({minOutputAmount: 0, permitData: ""})
        );

        vm.prank(alice);
        launcher.claimPostLaunchUnusedCover();
        vm.prank(bob);
        launcher.claimPostLaunchUnusedCover();
        vm.prank(charlie);
        launcher.claimPostLaunchUnusedCover();

        // Send unsolicited 1 ether directly to FogLauncher.receive()
        vm.deal(address(this), 1 ether);
        (bool ok,) = address(launcher).call{value: 1 ether}("");
        assertTrue(ok);

        // Rounding dust is 2 wei: first sweep of 2 wei succeeds, second sweep of 1 wei must revert
        launcher.sweepPostLaunchUnusedCover(payable(address(0xD001)), 2);
        assertEq(launcher.totalUnusedDustSwept(), 2);

        vm.expectRevert(FogLauncher.ExcessCoverUnavailable.selector);
        launcher.sweepPostLaunchUnusedCover(payable(address(0xD001)), 1);
    }

    function test_vaultRejectsFrontRunStrippedEphemeralPubKeyOrMetadata() public {
        FogVault vault = launcher.vault();
        vm.deal(address(vault), 0.1 ether);
        bytes32 claimId = keccak256("anti-frontrun-tax-claim");
        uint256 deadline = block.timestamp + 10 minutes;
        bytes memory ephem = hex"02abcd1234";
        bytes memory meta = hex"f7";
        bytes32 structHash = keccak256(
            abi.encode(
                vault.TAX_CLAIM_TYPEHASH(),
                claimId,
                stealthAlice,
                0.02 ether,
                deadline,
                keccak256(ephem),
                keccak256(meta)
            )
        );
        bytes memory sig = _signVoucher(vault, structHash);

        // Mempool attacker trying to strip ephemeralPubKey to suppress ERC-5564 announcement must revert
        vm.expectRevert(FogVault.InvalidSignature.selector);
        vault.claimTaxWithVoucher(claimId, payable(stealthAlice), 0.02 ether, deadline, sig, "", meta);

        // Mempool attacker trying to corrupt stealthMetadata viewTag must revert
        vm.expectRevert(FogVault.InvalidSignature.selector);
        vault.claimTaxWithVoucher(claimId, payable(stealthAlice), 0.02 ether, deadline, sig, ephem, hex"00");

        // Exact signed announcement succeeds and emits Announcement
        vm.expectEmit(true, true, true, true, address(launcher.announcer()));
        emit ERC5564Announcer.Announcement(1, stealthAlice, address(vault), ephem, meta);
        vault.claimTaxWithVoucher(claimId, payable(stealthAlice), 0.02 ether, deadline, sig, ephem, meta);
        assertTrue(vault.claimUsed(claimId));
    }
}
