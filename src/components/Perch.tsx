import { usePress, type PerchHost } from '../press/context';
import { Print } from './Print';

/**
 * A small picture that sits on top of a section's big one, on the same edge, so the
 * two read as one group. Only there on the visits its perch is taken (dealPerches in
 * press/context.ts). Goes in the section that lays out the big picture; where it
 * starts from is in that section's stylesheet (.above-..., see styles/print.css), and
 * the press lets it drop from there onto whatever picture was dealt under it.
 */
export function Perch({ above }: { above: PerchHost }) {
  const { perches, sides } = usePress();
  if (!perches.includes(above)) return null;
  return <Print spot={`above-${above}`} onto={above} className={`perch above-${above}`} data-side={sides[above]} />;
}
