import { useEffect, useRef } from 'react';
import { config } from '../config';
import { usePress } from '../press/context';
import '../styles/far.css';

/**
 * The one huge, pale ribbon that curls down a long way behind the whole sheet
 * (press/far.ts). Its first curl comes in on the side the hero picture leaves free,
 * which is dealt every visit.
 */
export function Far() {
  return config.background.show ? <Ribbon /> : null;
}

function Ribbon() {
  const { press, sides } = usePress();
  const canvas = useRef<HTMLCanvasElement>(null);
  const mirror = sides.hero === 'left';
  useEffect(() => press.addFar(canvas.current!, mirror), [press, mirror]);

  return (
    <div className="far" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
