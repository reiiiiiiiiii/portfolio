import { useEffect, useRef, type ReactNode } from 'react';
import { SPOTS, usePress, type Side, type Spot } from '../press/context';

interface PrintProps {
  /** Which spot on the sheet this is: the picture dealt to it this visit is printed here. */
  spot: Spot;
  className?: string;
  /** A perch: the spot whose picture this one sits on top of (the press settles it onto that one). */
  onto?: Spot;
  /** A perch says itself which edge it hangs off (styles/print.css). */
  'data-side'?: Side;
  /** Anything with data-spot="u v" is pinned to that point of the picture. */
  children?: ReactNode;
}

/**
 * A window onto a picture, halftoned and printed plate by plate by the press. Where the
 * picture sits in it is set in the stylesheet (--zoom, --x, --y, --turn...).
 */
export function Print({ spot, className, onto, 'data-side': side, children }: PrintProps) {
  const { press, deal } = usePress();
  const art = deal[spot];
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(
    () => press.add(box.current!, canvas.current!, art, SPOTS.indexOf(spot), onto && SPOTS.indexOf(onto)),
    [press, art, spot, onto],
  );

  return (
    <div ref={box} className={className ? `print ${className}` : 'print'} data-art={art} data-side={side}>
      <canvas ref={canvas} />
      {children}
    </div>
  );
}
