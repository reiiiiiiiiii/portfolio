// The pictures the press prints: every PNG in src/assets/art, loaded once and shrunk
// to a small, smoothed copy shared by every print of it.

const TEX = 400; // the press only needs a small copy of each picture (longest side, px)

const urls = import.meta.glob<string>('../assets/art/*.png', { eager: true, query: '?url', import: 'default' });

// art/coil.png -> 'coil'
const byName = new Map(Object.entries(urls).map(([path, url]) => [path.replace(/^.*\/|\.png$/g, ''), url]));

export interface Picture {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  /** 0 = several hues (or barely any colour), 1 = one hue throughout. */
  oneHue: number;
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
  return { canvas, w: canvas.width, h: canvas.height, oneHue: oneHue(ctx, canvas.width, canvas.height) };
}

// How nearly the picture is all one hue: 0 = several hues (or barely any colour),
// 1 = one hue throughout. Every coloured pixel votes for its hue, louder the more
// colourful it is; the votes all pointing one way means one hue.
function oneHue(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  const px = ctx.getImageData(0, 0, w, h).data;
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
    if (lo > 0.92) continue; // paper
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
