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
  };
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
