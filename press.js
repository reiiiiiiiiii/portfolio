// The press: every .print element is a window onto one picture from art/, printed
// the way a risograph would. The picture is split into three ink plates, each drawn
// as halftone dots at its own angle, and the plates are laid down one after another
// as the element scrolls into view. While nothing else happens the picture sways a
// little underneath the dot screen and the plates wander, so the print never sits still.
//
// Light paper: inks are multiplied (more ink = darker). Dark paper: the picture is
// printed as a negative in light inks that add up (more ink = brighter), so the white
// around a picture is bare paper either way, glass and chrome keep their shine, and
// colours keep their hue. The ink colours, the paper colour and which of the two papers
// it is come from style.css (--ink-a/b/c, --paper and --blend).
//
// Pictures lie on top of the type. The canvas is see-through where no ink is, and each
// dot is painted as it would print on bare paper, so it covers whatever words are under
// it; on bare paper the result is exactly the overprint described above.
//
// A picture that is nearly all one hue (all orange, all blue...) would print in nearly
// one ink. Those get a hue gradient: the hue turns from one side of the picture to the
// other and between its shadows and its highlights (HUE_SWEEP). Measured when the
// picture loads, so pictures that already have several hues are left as drawn.
//
// Where a picture sits inside its element is set in style.css too, with plain numbers:
//   --zoom     1 = the whole picture fits the element, 2 = twice that size (cut off)
//   --x --y    where the picture's middle sits in the element, 0..1 (default 0.5 0.5)
//   --turn     degrees, clockwise
//   --art-zoom --art-turn   the same, but set per picture ([data-art=...]): multiplied
//              onto --zoom / added to --turn, wherever the picture is dealt
//   --art-ink  per picture: more ink than the picture itself asks for (1 = as drawn),
//              for pale things like clear glass
//   --art-shade  per picture: colour for shadows that are plain grey (0 = as drawn,
//              1 = full), in hues that roll across the picture like a pearl's
//   --sway     degrees it swings back and forth when idle
//   --pivot-x --pivot-y   the point of the picture it swings around, 0..1
//   --twist    degrees each ink plate is wound around the picture's middle when idle,
//              one plate after the other, so the colours spiral round it (default 0)
//   --cell     halftone dot spacing in CSS pixels (set once for the whole page)
//
// Things to tune here:
//   REST / FAR / HOVER   how far the plates sit out of register at rest, before
//                        printing, and under the mouse
//   DRIFT                how far each plate wanders by itself when idle
//   IDLE                 how lively all idle motion is (sway, bob, wander, twist and
//                        the slow breathing of the plates on pictures and text), 1 = calm
//   GROW                 how much each picture slowly swells and shrinks when idle
//   HUE_SWEEP            how far a one-hue picture's hue turns either way, degrees

const ANGLES = [15, 75, 0].map((d) => (d * Math.PI) / 180);
const REST = [[0, 0], [1.5, -1], [-1, 1.5]]; // px, always there: nothing printed is perfect
const FAR = [[-26, 10], [30, -18], [-14, -30]]; // px, where a plate starts before it lands
const HOVER = [[-5, 2], [6, -4], [-2, -6]]; // px, extra spread under the mouse
const DRIFT = 1.3; // px
const IDLE = 1.4;
const GROW = 0.012; // ±1.2% of the picture's size, around its pivot
const HUE_SWEEP = 70; // degrees
const TEX = 400; // the press only needs a small copy of each picture (longest side, px)
const MAX_PIXELS = 3.2e6; // biggest canvas we are willing to fill every frame

const VERT = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;       // canvas size in canvas px
uniform float uCell;     // halftone dot spacing in canvas px
uniform vec3 uProg;      // how far each plate has printed, 0..1
uniform vec2 uOff[3];    // each plate's offset in canvas px
uniform vec3 uInk[3];
uniform float uAng[3];
uniform vec3 uVu;        // canvas px -> picture u
uniform vec3 uVv;        // canvas px -> picture v
uniform vec3 uTwist;     // how far each plate is wound around the picture's middle, radians
uniform float uAspect;   // picture width / height
uniform float uDark;     // 0 = inks darken light paper, 1 = inks light up dark paper
uniform float uGain;     // how much more ink this picture takes (--art-ink, 1 = as drawn)
uniform float uSweep;    // radians the hue turns either way across a one-hue picture (0 = none)
uniform float uShade;    // how much colour plain grey shadows take (--art-shade, 0 = none)
uniform vec3 uPaper;     // the paper colour, so a dot can be painted as it prints on it

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Turns a colour's hue by a radians around the grey axis: greys and whites stay as they are.
vec3 hueTurn(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}

