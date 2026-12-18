// The press: every .print element is a window onto one picture from art/, printed
// the way a risograph would. The picture is split into three ink plates, each drawn
// as halftone dots at its own angle, and the plates are laid down one after another
// as the element scrolls into view. While nothing else happens the picture sways and
// floats a little underneath the dot screen and the plates wander, so the print never
// sits still.
//
// Light paper: inks are multiplied (more ink = darker). Dark paper: light inks that
// add up (more ink = brighter) print the picture as it is, like a photograph of the
// object on black: its shadows stay dark, its highlights light up, and the white
// backdrop it was rendered on is left bare (each picture's matte, pictures.ts). Dots
// are heavy on light paper, so plates merge into solid layers of colour; on dark
// paper only the brightest parts are that heavy, or every dark colour would print
// pale (shaders.ts). The ink colours, the paper colour and which of the two papers
// it is come from the stylesheet (--ink-a/b/c, --paper and --blend in styles/base.css).
//
// Pictures lie on top of the type. The canvas is see-through where no ink is, and each
// dot is painted as it would print on bare paper, so it covers whatever words are under
// it; on bare paper the result is exactly the overprint described above.
//
// A picture that is nearly all one hue (all orange, all blue...) would print in nearly
// one ink. Those get a hue gradient: the hue turns from one side of the picture to the
// other and between its shadows and its highlights (HUE_SWEEP). Measured when the
// picture loads (pictures.ts), so pictures that already have several hues are left as drawn.
//
// Where a picture sits inside its element is set in the stylesheets too, with plain numbers:
//   --zoom     1 = the whole picture fits the element, 2 = twice that size (cut off)
//   --x --y    where the picture's middle sits in the element, 0..1 (default 0.5 0.5)
//   --turn     degrees, clockwise
//   --art-zoom --art-turn   the same, but set per picture ([data-art=...]): multiplied
//              onto --zoom / added to --turn, wherever the picture is dealt
//   --art-ink  per picture: more ink than the picture itself asks for (1 = as drawn),
//              for pale things like clear glass: deeper colour on either paper.
//              Below 1 (less ink) only counts on light paper
//   --art-shade  per picture: colour for shadows that are plain grey (0 = as drawn,
//              1 = full), in hues that roll across the picture like a pearl's
//   --art-sweep  per picture: how much of the one-hue gradient it gets (1 = all of
//              HUE_SWEEP, 0 = none, for a picture meant to stay its own colour)
//   --sway     degrees it swings back and forth when idle
//   --pivot-x --pivot-y   the point of the picture it swings around, 0..1
//   --twist    degrees each ink plate is wound around the picture's middle when idle,
//              one plate after the other, so the colours spiral round it (default 0)
//   --cell     halftone dot spacing in CSS pixels (set once for the whole page)
//
// A small picture can sit on top of a big one (a perch, add(..., onto)). Which two
// pictures meet there is dealt every visit, so the press settles the small one: it
// measures both pictures' ink and lets the small one drop from where the stylesheet
// puts it until the two are a set distance apart, whatever their shapes. From then
// on it floats along with the picture under it, so that distance holds. On the
// small picture's element:
//   --gap      how near its ink may come to the ink of the picture under it, in vw
//   --reach    the furthest it may drop, in vw
//   --drop     set by the press: how far it dropped (the stylesheet adds it to top)
//
// Most of what there is to tune is in config.ts, under `pictures` and `motion`:
//   REST / FAR / HOVER   how far the plates sit out of register at rest (inkOffset),
//                        before printing, and under the mouse (hoverSpread)
//   DRIFT                how far each plate wanders by itself when idle
//   IDLE                 how lively the plates are when idle (wander, twist and their
//                        slow breathing on pictures and text), 1 = calm
//   SWING                how far the pictures swing when idle, times each spot's --sway
//   FLOAT                how far each picture floats about when idle, as a share of its size
//   GROW                 how much each picture slowly swells and shrinks when idle
//   HUE_SWEEP            how far a one-hue picture's hue turns either way, degrees
//
// This file knows nothing about React: components/Print.tsx hands each picture's
// element to the press with press.add(), and PressProvider starts and stops it.

import { config } from '../config';
import { createFarRibbon, type FarRibbon } from './far';
import { loadPicture, type Picture } from './pictures';
import { FRAG, VERT } from './shaders';

type Pair = [number, number];
type Rgb = [number, number, number];

