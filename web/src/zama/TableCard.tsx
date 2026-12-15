// The Library table's cards at Hobb's sealed table: what is hidden from whom, the wallet, the onchain ledger (intro),
// and both cups with the settled record (result). Shown by games/GameHud.tsx in place of Crown's gold stake lines.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { CUPS, EXPLORER, connect, hasWallet, ledger, onZama, warmZama, zama, type Ledger } from './table.ts';

const PIPS = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const useZama = () => { useSyncExternalStore(onZama, () => zama.version); return zama; };
const FAUCET = 'https://cloud.google.com/application/web3/faucet/ethereum/sepolia';

function useLedger(dep: unknown) {
  const [led, setLed] = useState<Ledger>();
  useEffect(() => { let live = true; ledger().then((l) => { if (live) setLed(l); }).catch(() => {}); return () => { live = false; }; }, [dep]);
  return led;
}

function Record({ led }: { led?: Ledger }) {
  if (!led) return <span className="zmuted">Reading the ledger on Sepolia…</span>;
  return (
    <span className="zledger">
      <b>{led.rounds}</b> rounds settled onchain · <b>{led.players}</b> {led.players === 1 ? 'player' : 'players'}
      {led.me && <> · you: <b>{led.me.wins}</b> won, <b>{led.me.losses}</b> lost, best streak <b>{led.me.best}</b></>}
    </span>
  );
}

/** The intro card's lower half. */
export function SealedEntry() {
  const z = useZama();
  const led = useLedger(z.account);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { warmZama(); }, []);
  const wallet = hasWallet() || !!z.account;
  const join = () => { setBusy(true); setErr(''); connect().catch((e: Error) => setErr((e as { shortMessage?: string }).shortMessage ?? e.message.slice(0, 120))).finally(() => setBusy(false)); };
  return (
    <div className="zentry">
      <div className="zfacts">
        <div><b>Your five dice</b><span>Only your key can decrypt them.</span></div>
        <div><b>Hobb’s five dice</b><span>Nobody can read them until your bid is locked.</span></div>
        <div><b>The reveal</b><span>Signed by the Zama KMS and checked by the contract.</span></div>
      </div>
      <div className="zwallet">
        {z.account
          ? <span><i className="dot on" />{short(z.account)} on Sepolia{led?.eth !== undefined && <> · {led.eth.toFixed(4)} ETH</>}</span>
          : wallet
          ? <button type="button" className="zconnect" disabled={busy} onClick={join}>{busy ? 'Opening your wallet…' : 'Connect wallet'}</button>
          : <span><i className="dot" />No wallet found, so Hobb plays the open table. Install MetaMask to play the sealed one.</span>}
        {z.account && led?.eth !== undefined && led.eth < 0.0002 && <a href={FAUCET} target="_blank" rel="noreferrer">You need a little Sepolia ETH for gas: faucet ↗</a>}
        {err && <span className="zerr">{err}</span>}
      </div>
      <div className="zfoot">
        <Record led={led} />
        <span>Free to play: a round is three small Sepolia transactions. <a href={`${EXPLORER}/address/${CUPS}`} target="_blank" rel="noreferrer">SealedCups contract ↗</a></span>
        <span className="zdisc">This project is not audited, endorsed or operated by Zama. Use at your own risk.</span>
      </div>
    </div>
  );
}

/** The result card's middle: both cups as they were revealed, and the settled record. */
export function SealedResult() {
  const z = useZama();
  const r = z.last;
  const led = useLedger(r?.tx);
  if (!r) return null;
  const cup = (name: string, dice: number[]) => (
    <div className="zcup"><span>{name}</span><div>{dice.map((d, i) => <b key={i} className={d === r.f ? 'hit' : ''}>{PIPS[d]}</b>)}</div></div>
  );
  return (
    <div className="zresult">
      {cup('Your cup', r.mine)}
      {cup('Hobb’s cup', r.hobb)}
      <div className="zverdict">
        <b>{r.total}</b> on the table · you bid <b>{r.q}</b> · Hobb {r.hobbCalled ? <>called “Liar!”, so you needed <b>at least {r.q}</b></> : <>raised, so you needed <b>at most {r.q}</b></>}
      </div>
      <div className="zfoot">
        <Record led={led} />
        <span>Round {r.id}: both cups were public-decrypted and verified with FHE.checkSignatures. <a href={`${EXPLORER}/tx/${r.tx}`} target="_blank" rel="noreferrer">Settlement on Etherscan ↗</a></span>
      </div>
    </div>
  );
}
