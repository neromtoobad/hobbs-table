# Submitting Hobb's Table: Zama Developer Program, Season 5

**Deadline:** Dec 14, 2026, 23:59 AOE, which is **Dec 15, 11:59 UTC (12:59 Lagos)**.
**Form:** https://forms.zama.org/zama-developer-program-mainnet-season-5-confidential-gaming

## Rules checklist (from the announcement)

- [x] A game on the Zama Protocol, deployed to **Sepolia**: `0x7c0B5252b6907494e9921fc3553E6E6ae058f495`
- [x] Smart contract **and** frontend: https://hobbstable.nerom.site (the whole 3D realm of Vael; the table is in Quillon's Library)
- [x] Onchain randomness that players can verify (`FHE.randEuint8`, `FHE.checkSignatures` on the reveal)
- [x] A full round played and verified end to end on Sepolia (README, "Proof it runs on Sepolia")
- [x] Clear documentation (README)
- [x] Public GitHub repo: https://github.com/neromtoobad/hobbs-table
- [x] Contract source verified on Sourcify and Blockscout
- [ ] **3-minute video pitch by a real person.** The rule: "real-person pitch only; AI-generated video or voice will not
  be considered." Your own voice is required; your face on camera is optional (not stated in the rules).
  The screen part is ready: `video/hobbs-table-demo.mp4` (1:55, a real Sepolia round with captions, no sound).
  How to record your face and voice over it, and what to say: [VIDEO.md](VIDEO.md).
- [ ] **X post** introducing the project
- [ ] Form submitted (you click Submit)

## Before you record

1. Add **Sepolia** to MetaMask and get a little Sepolia ETH. One round costs well under 0.001 ETH. Faucet:
   https://cloud.google.com/application/web3/faucet/ethereum/sepolia
2. Open https://hobbstable.nerom.site, click **Take your seat**, pick a lord and a house, then click the yellow
   **Hobb's Table** button (bottom right) and press **E**. Play one round off camera so you know the four
   wallet popups: roll, sign (to decrypt your cup), bid, settle. Keys at the table: **W/S** how many, **A/D** which face,
   **E** bid.
3. Record your screen with your face in a corner (QuickTime: File → New Movie Recording for the camera, plus
   File → New Screen Recording, or use Loom).

## 3-minute pitch script (say it in your own words)

**0:00–0:20 · Hook (face on camera)**
"Liar's Dice is a game about hidden information. On a normal blockchain there is no hidden information: Hobb's dice
would sit in storage and you could read them and bid the exact count every time. So I took my 3D realm and gave
its Library a table where the dice are actually encrypted, on the Zama Protocol."

**0:20–0:45 · The world (screen: ride through the capital)**
"This is the realm of Vael: eight houses, towns, chariot races, a game in every hall. In Quillon's Library sits Hobb Quillon. Here
he's a smart contract on Sepolia. You get five dice, he gets five, and his nerve is sealed too." Click **Hobb's sealed
table**.

**0:45–1:30 · Play a round (screen)**
- Press **E**. The cups rattle while the roll is mined. "One transaction rolls ten dice with FHE randomness. They exist
  only as ciphertexts." Point at **Hobb's cup, as the chain stores it**: "These five codes are the real ciphertext
  handles in the contract's storage. That's all anyone can see of his dice. The yellow seal on his cup stays until
  the reveal."
- Sign the request. "This signature lets the Zama KMS re-encrypt my five dice for my key only. Nobody else can do that,
  not even the contract owner." Your cup tips over and your dice appear.
- Pick a bid with W/S and A/D, and read the odds line aloud. "I hold two fours. If Hobb calls I need at least three,
  and if he raises I need at most three."
- Press **E** to bid.

**1:30–2:15 · The reveal (screen)**
"Hobb answered on his encrypted dice: he counted, compared against his nerve and decided, all inside FHE. Only now
are the cups made publicly decryptable. The game fetches the KMS-signed values and submits them, and the contract
verifies the signatures with `checkSignatures` before it records the result." Hobb's cup lifts and the handles turn
into dice. On the result card, click **Settlement on Etherscan** and show the `Settled` event with both hands.

**2:15–2:45 · Why confidentiality is the game (face)**
"Take the encryption away and the game is solved. That's the test for this track: would the game break if the state
were public? Here it would break on the first move. Randomness is onchain, the dice are committed before you bid, and
a forged reveal reverts. There's a test for that."

**2:45–3:00 · Close**
"Hobb's Table, at hobbstable.nerom.site, contract on Sepolia, code on GitHub. Take a seat in the Library and see
if you can read Hobb."

## X post (draft: post it yourself)

> Liar's Dice only works when the dice are hidden. On a public chain they never are.
>
> So I built Hobb's Table: a 3D game of Liar's Dice on @zama. 10 dice rolled as ciphertexts, you decrypt only your own, and Hobb answers your bid on his encrypted cup. The reveal is KMS-signed and checked onchain.
>
> Play on Sepolia: https://hobbstable.nerom.site
>
> #ZamaDeveloperProgram #FHE

## Form answers (paste and edit)

- **Project name:** Hobb's Table
- **One-liner:** A 3D medieval world whose Library holds a Liar's Dice table where every die is encrypted. You see only your own cup, Hobb answers your bid with FHE on his sealed dice, and the reveal is verified onchain.
- **Live app:** https://hobbstable.nerom.site
- **Contract (Sepolia):** 0x7c0B5252b6907494e9921fc3553E6E6ae058f495
- **Repo:** https://github.com/neromtoobad/hobbs-table
- **Video:** https://youtu.be/r2JVFrcHzcs
- **X post:** https://x.com/neromstudio/status/2132796259698430108
- **What stays confidential:** your five dice (ACL to you only), Hobb's five dice and his nerve (contract only until your bid is locked), and Hobb's call/raise decision and the result (computed on ciphertexts).
- **Fairness:** `FHE.randEuint8` dice committed in the roll transaction before any bid; no re-roll mid-round; reveal settled with `FHE.checkSignatures`, so forged results revert; every round's hands are in the `Settled` event.
