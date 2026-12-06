import { createContext, useContext } from 'react';
import { pictureNames } from './pictures';
import type { Press } from './press';

// The spots on the sheet that hold a picture, top to bottom: one per section, then the
// extras (small pictures that only fill a bare patch). A spot's placement is in the
// stylesheets and stays with the spot; its place in this list sets how it idles.
const MAIN = ['hero', 'orb', 'organizations', 'education', 'project-1', 'project-2', 'skills', 'links'] as const;
const EXTRA = ['aside'] as const;
export const SPOTS = [...MAIN, ...EXTRA] as const;
export type Spot = (typeof SPOTS)[number];
type MainSpot = (typeof MAIN)[number];
export type Deal = Record<Spot, string>;

// Every visit the pictures in art/ are shuffled and dealt to the spots, so no shape
// always sits in the same place. There are more pictures than spots: the ones left
// over sit this visit out. A picture's own correction (--art-zoom etc.) goes with the
// picture wherever it lands (styles/print.css).
export function dealPictures(): Deal {
  const deck = pictureNames();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return Object.fromEntries(SPOTS.map((spot, i) => [spot, deck[i % deck.length]])) as Deal;
}

// Every visit each section's spot is also dealt a side of the sheet: the edge its
// picture hangs off, with the words on the other side (the [data-side] rules in the
// stylesheets). The top and bottom spots hang off a corner on that side. The extras
// are not dealt one: they take whichever edge their section leaves bare.
export type Side = 'left' | 'right';
export type Sides = Record<MainSpot, Side>;

// Spots whose picture reaches up beside the one before it: the two only fit from
// opposite edges, so these always take the other side. The rest are free: on the
// same edge as the spot before they are "stacked" ([data-stacked]), which a section
// that then needs more room can pick up in its stylesheet (Skills does).
const INTERLOCKED: ReadonlySet<MainSpot> = new Set<MainSpot>(['education', 'project-2', 'links']);

const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');
const toss = (): Side => (Math.random() < 0.5 ? 'left' : 'right');

// Free spots toss a coin, but never three in a row down one edge.
export function dealSides(): Sides {
  const sides: Side[] = [];
  for (const [i, spot] of MAIN.entries()) {
    const last = sides[i - 1];
    if (!last) sides.push(toss());
    else if (INTERLOCKED.has(spot) || last === sides[i - 2]) sides.push(other(last));
    else sides.push(toss());
  }
  return Object.fromEntries(MAIN.map((spot, i) => [spot, sides[i]])) as Sides;
}

export const PressContext = createContext<{ press: Press; deal: Deal; sides: Sides } | null>(null);

export function usePress() {
  const value = useContext(PressContext);
  if (!value) throw new Error('usePress needs a <PressProvider> above it');
  return value;
}

/**
 * Spread onto the element that lays a spot out: says which side its picture is on
 * (data-side), which side the picture before it is on (data-after), and marks the
 * two being on the same edge (data-stacked), so a section can set itself against
 * what is above it.
 */
export function usePlace(spot: MainSpot) {
  const { sides } = usePress();
  const before = MAIN[MAIN.indexOf(spot) - 1];
  return {
    'data-side': sides[spot],
    'data-after': before && sides[before],
    'data-stacked': before && sides[before] === sides[spot] ? '' : undefined,
  };
}
