# Recording the 3-minute pitch over the demo

The rule is "real-person pitch only; AI-generated video or voice will not be considered." It does not ask for your
face, so the camera is optional; your own voice is what counts. `video/hobbs-table-demo.mp4` (1:55, no sound) is the
screen part, a real round on Sepolia cut with captions. You talk over it, with your face in a corner if you like.

**Voice only:** skip step 1 below and say the intro over the title card instead of to camera.

## Record it (QuickTime, about 5 minutes)

1. Open QuickTime → **File → New Movie Recording**. Your camera appears in a window. Choose **View → Float on Top**,
   then shrink it and drag it to the **bottom-right corner** (the captions sit bottom-left, so that corner is free).
2. Open `video/hobbs-table-demo.mp4` in a second QuickTime window. Press **Cmd+Ctrl+F** for full screen, paused on
   the first frame.
3. Press **Cmd+Shift+5** → **Record Entire Screen**. Under **Options**, pick your microphone. Click **Record**.
4. Say the intro to camera (below), then press **Space** to play the demo and talk over it.
5. Stop recording from the menu bar. Trim the ends in QuickTime (**Edit → Trim**), then upload to YouTube as
   **Unlisted** and paste the link in the form.

Keep the whole thing under 3:00. The demo is 1:55, so the intro and close have about 60 seconds together.

## What to say

Say it in your own words. Times are inside the demo.

**Before you press play (face, about 25 s)**
"Liar's Dice only works if nobody can see the other cups. Online, someone always can: the server, or anyone reading
the chain. I built Hobb's Table on the Zama Protocol, where the dice are encrypted from the moment they're rolled.
It lives inside Crown, my 3D medieval game."

**0:00 Title** "This is one real round on Sepolia, recorded this morning."

**0:08 Crown** "Crown is a 3D realm you walk around. Hobb's Table is in the Library, and this button takes you
straight there."

**0:26 Table card** "One bid against Hobb. Say how many of one face lie under both cups. If he calls 'Liar', you need
at least that many. If he raises, you need at most."

**0:39 Roll** "One transaction rolls all ten dice with FHE randomness. They only exist as ciphertexts. The waits on
Sepolia are sped up."

**0:54 Your cup** "My five dice are decrypted for my key alone. Hobb's cup is five ciphertext handles, read live from
the contract. That's all anyone can see of his dice."

**1:02 Bid** "I bid three fives. Now Hobb decides on his encrypted dice, inside FHE. Nobody sees his cup, not even
me, and not the server."

**1:23 Reveal** "Both cups are public-decrypted. The Zama KMS signs the result, and the contract checks those
signatures with FHE.checkSignatures before it settles. I won."

**1:40 Explorer** "Here's the settlement on Sepolia: who won, the true count, and both hands, made public only after
the bid was locked."

**1:48 End card (face again if you like, about 20 s)**
"Hidden information is what makes this game a game, and FHE is what makes it fair onchain. It's free to play at
hobbstable dot nerom dot site, and the code is on GitHub. Thanks."

## Rebuild the demo

`video/record.mjs` plays and records a real round from the dev server (`npm run dev` in `web/`, with the deployer key
in `contracts/.env`). `video/chainshot.mjs <settle tx>` takes the explorer still. `python3 video/build.py` cuts and
captions it into `video/hobbs-table-demo.mp4`. Frames and the MP4 are not committed.
