# Submitting Sealed Cups: Zama Developer Program, Season 5

**Deadline:** Dec 14, 2026, 23:59 AOE, which is **Dec 15, 11:59 UTC (12:59 Lagos)**.
**Form:** https://forms.zama.org/zama-developer-program-mainnet-season-5-confidential-gaming

## Rules checklist (from the announcement)

- [x] A game on the Zama Protocol, deployed to **Sepolia**: `0x7c0B5252b6907494e9921fc3553E6E6ae058f495`
- [x] Smart contract **and** frontend: https://sealedcups.nerom.site
- [x] Onchain randomness that players can verify (`FHE.randEuint8`, `FHE.checkSignatures` on the reveal)
- [x] A full round played and verified end to end on Sepolia (README, "Proof it runs on Sepolia")
- [x] Clear documentation (README)
- [ ] Public GitHub repo (needs your go-ahead to create and push)
- [ ] **3-minute video pitch by a real person.** Your face and your own voice. AI video or voice is not considered.
- [ ] **X post** introducing the project
- [ ] Form submitted (you click Submit)

## Before you record

1. Add **Sepolia** to MetaMask and get a little Sepolia ETH. One round costs well under 0.001 ETH. Faucet:
   https://cloud.google.com/application/web3/faucet/ethereum/sepolia
2. Open https://sealedcups.nerom.site and play one round off camera. That way the KMS runtime is cached and you know
   the three wallet popups: roll, sign, bid, then settle.
3. Record your screen with your face in a corner (QuickTime: File → New Movie Recording for the camera, plus
   File → New Screen Recording, or use Loom).

## 3-minute pitch script (say it in your own words)

**0:00–0:20 · Hook (face on camera)**
"Liar's Dice is a game about hidden information. On a normal blockchain there is no hidden information: Hobb's dice
would sit in storage and you could read them and bid the exact count every time. So I built Sealed Cups, Liar's Dice
where the dice are actually encrypted, on the Zama Protocol."

**0:20–0:45 · Who is Hobb (screen: the table)**
"Hobb Quillon runs the Library table in Crown, our medieval game. Here he's a smart contract. You get five dice, he
gets five, and his nerve is sealed too."

**0:45–1:30 · Play a round (screen)**
- Click **Shake the cups**. "One transaction rolls ten dice with FHE randomness. They exist only as ciphertexts. You
  can see the handles on Hobb's cup."
- Sign the request. "This signature lets the Zama KMS re-encrypt my five dice for my key only. Nobody else can do that,
  not even the contract owner."
- Pick a bid, and read the odds line aloud. "I hold two sixes. If Hobb calls I need at least three, and if he raises I
  need at most three."
- Click **Bid**.

**1:30–2:15 · The reveal (screen)**
"Hobb answered on his encrypted dice: he counted, compared against his nerve and decided, all inside FHE. Only now
are the cups made publicly decryptable. The page fetches the KMS-signed values and submits them, and the contract
verifies the signatures with `checkSignatures` before it records the result." Click the Etherscan link and show the
`Settled` event with both hands.

**2:15–2:45 · Why confidentiality is the game (face)**
"Take the encryption away and the game is solved. That's the test for this track: would the game break if the state
were public? Here it would break on the first move. Randomness is onchain, the dice are committed before you bid, and
a forged reveal reverts. There's a test for that."

**2:45–3:00 · Close**
"Sealed Cups, at sealedcups.nerom.site, contract on Sepolia, code on GitHub. Take a seat and see if you can read
Hobb."

## X post (draft: post it yourself)

> Liar's Dice only works when the dice are hidden. On a public chain they never are.
>
> So I built Sealed Cups on @zama: 10 dice rolled as ciphertexts, you decrypt only your own, and Hobb answers your bid on his encrypted cup. The reveal is KMS-signed and checked onchain.
>
> Play on Sepolia: https://sealedcups.nerom.site
>
> #ZamaDeveloperProgram #FHE

## Form answers (paste and edit)

- **Project name:** Sealed Cups
- **One-liner:** Liar's Dice against the house where every die is encrypted. You see only your own cup, Hobb answers your bid with FHE on his sealed dice, and the reveal is verified onchain.
- **Live app:** https://sealedcups.nerom.site
- **Contract (Sepolia):** 0x7c0B5252b6907494e9921fc3553E6E6ae058f495
- **Repo:** (after push) https://github.com/neromtoobad/sealed-cups
- **Video:** (your upload link)
- **X post:** (your post link)
- **What stays confidential:** your five dice (ACL to you only), Hobb's five dice and his nerve (contract only until your bid is locked), and Hobb's call/raise decision and the result (computed on ciphertexts).
- **Fairness:** `FHE.randEuint8` dice committed in the roll transaction before any bid; no re-roll mid-round; reveal settled with `FHE.checkSignatures`, so forged results revert; every round's hands are in the `Settled` event.
