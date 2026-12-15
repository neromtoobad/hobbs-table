# Hobb's Table

**A 3D medieval game of Liar's Dice on the Zama Protocol, where every die is encrypted.**

[**Play it**](https://hobbstable.nerom.site) · [**Pitch video (2:42)**](https://youtu.be/r2JVFrcHzcs) · [**Contract on Sepolia**](https://eth-sepolia.blockscout.com/address/0x7c0B5252b6907494e9921fc3553E6E6ae058f495?tab=contract) · [**X thread**](https://x.com/neromstudio/status/2132796259698430108)

![Hobb's Table: your five dice, decrypted for your key alone, beside Hobb's sealed cup](docs/table.jpg)

> **Disclaimer:** This project is not audited, endorsed or operated by Zama. Use at your own risk.

**A whole 3D game world with one table where the dice really are hidden.** The realm of Vael has eight houses,
towns, a capital, chariot races, and a hall game behind every keep's door. Quillon's Library holds
**Hobb's Table**, a game of Liar's Dice on the Zama Protocol. Every die is rolled onchain as an encrypted value.
You can decrypt your own five dice and no one else's. Hobb's five dice stay sealed. He answers your bid by computing on
his ciphertexts, and the whole round is revealed and checked onchain at the end.

On a public chain this game can't exist: anyone could read Hobb's cup from storage and bid the exact count every time.

Built for the **Zama Developer Program, Mainnet Season 5: Confidential Gaming**, on the Zama Protocol (FHEVM) on Sepolia.

| The realm of Vael | Both cups lift | The settlement, decoded on Sepolia |
|---|---|---|
| ![Riding through town](docs/realm.jpg) | ![The result card after the reveal](docs/reveal.jpg) | ![Settled event on Blockscout](docs/settled.jpg) |

- **Play:** https://hobbstable.nerom.site. Take your seat, then click **Hobb's Table** (bottom right), or walk to
  Quillon's Library in Emberfall. You need Sepolia and any EVM wallet, and a round costs well under 0.001 Sepolia ETH.
  Without a wallet, Hobb plays the open (classic, many-bid) table instead.
- **Contract:** `SealedCups` at [`0x7c0B5252b6907494e9921fc3553E6E6ae058f495`](https://sepolia.etherscan.io/address/0x7c0B5252b6907494e9921fc3553E6E6ae058f495) (Sepolia).
  Source verified on [Sourcify](https://sourcify.dev/server/repo-ui/11155111/0x7c0B5252b6907494e9921fc3553E6E6ae058f495)
  and [Blockscout](https://eth-sepolia.blockscout.com/address/0x7c0B5252b6907494e9921fc3553E6E6ae058f495?tab=contract).

## How a round flows

```mermaid
sequenceDiagram
    participant P as You
    participant C as SealedCups (Sepolia)
    participant K as Zama KMS
    P->>C: roll()
    Note over C: 10 dice + Hobb's nerve from FHE.randEuint8, stored as ciphertexts
    P->>K: EIP-712 permit (user decrypt)
    K-->>P: your 5 dice, for your key only
    P->>C: bid(count, face)
    Note over C: Hobb calls or raises with FHE.eq / add / lt / select,<br/>then both cups and the result become publicly decryptable
    P->>K: public decrypt request
    K-->>P: cleartexts + KMS signatures
    P->>C: settle(player, cleartexts, proof)
    Note over C: FHE.checkSignatures, then emit Settled(both hands, result)
```

## The game

One bid, one answer.

1. **Shake the cups.** The contract rolls five dice for you and five for Hobb with `FHE.randEuint8()`. It also rolls
   Hobb's *nerve* (1 or 2), which is sealed as well.
2. **Lift your cup.** You sign one EIP-712 request, and the Zama KMS re-encrypts your five dice for your key only.
3. **Bid.** For example, "three sixes" means at least three dice show a six across **both** cups.
4. **Hobb answers inside FHE.** He calls **"Liar!"** when your bid needs more than his own count plus his nerve.
   Otherwise he raises by one (to Q+1) and you call him. So:
   - If Hobb calls, you win when the true count is **at least** Q.
   - If Hobb raises, you win when the true count is **at most** Q.
5. **Lift both cups.** Only now are all ten dice, Hobb's choice and the result made publicly decryptable. Anyone can
   settle the round with the KMS-signed cleartexts. The contract verifies them with `FHE.checkSignatures` and records the
   result.

The skill is in reading Hobb. Bidding exactly the true count always wins, but you only see half the dice. A bold bid
draws a "Liar!", and a timid one gets raised. The table shows your odds for both answers as you choose your bid.

What you see at the table:

- **In 3D:** the cups rattle while the encrypted roll is mined. Your decrypted dice appear under your cup. Hobb's cup
  carries a glowing Zama-yellow seal, and it lifts only when the KMS-signed reveal is settled.
- **Step tracker:** Roll, Decrypt, Bid, Reveal. Each onchain step links to its transaction on Etherscan.
- **Hobb's cup as the chain stores it:** five ciphertext handles, read live from the contract. They turn into dice only
  at the reveal.
- **Result card:** both cups, the true count, Hobb's answer, your onchain record and the settlement transaction.
- **Table card:** your wallet and Sepolia balance, and the contract's ledger (rounds settled, players, your wins and
  best streak).

## Why it needs confidentiality

| What | Who can read it | If it were public |
|---|---|---|
| Your 5 dice | only you (ACL: `FHE.allow(die, player)`) | Hobb (or anyone) could bid knowing your hand |
| Hobb's 5 dice | nobody until your bid is locked (ACL: contract only) | you would read his storage and bid the exact count every round. The game would be solved |
| Hobb's nerve | nobody until the reveal | his call or raise would be fully predictable from his dice |
| Hobb's choice and the result | computed on ciphertexts (`FHE.eq`, `FHE.add`, `FHE.lt`, `FHE.select`) | n/a, because they are derived from sealed state |

On a transparent chain, Liar's Dice cannot exist without a trusted dealer. Here the dealer is the protocol.

## Fairness and verification

- **Randomness is onchain.** It comes from `FHE.randEuint8()`, reduced with `FHE.rem(x, 6) + 1`. Since 256 mod 6 = 4,
  faces 1–4 are each 1/256 more likely than 5–6. This bias is disclosed and tiny.
- **Commitment before the bid.** Both cups are rolled in the `roll` transaction, before you bid. You cannot re-roll
  mid-round (`roll` reverts until the round is settled).
- **Verified reveal.** `settle(player, cleartexts, proof)` calls `FHE.checkSignatures(revealHandles(player), …)`.
  Forged cleartexts revert, and a test covers this. Anyone may settle, because the signatures decide the result, not
  the caller.
- **Public record.** The `Settled` event carries both hands, the bid, Hobb's choice and the true count. The table links
  your last transaction on Etherscan.
- **Bad proofs never reach your wallet.** Before asking you to sign `settle`, the game simulates it against the contract.
  On testnet the relayer now and then hands back a proof the KMS verifier rejects (`KMSInvalidSigner`). When that
  happens the game fetches a fresh proof and tries again.
- **No stale dice.** Every read of your round is pinned to the block of your last transaction. Public RPC nodes lag
  each other by a block or two, and without the pin a lagging node can serve the previous round's handles (still valid
  ciphertexts you may decrypt), so the table would show last round's cup. We hit this in testing and fixed it.
- **Fee headroom.** Each round transaction offers four times the current fee estimate as its ceiling, so a Sepolia fee
  spike does not leave a round pending.

## Proof it runs on Sepolia

These full rounds were played by [`web-standalone/tools/e2e.ts`](web-standalone/tools/e2e.ts), which uses the same
`fhe.ts` as the game. More rounds were then played in the 3D game itself
([contract history](https://sepolia.etherscan.io/address/0x7c0B5252b6907494e9921fc3553E6E6ae058f495)):

| Step | Tx |
|---|---|
| Deploy | [0x9e0258e1…](https://sepolia.etherscan.io/tx/0x9e0258e1c9435bb3e72826c0849b4039d9ceba5d28ae8a9fcf3991a0b3065a58) |
| Roll (10 encrypted dice) | [0x73965c89…](https://sepolia.etherscan.io/tx/0x73965c89e827cc20bfe29aa281353e3fa398f0d3cbd29aaadfc8f403b9a99375) |
| Bid "three ones" (Hobb answers in FHE) | [0x47ecc55f…](https://sepolia.etherscan.io/tx/0x47ecc55fcafbb9ddc376507b03e5f3245f12a50e1e9a18a0d64c1cc810fa0e70) |
| Settle with KMS proof (won: exactly 3 ones, Hobb raised) | [0x92bf5783…](https://sepolia.etherscan.io/tx/0x92bf57835f0b75efc99edcaa543be3e44139e761044a1823b133dd4a424cfe60) |

In that round the privately decrypted hand was `1 4 5 1 6`. The public reveal matched it: yours `1 4 5 1 6`, Hobb's
`6 4 1 6 6`.

Gas on Sepolia: `roll` ≈ 3.9M, `bid` ≈ 2.6–2.9M, `settle` ≈ 0.5–0.7M.

## Repo

```
contracts/   Hardhat 3 + @fhevm/hardhat-plugin-v3 (from zama-ai/fhevm-hardhat-template)
  contracts/SealedCups.sol      the game (its code name; the contract is deployed under it)
  test/SealedCups.ts            mock-FHE tests: ACL privacy, bad bids, 6 full rounds checked against the rules, forged reveal rejected
  ignition/modules/SealedCups.ts
web/         the 3D game (Vite + React + three.js / react-three-fiber) with the Zama table wired in
  src/zama/table.ts    the round: connect, roll, peek (user decrypt), bid, reveal (public decrypt + settle)
  src/zama/TableCard.tsx  the table's intro and result cards: wallet, ledger, both cups, settlement link
  src/zama/fhe.ts      @fhevm/sdk 0.14: EIP-712 permit + user decryption, public decryption with checkSignatures args
  src/zama/sepolia.ts  Sepolia reads and wallet writes
  src/games/dice.tsx   the Library's Liar's Dice: 3D cups and dice, sealed mode on Sepolia, open mode without a wallet
  src/realm/offline.ts the rest of the realm runs on the practice purse in the browser (no other chain)
web-standalone/  the first, plain 2D page of the same table (same contract), kept as a fallback
  tools/e2e.ts   plays a real round on Sepolia from Node
```

### Run it

```bash
cd contracts && npm install && npx hardhat test test/SealedCups.ts
```

```bash
cd web && npm install && npm run dev
```

To deploy your own copy, put `SEPOLIA_RPC_URL` and `SEPOLIA_PRIVATE_KEY` in `contracts/.env` (gitignored), then:

```bash
cd contracts && set -a && . ./.env && set +a && npx hardhat ignition deploy --network sepolia ignition/modules/SealedCups.ts --build-profile production
```

## Honest notes

- **What was built during the event, and what wasn't.** The 3D world (towns, people, races, the other hall games) is
  our earlier game [Crown](https://crown.nerom.site), forked here. Its own chain (Robinhood Chain testnet, $CROWN) is
  switched off in this fork, and the realm runs on a practice purse kept in the browser. Written for this submission:
  `SealedCups.sol` and its tests, `web/src/zama/*`, the sealed mode of `web/src/games/dice.tsx`, the Zama branding and
  the one-click table, and all of `web-standalone/`. The contract scaffold is Zama's official `fhevm-hardhat-template`
  (its `FHECounter` example is left in place).
- **Single player against the house.** Hobb is the contract. There is no wager and no token: rounds feed a win/loss
  ledger onchain.
- **One bid each.** A full multi-turn table would need a public decryption after every bid. We kept one bid and one
  answer so a round takes three transactions.

## License

MIT for `SealedCups.sol`, its tests, `web/` and `web-standalone/`. The template parts keep Zama's BSD-3-Clause-Clear license.