const ANGLES = [15, 75, 0].map((d) => (d * Math.PI) / 180);
const { pictures: LOOK, motion: MOTION } = config;
const times = (pairs: Pair[], k: number) => pairs.map(([x, y]): Pair => [x * k, y * k]);
const REST = times([[-4, 1.5], [5, -3], [-2, 5]], LOOK.inkOffset); // px, always there: the plates sit visibly apart
const FAR: Pair[] = [[-26, 10], [30, -18], [-14, -30]]; // px, where a plate starts before it lands
const HOVER = times([[-7, 3], [8, -5], [-3, -8]], LOOK.hoverSpread); // px, extra spread under the mouse
const DRIFT = 2.4; // px
const IDLE = MOTION.inkWander;
const SWING = 1.4 * MOTION.swing;
const FLOAT = MOTION.float / 100; // ± this share of the picture's shorter side, each way (a little more up and down)
const GROW = MOTION.swell / 100; // ± this share of the picture's size, around its pivot
const HUE_SWEEP = LOOK.hueRange; // degrees
const MAX_PIXELS = 3.2e6; // biggest canvas we are willing to fill every frame

const UNIFORMS = ['uRes', 'uCell', 'uProg', 'uOff[0]', 'uInk[0]', 'uAng[0]', 'uVu', 'uVv', 'uDark', 'uTwist', 'uAspect', 'uGain', 'uSweep', 'uShade', 'uPaper', 'uMatte'] as const;
type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const rad = (deg: number) => (deg * Math.PI) / 180;

export interface Theme {
  inks: [Rgb, Rgb, Rgb];
  paper: Rgb;
  dark: boolean;
}

interface Placement {
  zoom: number;
  x: number;
  y: number;
  turn: number;
  sway: number;
  pivotX: number;
  pivotY: number;
  twist: number;
  ink: number;
  shade: number;
  sweep: number;
  cell: number;
}

// One printed picture: the element, the canvas inside it, and the picture dealt to it.
class PictureWindow {
  shown: number; // eased 0..1, follows the scroll position
  hover = 0;
  visible = false;
  mouse: Pair | null = null; // the mouse in window px, null for touch and pens
  host: PictureWindow | null = null; // a perch: the picture it sits on (the two float as one)
  private pic: Picture | null = null;
  private theme: Theme | null = null;
  private place!: Placement;
  private scale = 1;
  private w = 0;
  private h = 0;
  private last = { t: 0, live: [0, 0] as Pair, cover: 1 };
  private readonly gl: WebGLRenderingContext | null;
  private u!: Uniforms;
  private gpu: {
    program: WebGLProgram;
    buffer: WebGLBuffer | null;
    texture: WebGLTexture | null;
    matte: WebGLTexture | null;
  } | null = null;
  private readonly observers: (ResizeObserver | IntersectionObserver)[];
  private gone = false;

