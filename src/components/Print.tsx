import { useEffect, useRef, type ReactNode } from 'react';
import { SPOTS, usePress, type Spot } from '../press/context';

interface PrintProps {
  /** Which spot on the sheet this is: the picture dealt to it this visit is printed here. */
  spot: Spot;
  className?: string;
  /** Anything with data-spot="u v" is pinned to that point of the picture. */
  children?: ReactNode;
}

/**
 * A window onto a picture, halftoned and printed plate by plate by the press. Where the
 * picture sits in it is set in the stylesheet (--zoom, --x, --y, --turn...).
 */
export function Print({ spot, className, children }: PrintProps) {
  const { press, deal } = usePress();
  const art = deal[spot];
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => press.add(box.current!, canvas.current!, art, SPOTS.indexOf(spot)), [press, art, spot]);

  return (
    <div ref={box} className={className ? `print ${className}` : 'print'} data-art={art}>
      <canvas ref={canvas} />
      {children}
    </div>
  );
}
