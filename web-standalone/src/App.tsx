import { useCallback, useEffect, useMemo, useState } from 'react';
import { decodeEventLog, type Address, type Hex, type WalletClient } from 'viem';
import { CUPS, DEPLOY_BLOCK, abi } from './abi.ts';
import { EXPLORER, connectWallet, cups, eth, publicClient, send, short } from './chain.ts';
import { initFhe, publicDecrypt, userDecrypt } from './fhe.ts';

const FACES = [1, 2, 3, 4, 5, 6];
const NAMES = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const SING = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
const bidText = (q: number, f: number) => `${NUM[q] ?? q} ${q === 1 ? SING[f] : NAMES[f]}`;

type Phase = 0 | 1 | 2; // Idle, Rolled, Bid
interface Reveal { won: boolean; hobbCalled: boolean; total: number; q: number; f: number; mine: number[]; hobb: number[]; tx: Hex; id: number }
interface Row { player: Address; won: boolean; q: number; f: number; total: number; hobbCalled: boolean; tx: Hex }

/** P(Binomial(n, 1/6) >= k) */
function atLeast(n: number, k: number) {
  if (k <= 0) return 1;
  if (k > n) return 0;
  let p = 0;
  for (let i = k; i <= n; i++) p += choose(n, i) * (1 / 6) ** i * (5 / 6) ** (n - i);
  return p;
}
const choose = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const pct = (x: number) => `${Math.round(x * 100)}%`;

function Die({ n, hot, sealed, handle, delay = 0 }: { n?: number; hot?: boolean; sealed?: boolean; handle?: string; delay?: number }) {
  if (sealed || !n) {
    return (
      <div className="die sealed" style={{ animationDelay: `${delay}ms` }} title={handle ? `Ciphertext handle ${handle}` : 'Sealed'}>
        <span className="lock">⬢</span>
        {handle && <span className="ct mono">{handle.slice(2, 8)}</span>}
      </div>
    );
  }
  return (
    <div className={`die face-${n}${hot ? ' hot' : ''}`} style={{ animationDelay: `${delay}ms` }} aria-label={`die showing ${n}`}>
      {Array.from({ length: n }, (_, i) => <i key={i} />)}
    </div>
  );
}

function ZamaMark() {
  return <img className="zama" src="/zama-wordmark.svg" alt="Zama" />;
}