// Picture colour at a canvas position; white outside the picture and where it is nearly white.
// twist winds the picture around its middle, a little more the further out: a slight spiral.
vec3 src(vec2 px, float twist) {
  vec3 h = vec3(px, 1.0);
  vec2 uv = vec2(dot(uVu, h), dot(uVv, h));
  vec2 out_ = (uv - 0.5) * vec2(uAspect, 1.0);
  float a = twist * (0.4 + 1.2 * length(out_));
  out_ = vec2(cos(a) * out_.x - sin(a) * out_.y, sin(a) * out_.x + cos(a) * out_.y);
  uv = out_ / vec2(uAspect, 1.0) + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec3(1.0);
  vec3 c = clamp(texture2D(uTex, uv).rgb / 0.94, 0.0, 1.0);
  // Plain grey shadows (--art-shade): coloured in without getting lighter or darker,
  // pink through violet to blue, rolling across the picture and with the shading.
  if (uShade > 0.0) {
    float light = dot(c, vec3(0.3, 0.59, 0.11));
    float grey = 1.0 - smoothstep(0.04, 0.2, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)));
    float shadow = smoothstep(0.92, 0.6, light);
    vec3 tint = hueTurn(vec3(1.0, 0.3, 0.75), sin((uv.x + uv.y) * 4.0) * 1.1 + (light - 0.55) * 2.0);
    tint -= dot(tint, vec3(0.3, 0.59, 0.11));
    c = clamp(c + tint * (uShade * 0.6 * grey * shadow), 0.0, 1.0);
  }
  // One-hue pictures: the hue rolls one way and back across the picture's diagonal, and
  // shadows and highlights lean opposite ways, so any part of it keeps the picture's own
  // hue in among the others.
  if (uSweep > 0.0) {
    float light = dot(c, vec3(0.3, 0.59, 0.11));
    float across = sin((uv.x - uv.y) * 5.0) * 0.65 + (light - 0.5) * 1.3;
    c = clamp(hueTurn(c, uSweep * clamp(across, -1.0, 1.0)), 0.0, 1.0);
  }
  return clamp(1.0 - (1.0 - c) * uGain, 0.0, 1.0);
}

