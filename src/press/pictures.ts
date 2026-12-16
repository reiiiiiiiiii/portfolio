// The pictures the press prints: every PNG in src/assets/art, loaded once and shrunk
// to a small, smoothed copy shared by every print of it.

const TEX = 400; // the press only needs a small copy of each picture (longest side, px)

const urls = import.meta.glob<string>('../assets/art/*.png', { eager: true, query: '?url', import: 'default' });

// art/sphere.png -> 'sphere'
const byName = new Map(Object.entries(urls).map(([path, url]) => [path.replace(/^.*\/|\.png$/g, ''), url]));

export interface Picture {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  /** 0 = several hues (or barely any colour), 1 = one hue throughout. */
  oneHue: number;
  /** Points along the edge of the picture's ink: x, y, x, y... in px of `canvas`. */
  outline: Float32Array;
  /** The same size as `canvas`, white, see-through on the backdrop: its alpha is the object. */
  matte: HTMLCanvasElement;
}

/** Every picture in art/ by name: the deck the spots are dealt from. */
export const pictureNames = (): string[] => [...byName.keys()];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// The press only needs a small, smoothed copy of each picture: one dot of the
// screen covers many of its pixels anyway, and a smooth copy keeps the dots from
// flickering while the picture sways.
function shrink(img: HTMLImageElement): Picture {
  const k = TEX / Math.max(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * k);
  canvas.height = Math.round(img.naturalHeight * k);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  return {
    canvas,
    w: canvas.width,
    h: canvas.height,
    oneHue: oneHue(px),
    outline: outline(px, canvas.width, canvas.height),
    matte: matte(px, canvas.width, canvas.height),
  };
}

const WHITE = 0.965; // backdrop (rendered flat at about 253 of 255): every channel at least this light...
const GREY = 0.025; // ...and this close to grey (a pearl's faintly coloured sheen is not backdrop)
// A white patch inside the object is a hole you see the backdrop through when it is at
// least THIN px thick (from its middle to its edge) and the pixels round it average
// darker than RIM; a big one (HOLE, share of the picture) only needs to be darker than RIM_BIG.
const THIN = 3;
const RIM = 0.8;
const HOLE = 0.02;
const RIM_BIG = 0.9;
const RIM_DEPTH = 3; // px out from a patch's edge to look for its rim
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

