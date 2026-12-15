// The Zama side of the browser: user decryption of your own dice (one wallet signature per session) and public
// decryption of the reveal, with the KMS proof the contract checks in FHE.checkSignatures. @fhevm/sdk 0.14, Sepolia.
import type { Address, Hex, WalletClient } from 'viem';
import { createFhevmDecryptClient, initFhevmDecryptRuntime, setFhevmRuntimeConfig } from '@fhevm/sdk/viem';
import { sepolia } from '@fhevm/sdk/chains';
import { publicClient } from './sepolia.ts';

const ZERO = ('0x' + '00'.repeat(32)) as Hex;
type Fhevm = ReturnType<typeof makeClient>;
function makeClient() {
  return createFhevmDecryptClient({ chain: sepolia, publicClient });
}
let initP: Promise<Fhevm> | undefined;

/** Loads the KMS WASM and reads the protocol's addresses from Sepolia. Safe to call many times. */
export function initFhe(): Promise<Fhevm> {
  return (initP ??= (async () => {
    setFhevmRuntimeConfig({});
    await initFhevmDecryptRuntime();
    const f = makeClient();
    await f.ready;
    return f;
  })());
}

type Permit = {
  transportKeyPair: Awaited<ReturnType<Fhevm['generateTransportKeyPair']>>;
  signedPermit: Awaited<ReturnType<Fhevm['signLegacyDecryptionPermit']>>;
};
const permits = new Map<string, Promise<Permit>>();

async function permitFor(f: Fhevm, wallet: WalletClient, user: Address, contract: Address): Promise<Permit> {
  const key = `${user}:${contract}`.toLowerCase();
  let p = permits.get(key);
  if (!p) {
    p = (async () => {
      const transportKeyPair = await f.generateTransportKeyPair();
      const signedPermit = await f.signLegacyDecryptionPermit({
        contractAddresses: [contract],
        // A little in the past: the permit is refused if its start is ahead of the chain's clock.
        startTimestamp: Math.floor(Date.now() / 1000) - 60,
        durationSeconds: 86_400,
        signerAddress: user,
        signer: wallet,
        transportKeyPair,
      });
      return { transportKeyPair, signedPermit };
    })();
    p.catch(() => permits.delete(key));
    permits.set(key, p);
  }
  return p;
}

/** Decrypt handles only `user` may read (your own dice). Values come back in input order. */
export async function userDecrypt(handles: readonly Hex[], contract: Address, wallet: WalletClient, user: Address): Promise<number[]> {
  const f = await initFhe();
  // A zero handle means the read raced the roll (stale RPC node): let the caller retry.
  if (!handles.length || handles.some((h) => h.toLowerCase() === ZERO)) throw new Error('Dice not rolled yet (stale read)');
  const { transportKeyPair, signedPermit } = await permitFor(f, wallet, user, contract);
  const out = await f.decryptValues({ encryptedValues: [...handles], contractAddress: contract, transportKeyPair, signedPermit });
  return out.map((v) => Number(v.value as number | bigint));
}

/** Public decryption of handles marked publicly decryptable, plus the exact arguments for FHE.checkSignatures. */
export async function publicDecrypt(handles: readonly Hex[]) {
  const f = await initFhe();
  if (handles.some((h) => h.toLowerCase() === ZERO)) throw new Error('Reveal not ready yet (stale read)');
  const r = await f.decryptPublicValuesWithSignatures({ encryptedValues: [...handles] });
  return {
    values: r.clearValues.map((v) => (typeof v.value === 'boolean' ? (v.value ? 1 : 0) : Number(v.value as number | bigint))),
    abiEncodedCleartexts: r.checkSignaturesArgs.abiEncodedCleartexts as Hex,
    decryptionProof: r.checkSignaturesArgs.decryptionProof as Hex,
  };
}
