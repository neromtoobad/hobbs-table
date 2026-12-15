// Hobb's sealed table on the Zama Protocol (Sepolia): the one place in Crown where the dice are real ciphertexts.
// The Library's Liar's Dice calls these three steps; everything else in the realm stays on the practice purse.
//   sit()           connect a wallet, settle any round left open, roll ten encrypted dice, privately decrypt your five
//   bidAndReveal()  lock one bid; Hobb answers on his sealed cup inside FHE; public-decrypt the reveal; settle it
//                   onchain with the KMS proof (FHE.checkSignatures)
import { decodeEventLog, type Address, type Hex, type WalletClient } from 'viem';
import { CUPS, abi } from './abi.ts';
import { EXPLORER, connectWallet, cups, publicClient, send } from './sepolia.ts';
import { initFhe, publicDecrypt, userDecrypt } from './fhe.ts';

export { EXPLORER, CUPS };
export const zama = { wallet: undefined as WalletClient | undefined, account: undefined as Address | undefined, lastTx: undefined as Hex | undefined, version: 0 };
const subs = new Set<() => void>();
const emit = () => { zama.version++; subs.forEach((f) => f()); };
export const onZama = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export interface Reveal { won: boolean; hobbCalled: boolean; total: number; q: number; f: number; mine: number[]; hobb: number[]; tx: Hex; id: number }
type Status = (line: string) => void;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Warm the KMS runtime early; it's a few hundred KB of WASM.
export const warmZama = () => { initFhe().catch(() => {}); };

export async function connect() {
  if (zama.account) return zama.account;
  const { wallet, account } = await connectWallet();
  zama.wallet = wallet; zama.account = account; emit();
  return account;
}

const roundOf = (who: Address) => publicClient.readContract({ ...cups, functionName: 'roundOf', args: [who] });

async function peek(status: Status): Promise<number[]> {
  status('Sign once to lift your own cup: the Zama KMS re-encrypts your five dice for your key alone.');
  for (let tries = 0; ; tries++) {
    try {
      const handles = await publicClient.readContract({ ...cups, functionName: 'myDice', args: [zama.account!] });
      return await userDecrypt(handles, CUPS, zama.wallet!, zama.account!);
    } catch (e) {
      if (tries >= 12 || /reject|denied/i.test(String(e))) throw e;
      status('The dice are still settling under the cup…');
      await sleep(4000);
    }
  }
}

/** Take a seat: connect, close any open round, roll, and decrypt your cup. */
export async function sit(status: Status): Promise<number[]> {
  status('Connecting your wallet to Sepolia…');
  await connect();
  let [phase] = await roundOf(zama.account!);
  if (phase === 2) { status('Your last bid is still on the table: lifting those cups first…'); await reveal(status); phase = 0; }
  if (phase === 0) {
    status('Shaking the cups: confirm the roll in your wallet (ten dice, rolled as ciphertexts).');
    const r = await send(zama.wallet!, zama.account!, 'roll');
    zama.lastTx = r.transactionHash; emit();
  }
  return peek(status);
}

async function reveal(status: Status): Promise<Reveal> {
  status('Hobb studies his sealed cup… waiting for the encrypted verdict.');
  // Fetch the KMS-signed cleartexts and check them against the contract before asking the wallet to send: on testnet
  // the relayer now and then hands back a proof the KMS verifier rejects (KMSInvalidSigner), and a fresh one passes.
  let dec: Awaited<ReturnType<typeof publicDecrypt>> | undefined;
  for (let tries = 0; !dec; tries++) {
    try {
      const handles = await publicClient.readContract({ ...cups, functionName: 'revealHandles', args: [zama.account!] });
      const d = await publicDecrypt(handles);
      await publicClient.simulateContract({ ...cups, functionName: 'settle', args: [zama.account!, d.abiEncodedCleartexts, d.decryptionProof], account: zama.account! });
      dec = d;
    } catch (e) {
      if (tries >= 30) throw e;
      if (tries === 6) status('The KMS is still signing Hobb’s verdict… a few more seconds.');
      await sleep(4000);
    }
  }
  status('Both cups lift: confirm in your wallet, and the contract checks the KMS signatures.');
  const receipt = await send(zama.wallet!, zama.account!, 'settle', [zama.account!, dec.abiEncodedCleartexts, dec.decryptionProof]);
  zama.lastTx = receipt.transactionHash; emit();
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== CUPS.toLowerCase()) continue;
    try {
      const ev = decodeEventLog({ abi, data: log.data, topics: log.topics });
      if (ev.eventName === 'Settled') {
        const a = ev.args as unknown as { won: boolean; hobbCalled: boolean; total: number; q: number; f: number; mine: readonly number[]; hobb: readonly number[]; id: number };
        return { won: a.won, hobbCalled: a.hobbCalled, total: a.total, q: a.q, f: a.f, mine: [...a.mine], hobb: [...a.hobb], tx: receipt.transactionHash, id: a.id };
      }
    } catch { /* not ours */ }
  }
  throw new Error('Settled, but the result event was not found');
}

/** Lift both cups of a round whose bid is already locked (after a failed reveal). */
export const liftCups = (status: Status) => reveal(status);

/** Lock one bid, then lift both cups. */
export async function bidAndReveal(q: number, f: number, status: Status): Promise<Reveal> {
  status('Confirm your bid in your wallet. Hobb will answer on his sealed dice.');
  const r = await send(zama.wallet!, zama.account!, 'bid', [q, f]);
  zama.lastTx = r.transactionHash; emit();
  return reveal(status);
}

export interface Ledger { rounds: number; players: number; me?: { wins: number; losses: number; streak: number; best: number } }
export async function ledger(): Promise<Ledger> {
  const [rounds, players] = await Promise.all([
    publicClient.readContract({ ...cups, functionName: 'roundsPlayed' }),
    publicClient.readContract({ ...cups, functionName: 'playerCount' }),
  ]);
  const me = zama.account ? await publicClient.readContract({ ...cups, functionName: 'records', args: [zama.account] }) : undefined;
  return { rounds: Number(rounds), players: Number(players), me: me && { wins: me[0], losses: me[1], streak: me[2], best: me[3] } };
}

// DEV only (never in a production build): seat a local test key as the wallet, signing EIP-712 like a wallet would,
// so the sealed table can be play-tested in a browser without MetaMask.
if (import.meta.env.DEV) {
  Object.assign(window, {
    __zamaTestWallet: async (key: Hex = import.meta.env.VITE_ZAMA_TEST_KEY as Hex) => {
      const { createWalletClient, custom } = await import('viem');
      const { privateKeyToAccount } = await import('viem/accounts');
      const { sepolia } = await import('viem/chains');
      const account = privateKeyToAccount(key);
      const wallet = createWalletClient({
        account, chain: sepolia,
        transport: custom({
          async request({ method, params }: { method: string; params?: unknown[] }) {
            if (method === 'eth_signTypedData_v4') {
              const td = JSON.parse((params as string[])[1]);
              delete td.types.EIP712Domain;
              td.domain.chainId = BigInt(td.domain.chainId);
              for (const f of td.types[td.primaryType]) if (f.type.startsWith('uint')) td.message[f.name] = BigInt(td.message[f.name]);
              return account.signTypedData(td);
            }
            if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [account.address];
            return publicClient.request({ method, params } as never);
          },
        }),
      });
      zama.wallet = wallet; zama.account = account.address; emit();
      return account.address;
    },
  });
}