// Which pixels are the object and which the white backdrop it was rendered on. Dark
// paper prints the object as it is (a positive), so the backdrop must be told apart
// from white on the object itself (chrome highlights, pearl). The backdrop is the
// white that reaches the picture's edge, plus holes you see it through (see THIN).
// Edges are softened a little.
function matte(px: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement {
  const n = w * h;
  const white = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = px[i * 4];
    const g = px[i * 4 + 1];
    const b = px[i * 4 + 2];
    const lo = Math.min(r, g, b);
    white[i] = lo >= WHITE * 255 && Math.max(r, g, b) - lo <= GREY * 255 ? 1 : 0;
  }

  // How far each white pixel is from the nearest non-white one (chamfer distance,
  // two passes). Outside the picture counts as white.
  const far = new Float32Array(n);
  const BIG = 1e6;
  for (let i = 0; i < n; i++) far[i] = white[i] ? BIG : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? BIG : far[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!white[i]) continue;
      far[i] = Math.min(far[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414);
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!white[i]) continue;
      far[i] = Math.min(far[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414);
    }
  }

  // Every patch of white, one at a time: backdrop if it reaches the picture's edge,
  // or if it is a hole: thick enough not to be a glint, with a sharp edge (the
  // pixels round it are clearly darker; a highlight fades out into light colour).
  const thick = HOLE * Math.max(w, h);
  const back = new Uint8Array(n);
  const seen = new Uint8Array(n);
  const patch = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (!white[start] || seen[start]) continue;
    let size = 0;
    let head = 0;
    let edge = false;
    let deepest = 0;
    let rim = 0;
    let rims = 0;
    seen[start] = 1;
    patch[size++] = start;
    while (head < size) {
      const i = patch[head++];
      const x = i % w;
      const y = (i - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      deepest = Math.max(deepest, far[i]);
      for (const [dx, dy] of SIDES) {
        if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
        const j = i + dy * w + dx;
        if (!white[j]) {
          // The darkest of the next few pixels out (the render's soft edge first).
          let dark = 1;
          for (let s = 1; s <= RIM_DEPTH; s++) {
            const xx = x + dx * s;
            const yy = y + dy * s;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) break;
            const k = (yy * w + xx) * 4;
            dark = Math.min(dark, Math.min(px[k], px[k + 1], px[k + 2]) / 255);
          }
          rim += dark;
          rims++;
        } else if (!seen[j]) {
          seen[j] = 1;
          patch[size++] = j;
        }
      }
    }
    const sharp = rims > 0 && rim / rims < (deepest >= thick ? RIM_BIG : RIM);
    if (edge || (deepest >= THIN && sharp)) {
      for (let k = 0; k < size; k++) back[patch[k]] = 1;
    }
  }

  // Object = 1, backdrop = 0. Pulled in by a pixel (the render's soft edge is mostly
  // backdrop white), then blurred so the edge is not a hard step.
  let body = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let ok = !back[i];
      if (ok) {
        if ((x > 0 && back[i - 1]) || (x < w - 1 && back[i + 1]) || (y > 0 && back[i - w]) || (y < h - 1 && back[i + w])) ok = false;
      }
      body[i] = ok ? 1 : 0;
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(n);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            sum += body[yy * w + xx];
            count++;
          }
        }
        next[y * w + x] = sum / count;
      }
    }
    body = next;
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < n; i++) {
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = Math.round(body[i] * 255);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const PAPER = 0.92; // a pixel whose darkest channel is lighter than this is bare paper
const STEP = 4; // px between the points of an outline

// Where the picture's ink ends: every STEP-th inked pixel that has bare paper (or the
// picture's own edge) next to it. Enough to tell how near two pictures come to each
// other (the press settles a small picture onto a big one with it).
function outline(px: Uint8ClampedArray, w: number, h: number): Float32Array {
  const inked = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = (y * w + x) * 4;
    return Math.min(px[i], px[i + 1], px[i + 2]) / 255 <= PAPER;
  };
  const points: number[] = [];
  for (let y = 0; y < h; y += STEP) {
    for (let x = 0; x < w; x += STEP) {
      if (!inked(x, y)) continue;
      if (inked(x - STEP, y) && inked(x + STEP, y) && inked(x, y - STEP) && inked(x, y + STEP)) continue;
      points.push(x, y);
    }
  }
  return Float32Array.from(points);
}

// How nearly the picture is all one hue: 0 = several hues (or barely any colour),
// 1 = one hue throughout. Every coloured pixel votes for its hue, louder the more
// colourful it is; the votes all pointing one way means one hue.
function oneHue(px: Uint8ClampedArray): number {
  let x = 0;
  let y = 0;
  let votes = 0;
  let colour = 0;
  let inked = 0;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255;
    const g = px[i + 1] / 255;
    const b = px[i + 2] / 255;
    const hi = Math.max(r, g, b);
    const lo = Math.min(r, g, b);
    if (lo > PAPER) continue;
    inked++;
    const chroma = hi - lo;
    colour += chroma;
    if (chroma < 0.04) continue;
    const hue = (hi === r ? (g - b) / chroma : hi === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) * (Math.PI / 3);
    x += chroma * Math.cos(hue);
    y += chroma * Math.sin(hue);
    votes += chroma;
  }
  if (!votes) return 0;
  const step = (a: number, b: number, v: number) => clamp01((v - a) / (b - a));
  return step(0.75, 0.95, Math.hypot(x, y) / votes) * step(0.1, 0.25, colour / inked);
}

const loaded = new Map<string, Promise<Picture>>(); // one small copy per picture name

export function loadPicture(name: string): Promise<Picture> {
  let picture = loaded.get(name);
  if (!picture) {
    picture = new Promise((resolve, reject) => {
      const url = byName.get(name);
      if (!url) return reject(new Error(`No picture art/${name}.png`));
      const img = new Image();
      img.onload = () => resolve(shrink(img));
      img.onerror = () => reject(new Error(`No picture art/${name}.png`));
      img.src = url;
    });
    loaded.set(name, picture);
  }
  return picture;
}