// How much ink plate i puts on this pixel (0 = none, 1 = solid).
float plate(int i, vec2 frag, float ang, vec2 off, float prog, vec3 pick) {
  vec2 p = frag - off;
  float c = cos(ang), s = sin(ang);
  vec2 g = vec2(c * p.x + s * p.y, -s * p.x + c * p.y) / uCell; // into the dot grid
  vec2 id = floor(g) + 0.5;
  vec2 centre = vec2(c * id.x - s * id.y, s * id.x + c * id.y) * uCell; // back to pixels

  // Light paper: ink where the picture lacks this colour.
  // Dark paper: first turn the picture into a negative that keeps its hues (white
  // becomes black, black becomes white, a pure colour stays as it is), then put
  // ink where that negative has this colour.
  vec3 pic = src(centre, i == 0 ? uTwist.x : (i == 1 ? uTwist.y : uTwist.z));
  float lightest = max(pic.r, max(pic.g, pic.b));
  float darkest = min(pic.r, min(pic.g, pic.b));
  vec3 negative = clamp(pic + (1.0 - lightest - darkest), 0.0, 1.0);
  float amount = mix(dot(1.0 - pic, pick), dot(negative, pick), uDark);
  amount = smoothstep(0.03, 1.0, amount);

  // The plate is laid down in a sweep across the element; dots grow as it passes.
  vec2 uv = centre / uRes;
  float along = i == 0 ? uv.x : (i == 1 ? 1.0 - uv.y : 1.0 - uv.x);
  along += (noise(uv * 5.0 + float(i) * 7.0) - 0.5) * 0.25;
  float laid = smoothstep(0.0, 0.3, prog * 1.6 - along - 0.15);

  // Dark ink on light paper is printed heavy. Light ink on dark paper is kept smaller:
  // a dot's area is the light it gives off, and that adds up much faster to the eye.
  float r = mix(sqrt(amount) * 0.8, pow(amount, 1.1) * 0.68, uDark) * laid;
  float aa = 1.0 / uCell;
  float dot_ = smoothstep(r + aa, r - aa, length(g - id)) * step(0.001, r);

  // Uneven ink: soft patches plus tiny dropouts.
  float patchy = 0.8 + 0.2 * noise(frag / uCell * 0.35 + float(i) * 19.0);
  float speck = step(0.06, hash(floor(frag / 1.5) + float(i) * 3.0));
  return dot_ * patchy * mix(0.75, 1.0, speck);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float a0 = plate(0, frag, uAng[0], uOff[0], uProg.x, vec3(1, 0, 0));
  float a1 = plate(1, frag, uAng[1], uOff[1], uProg.y, vec3(0, 1, 0));
  float a2 = plate(2, frag, uAng[2], uOff[2], uProg.z, vec3(0, 0, 1));
  // White = bare light paper (the print is multiplied onto it),
  // black = bare dark paper (the print is screened onto it).
  vec3 onLight = mix(vec3(1.0), uInk[2], a2) * mix(vec3(1.0), uInk[1], a1) * mix(vec3(1.0), uInk[0], a0);
  vec3 onDark = 1.0 - (1.0 - uInk[0] * a0) * (1.0 - uInk[1] * a1) * (1.0 - uInk[2] * a2);
  vec3 print = mix(onLight, onDark, uDark);
  // What the page shows here: the print laid on bare paper.
  vec3 shown = mix(uPaper * print, 1.0 - (1.0 - uPaper) * (1.0 - print), uDark);
  // How much of this pixel the dots cover. Painted over whatever lies under the canvas
  // with that much cover (premultiplied), so bare paper still ends up as 'shown' and
  // words under a dot are hidden by it.
  float cover = 1.0 - (1.0 - a0) * (1.0 - a1) * (1.0 - a2);
  gl_FragColor = vec4(clamp(shown - (1.0 - cover) * uPaper, 0.0, cover), cover);
}`;

const art = import.meta.glob('./art/*.png', { eager: true, query: '?url', import: 'default' });

// Every picture in art/ by name (art/coil.png -> 'coil'): the deck main.js deals from.
export const pictureNames = () => Object.keys(art).map((path) => path.slice(6, -4));
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const rad = (deg) => (deg * Math.PI) / 180;

// The press only needs a small, smoothed copy of each picture: one dot of the
// screen covers many of its pixels anyway, and a smooth copy keeps the dots from
// flickering while the picture sways.
function shrink(img) {
  const k = TEX / Math.max(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * k);
  canvas.height = Math.round(img.naturalHeight * k);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, w: canvas.width, h: canvas.height, oneHue: oneHue(ctx, canvas.width, canvas.height) };
}

// How nearly the picture is all one hue: 0 = several hues (or barely any colour),
// 1 = one hue throughout. Every coloured pixel votes for its hue, louder the more
// colourful it is; the votes all pointing one way means one hue.
function oneHue(ctx, w, h) {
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
  const step = (a, b, v) => clamp01((v - a) / (b - a));
  return step(0.75, 0.95, Math.hypot(x, y) / votes) * step(0.1, 0.25, colour / inked);
}

const pictures = new Map(); // one small copy per picture name, shared by every print of it
function loadArt(name) {
  if (!pictures.has(name)) {
    pictures.set(
      name,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(shrink(img));
        img.onerror = reject;
        img.src = art[`./art/${name}.png`];
      }),
    );
  }
  return pictures.get(name);
}

class Print {
  constructor(el, index, still) {
    this.el = el;
    this.index = index;
    this.still = still;
    this.shown = still ? 1 : 0; // eased 0..1, follows the scroll position
    this.hover = 0;
    this.visible = false;
    this.pic = null;
    this.last = { t: 0, live: [0, 0], cover: 1 };

    const canvas = (this.canvas = document.createElement('canvas'));
    const gl = (this.gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true }));
    el.prepend(canvas);
    if (gl) this.setUp(gl);
    else el.classList.add('flat'); // no WebGL: the picture is drawn plainly in resize()

    loadArt(el.dataset.art).then((pic) => {
      this.pic = pic;
      if (gl) {
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic.canvas);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1f(this.u.uSweep, rad(HUE_SWEEP) * pic.oneHue);
      }
      this.resize();
    }).catch(() => console.error(`No picture art/${el.dataset.art}.png`));

    new ResizeObserver(() => this.resize()).observe(el);
    new IntersectionObserver(([e]) => (this.visible = e.isIntersecting), { rootMargin: '10%' }).observe(el);
  }

  setUp(gl) {
    const prog = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, text);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.u = {};
    for (const name of ['uRes', 'uCell', 'uProg', 'uOff[0]', 'uInk[0]', 'uAng[0]', 'uVu', 'uVv', 'uDark', 'uTwist', 'uAspect', 'uGain', 'uSweep', 'uShade', 'uPaper']) {
      this.u[name] = gl.getUniformLocation(prog, name);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1fv(this.u['uAng[0]'], ANGLES);
  }

  // theme = { inks: three [r, g, b], paper: [r, g, b], dark: true/false }
  // rightNow = draw this instant (needed when the paper changes, or the canvas would
  // show its old bare colour for a frame). Without it the next frame picks it up.
  setTheme(theme, rightNow) {
    this.theme = theme;
    const { gl } = this;
    if (gl) {
      gl.uniform3fv(this.u['uInk[0]'], theme.inks.flat());
      gl.uniform1f(this.u.uDark, theme.dark ? 1 : 0);
      gl.uniform3fv(this.u.uPaper, theme.paper);
    }
    if (rightNow) this.redraw();
  }

  resize() {
    const { el, canvas, gl } = this;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;

    const css = getComputedStyle(el);
    const num = (name, fallback) => {
      const v = parseFloat(css.getPropertyValue(name));
      return Number.isFinite(v) ? v : fallback;
    };
    // --zoom / --turn belong to the spot; --art-zoom / --art-turn to the picture, so a
    // picture keeps its own correction wherever it is dealt (style.css).
    this.place = {
      zoom: num('--zoom', 1) * num('--art-zoom', 1),
      x: num('--x', 0.5),
      y: num('--y', 0.5),
      turn: num('--turn', 0) + num('--art-turn', 0),
      sway: num('--sway', 1),
      pivotX: num('--pivot-x', 0.5),
      pivotY: num('--pivot-y', 1),
      twist: num('--twist', 0),
      ink: num('--art-ink', 1),
      shade: num('--art-shade', 0),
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
      const L = this.layout();
      const c = Math.cos(rad(this.place.turn));
      const s = Math.sin(rad(this.place.turn));
      for (const spot of el.querySelectorAll('[data-spot]')) {
        const [u, v] = spot.dataset.spot.split(' ').map(Number);
        const lx = (u - 0.5) * L.pw;
        const ly = (v - 0.5) * L.ph;
        spot.style.left = `${L.cx + c * lx - s * ly}px`;
        spot.style.top = `${L.cy + s * lx + c * ly}px`;
      }
    }

    if (gl) this.redraw();
    else if (this.pic) this.drawFlat();
  }

  // Where the picture sits in the element, in CSS px: its size, its middle, and the
  // pivot it swings around (measured from the middle, before turning).
  layout() {
    const { w, h, pic, place } = this;
    const fit = Math.min(w / pic.w, h / pic.h) * place.zoom;
    const pw = pic.w * fit;
    const ph = pic.h * fit;
    return { pw, ph, cx: w * place.x, cy: h * place.y, lpx: (place.pivotX - 0.5) * pw, lpy: (place.pivotY - 0.5) * ph };
  }

  // Draw again right now with the same inputs as last time (after a resize or a
  // change of paper, so the canvas never shows a stale or empty frame).
  redraw() {
    this.draw(this.last.t, 0, this.last.live, this.last.cover, true);
  }

  // t = seconds, live = [x, y] px that scrolling, the mouse and idling currently knock
  // the plates by, cover = 0 while the paper is being changed (everything un-prints).
  draw(t, dt, live, cover, force) {
    const { gl, el, theme } = this;
    this.last = { t, live, cover };
    if (!gl || !theme) return;
    if (!this.pic || !this.w) {
      if (force) gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    if (!this.visible && !force) return;

    const k = this.scale;
    const place = this.place;
    const L = this.layout();
    const rect = el.getBoundingClientRect();

    // 0 when the element's top edge reaches the bottom of the window, 1 once most of it is in view.
    const reach = Math.min(innerHeight * 0.75, rect.height * 0.8);
    const target = this.still ? 1 : clamp01((innerHeight - rect.top - rect.height * 0.1) / reach) * cover;
    this.shown += (target - this.shown) * (1 - Math.exp(-dt * (cover ? 2.2 : 11)));

    // Idle: the picture swings around its pivot, bobs a few pixels and slowly swells
    // and shrinks a hair around the pivot (so the edge it runs off stays put).
    const phase = this.index * 1.7;
    const idle = this.still ? 0 : IDLE;
    const swing = idle * place.sway * (Math.sin(t * 0.7 + phase) * 0.7 + Math.sin(t * 0.29 + phase * 2.1) * 0.3);
    const grow = 1 + (this.still ? 0 : GROW) * Math.sin(t * 0.23 + phase * 0.8);
    const bobX = idle * Math.sin(t * 0.33 + phase) * 2.5;
    const bobY = idle * Math.cos(t * 0.41 + phase * 1.3) * 3;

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

    const prog = [];
    const off = [];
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
    gl.uniform1f(u.uAspect, this.pic.w / this.pic.h);
    gl.uniform1f(u.uGain, place.ink);
    gl.uniform1f(u.uShade, place.shade);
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

  // No WebGL: the plain picture, placed the same way but not printed (style.css
  // blends it into the paper and flips it to a negative on dark paper).
  drawFlat() {
    const { canvas, pic, place } = this;
    const L = this.layout();
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(this.scale, this.scale);
    ctx.translate(L.cx, L.cy);
    ctx.rotate(rad(place.turn));
    ctx.drawImage(pic.canvas, -L.pw / 2, -L.ph / 2, L.pw, L.ph);
  }
}

function readTheme() {
  const css = getComputedStyle(document.documentElement);
  const ink = (name) => {
    const hex = css.getPropertyValue(name).trim().replace('#', '');
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  };
  return {
    inks: [ink('--ink-a'), ink('--ink-b'), ink('--ink-c')],
    paper: ink('--paper'),
    dark: css.getPropertyValue('--blend').trim() === 'screen',
  };
}

// Returns { cover, retheme }.
//   cover = 0     everything un-prints (set it back to 1 to print again)
//   retheme()     call right after the paper changes in CSS; re-inks every picture at once
export function startPress() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prints = [...document.querySelectorAll('.print')].map((el, i) => new Print(el, i, still));
  const root = document.documentElement;

  const press = {
    cover: 1,
    retheme() {
      const theme = readTheme();
      for (const p of prints) p.setTheme(theme, true);
    },
  };
  press.retheme();

  const mouse = [0, 0]; // -1..1 from the middle of the window
  addEventListener('pointermove', (e) => {
    mouse[0] = (e.clientX / innerWidth) * 2 - 1;
    mouse[1] = (e.clientY / innerHeight) * 2 - 1;
    for (const p of prints) p.mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null;
  });
  addEventListener('resize', () => prints.forEach((p) => p.resize()));

  let lastY = scrollY;
  let speed = 0; // eased scroll speed, px per frame
  let last = performance.now();
  let lastVars = '';

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    // Scrolling drags the plates apart; they settle back when it stops.
    const moved = scrollY - lastY;
    lastY = scrollY;
    speed += (Math.max(-70, Math.min(70, moved)) - speed) * 0.14;

    // With no input at all the whole press still breathes in a slow loop.
    const live = still
      ? [0, 0]
      : [mouse[0] * 3 + Math.sin(t * 0.5) * 1.6 * IDLE, mouse[1] * 3 + speed * 0.35 + Math.cos(t * 0.37) * 1.6 * IDLE];
    for (const p of prints) p.draw(t, dt, live, press.cover, false);

    // The same shift for printed text (used by .ink in style.css).
    const vars = `${live[0].toFixed(1)},${live[1].toFixed(1)}`;
    if (vars !== lastVars) {
      lastVars = vars;
      root.style.setProperty('--lx', live[0].toFixed(1));
      root.style.setProperty('--ly', live[1].toFixed(1));
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return press;
}
