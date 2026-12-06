import { createContext, useCallback, useContext } from 'react';

// Printed words and small type (.ink, .fade) print once they are a little way into the
// screen: .on slides their plates into register (styles/ink.css). The hero's name and
// links sit on the bottom edge of the first screen, so inside <RevealAtOnce value> they
// print as soon as any of them shows.
//
// .on is toggled on the element directly, not through React state: nothing re-renders
// while scrolling. So a component using this must keep its className fixed.

const PAGE = '0px 0px -12% 0px';
const AT_ONCE = '0px';

export const RevealAtOnce = createContext(false);

const observers = new Map<string, IntersectionObserver>();
function observer(margin: string) {
  let o = observers.get(margin);
  if (!o) {
    o = new IntersectionObserver(
      (entries) => {
        for (const e of entries) e.target.classList.toggle('on', e.isIntersecting);
      },
      { rootMargin: margin },
    );
    observers.set(margin, o);
  }
  return o;
}

/** A ref for an element that prints when it scrolls into view. */
export function useReveal() {
  const atOnce = useContext(RevealAtOnce);
  return useCallback(
    (el: Element | null) => {
      if (!el) return;
      const o = observer(atOnce ? AT_ONCE : PAGE);
      o.observe(el);
      return () => o.unobserve(el);
    },
    [atOnce],
  );
}