  constructor(
    readonly el: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
    art: string,
    readonly index: number,
    private readonly still: boolean,
    loaded: () => void,
  ) {
    this.shown = still ? 1 : 0;
    const gl = (this.gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true }));
    if (gl) this.setUp(gl);
    else el.classList.add('flat'); // no WebGL: the picture is drawn plainly in resize()

    loadPicture(art)
      .then((pic) => {
        if (this.gone) return;
        this.pic = pic;
        if (gl && this.gpu) {
          // Unit 0: the picture. Unit 1: its matte (object vs backdrop, for dark paper).
          const upload = (unit: number, image: HTMLCanvasElement, format: number) => {
            const texture = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            return texture;
          };
          this.gpu.matte = upload(1, pic.matte, gl.ALPHA);
          this.gpu.texture = upload(0, pic.canvas, gl.RGB);
        }
        this.resize();
        loaded();
      })
      .catch((err: Error) => console.error(err.message));

    const sized = new ResizeObserver(() => this.resize());
    sized.observe(el);
    const seen = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting), { rootMargin: '10%' });
    seen.observe(el);
    this.observers = [sized, seen];
  }

  // Stop printing: the element is leaving the page (or React is re-mounting it).
  dispose() {
    this.gone = true;
    for (const o of this.observers) o.disconnect();
    const { gl, gpu } = this;
    if (gl && gpu) {
      gl.deleteTexture(gpu.texture);
      gl.deleteTexture(gpu.matte);
      gl.deleteBuffer(gpu.buffer);
      gl.deleteProgram(gpu.program);
    }
    this.gpu = null;
    this.el.classList.remove('flat');
  }

  private setUp(gl: WebGLRenderingContext) {
    const program = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, text);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(program, sh);
      gl.deleteShader(sh); // freed with the program
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    gl.useProgram(program);
    this.u = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Uniforms;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1fv(this.u['uAng[0]'], ANGLES);
    gl.uniform1i(this.u.uMatte, 1);
    this.gpu = { program, buffer, texture: null, matte: null };
  }

  // rightNow = draw this instant (needed when the paper changes, or the canvas would
  // show its old bare colour for a frame). Without it the next frame picks it up.
  setTheme(theme: Theme, rightNow: boolean) {
    this.theme = theme;
    const { gl } = this;
    if (gl && this.gpu) {
      gl.uniform3fv(this.u['uInk[0]'], theme.inks.flat());
      gl.uniform1f(this.u.uDark, theme.dark ? 1 : 0);
      gl.uniform3fv(this.u.uPaper, theme.paper);
    }
    if (!gl && this.pic && this.w) this.drawFlat(this.pic);
    if (rightNow) this.redraw();
  }

  resize() {
    const { el, canvas, gl } = this;
    if (this.gone) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;

    const css = getComputedStyle(el);
    const num = (name: string, fallback: number) => {
      const v = parseFloat(css.getPropertyValue(name));
      return Number.isFinite(v) ? v : fallback;
    };
    // --zoom / --turn belong to the spot; --art-zoom / --art-turn to the picture, so a
    // picture keeps its own correction wherever it is dealt (styles/print.css).
    this.place = {
      zoom: num('--zoom', 1) * num('--art-zoom', 1) * LOOK.size,
      x: num('--x', 0.5),
      y: num('--y', 0.5),
      turn: num('--turn', 0) + num('--art-turn', 0),
      sway: num('--sway', 1),
      pivotX: num('--pivot-x', 0.5),
      pivotY: num('--pivot-y', 1),
      twist: num('--twist', 0),
      ink: num('--art-ink', 1),
      shade: num('--art-shade', 0),
      sweep: num('--art-sweep', 1),
      cell: num('--cell', 5.5),
    };

    // Canvas pixels per CSS pixel: sharp, but never more pixels than MAX_PIXELS.
    this.scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
    this.w = w;
    this.h = h;
    const cw = Math.round(w * this.scale);
    const ch = Math.round(h * this.scale);
    if (cw !== canvas.width || ch !== canvas.height) {
      canvas.width = cw;
      canvas.height = ch;
      if (gl) gl.viewport(0, 0, cw, ch);
    }

    // Anything inside the element with data-spot="u v" is pinned to that point of the picture.
    if (this.pic) {
      const L = this.layout(this.pic);
      const c = Math.cos(rad(this.place.turn));
      const s = Math.sin(rad(this.place.turn));
      for (const spot of el.querySelectorAll<HTMLElement>('[data-spot]')) {
        const [u, v] = spot.dataset.spot!.split(' ').map(Number);
        const lx = (u - 0.5) * L.pw;
        const ly = (v - 0.5) * L.ph;
        spot.style.left = `${L.cx + c * lx - s * ly}px`;
        spot.style.top = `${L.cy + s * lx + c * ly}px`;
      }
    }

    if (gl) this.redraw();
    else if (this.pic) this.drawFlat(this.pic);
  }

  // Where the picture sits in the element, in CSS px: its size, its middle, and the
  // pivot it swings around (measured from the middle, before turning).
  private layout(pic: Picture) {
    const { w, h, place } = this;
    const fit = Math.min(w / pic.w, h / pic.h) * place.zoom;
    const pw = pic.w * fit;
    const ph = pic.h * fit;
    return { pw, ph, cx: w * place.x, cy: h * place.y, lpx: (place.pivotX - 0.5) * pw, lpy: (place.pivotY - 0.5) * ph };
  }

  // The edge of the picture's ink where it lies at rest (turned, not swung), in window
  // px: x, y, x, y... Null until the picture has loaded and its element is laid out.
  ink(): Float32Array | null {
    const { pic, el } = this;
    if (!pic || !this.w || !el.clientWidth) return null;
    const L = this.layout(pic);
    const rect = el.getBoundingClientRect();
    const k = L.pw / pic.w;
    const c = Math.cos(rad(this.place.turn)) * k;
    const s = Math.sin(rad(this.place.turn)) * k;
    const points = new Float32Array(pic.outline.length);
    for (let i = 0; i < points.length; i += 2) {
      const x = pic.outline[i] - pic.w / 2;
      const y = pic.outline[i + 1] - pic.h / 2;
      points[i] = rect.left + L.cx + c * x - s * y;
      points[i + 1] = rect.top + L.cy + s * x + c * y;
    }
    return points;
  }

  // How far the picture has floated from its place at time t, in px. A perch goes
  // wherever the picture under it goes, so the gap between the two holds.
  private floated(t: number): Pair {
    const { host, pic } = this;
    if (host && !host.gone && host.pic && host.w) return host.floated(t);
    if (this.still || !pic) return [0, 0];
    const L = this.layout(pic);
    const far = FLOAT * Math.min(L.pw, L.ph);
    const phase = this.index * 1.7;
    return [
      far * (Math.sin(t * 0.43 + phase) * 0.75 + Math.sin(t * 0.19 + phase * 1.9) * 0.25),
      far * 1.2 * (Math.cos(t * 0.51 + phase * 1.3) * 0.75 + Math.cos(t * 0.23 + phase * 0.7) * 0.25),
    ];
  }

  // Draw again right now with the same inputs as last time (after a resize or a
  // change of paper, so the canvas never shows a stale or empty frame).
  private redraw() {
    this.draw(this.last.t, 0, this.last.live, this.last.cover, true);
  }

  // t = seconds, live = [x, y] px that scrolling, the mouse and idling currently knock
  // the plates by, cover = 0 while the paper is being changed (everything un-prints).
  draw(t: number, dt: number, live: Pair, cover: number, force: boolean) {
    const { gl, el, theme, pic } = this;
    this.last = { t, live, cover };
    if (!gl || !theme || !this.gpu) return;
    if (!pic || !this.w) {
      if (force) gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    if (!this.visible && !force) return;

    const k = this.scale;
    const place = this.place;
    const L = this.layout(pic);
    const rect = el.getBoundingClientRect();

    // 0 when the element's top edge reaches the bottom of the window, 1 once most of it is in view.
    const reach = Math.min(innerHeight * 0.75, rect.height * 0.8);
    const target = this.still ? 1 : clamp01((innerHeight - rect.top - rect.height * 0.1) / reach) * cover;
    this.shown += (target - this.shown) * (1 - Math.exp(-dt * (cover ? 2.2 : 11)));

    // Idle: the picture swings around its pivot, floats about in a slow loop that
    // never quite repeats (further for a bigger picture) and slowly swells and
    // shrinks a hair around the pivot (so the edge it runs off stays put).
    const phase = this.index * 1.7;
    const idle = this.still ? 0 : IDLE;
    const swing = (this.still ? 0 : SWING) * place.sway * (Math.sin(t * 0.48 + phase) * 0.7 + Math.sin(t * 0.2 + phase * 2.1) * 0.3);
    const grow = 1 + (this.still ? 0 : GROW) * Math.sin(t * 0.23 + phase * 0.8);
    const [bobX, bobY] = this.floated(t);

    // The pivot stays where the turned (not yet swung) picture puts it.
    const c0 = Math.cos(rad(place.turn));
    const s0 = Math.sin(rad(place.turn));
    const px = L.cx + c0 * L.lpx - s0 * L.lpy + bobX;
    const py = L.cy + s0 * L.lpx + c0 * L.lpy + bobY;
    const c = Math.cos(rad(place.turn + swing));
    const s = Math.sin(rad(place.turn + swing));

    // The plates spread a little when the mouse is over the picture.
    const mx = this.mouse ? this.mouse[0] - rect.left - L.cx : Infinity;
    const my = this.mouse ? this.mouse[1] - rect.top - L.cy : Infinity;
    const near = Math.hypot(mx, my) < Math.min(L.pw, L.ph) * 0.36 ? 1 : 0;
    this.hover += (near - this.hover) * (1 - Math.exp(-dt * 6));

    const prog: number[] = [];
    const off: number[] = [];
    for (let i = 0; i < 3; i++) {
      const p = clamp01(this.shown * 1.7 - i * 0.35); // plates start one after another
      const away = (1 - p) ** 3;
      const spread = [1, -0.8, 0.6][i];
      const wanderX = idle * DRIFT * Math.sin(t * 0.6 + i * 2.1 + phase);
      const wanderY = idle * DRIFT * Math.cos(t * 0.47 + i * 1.3 + phase);
      prog.push(p);
      off.push(
        (REST[i][0] + FAR[i][0] * away + HOVER[i][0] * this.hover + live[0] * spread + wanderX) * k,
        -(REST[i][1] + FAR[i][1] * away + HOVER[i][1] * this.hover + live[1] * spread + wanderY) * k,
      );
    }

    // Idle, for pictures with --twist: the three plates take turns winding a hair
    // around the picture's middle. They always cancel out, so the picture itself
    // stays put and only its colours spiral.
    const wind = [0, 1, 2].map((i) => idle * rad(place.twist) * Math.sin(t * 0.5 + (i * 2 * Math.PI) / 3 + phase));

    const u = this.u;
    gl.uniform3fv(u.uTwist, wind);
    gl.uniform1f(u.uAspect, pic.w / pic.h);
    gl.uniform1f(u.uGain, place.ink);
    gl.uniform1f(u.uShade, place.shade);
    gl.uniform1f(u.uSweep, rad(HUE_SWEEP) * pic.oneHue * place.sweep);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uCell, place.cell * k);
    gl.uniform3fv(u.uProg, prog);
    gl.uniform2fv(u['uOff[0]'], off);
    // Canvas px (origin bottom left) -> page px in the element -> un-swing around the pivot -> picture uv.
    const pw = L.pw * grow;
    const ph = L.ph * grow;
    gl.uniform3f(u.uVu, c / (k * pw), -s / (k * pw), (L.lpx * grow - c * px + s * (this.h - py)) / pw + 0.5);
    gl.uniform3f(u.uVv, -s / (k * ph), -c / (k * ph), (L.lpy * grow + s * px + c * (this.h - py)) / ph + 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // No WebGL: the plain picture, placed the same way but not printed. Light paper:
  // on white, which styles/print.css multiplies into the paper. Dark paper: only the
  // object, cut from its backdrop with the matte.
  private drawFlat(pic: Picture) {
    const { canvas, place } = this;
    const L = this.layout(pic);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dark = this.theme?.dark ?? false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fff';
    if (dark) ctx.clearRect(0, 0, canvas.width, canvas.height);
    else ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(this.scale, this.scale);
    ctx.translate(L.cx, L.cy);
    ctx.rotate(rad(place.turn));
    if (dark) {
      ctx.drawImage(pic.matte, -L.pw / 2, -L.ph / 2, L.pw, L.ph);
      ctx.globalCompositeOperation = 'source-in';
    }
    ctx.drawImage(pic.canvas, -L.pw / 2, -L.ph / 2, L.pw, L.ph);
    ctx.globalCompositeOperation = 'source-over';
  }
}

// How far the outline `small` can drop (px, 0..reach) before any of it comes within
// `gap` px of the outline `big` under it.
function dropOnto(small: Float32Array, big: Float32Array, gap: number, reach: number): number {
  const clear = (drop: number) => {
    for (let i = 0; i < small.length; i += 2) {
      const x = small[i];
      const y = small[i + 1] + drop;
      for (let j = 0; j < big.length; j += 2) {
        if ((x - big[j]) ** 2 + (y - big[j + 1]) ** 2 < gap * gap) return false;
      }
    }
    return true;
  };
  if (clear(reach)) return reach;
  if (!clear(0)) return 0;
  let lo = 0;
  let hi = reach;
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2;
    if (clear(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

function readTheme(): Theme {
  const css = getComputedStyle(document.documentElement);
  const ink = (name: string): Rgb => {
    const hex = css.getPropertyValue(name).trim().replace('#', '');
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
  };
  return {
    inks: [ink('--ink-a'), ink('--ink-b'), ink('--ink-c')],
    paper: ink('--paper'),
    dark: css.getPropertyValue('--blend').trim() === 'screen',
  };
}

export interface Press {
  /** 0 = everything un-prints; set it back to 1 to print again. */
  cover: number;
  /** Call right after the paper changes in CSS: re-inks every picture at once. */
  retheme(): void;
  /**
   * Print the picture `art` in `el`, onto `canvas` (a child of it). `index` is the
   * picture's place on the page, so neighbours idle out of step. `onto` is the index
   * of the picture this one sits on top of, if it is a perch: the press settles it
   * onto that one (see the top of this file). Returns a function that stops printing it.
   */
  add(el: HTMLElement, canvas: HTMLCanvasElement, art: string, index: number, onto?: number): () => void;
  /**
   * Print the far ribbon (far.ts) on `canvas`, mirrored or not. Returns a function
   * that takes it off again.
   */
  addFar(canvas: HTMLCanvasElement, mirror: boolean): () => void;
  /** Start the frame loop and listen to the mouse, scrolling and resizing. */
  start(): void;
  /** Stop all of that again. */
  stop(): void;
}

// Makes a press. Nothing runs until start(): pictures can be added before or after.
export function createPress(): Press {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prints = new Set<PictureWindow>();
  const perched = new Map<PictureWindow, number>(); // a small picture -> the index of the one under it
  const root = document.documentElement;
  let theme: Theme | null = null;
  let far: FarRibbon | null = null;

  const mouse: Pair = [0, 0]; // -1..1 from the middle of the window
  let pointer: Pair | null = null; // the mouse in window px, null for touch and pens
  let lastY = 0;
  let speed = 0; // eased scroll speed, px per frame
  let last = 0;
  let lastVars = '';
  let raf = 0;

  const onPointer = (e: PointerEvent) => {
    mouse[0] = (e.clientX / innerWidth) * 2 - 1;
    mouse[1] = (e.clientY / innerHeight) * 2 - 1;
    pointer = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null;
    for (const p of prints) p.mouse = pointer;
  };
  const onResize = () => {
    prints.forEach((p) => p.resize());
    settle();
  };

  // Every perched picture is measured where the stylesheet puts it (no --drop) and
  // dropped onto the picture under it. Run again whenever either could have changed:
  // a picture loaded, the window was resized. Nothing happens while one of the two
  // is not there yet or not laid out (perches are left out on narrow screens).
  function settle() {
    const vw = innerWidth / 100;
    for (const [small, onto] of perched) {
      small.el.style.removeProperty('--drop');
      const under = [...prints].find((p) => p.index === onto);
      small.host = under ?? null;
      const ink = small.ink();
      const inkUnder = under?.ink();
      if (!ink || !inkUnder) continue;
      const css = getComputedStyle(small.el);
      const gap = parseFloat(css.getPropertyValue('--gap')) || 0;
      const reach = parseFloat(css.getPropertyValue('--reach')) || 0;
      const drop = dropOnto(ink, inkUnder, gap * vw, reach * vw);
      small.el.style.setProperty('--drop', `${(drop / vw).toFixed(2)}vw`);
    }
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now / 1000) * MOTION.speed;

    // Scrolling drags the plates apart; they settle back when it stops.
    const moved = scrollY - lastY;
    lastY = scrollY;
    speed += (Math.max(-70, Math.min(70, moved)) - speed) * 0.14;

    // With no input at all the whole press still breathes in a slow loop.
    const live: Pair = still
      ? [0, 0]
      : [mouse[0] * 3 + Math.sin(t * 0.5) * 1.6 * IDLE, mouse[1] * 3 + speed * 0.35 + Math.cos(t * 0.37) * 1.6 * IDLE];
    for (const p of prints) p.draw(t, dt, live, press.cover, false);
    far?.move(t, scrollY);

    // The same shift for printed text (used by .ink in styles/ink.css).
    const vars = `${live[0].toFixed(1)},${live[1].toFixed(1)}`;
    if (vars !== lastVars) {
      lastVars = vars;
      root.style.setProperty('--lx', live[0].toFixed(1));
      root.style.setProperty('--ly', live[1].toFixed(1));
    }
    raf = requestAnimationFrame(frame);
  }

  const press: Press = {
    cover: 1,
    retheme() {
      theme = readTheme();
      for (const p of prints) p.setTheme(theme, true);
      far?.print();
    },
    add(el, canvas, art, index, onto) {
      const p = new PictureWindow(el, canvas, art, index, still, settle);
      p.mouse = pointer;
      p.setTheme((theme ??= readTheme()), true);
      prints.add(p);
      if (onto !== undefined) perched.set(p, onto);
      return () => {
        prints.delete(p);
        perched.delete(p);
        p.dispose();
      };
    },
    addFar(canvas, mirror) {
      const f = (far = createFarRibbon(canvas, mirror, still));
      // Again whenever the screen or the length of the page changes.
      const sized = new ResizeObserver(() => f.print());
      sized.observe(canvas.parentElement!);
      sized.observe(document.body);
      return () => {
        if (far === f) far = null;
        sized.disconnect();
      };
    },
    start() {
      press.retheme();
      addEventListener('pointermove', onPointer);
      addEventListener('resize', onResize);
      lastY = scrollY;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', onPointer);
      removeEventListener('resize', onResize);
    },
  };
  return press;
}
