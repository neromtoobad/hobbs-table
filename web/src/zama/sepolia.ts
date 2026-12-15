// Sepolia reads (public RPC) and writes (the player's injected wallet).
import { createPublicClient, createWalletClient, custom, fallback, http, type Address, type WalletClient } from 'viem';
import { sepolia } from 'viem/chains';
import { CUPS, abi } from './abi.ts';

export const publicClient = createPublicClient({
  chain: sepolia,
  transport: fallback([http('https://ethereum-sepolia-rpc.publicnode.com'), http('https://sepolia.drpc.org'), http()]),
});

export const EXPLORER = 'https://sepolia.etherscan.io';
export const cups = { address: CUPS, abi } as const;

type Eth = { request(a: { method: string; params?: unknown[] }): Promise<unknown>; on?(e: string, f: (...a: unknown[]) => void): void };
export const eth = (): Eth | undefined => (window as unknown as { ethereum?: Eth }).ethereum;

export async function connectWallet(): Promise<{ wallet: WalletClient; account: Address }> {
  const e = eth();
  if (!e) throw new Error('No wallet found. Install MetaMask (or any EVM wallet) to play on Sepolia.');
  const [account] = (await e.request({ method: 'eth_requestAccounts' })) as Address[];
  try {
    await e.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0xaa36a7' }] });
  } catch (err) {
    if ((err as { code?: number }).code === 4902) {
      await e.request({
        method: 'wallet_addEthereumChain',
        params: [{ chainId: '0xaa36a7', chainName: 'Sepolia', nativeCurrency: { name: 'Sepolia ETH', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://ethereum-sepolia-rpc.publicnode.com'], blockExplorerUrls: [EXPLORER] }],
      });
    } else throw err;
  }
  const wallet = createWalletClient({ account, chain: sepolia, transport: custom(e) });
  return { wallet, account };
}

/** Send a contract write from the player's wallet and wait for it. */
export async function send(wallet: WalletClient, account: Address, functionName: 'roll' | 'bid' | 'settle', args: readonly unknown[] = []) {
  // The wallet's own account: a browser wallet's address, or a local key that signs here (dev test wallet).
  // Sepolia's base fee can triple within minutes. Offer four times the current estimate as the ceiling (only the
  // real base fee is paid) and a small but real tip, so a round's transaction is not left pending behind a fee spike.
  const fees = await publicClient.estimateFeesPerGas().then((f) => {
    const tip = f.maxPriorityFeePerGas > 100_000n ? f.maxPriorityFeePerGas * 2n : 100_000n;
    return { maxFeePerGas: f.maxFeePerGas * 4n + tip, maxPriorityFeePerGas: tip };
  }).catch(() => ({}));
  const hash = await wallet.writeContract({ ...cups, functionName, args: args as never, account: wallet.account ?? account, chain: sepolia, ...fees } as never);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (receipt.status !== 'success') throw new Error(`Transaction reverted: ${hash}`);
  return receipt;
}

export const short = (a: string, n = 4) => `${a.slice(0, 2 + n)}…${a.slice(-n)}`;
