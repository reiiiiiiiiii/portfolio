import { useEffect, useState, type ReactNode } from 'react';
import { dealer, dealPerches, dealPictures, dealSides, PressContext } from './context';
import { createPress } from './press';

// One press for the page, and this visit's deal: pictures to spots, spots to sides, and from
// the sides which perches are taken. Pictures (components/Print.tsx) join the press when they
// mount; it runs while this is mounted.
export function PressProvider({ children }: { children: ReactNode }) {
  const [value] = useState(() => {
    const random = dealer();
    const sides = dealSides(random);
    return { press: createPress(), deal: dealPictures(random), sides, perches: dealPerches(sides) };
  });

  useEffect(() => {
    value.press.start();
    return () => value.press.stop();
  }, [value]);

  return <PressContext value={value}>{children}</PressContext>;
}
