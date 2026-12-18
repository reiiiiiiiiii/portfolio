import { createContext, useContext } from 'react';
import { config } from '../config';
import { pictureNames } from './pictures';
import type { Press } from './press';

// The spots on the sheet that hold a picture, top to bottom: one per section, then the
// perches (small pictures that sit on top of a section's big one, see dealPerches).
// A spot's placement is in the stylesheets and stays with the spot; its place in this
// list sets how it idles.
const MAIN = ['hero', 'orb', 'organizations', 'education', 'project-1', 'project-2', 'skills', 'links'] as const;
type MainSpot = (typeof MAIN)[number];

// A perch: a small picture on the same edge as a section's big one, just above it,
// in the stretch of that edge the section before leaves bare beside its words. The
// two read as one group. Each perch lists the pictures that would reach into its
// stretch from the same edge: it is only open when all of them were dealt the other.
const PERCHES = {
  organizations: ['orb'],
  education: ['organizations', 'orb'],
  'project-2': ['project-1'],
} as const satisfies Partial<Record<MainSpot, readonly MainSpot[]>>;
export type PerchHost = keyof typeof PERCHES;
const HOSTS = Object.keys(PERCHES) as PerchHost[];

export const SPOTS = [...MAIN, ...HOSTS.map((host) => `above-${host}` as const)] as const;
export type Spot = (typeof SPOTS)[number];
export type Deal = Record<Spot, string>;

// What the dealing below draws its luck from: numbers from 0 to 1. With a number set as
// the layout in config.ts they are the same ones every visit, so the deal is too.
export type Random = () => number;
export function dealer(): Random {
  if (config.layout === 'random') return Math.random;
  let a = Math.floor(config.layout);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// Every visit the pictures in art/ are shuffled and dealt to the spots, so no shape
// always sits in the same place. There are more pictures than spots: the ones left
// over sit this visit out. A picture's own correction (--art-zoom etc.) goes with the
// picture wherever it lands (styles/print.css).
export function dealPictures(random: Random): Deal {
  const deck = pictureNames();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return Object.fromEntries(SPOTS.map((spot, i) => [spot, deck[i % deck.length]])) as Deal;
}

// Every visit each section's spot is also dealt a side of the sheet: the edge its
// picture hangs off, with the words on the other side (the [data-side] rules in the
// stylesheets). The top and bottom spots hang off a corner on that side. The perches
// are not dealt one: they take the edge of the picture they sit on.
export type Side = 'left' | 'right';
export type Sides = Record<MainSpot, Side>;

// Spots whose picture reaches up beside the one before it: the two only fit from
// opposite edges, so these always take the other side. The rest are free: on the
// same edge as the spot before they are "stacked" ([data-stacked]), which a section
// that then needs more room can pick up in its stylesheet (Skills does).
const INTERLOCKED: ReadonlySet<MainSpot> = new Set<MainSpot>(['education', 'project-2', 'links']);

const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');
const toss = (random: Random): Side => (random() < 0.5 ? 'left' : 'right');

// Free spots toss a coin, but never three in a row down one edge.
export function dealSides(random: Random): Sides {
  const sides: Side[] = [];
  for (const [i, spot] of MAIN.entries()) {
    const last = sides[i - 1];
    if (!last) sides.push(toss(random));
    else if (INTERLOCKED.has(spot) || last === sides[i - 2]) sides.push(other(last));
    else sides.push(toss(random));
  }
  return Object.fromEntries(MAIN.map((spot, i) => [spot, sides[i]])) as Sides;
}

// Which perches hold a picture this visit follows from the sides: every one whose
// stretch of the edge came out bare. As the rules above stand that is always two,
// the one over the second project and one of the two higher up (which, and on which
// edge, changes with the deal), so the small pictures never crowd the sheet.
export function dealPerches(sides: Sides): PerchHost[] {
  return HOSTS.filter((host) => PERCHES[host].every((spot) => sides[spot] !== sides[host]));
}

export const PressContext = createContext<{ press: Press; deal: Deal; sides: Sides; perches: PerchHost[] } | null>(
  null,
);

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
