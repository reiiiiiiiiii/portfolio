// The far ribbon: one huge strip of paper, curling down behind the whole sheet from
// above the top to below the foot, a long way back. Like hills on a hazy day it has
// lost almost all its colour: one pale ink (--far-ink), fine dots, and only the parts
// the light falls on; the rest melts into the paper. It moves much less than the page
// when you scroll, which is what puts it so far back.
//
// No image file: the ribbon is a strip cut from a tall, slightly bent tube (strip()).
// It is lit once into a coarse grid of tones, which is then printed as dots on one tall
// canvas. After that only the canvas is moved, so it costs nothing per frame.
//
// Everything to tune is in config.ts, under `background`.

import { config } from '../config';

const SCROLL = config.background.scrollSpeed;
const DRIFT = config.background.drift;
const TURN = Math.max(0.2, config.background.curlLength); // ribbon widths (--far-size) down per full curl
const INSIDE = config.background.inside;

const STEP = 9; // px between the tones of the grid
const BLEED = DRIFT + 15; // px the canvas runs past the screen on every side, room to drift
const LIGHT = [-0.7, 0.62, 0.36];
const ANGLE = (30 * Math.PI) / 180; // of the dot screen

const len = Math.hypot;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// The tube at v (how far down, in ribbon widths): where its middle is from the middle of
// the screen, its radius, which way the strip faces (0 = us) and half of how far the
// strip reaches round it, radians. Slow waves that do not repeat together, so no two
// curls are alike.
function strip(v: number) {
  return {
    middle: 0.13 * Math.sin(v * 2.3 + 0.4) + 0.05 * Math.sin(v * 4.1),
    radius: 0.46 + 0.07 * Math.sin(v * 3.1 + 1.2),
    turn: -1 + (v / TURN) * 2 * Math.PI + 0.45 * Math.sin(v * 2.7),
    half: 1.08 + 0.2 * Math.sin(v * 1.9 + 2),
  };
}

// How much ink each point of a w x h px window takes, 0..1, row by row from the top.
// `size` is the ribbon's width in px, `flip` 1 or -1 (mirrored).
function tones(w: number, h: number, size: number, flip: number) {
  const cols = Math.ceil(w / STEP) + 1;
  const rows = Math.ceil(h / STEP) + 1;
  const out = new Float32Array(cols * rows);
  const near = new Float32Array(cols);
  const L = len(...LIGHT);
  const e = 0.01;

  for (let j = 0; j < rows; j++) {
    const v = (j * STEP) / size;
    const s = strip(v);
    const s2 = strip(v + e);
    const lean = (s2.middle - s.middle) / e;
    const swell = (s2.radius - s.radius) / e;
    const haze = 0.8 + 0.2 * Math.sin(v * 2.1 + 1);
    near.fill(-9);
    const n = Math.ceil(((size * s.radius * 2 * s.half) / STEP) * 2.5);
    for (let k = 0; k <= n; k++) {
      const a = s.turn + s.half * ((2 * k) / n - 1);
      const x = Math.sin(a);
      const z = Math.cos(a);
      const i = Math.round((w / 2 + flip * size * (s.middle + s.radius * x)) / STEP);
      if (i < 0 || i >= cols || z * s.radius <= near[i]) continue;
      near[i] = z * s.radius;
      // The tube's surface faces out; where we look at its inside, the other way.
      const side = z < 0 ? -1 : 1;
      const down = lean * x + swell; // how much the surface looks up or down
      const facing = (side * (flip * x * LIGHT[0] + down * LIGHT[1] + z * LIGHT[2])) / (L * len(x, down, z));
      out[j * cols + i] = mix(0.2, 1, clamp01((facing + 0.45) / 1.45) ** 1.5) * haze * (side < 0 ? INSIDE : 1);
    }
  }

  // Softened a little, so no edge is crisp at that distance.
  const soft = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      let sum = 0;
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const jj = Math.min(rows - 1, Math.max(0, j + b));
          const ii = Math.min(cols - 1, Math.max(0, i + a));
          sum += out[jj * cols + ii] * (2 - Math.abs(a)) * (2 - Math.abs(b));
        }
      }
      soft[j * cols + i] = sum / 16;
    }
  }
  return { soft, cols, rows };
}

export interface FarRibbon {
  /** Print it again: the window, the page's length or the paper has changed. */
  print(): void;
  /** Put it where it belongs at time t (seconds) with the page scrolled to y px. */
  move(t: number, y: number): void;
}

/**
 * The ribbon on its canvas, which must sit in the top left corner of an element that
 * fills the screen. `mirror` turns it left to right; `still` leaves out the idle motion.
 */
export function createFarRibbon(canvas: HTMLCanvasElement, mirror: boolean, still: boolean): FarRibbon {
  return {
    print() {
      const screen = canvas.parentElement!;
      const css = getComputedStyle(canvas);
      const ctx = canvas.getContext('2d');
      const w = screen.clientWidth + 2 * BLEED;
      // All of it that ever comes past: one screen, plus what scrolling brings up.
      const range = document.documentElement.scrollHeight - innerHeight;
      const h = screen.clientHeight + Math.ceil(range * SCROLL) + 2 * BLEED;
      if (!ctx || !screen.clientWidth) return;

      const size = (screen.clientWidth * (parseFloat(css.getPropertyValue('--far-size')) || 100)) / 100;
      const { soft, cols, rows } = tones(w, h, size, mirror ? -1 : 1);

      const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(9e6 / (w * h)));
      canvas.width = Math.round(w * k); // also wipes it
      canvas.height = Math.round(h * k);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.scale(k, k);
      ctx.fillStyle = css.color;

      const cell = parseFloat(css.getPropertyValue('--far-cell')) || 5.5;
      const c = Math.cos(ANGLE);
      const s = Math.sin(ANGLE);
      // Along every slanted row of dots that crosses the canvas.
      const from = Math.floor((-s * w) / cell);
      const to = Math.ceil((c * h) / cell);
      for (let b = from; b <= to; b++) {
        const y0 = c * b * cell;
        const x0 = -s * b * cell;
        const first = Math.ceil(Math.max(-x0 / c, -y0 / s) / cell);
        const last = Math.floor(Math.min((w - x0) / c, (h - y0) / s) / cell);
        ctx.beginPath();
        for (let a = first; a <= last; a++) {
          const x = x0 + c * a * cell;
          const y = y0 + s * a * cell;
          const i = Math.min(cols - 2, Math.floor(x / STEP));
          const j = Math.min(rows - 2, Math.floor(y / STEP));
          const p = j * cols + i;
          const fx = x / STEP - i;
          const v = mix(mix(soft[p], soft[p + 1], fx), mix(soft[p + cols], soft[p + cols + 1], fx), y / STEP - j);
          const r = cell * 0.62 * Math.sqrt(v);
          if (r < 0.3) continue;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    },
    move(t, y) {
      const dx = still ? 0 : DRIFT * Math.sin(t * 0.13);
      const dy = still ? 0 : DRIFT * Math.cos(t * 0.1);
      const x = dx - BLEED;
      canvas.style.transform = `translate3d(${x.toFixed(2)}px, ${(dy - BLEED - y * SCROLL).toFixed(2)}px, 0)`;
    },
  };
}
