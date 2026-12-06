import { useEffect, useState, type ReactNode } from 'react';
import { dealPictures, PressContext } from './context';
import { createPress } from './press';

// One press for the page, and this visit's deal of pictures to spots. Pictures
// (components/Print.tsx) join the press when they mount; it runs while this is mounted.
export function PressProvider({ children }: { children: ReactNode }) {
  const [value] = useState(() => ({ press: createPress(), deal: dealPictures() }));

  useEffect(() => {
    value.press.start();
    return () => value.press.stop();
  }, [value]);

  return <PressContext value={value}>{children}</PressContext>;
}
