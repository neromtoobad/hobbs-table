# Sealed Cups

**Liar's Dice where the dice really are hidden.** You play against Hobb Quillon at the Library table. Every die is rolled
onchain as an encrypted value. You can decrypt your own five dice and no one else's. Hobb's five dice stay sealed. He
answers your bid by computing on his ciphertexts, and the whole round is revealed and checked onchain at the end.

Built for the **Zama Developer Program, Mainnet Season 5: Confidential Gaming**, on the Zama Protocol (FHEVM) on Sepolia.
Hobb and his table come from [Crown](https://crown.nerom.site), our medieval racing-and-hall-games world. This repo
pulls that table out and makes it confidential.

- **Play:** https://sealedcups.nerom.site (Sepolia; any EVM wallet; a round costs well under 0.001 Sepolia ETH)
- **Contract:** [`0x7c0B5252b6907494e9921fc3553E6E6ae058f495`](https://sepolia.etherscan.io/address/0x7c0B5252b6907494e9921fc3553E6E6ae058f495) (Sepolia)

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
draws a "Liar!", and a timid one gets raised. The page shows your odds for both answers as you choose your bid.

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
- **Public record.** The `Settled` event carries both hands, the bid, Hobb's choice and the true count. The page's "Last
  reveals" feed links each round to Etherscan.

## Proof it runs on Sepolia

These full rounds were played by [`web/tools/e2e.ts`](web/tools/e2e.ts), which uses the same `fhe.ts` as the browser:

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
  contracts/SealedCups.sol      the game
  test/SealedCups.ts            mock-FHE tests: ACL privacy, bad bids, 6 full rounds checked against the rules, forged reveal rejected
  ignition/modules/SealedCups.ts
web/         Vite + React + viem + @fhevm/sdk 0.14
  src/fhe.ts     user decryption (EIP-712 permit) and public decryption with checkSignatures args
  src/chain.ts   Sepolia reads and wallet writes
  src/App.tsx    the table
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

- **Built during the event.** The contract scaffold is Zama's official `fhevm-hardhat-template` (its `FHECounter`
  example is left in place). The look, Hobb and the Liar's Dice idea come from our earlier game Crown. All code in
  `SealedCups.sol`, its tests and `web/` was written for this submission.
- **Single player against the house.** Hobb is the contract. There is no wager and no token: rounds feed a win/loss
  ledger.
- **One bid each.** A full multi-turn table would need a public decryption after every bid. We kept one bid and one
  answer so a round takes three transactions.

## License

MIT for `SealedCups.sol`, its tests and `web/`. The template parts keep Zama's BSD-3-Clause-Clear license.
