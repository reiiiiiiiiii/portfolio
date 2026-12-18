// The press's two WebGL shaders. The fragment shader does all the printing: it splits
// the picture into three ink plates, screens each as halftone dots at its own angle and
// lays the plates on the paper (see the top of press.ts).

export const VERT = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

export const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform sampler2D uMatte; // alpha: 1 on the object, 0 on the backdrop it was rendered on
uniform vec2 uRes;      // canvas size in canvas px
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

// Picture colour at a canvas position (rgb; white outside the picture and where it is
// nearly white) and how much of it is the object rather than its backdrop (a).
// twist winds the picture around its middle, a little more the further out: a slight spiral.
vec4 src(vec2 px, float twist) {
  vec3 h = vec3(px, 1.0);
  vec2 uv = vec2(dot(uVu, h), dot(uVv, h));
  vec2 out_ = (uv - 0.5) * vec2(uAspect, 1.0);
  float a = twist * (0.4 + 1.2 * length(out_));
  out_ = vec2(cos(a) * out_.x - sin(a) * out_.y, sin(a) * out_.x + cos(a) * out_.y);
  uv = out_ / vec2(uAspect, 1.0) + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(1.0, 1.0, 1.0, 0.0);
  float body = texture2D(uMatte, uv).a;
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
  // --art-ink below 1 thins a picture that fills in on light paper; on dark paper that
  // would only bleach it, so there it counts from 1 up.
  return vec4(clamp(1.0 - (1.0 - c) * mix(uGain, max(uGain, 1.0), uDark), 0.0, 1.0), body);
}

// How much ink plate i puts on this pixel (0 = none, 1 = solid).
float plate(int i, vec2 frag, float ang, vec2 off, float prog, vec3 pick) {
  vec2 p = frag - off;
  float c = cos(ang), s = sin(ang);
  vec2 g = vec2(c * p.x + s * p.y, -s * p.x + c * p.y) / uCell; // into the dot grid
  vec2 id = floor(g) + 0.5;
  vec2 centre = vec2(c * id.x - s * id.y, s * id.x + c * id.y) * uCell; // back to pixels

  // Light paper: dark ink where the picture lacks this colour.
  // Dark paper: light ink where the object has this colour, so it prints as itself
  // (shadows stay paper, highlights light up), and none on the white backdrop it was
  // rendered on (the matte). White parts of the object get a little less of every
  // ink, so they print as close dots with paper between, not as a flat white patch.
  vec4 pic = src(centre, i == 0 ? uTwist.x : (i == 1 ? uTwist.y : uTwist.z));
  float low = min(pic.r, min(pic.g, pic.b));
  vec3 lit = pic.rgb - 0.3 * low * low;
  float amount = mix(smoothstep(0.03, 1.0, dot(1.0 - pic.rgb, pick)), dot(lit, pick) * pic.a, uDark);

  // The plate is laid down in a sweep across the element; dots grow as it passes.
  vec2 uv = centre / uRes;
  float along = i == 0 ? uv.x : (i == 1 ? 1.0 - uv.y : 1.0 - uv.x);
  along += (noise(uv * 5.0 + float(i) * 7.0) - 0.5) * 0.25;
  float laid = smoothstep(0.0, 0.3, prog * 1.6 - along - 0.15);

  // Light paper: dots are printed heavy, so plates merge into solid layers of colour;
  // the first plate (--ink-a) a little heavier than the others.
  // Dark paper: a dot's area is the light it gives off, and that adds up fast, so heavy
  // dots turn every dark colour pale. There a dot's width follows the colour (dark
  // stays dark, hues stay apart, all plates alike) and only the brightest parts are
  // printed heavy enough to merge into solid layers.
  float onLight = sqrt(amount) * 0.8 * (i == 0 ? 1.15 : 1.0);
  float onDark = amount * mix(0.6, 0.8, smoothstep(0.45, 0.95, amount));
  float r = mix(onLight, onDark, uDark) * laid;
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
  // White = bare light paper (the inks are multiplied onto it),
  // black = bare dark paper (the inks are screened onto it: they add up as light).
  vec3 onLight = mix(vec3(1.0), uInk[2], a2) * mix(vec3(1.0), uInk[1], a1) * mix(vec3(1.0), uInk[0], a0);
  vec3 onDark = 1.0 - (1.0 - uInk[0] * a0) * (1.0 - uInk[1] * a1) * (1.0 - uInk[2] * a2);
  vec3 print = mix(onLight, onDark, uDark);
  // What the page shows here: the print laid on bare paper.
  vec3 shown = mix(uPaper * print, 1.0 - (1.0 - uPaper) * (1.0 - print), uDark);
  // How much of this pixel the dots cover. Painted over whatever lies under the canvas
  // with that much cover (premultiplied), so bare paper still ends up as 'shown' and
  // words under a dot are hidden by it.
  float cover = 1.0 - (1.0 - a0) * (1.0 - a1) * (1.0 - a2);
  // The object itself is solid: bare paper between its dots, not the far ribbon (far.ts)
  // that runs behind it.
  cover = max(cover, src(frag, 0.0).a * smoothstep(0.3, 1.0, min(uProg.x, min(uProg.y, uProg.z))));
  gl_FragColor = vec4(clamp(shown - (1.0 - cover) * uPaper, 0.0, cover), cover);
}`;
