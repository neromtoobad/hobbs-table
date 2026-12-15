import { NEAR_MARK } from './realm/near.ts';
import { OFFLINE } from './realm/offline.ts';
import { CUPS, EXPLORER } from './zama/table.ts';

/** The realm's crown mark, in the current text colour. */
export function NearMark({ size = 14 }: { size?: number }) {
  return <svg className="near-mark" width={size} height={size} viewBox="0 0 90 90" aria-hidden="true"><path d={NEAR_MARK} fill="currentColor" /></svg>;
}

/** The Zama wordmark on Zama yellow: where the realm's confidential table lives (the Zama Protocol, on Sepolia). */
export function RobinhoodChain({ h = 20, href = `${EXPLORER}/address/${CUPS}` }: { h?: number; href?: string }) {
  return (
    <a className="zama-badge" style={{ ['--h' as string]: `${h}px` }} href={href} target="_blank" rel="noreferrer" title="Hobb's sealed table: SealedCups on Sepolia">
      <img src="/zama-wordmark.svg" alt="Zama" />
    </a>
  );
}
export const ZamaMark = RobinhoodChain;

/** Where the realm's confidential contract lives, for the header. */
export function NearPill() {
  void OFFLINE;
  return (
    <span className="near-pill zama-pill">
      <ZamaMark h={20} />
      <span className="net">Sepolia</span>
      <span className="arb">FHE</span>
    </span>
  );
}
