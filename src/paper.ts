import { useCallback, useRef } from 'react';
import { usePress } from './press/context';
import type { Press } from './press/press';

// Light or dark paper. index.html picks one before anything is drawn (the last choice,
// else the system setting); the paper button in the corner (components/PaperButton.tsx)
// and the button over the orb switch it.

const root = document.documentElement;
const STORE = 'spread-paper';

// The browser's own bars take the paper colour.
export function syncThemeColor() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--paper').trim();
}

function setPaper(name: 'light' | 'dark', press: Press) {
  root.dataset.theme = name;
  try {
    localStorage.setItem(STORE, name);
  } catch {
    // private mode: the choice just isn't remembered
  }
  syncThemeColor();
  press.retheme();
}

/**
 * Switches the paper. Everything un-prints (.reprint in styles/ink.css, press.cover = 0),
 * the paper and inks are swapped while the sheet is bare, then everything prints again.
 */
export function usePaperSwitch() {
  const { press } = usePress();
  const changing = useRef(false);

  return useCallback(() => {
    if (changing.current) return;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setPaper(next, press);

    changing.current = true;
    root.classList.add('reprint');
    press.cover = 0;
    setTimeout(() => {
      setPaper(next, press);
      root.classList.remove('reprint');
      press.cover = 1;
      changing.current = false;
    }, 420);
  }, [press]);
}
