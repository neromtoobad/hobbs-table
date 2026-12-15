// The chains Crown can run on. All three are Arbitrum chains: Robinhood Chain is an Arbitrum Orbit chain running the
// same Nitro software as Arbitrum One, so the contracts and this client run on each unchanged.
//
// Which one the game uses is set by the deployment, not here: src/chain/deployments.json carries the chainId the
// contracts were deployed to (tools/abi.ts copies it from contracts/deployments/<chainId>.json). To move the game:
//   cd contracts && forge script script/Deploy.s.sol --rpc-url arbitrum_sepolia --broadcast
//   cd web && CHAIN_ID=421614 node tools/abi.ts
// Today the live game is on Robinhood Chain testnet (46630).

export interface CrownChain {
  id: number;
  /** As the HUD says it. */
  name: string;
  rpc: string;
  explorer: string;
  testnet: boolean;
  /** Robinhood Chain shows its official logo; the others show their name. */
  robinhood: boolean;
  /** How it sits in the Arbitrum family, for the proof page. */
  arbitrum: string;
}

export const CHAINS: Record<number, CrownChain> = {
  46630: {
    id: 46630, name: 'Robinhood Chain testnet', rpc: 'https://rpc.testnet.chain.robinhood.com', explorer: 'https://explorer.testnet.chain.robinhood.com',
    testnet: true, robinhood: true, arbitrum: 'an Arbitrum Orbit chain (Nitro), settling to Ethereum',
  },
  421614: {
    id: 421614, name: 'Arbitrum Sepolia', rpc: 'https://sepolia-rollup.arbitrum.io/rpc', explorer: 'https://sepolia.arbiscan.io',
    testnet: true, robinhood: false, arbitrum: 'Arbitrum One’s public testnet',
  },
  42161: {
    id: 42161, name: 'Arbitrum One', rpc: 'https://arb1.arbitrum.io/rpc', explorer: 'https://arbiscan.io',
    testnet: false, robinhood: false, arbitrum: 'Arbitrum’s main rollup',
  },
};

export function chainOf(id: number): CrownChain {
  const c = CHAINS[id];
  if (!c) throw new Error(`Crown has no settings for chain ${id}: add it to src/chain/chains.ts`);
  return c;
}
