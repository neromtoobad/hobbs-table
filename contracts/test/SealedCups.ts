import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';
import { decodeAbiParameters, type Hex } from 'viem';

/** Reference rule, computed in the clear, that the contract must match on ciphertexts. */
function expected(mine: number[], hobb: number[], q: number, f: number, nerve: number) {
  const hobbCount = hobb.filter((d) => d === f).length;
  const total = mine.filter((d) => d === f).length + hobbCount;
  const calls = q > hobbCount + nerve;
  const won = calls ? total >= q : total <= q;
  return { hobbCount, total, calls, won };
}

void describe('SealedCups', async function () {
  const connection = await network.create();
  const { fhevm, viem } = connection;
  const [alice, bob] = await viem.getWalletClients();

  async function deploy() {
    return viem.deployContract('SealedCups');
  }

  async function myDice(cups: Awaited<ReturnType<typeof deploy>>, who: typeof alice) {
    const handles = await cups.read.myDice([who.account.address]);
    const out: number[] = [];
    for (const h of handles) {
      out.push(
        await fhevm.helpers.decryptUint8({ euint8: h, contractAddress: cups.address, userAddress: who.account.address }),
      );
    }
    return out;
  }

  async function reveal(cups: Awaited<ReturnType<typeof deploy>>, player: `0x${string}`) {
    const handles = (await cups.read.revealHandles([player])) as Hex[];
    const res = await fhevm.client.decryptPublicValuesWithSignatures({ encryptedValues: handles });
    return { handles, ...res.checkSignaturesArgs };
  }

  void it('rolls five private dice per side, 1..6, readable only by the owner', async function () {
    const cups = await deploy();
    await cups.write.roll({ account: alice.account });
    const dice = await myDice(cups, alice);
    assert.equal(dice.length, 5);
    for (const d of dice) assert.ok(d >= 1 && d <= 6, `die ${d} out of range`);

    // Bob is not on the ACL for Alice's dice.
    const [h0] = await cups.read.myDice([alice.account.address]);
    await assert.rejects(
      fhevm.helpers.decryptUint8({ euint8: h0, contractAddress: cups.address, userAddress: bob.account.address }),
    );
    // Nor can Alice read Hobb's dice before her bid.
    const [hob0] = await cups.read.hobbDice([alice.account.address]);
    await assert.rejects(
      fhevm.helpers.decryptUint8({ euint8: hob0, contractAddress: cups.address, userAddress: alice.account.address }),
    );
  });

  void it('rejects a bid before rolling, a bad face, and a second roll mid-round', async function () {
    const cups = await deploy();
    await assert.rejects(cups.write.bid([2, 3], { account: alice.account }));
    await cups.write.roll({ account: alice.account });
    await assert.rejects(cups.write.bid([2, 7], { account: alice.account }));
    await assert.rejects(cups.write.bid([0, 3], { account: alice.account }));
    await assert.rejects(cups.write.bid([11, 3], { account: alice.account }));
    await assert.rejects(cups.write.roll({ account: alice.account }));
  });

  void it('plays full rounds: Hobb answers on sealed dice, the reveal settles with KMS proof, rules hold', async function () {
    const cups = await deploy();
    const pub = await viem.getPublicClient();
    let wins = 0;
    let losses = 0;
    for (let round = 0; round < 6; round++) {
      await cups.write.roll({ account: alice.account });
      const mine = await myDice(cups, alice);
      // Bid on our most common face, a little greedy.
      const f = [1, 2, 3, 4, 5, 6].sort((a, b) => mine.filter((d) => d === b).length - mine.filter((d) => d === a).length)[0];
      const q = Math.min(10, mine.filter((d) => d === f).length + 1 + (round % 2));
      await cups.write.bid([q, f], { account: alice.account });

      const { handles, abiEncodedCleartexts, decryptionProof } = await reveal(cups, alice.account.address);
      assert.equal(handles.length, 13);
      // Bob settles Alice's round: the proof, not the caller, decides.
      const tx = await cups.write.settle([alice.account.address, abiEncodedCleartexts, decryptionProof], {
        account: bob.account,
      });
      await pub.waitForTransactionReceipt({ hash: tx });

      const [v] = decodeAbiParameters([{ type: 'uint256[13]' }], abiEncodedCleartexts);
      const won = v[0] === 1n;
      const calls = v[1] === 1n;
      const total = Number(v[2]);
      const revMine = v.slice(3, 8).map(Number);
      const hobb = v.slice(8, 13).map(Number);
      assert.deepEqual(revMine, mine, 'revealed dice match what the player saw');
      // Hobb's nerve is 1 or 2 and sealed; one of them must explain his choice.
      const fits = [1, 2].filter((n) => {
        const e = expected(mine, hobb, q, f, n);
        return e.calls === calls && e.won === won && e.total === total;
      });
      assert.ok(fits.length > 0, `round ${round}: result not explained by the rules`);
      if (won) wins++;
      else losses++;

      const events = await cups.getEvents.Settled({ player: alice.account.address });
      assert.ok(events.length >= 1);
    }
    const rec = await cups.read.records([alice.account.address]);
    assert.equal(rec[0], wins);
    assert.equal(rec[1], losses);
    assert.equal(await cups.read.roundsPlayed(), 6n);
    assert.equal(await cups.read.playerCount(), 1n);
  });

  void it('refuses a settle with forged cleartexts', async function () {
    const cups = await deploy();
    await cups.write.roll({ account: alice.account });
    await cups.write.bid([3, 6], { account: alice.account });
    const { abiEncodedCleartexts, decryptionProof } = await reveal(cups, alice.account.address);
    const [v] = decodeAbiParameters([{ type: 'uint256[13]' }], abiEncodedCleartexts);
    const forged = [...v];
    forged[0] = v[0] === 1n ? 0n : 1n; // flip the result
    const { encodeAbiParameters } = await import('viem');
    const bad = encodeAbiParameters([{ type: 'uint256[13]' }], [forged as unknown as readonly bigint[]] as never);
    await assert.rejects(cups.write.settle([alice.account.address, bad, decryptionProof], { account: alice.account }));
    // The honest one still works, once.
    await cups.write.settle([alice.account.address, abiEncodedCleartexts, decryptionProof], { account: alice.account });
    await assert.rejects(
      cups.write.settle([alice.account.address, abiEncodedCleartexts, decryptionProof], { account: alice.account }),
    );
  });
});