export function App() {
  const [wallet, setWallet] = useState<WalletClient>();
  const [account, setAccount] = useState<Address>();
  const [phase, setPhase] = useState<Phase>(0);
  const [roundId, setRoundId] = useState(0);
  const [bidQ, setBidQ] = useState(2);
  const [bidF, setBidF] = useState(6);
  const [lockedBid, setLockedBid] = useState<{ q: number; f: number }>();
  const [mineH, setMineH] = useState<readonly Hex[]>([]);
  const [hobbH, setHobbH] = useState<readonly Hex[]>([]);
  const [mine, setMine] = useState<number[]>();
  const [reveal, setReveal] = useState<Reveal>();
  const [busy, setBusy] = useState<string>();
  const [err, setErr] = useState<string>();
  const [record, setRecord] = useState<{ wins: number; losses: number; streak: number; best: number }>();
  const [board, setBoard] = useState<{ player: Address; wins: number; losses: number; best: number }[]>([]);
  const [feed, setFeed] = useState<Row[]>([]);
  const [stats, setStats] = useState({ rounds: 0, players: 0 });

  // Warm the KMS runtime while the player reads the page.
  useEffect(() => { initFhe().catch(() => {}); }, []);

  const loadPublic = useCallback(async () => {
    try {
      const [rounds, players] = await Promise.all([
        publicClient.readContract({ ...cups, functionName: 'roundsPlayed' }),
        publicClient.readContract({ ...cups, functionName: 'playerCount' }),
      ]);
      setStats({ rounds: Number(rounds), players: Number(players) });
      const n = Math.min(Number(players), 50);
      const addrs = await Promise.all(Array.from({ length: n }, (_, i) => publicClient.readContract({ ...cups, functionName: 'players', args: [BigInt(i)] })));
      const recs = await Promise.all(addrs.map((p) => publicClient.readContract({ ...cups, functionName: 'records', args: [p] })));
      setBoard(addrs.map((p, i) => ({ player: p, wins: recs[i][0], losses: recs[i][1], best: recs[i][3] }))
        .sort((a, b) => b.wins - a.wins || b.best - a.best || a.losses - b.losses).slice(0, 8));
      const logs = await publicClient.getContractEvents({ ...cups, eventName: 'Settled', fromBlock: DEPLOY_BLOCK });
      setFeed(logs.slice(-8).reverse().map((l) => {
        const a = l.args as { player: Address; won: boolean; q: number; f: number; total: number; hobbCalled: boolean };
        return { player: a.player, won: a.won, q: a.q, f: a.f, total: a.total, hobbCalled: a.hobbCalled, tx: l.transactionHash! };
      }));
    } catch { /* public panels are best-effort */ }
  }, []);

  const loadMine = useCallback(async (who: Address) => {
    const [r, rec, mh, hh] = await Promise.all([
      publicClient.readContract({ ...cups, functionName: 'roundOf', args: [who] }),
      publicClient.readContract({ ...cups, functionName: 'records', args: [who] }),
      publicClient.readContract({ ...cups, functionName: 'myDice', args: [who] }),
      publicClient.readContract({ ...cups, functionName: 'hobbDice', args: [who] }),
    ]);
    setPhase(r[0] as Phase);
    setRoundId(r[1]);
    if (r[0] === 2) setLockedBid({ q: r[2], f: r[3] });
    setRecord({ wins: rec[0], losses: rec[1], streak: rec[2], best: rec[3] });
    setMineH(mh);
    setHobbH(hh);
    return r[0] as Phase;
  }, []);

  useEffect(() => { loadPublic(); }, [loadPublic]);
  useEffect(() => {
    const e = eth();
    e?.on?.('accountsChanged', () => window.location.reload());
    e?.on?.('chainChanged', () => window.location.reload());
  }, []);

  const run = async (label: string, f: () => Promise<void>) => {
    setErr(undefined);
    setBusy(label);
    try { await f(); } catch (e) {
      const m = (e as { shortMessage?: string; message?: string }).shortMessage ?? (e as Error).message ?? String(e);
      setErr(m.length > 260 ? m.slice(0, 260) + '…' : m);
    } finally { setBusy(undefined); }
  };

  const connect = () => run('Opening your wallet…', async () => {
    const { wallet, account } = await connectWallet();
    setWallet(wallet); setAccount(account);
    const p = await loadMine(account);
    if (p === 1) await peek(wallet, account);
  });

  async function peek(w = wallet!, who = account!) {
    setBusy('Sign once to lift your own cup (private decryption)…');
    // The coprocessor (and the RPC node) may need a few seconds after the roll lands.
    for (let tries = 0; ; tries++) {
      try {
        const handles = await publicClient.readContract({ ...cups, functionName: 'myDice', args: [who] });
        setMine(await userDecrypt(handles, CUPS, w, who));
        return;
      } catch (e) {
        if (tries >= 10 || /reject|denied|User rejected/i.test(String(e))) throw e;
        setBusy('The dice are still settling in the cup…');
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
  }

  const roll = () => run('Shaking the cups (confirm in your wallet)…', async () => {
    setReveal(undefined); setMine(undefined); setLockedBid(undefined);
    await send(wallet!, account!, 'roll');
    await loadMine(account!);
    await peek();
  });

  const bid = () => run(`Bidding ${bidText(bidQ, bidF)} (confirm in your wallet)…`, async () => {
    await send(wallet!, account!, 'bid', [bidQ, bidF]);
    setLockedBid({ q: bidQ, f: bidF });
    setPhase(2);
    await lift();
  });

  async function lift() {
    setBusy('Hobb studies his cup… waiting for the encrypted verdict');
    let dec: Awaited<ReturnType<typeof publicDecrypt>> | undefined;
    for (let tries = 0; !dec; tries++) {
      try {
        const handles = await publicClient.readContract({ ...cups, functionName: 'revealHandles', args: [account!] });
        dec = await publicDecrypt(handles);
      } catch (e) {
        if (tries >= 20) throw e;
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
    setBusy('Lifting both cups: the contract checks the KMS signatures (confirm in your wallet)…');
    const receipt = await send(wallet!, account!, 'settle', [account!, dec.abiEncodedCleartexts, dec.decryptionProof]);
    for (const log of receipt.logs) {
      if (log.address.toLowerCase() !== CUPS.toLowerCase()) continue;
      try {
        const ev = decodeEventLog({ abi, data: log.data, topics: log.topics });
        if (ev.eventName === 'Settled') {
          const a = ev.args;
          setReveal({ won: a.won, hobbCalled: a.hobbCalled, total: a.total, q: a.q, f: a.f, mine: [...a.mine], hobb: [...a.hobb], tx: receipt.transactionHash, id: a.id });
        }
      } catch { /* other events */ }
    }
    await loadMine(account!);
    loadPublic();
  }

  const resume = () => run('Lifting both cups…', lift);

  // Odds for the bid being chosen, from what you can see.
  const odds = useMemo(() => {
    if (!mine) return undefined;
    const have = mine.filter((d) => d === bidF).length;
    const ge = atLeast(5, bidQ - have);
    const le = 1 - atLeast(5, bidQ - have + 1);
    return { have, ge, le };
  }, [mine, bidQ, bidF]);

  const shownMine = reveal?.mine ?? mine;
  const hotFace = reveal?.f ?? lockedBid?.f ?? (phase === 1 ? bidF : undefined);

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <span className="mark">Hobb’s Table</span>
          <span className="sub">a Crown tavern game · Liar's Dice on encrypted dice</span>
        </div>
        <div className="right">
          <a className="pill zpill" href="https://docs.zama.org/protocol" target="_blank" rel="noreferrer"><span>Built on</span><ZamaMark /><span>Protocol · Sepolia</span></a>
          {account ? <span className="pill mono">{short(account)}</span> : <button className="btn ghost" onClick={connect} disabled={!!busy}>Connect wallet</button>}
        </div>
      </header>

      <main className="grid">
        <section className="table-wrap">
          <div className="felt">
            <div className="seat hobb">
              <div className="who"><b>Hobb Quillon</b><small>keeper of the Library table · plays the odds, bluffs a little</small></div>
              <div className="cup-row">
                {reveal
                  ? reveal.hobb.map((d, i) => <Die key={i} n={d} hot={d === reveal.f} delay={i * 90} />)
                  : Array.from({ length: 5 }, (_, i) => <Die key={i} sealed handle={phase ? hobbH[i] : undefined} delay={i * 60} />)}
              </div>
              {phase > 0 && !reveal && <p className="note">Sealed by FHE. Not even the contract owner can read these before your bid.</p>}
            </div>

            <div className="centre">
              {reveal ? (
                <div className={`verdict ${reveal.won ? 'win' : 'lose'}`}>
                  <p className="line">You bid <b>{bidText(reveal.q, reveal.f)}</b>. Hobb {reveal.hobbCalled ? <>slams the table: <b>“Liar!”</b></> : <>raises to <b>{bidText(reveal.q + 1, reveal.f)}</b>, and you call him.</>}</p>
                  <p className="count">There are <b>{reveal.total}</b> {NAMES[reveal.f]} under both cups.</p>
                  <p className="big">{reveal.won ? 'You take the round' : 'Hobb takes the round'}</p>
                  <a className="tx" href={`${EXPLORER}/tx/${reveal.tx}`} target="_blank" rel="noreferrer">Verified onchain with KMS signatures · {short(reveal.tx, 6)} ↗</a>
                </div>
              ) : phase === 2 ? (
                <div className="verdict wait"><p className="line">Your bid is locked: <b>{lockedBid && bidText(lockedBid.q, lockedBid.f)}</b>.</p><p className="count">Hobb has already answered, inside FHE. Lift both cups to see.</p></div>
              ) : (
                <div className="rules">
                  <p><b>One bid. One answer.</b> Guess how many dice show a face across <i>both</i> cups.</p>
                  <p>If Hobb calls <b>“Liar!”</b>, you need at least that many. If he raises by one, you call him, and you need at most that many.</p>
                </div>
              )}
            </div>

            <div className="seat you">
              <div className="cup-row">
                {shownMine
                  ? shownMine.map((d, i) => <Die key={i} n={d} hot={d === hotFace} delay={i * 90} />)
                  : Array.from({ length: 5 }, (_, i) => <Die key={i} sealed handle={phase ? mineH[i] : undefined} delay={i * 60} />)}
              </div>
              <div className="who"><b>Your cup</b><small>{shownMine ? 'decrypted for your eyes only (EIP-712 signed request)' : phase ? 'encrypted; only your wallet can open it' : 'empty'}</small></div>
            </div>
          </div>

          <div className="controls">
            {!account ? (
              <button className="btn primary" onClick={connect} disabled={!!busy}>Connect wallet to take a seat</button>
            ) : phase === 0 ? (
              <button className="btn primary" onClick={roll} disabled={!!busy}>{reveal ? 'Shake again' : 'Shake the cups'}</button>
            ) : phase === 1 && !mine ? (
              <button className="btn primary" onClick={() => run('Lifting your cup…', () => peek())} disabled={!!busy}>Lift your cup</button>
            ) : phase === 1 ? (
              <div className="bid">
                <div className="pick">
                  <label>How many<div className="steps">
                    <button onClick={() => setBidQ(Math.max(1, bidQ - 1))} disabled={bidQ <= 1}>−</button>
                    <span className="q">{bidQ}</span>
                    <button onClick={() => setBidQ(Math.min(10, bidQ + 1))} disabled={bidQ >= 10}>+</button>
                  </div></label>
                  <label>Of which face<div className="faces">
                    {FACES.map((f) => <button key={f} className={f === bidF ? 'on' : ''} onClick={() => setBidF(f)} aria-label={`face ${f}`}><Die n={f} /></button>)}
                  </div></label>
                </div>
                {odds && (
                  <p className="odds">You hold <b>{odds.have}</b> {NAMES[bidF]}. If Hobb calls, you win {pct(odds.ge)} of the time. If he raises, {pct(odds.le)}. He decides on his own sealed cup.</p>
                )}
                <button className="btn primary" onClick={bid} disabled={!!busy}>Bid {bidText(bidQ, bidF)}</button>
              </div>
            ) : (
              <button className="btn primary" onClick={resume} disabled={!!busy}>Lift both cups</button>
            )}
            {busy && <p className="busy"><span className="spin" />{busy}</p>}
            {err && <p className="err">{err}</p>}
            {account && <p className="faucet">Need Sepolia ETH? A round costs well under 0.001. <a href="https://cloud.google.com/application/web3/faucet/ethereum/sepolia" target="_blank" rel="noreferrer">Google faucet ↗</a></p>}
          </div>
        </section>

        <aside className="side">
          <div className="card">
            <h3>What stays secret, and why it matters</h3>
            <ul className="steps-list">
              <li><b>Roll.</b> <code>FHE.randEuint8()</code> rolls ten dice onchain. They exist only as ciphertexts.</li>
              <li><b>Your cup.</b> Only your address is on the ACL for your five; you decrypt them with a signed request. Nobody else can.</li>
              <li><b>Hobb's cup.</b> Only the contract may compute on his five, and his nerve (1 or 2) is sealed too.</li>
              <li><b>Hobb answers.</b> He calls if your bid needs more than his count plus his nerve. Counting, comparing and the result all run on ciphertexts.</li>
              <li><b>Reveal.</b> Only after your bid is locked are the 13 values made public. Anyone settles with KMS signatures; <code>FHE.checkSignatures</code> rejects a forged result.</li>
            </ul>
            <p className="why">On a transparent chain Hobb's dice would be readable in storage, and you could bid the exact count every time.</p>
          </div>

          {record && (
            <div className="card">
              <h3>Your record</h3>
              <div className="rec"><span><b>{record.wins}</b>won</span><span><b>{record.losses}</b>lost</span><span><b>{record.streak}</b>streak</span><span><b>{record.best}</b>best</span></div>
              {roundId > 0 && <p className="muted">Round #{roundId}</p>}
            </div>
          )}

          <div className="card">
            <h3>Library ledger <small>{stats.rounds} rounds · {stats.players} {stats.players === 1 ? "player" : "players"}</small></h3>
            {board.length ? (
              <ol className="board">{board.map((b) => <li key={b.player} className={b.player === account ? 'me' : ''}><span className="mono">{short(b.player)}</span><span>{b.wins}–{b.losses}</span><span className="muted">best {b.best}</span></li>)}</ol>
            ) : <p className="muted">No rounds settled yet. Be the first.</p>}
          </div>

          {feed.length > 0 && (
            <div className="card">
              <h3>Last reveals</h3>
              <ul className="feed">{feed.map((r) => (
                <li key={r.tx}><a href={`${EXPLORER}/tx/${r.tx}`} target="_blank" rel="noreferrer">
                  <span className="mono">{short(r.player)}</span> bid {bidText(r.q, r.f)} · Hobb {r.hobbCalled ? 'called' : 'raised'} · {r.total} real · <b className={r.won ? 'w' : 'l'}>{r.won ? 'won' : 'lost'}</b>
                </a></li>
              ))}</ul>
            </div>
          )}

          <p className="foot">Contract <a className="mono" href={`${EXPLORER}/address/${CUPS}`} target="_blank" rel="noreferrer">{short(CUPS, 6)}</a> · Zama Developer Program, Season 5 · Hobb and the Library table come from <a href="https://crown.nerom.site" target="_blank" rel="noreferrer">Crown</a>.</p>
        </aside>
      </main>
    </div>
  );
}
