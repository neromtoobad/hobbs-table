// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Sealed Cups: Liar's Dice against Hobb Quillon, on encrypted dice
/// @notice Each round, the contract rolls five dice for you and five for Hobb with onchain FHE randomness.
///         Nobody sees a die in the clear: you can decrypt only your own five, Hobb's five stay sealed under the
///         contract. You make one bid ("at least Q dice show face F, counting BOTH cups"). Hobb answers from his
///         sealed dice, inside FHE: he calls "Liar!" when your bid needs more than his cup plus his nerve, otherwise
///         he raises to Q+1 and you call him. So:
///           - Hobb calls  -> you win if the true count is at least Q.
///           - Hobb raises -> you win if the true count is at most Q (his Q+1 was the lie).
///         The whole decision and the result are computed on ciphertexts. Only after your bid is locked are all ten
///         dice, Hobb's choice and the result made publicly decryptable; anyone can then settle the round by
///         submitting the KMS-signed cleartexts, which the contract verifies with FHE.checkSignatures.
contract SealedCups is ZamaEthereumConfig {
    uint8 public constant DICE = 5;

    enum Phase {
        Idle, // no round yet, or the last one is settled
        Rolled, // dice are under the cups; waiting for your bid
        Bid // bid locked, Hobb has answered (sealed); waiting for the public reveal
    }

    struct Round {
        Phase phase;
        uint8 q; // bid: how many dice
        uint8 f; // bid: which face (1-6)
        uint32 id; // round number for this player
        euint8[DICE] mine;
        euint8[DICE] hobb;
        euint8 nerve; // Hobb's sealed temper this round: 1 (cautious) or 2 (bold)
        ebool hobbCalls;
        euint8 total;
        ebool youWin;
    }

    struct Record {
        uint32 wins;
        uint32 losses;
        uint32 streak;
        uint32 best;
    }

    mapping(address player => Round) private _rounds;
    mapping(address player => Record) public records;
    address[] public players;
    uint256 public roundsPlayed;

    event Rolled(address indexed player, uint32 indexed id);
    event BidMade(address indexed player, uint32 indexed id, uint8 q, uint8 f);
    event Settled(
        address indexed player,
        uint32 indexed id,
        bool won,
        bool hobbCalled,
        uint8 total,
        uint8 q,
        uint8 f,
        uint8[5] mine,
        uint8[5] hobb
    );

    error WrongPhase(Phase have);
    error BadBid();

    /// @notice Shake the cups: ten fresh encrypted dice and Hobb's sealed nerve.
    function roll() external {
        Round storage r = _rounds[msg.sender];
        if (r.phase != Phase.Idle) revert WrongPhase(r.phase);
        if (r.id == 0) players.push(msg.sender);
        r.id += 1;
        for (uint256 i = 0; i < DICE; i++) {
            euint8 a = _die();
            FHE.allow(a, msg.sender); // only you can read your own dice
            r.mine[i] = a;
            r.hobb[i] = _die(); // the contract alone holds Hobb's
        }
        r.nerve = FHE.add(FHE.randEuint8(2), 1);
        FHE.allowThis(r.nerve);
        r.phase = Phase.Rolled;
        emit Rolled(msg.sender, r.id);
    }

    /// @notice Bid "at least q dice show face f" across both cups. Hobb answers on his sealed dice.
    function bid(uint8 q, uint8 f) external {
        Round storage r = _rounds[msg.sender];
        if (r.phase != Phase.Rolled) revert WrongPhase(r.phase);
        if (f < 1 || f > 6 || q < 1 || q > 2 * DICE) revert BadBid();

        euint8 hobbCount = _count(r.hobb, f);
        euint8 total = FHE.add(_count(r.mine, f), hobbCount);
        // Hobb calls when the bid asks for more than what he sees plus his nerve.
        ebool calls = FHE.lt(FHE.add(hobbCount, r.nerve), q);
        ebool youWin = FHE.select(calls, FHE.ge(total, q), FHE.le(total, q));

        r.q = q;
        r.f = f;
        r.total = total;
        r.hobbCalls = calls;
        r.youWin = youWin;
        FHE.allowThis(total);
        FHE.allowThis(calls);
        FHE.allowThis(youWin);

        // Bid is locked: lift both cups for everyone.
        FHE.makePubliclyDecryptable(youWin);
        FHE.makePubliclyDecryptable(calls);
        FHE.makePubliclyDecryptable(total);
        for (uint256 i = 0; i < DICE; i++) {
            FHE.makePubliclyDecryptable(r.mine[i]);
            FHE.makePubliclyDecryptable(r.hobb[i]);
        }
        r.phase = Phase.Bid;
        emit BidMade(msg.sender, r.id, q, f);
    }

    /// @notice Settle a player's round with the KMS-signed public decryption of `revealHandles(player)`.
    ///         Anyone may call it: the signatures, not the caller, make the result.
    /// @param cleartexts abi.encode of the 13 values in `revealHandles` order
    /// @param proof the KMS decryption proof from the relayer
    function settle(address player, bytes calldata cleartexts, bytes calldata proof) external {
        Round storage r = _rounds[player];
        if (r.phase != Phase.Bid) revert WrongPhase(r.phase);
        FHE.checkSignatures(revealHandles(player), cleartexts, proof);

        uint256[13] memory v = abi.decode(cleartexts, (uint256[13]));
        bool won = v[0] == 1;
        uint8[5] memory mine;
        uint8[5] memory hobb;
        for (uint256 i = 0; i < DICE; i++) {
            mine[i] = uint8(v[3 + i]);
            hobb[i] = uint8(v[8 + i]);
        }

        Record storage rec = records[player];
        if (won) {
            rec.wins += 1;
            rec.streak += 1;
            if (rec.streak > rec.best) rec.best = rec.streak;
        } else {
            rec.losses += 1;
            rec.streak = 0;
        }
        roundsPlayed += 1;
        r.phase = Phase.Idle;
        emit Settled(player, r.id, won, v[1] == 1, uint8(v[2]), r.q, r.f, mine, hobb);
    }

    // ---- Reads

    /// @notice Handles to decrypt at reveal, in this order: youWin, hobbCalls, total, your 5 dice, Hobb's 5 dice.
    function revealHandles(address player) public view returns (bytes32[] memory h) {
        Round storage r = _rounds[player];
        h = new bytes32[](13);
        h[0] = FHE.toBytes32(r.youWin);
        h[1] = FHE.toBytes32(r.hobbCalls);
        h[2] = FHE.toBytes32(r.total);
        for (uint256 i = 0; i < DICE; i++) {
            h[3 + i] = FHE.toBytes32(r.mine[i]);
            h[8 + i] = FHE.toBytes32(r.hobb[i]);
        }
    }

    /// @notice Your five encrypted dice (only you can user-decrypt them).
    function myDice(address player) external view returns (bytes32[5] memory h) {
        Round storage r = _rounds[player];
        for (uint256 i = 0; i < DICE; i++) h[i] = FHE.toBytes32(r.mine[i]);
    }

    /// @notice Hobb's five encrypted dice. Anyone can read the handles; no one can decrypt them before the bid.
    function hobbDice(address player) external view returns (bytes32[5] memory h) {
        Round storage r = _rounds[player];
        for (uint256 i = 0; i < DICE; i++) h[i] = FHE.toBytes32(r.hobb[i]);
    }

    function roundOf(address player) external view returns (Phase phase, uint32 id, uint8 q, uint8 f) {
        Round storage r = _rounds[player];
        return (r.phase, r.id, r.q, r.f);
    }

    function playerCount() external view returns (uint256) {
        return players.length;
    }

    // ---- Internals

    /// @dev One fair-ish die, 1..6, from FHE randomness (256 mod 6 = 4, so faces 1-4 carry a 1/256 tilt; disclosed).
    function _die() private returns (euint8 d) {
        d = FHE.add(FHE.rem(FHE.randEuint8(), 6), 1);
        FHE.allowThis(d);
    }

    function _count(euint8[DICE] storage dice, uint8 f) private returns (euint8 n) {
        n = FHE.asEuint8(FHE.eq(dice[0], f));
        for (uint256 i = 1; i < DICE; i++) n = FHE.add(n, FHE.asEuint8(FHE.eq(dice[i], f)));
    }
}
