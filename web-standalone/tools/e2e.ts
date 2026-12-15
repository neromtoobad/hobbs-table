// Plays one full round of Hobb's Table on Sepolia from Node, with the same fhe.ts the browser uses.
// Usage: PLAYER_KEY=0x... node tools/e2e.ts [q f]
import { createPublicClient, createWalletClient, custom, http, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import { CUPS } from '../src/abi.ts';
import { cups, publicClient } from '../src/chain.ts';
import { publicDecrypt, userDecrypt } from '../src/fhe.ts';

const account = privateKeyToAccount(process.env.PLAYER_KEY as Hex);
// A wallet like MetaMask: eth_signTypedData_v4 is signed by the local key, everything else goes to the RPC.
const rpc = createPublicClient({ chain: sepolia, transport: http('https://ethereum-sepolia-rpc.publicnode.com') });
const wallet = createWalletClient({
  account, chain: sepolia,
  transport: custom({
    async request({ method, params }: { method: string; params?: unknown[] }) {
      if (method === 'eth_signTypedData_v4') {
        const td = JSON.parse((params as string[])[1]);
        delete td.types.EIP712Domain;
        // JSON carries uint256 as strings; hash them as numbers, like a wallet does.
        td.domain.chainId = BigInt(td.domain.chainId);
        for (const f of td.types[td.primaryType]) if (f.type.startsWith('uint')) td.message[f.name] = BigInt(td.message[f.name]);
        return account.signTypedData(td);
      }
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [account.address];
      return rpc.request({ method, params } as never);
    },
  }),
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function tx(functionName: 'roll' | 'bid' | 'settle', args: readonly unknown[] = []) {
  const hash = await wallet.writeContract({ ...cups, functionName, args: args as never } as never);
  const r = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`${functionName}: ${r.status} gas ${r.gasUsed} https://sepolia.etherscan.io/tx/${hash}`);
  if (r.status !== 'success') process.exit(1);
  return r;
}
async function retry<T>(label: string, f: () => Promise<T>, n = 25): Promise<T> {
  for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i >= n) throw e; console.log(`  ${label}: waiting (${String((e as Error).message).slice(0, 90)})`); await sleep(5000); } }
}

const [phase] = await publicClient.readContract({ ...cups, functionName: 'roundOf', args: [account.address] });
if (phase === 0) await tx('roll');
const mine = await retry('user decrypt', async () =>
  userDecrypt(await publicClient.readContract({ ...cups, functionName: 'myDice', args: [account.address] }), CUPS, wallet, account.address));
console.log('my dice (private):', mine.join(' '));
await sleep(4000);
let [ph2, , q, f] = await publicClient.readContract({ ...cups, functionName: 'roundOf', args: [account.address] });
if (ph2 === 1) {
  f = Number(process.argv[3] ?? [1, 2, 3, 4, 5, 6].sort((a, b) => mine.filter((d) => d === b).length - mine.filter((d) => d === a).length)[0]);
  q = Number(process.argv[2] ?? mine.filter((d) => d === f).length + 1);
  console.log(`bidding ${q} x ${f}`);
  await tx('bid', [q, f]);
}
const dec = await retry('public decrypt', async () =>
  publicDecrypt(await publicClient.readContract({ ...cups, functionName: 'revealHandles', args: [account.address] })));
console.log('reveal values:', dec.values.join(' '));
const r = await tx('settle', [account.address, dec.abiEncodedCleartexts, dec.decryptionProof]);
const v = dec.values;
console.log(`RESULT: you ${v[0] ? 'WON' : 'LOST'} | Hobb ${v[1] ? 'called Liar' : 'raised'} | ${v[2]} real ${f}s vs bid ${q} | yours ${v.slice(3, 8).join(' ')} | Hobb ${v.slice(8).join(' ')} | block ${r.blockNumber}`);
