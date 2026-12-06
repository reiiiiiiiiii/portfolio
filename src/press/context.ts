import { createContext, useContext } from 'react';
import { pictureNames } from './pictures';
import type { Press } from './press';

// The spots on the sheet that hold a picture, top to bottom. A spot's placement is in
// the stylesheets and stays with the spot; its place in this list sets how it idles.
export const SPOTS = ['hero', 'orb', 'organizations', 'education', 'project-1', 'project-2', 'skills', 'links'] as const;
export type Spot = (typeof SPOTS)[number];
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

export const PressContext = createContext<{ press: Press; deal: Deal } | null>(null);

export function usePress() {
  const value = useContext(PressContext);
  if (!value) throw new Error('usePress needs a <PressProvider> above it');
  return value;
}
