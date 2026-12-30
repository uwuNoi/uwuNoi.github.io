import * as THREE from '../../vendor/three/three.min.js';
import { seeded } from './glsl.js';

// A word made of stars. Each star has a home inside the glyphs of a real DOM heading; the vertex shader
// does everything that is a pure function of time (flow, twinkle, the gather flight, the drift away),
// and a small loop over typed arrays keeps the one thing that needs memory: how far the pointer has
// blown each star from home, and how fast it is moving. That loop sleeps when nothing is disturbed.

// The look, in one place. These are read when the stars are made and when a word is set.
export const LOOK = {
  tone: 0.24,      // mean radiance of the ink before post (linear HDR)
  glow: 0.42,      // share of that light that comes from the soft clouds under the stars
  puffs: 0.03,     // share of the points that are those clouds
  alpha: 1.75,     // slope of the brightness law: many faint, few bright
  top: 60,         // brightest ordinary star, in units of the faintest
  swell: 0.09,     // how much wider a star gets each time it doubles in brightness
  rim: 1.4,        // extra density right at the outline, so the edge is drawn by stars
  halo: 0.045,     // density just outside the outline, relative to the body
  core: 0.22,      // how much brighter the middle of a stroke is than its shoulder
  fine: 0.25,      // 0: stars keep their device-pixel size on dense screens, 1: they keep their CSS size
  heroes: 2600,    // one star with diffraction spikes per this many
};
const GATHER = 0.5, AWAY = 0.45;           // share of each run that spreads the departures
const ZETA = 0.8;                          // damping of the spring home (1 = no overshoot)
const BURST = 4.6, GLINT = 2.4;            // a burst ring crosses its radius in 1 / BURST s; its light runs on to GLINT radii
const TINTS = [[1, 0.93, 0.83, 0.6], [1, 0.975, 0.94, 0.12], [1, 0.81, 0.58, 0.12], [0.75, 0.85, 1, 0.11], [1, 0.66, 0.42, 0.05]], CLOUD = [1, 0.86, 0.69];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// A parabola pair that passes for sin(2 pi x): cheap enough for the inner loop.
const wob = (x) => { const f = x - Math.floor(x) - 0.5; return 16 * f * (Math.abs(f) - 0.5); };
const num = (v) => v.toFixed(4);

const VERT = `
attribute vec2 aOff, aScatter; attribute float aLit; attribute vec4 aSeed, aStar; attribute vec3 aTint;
uniform vec2 uView, uOrigin, uMid; uniform vec4 uRing[2]; uniform float uPx, uTime, uGather, uAway, uFlux, uGain, uUnit, uFine;
varying vec3 vCol; varying vec4 vShape;
vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
void main(){
  vec2 rel = position.xy, home = rel + uOrigin, q = rel / uUnit; float t = uTime;
  float p = clamp((uGather - aSeed.z*${num(GATHER)}) / ${num(1 - GATHER)}, 0., 1.); p = p*p*(3.-2.*p);
  float left = pow(1.-p, 2.4), e = 1. - left;
  float a = clamp((uAway - aSeed.w*${num(AWAY)}) / ${num(1 - AWAY)}, 0., 1.);

  // at home: a slow current through the strokes, plus each star's own small wander
  vec2 flow = vec2(sin(q.y*9. + t*.52) + .5*sin(q.x*13. - t*.37 + 1.7), sin(q.x*8. - t*.43 + .6) + .5*sin(q.y*12. + t*.31)) * .55
            + vec2(sin(t*(.5+aSeed.x*.5) + aSeed.y*31.), cos(t*(.45+aSeed.y*.5) + aSeed.x*47.)) * .5;
  vec2 pos = home + flow*aStar.z + aOff;

  // the gather: every star flies in from its own place in the sky on a bending path
  vec2 gap = (aScatter*1.3 - .15)*uView - home;
  pos += rot(gap, -(1. + aSeed.y*.9)*e) * left;

  // away: lift off, drift and thin out
  float rise = pow(a, 1.6);
  pos += vec2((aSeed.x - .35)*.24*uView.y*rise + sin(aSeed.y*40. + a*5.)*uUnit*.1*a, -(.3 + .7*aSeed.y)*.62*uView.y*rise);
  pos += (home - uMid)*.22*a;

  float tw = 1. + .3*sin(t*(1.1+aSeed.x*2.6) + aSeed.y*40.)*sin(t*(.6+aSeed.y*1.2) + aSeed.x*17.);
  tw += 2.2*step(.72, aSeed.y)*pow(max(0., sin(t*(.2+aSeed.x*.34) + aSeed.y*90.)), 90.);
  float wave = 1. + .13*sin(q.x*2.4 + q.y*1.3 - t*.55);
  float sky = mix(.2, 1., smoothstep(.1, .85, e));
  bool cloud = aStar.w < 0.;
  if (cloud) tw = (1. + (tw - 1.)*.2)*smoothstep(.75, 1., e)*(1. - smoothstep(0., .45, a));   // the glow belongs to the word, not to the sky
  float lum = aStar.x*aLit*uFlux*tw*wave*sky*(1. - smoothstep(.3, 1., a))*uGain;
  lum *= 1. + min(dot(aOff, aOff)/2500., 1.)*.45;
  // a burst is also a ring of light that runs through the stars
  for (int k = 0; k < 2; k++) { float u = (length(rel + aOff - uRing[k].xy) - uRing[k].z)/(uUnit*.11); lum *= 1. + uRing[k].w*exp(-u*u); }

  // a star is a small Gaussian, never under half a pixel wide (so it can sit between pixels without
  // flickering), drawn on the smallest square that holds it and lowered to reach zero at that square's edge
  float sig = cloud ? clamp(aStar.y*uPx, .7, 9.) : max(.5, aStar.y*mix(1., uPx, uFine));
  float size = aStar.w > 0. ? sig*18. : max(3., ceil(sig*(cloud ? 3.6 : 4.)) + 1.);
  vCol = aTint*(lum*uPx*uPx/(6.2832*sig*sig));
  vShape = vec4(size, .5/(sig*sig), max(aStar.w, 0.), exp(-size*size*.125/(sig*sig)));
  gl_PointSize = size;
  gl_Position = lum > .0004 ? vec4(pos.x/uView.x*2. - 1., 1. - pos.y/uView.y*2., 0., 1.) : vec4(2., 2., 2., 1.);
}`;

const FRAG = `
varying vec3 vCol; varying vec4 vShape;
void main(){
  vec2 d = (gl_PointCoord - .5)*vShape.x;
  float g = max(0., exp(-dot(d, d)*vShape.y) - vShape.w)/(1. - vShape.w);
  if (vShape.z > 0.) { vec2 ad = abs(d); float len = vShape.x*.11, thin = vShape.y*2.2;
    g += vShape.z*.16*(exp(-ad.x/len - ad.y*ad.y*thin) + exp(-ad.y/len - ad.x*ad.x*thin))*(1.-smoothstep(.28, .5, max(ad.x, ad.y)/vShape.x)); }
  gl_FragColor = vec4(vCol*g, 1.);
}`;

// Read a heading the way the browser laid it out: its font, tracking, box, and each line's text with
// the place of its first glyph and baseline. Coordinates are client CSS pixels. Fonts must be loaded.
export function measureHeading(el) {
  const cs = getComputedStyle(el), box = el.getBoundingClientRect();
  const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const ascent = probe.measureText('M').fontBoundingBoxAscent;
  const shape = cs.textTransform === 'uppercase' ? (s) => s.toUpperCase() : cs.textTransform === 'lowercase' ? (s) => s.toLowerCase() : (s) => s;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), lines = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let i = 0; i < node.length;) {
      const n = node.data.codePointAt(i) > 0xffff ? 2 : 1, ch = shape(node.data.slice(i, i + n));
      range.setStart(node, i); range.setEnd(node, i + n); i += n;
      const r = range.getClientRects()[0], last = lines[lines.length - 1];
      if (!r || !r.width) { if (last && !/\s/.test(ch)) last.text += ch; continue; }   // collapsed spaces go, joined marks stay
      if (last && Math.abs(last.top - r.top) < r.height * 0.5) last.text += ch;
      else lines.push({ text: ch, x: r.left, top: r.top, y: r.top + ascent });
    }
  }
  for (const l of lines) l.text = l.text.replace(/\s+$/, '');
  return {
    text: lines.map((l) => l.text).join('\n'), font, letterSpacing: parseFloat(cs.letterSpacing) || 0,
    rect: { x: box.left, y: box.top, w: box.width, h: box.height }, lines: lines.map(({ text, x, y }) => ({ text, x, y })),
  };
}

// Signed distance to the outline in mask pixels (positive inside), by a two-pass chamfer.
function distances(alpha, W, H) {
  const d = new Float32Array(W * H).fill(1e6), D = Math.SQRT2;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const a = alpha[i], inside = a >= 128;
    if ((a > 0 && a < 255) || (x > 0 && (alpha[i - 1] >= 128) !== inside) || (x < W - 1 && (alpha[i + 1] >= 128) !== inside) || (y > 0 && (alpha[i - W] >= 128) !== inside) || (y < H - 1 && (alpha[i + W] >= 128) !== inside)) d[i] = Math.abs(a / 255 - 0.5);
  }
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    let v = d[i];
    if (x > 0 && d[i - 1] + 1 < v) v = d[i - 1] + 1;
    if (y > 0) { if (d[i - W] + 1 < v) v = d[i - W] + 1; if (x > 0 && d[i - W - 1] + D < v) v = d[i - W - 1] + D; if (x < W - 1 && d[i - W + 1] + D < v) v = d[i - W + 1] + D; }
    d[i] = v;
  }
  for (let y = H - 1, i = W * H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--, i--) {
    let v = d[i];
    if (x < W - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1;
    if (y < H - 1) { if (d[i + W] + 1 < v) v = d[i + W] + 1; if (x < W - 1 && d[i + W + 1] + D < v) v = d[i + W + 1] + D; if (x > 0 && d[i + W - 1] + D < v) v = d[i + W - 1] + D; }
    d[i] = alpha[i] >= 128 ? v : -v;
  }
  return d;
}

export function createStardust({ count = 48000, still = false } = {}) {
  count = Math.max(64, count | 0);
  const home = new Float32Array(count * 2), off = new Float32Array(count * 2), vel = new Float32Array(count * 2);
  const seed = new Float32Array(count * 4), star = new Float32Array(count * 4), tint = new Float32Array(count * 3), scatter = new Float32Array(count * 2);
  const omega = new Float32Array(count), light = new Float32Array(count), skew = new Float32Array(count), base = new Float32Array(count), edge = new Float32Array(count);
  const heroes = Math.max(2, Math.round(count / LOOK.heroes)), puffs = heroes + Math.round(count * LOOK.puffs);   // [0, heroes) spiked, [heroes, puffs) clouds

  // The stars themselves never change; only where they live does.
  const rnd = seeded(0x51a7d);
  for (let i = 0; i < count; i++) {
    base[i] = i < heroes ? LOOK.top * (1.5 + 1.5 * rnd()) : Math.min(LOOK.top, (1 - rnd()) ** (-1 / LOOK.alpha));
    star[i * 4 + 3] = i < heroes ? 0.6 + 0.4 * rnd() : i < puffs ? -1 : 0;
    seed[i * 4] = rnd(); seed[i * 4 + 1] = rnd();
    scatter[i * 2] = rnd(); scatter[i * 2 + 1] = rnd();
    omega[i] = 2.8 + 1.6 * rnd();   // the pull home: with the damping below, a star is back within one to two seconds
    light[i] = 0.3 + 1.4 * rnd() ** 1.5; skew[i] = (rnd() - 0.5) * 1.1;   // fine dust flies far and not quite straight; a few heavy stars hardly move
    let pick = rnd(), c = TINTS[0];
    for (const t of TINTS) { if (pick < t[3]) { c = t; break; } pick -= t[3]; }
    if (i >= heroes && i < puffs) { c = CLOUD; base[i] = 0.85 + 0.3 * rnd(); light[i] = 0.75; skew[i] = 0; }
    if (i < heroes) light[i] = 0.4;
    const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    tint[i * 3] = c[0] / y; tint[i * 3 + 1] = c[1] / y; tint[i * 3 + 2] = c[2] / y;
  }

  // What the wind of a passing pointer does to a star: how hard it is hit, which way off the straight line it goes, and how long it hangs before it turns home.
  // Their own dice, so that the resting word is not touched. Many barely move and some fly far: the letters thin out into dust instead of bending.
  // The soft clouds of light behind them stay where they are and go dim (lit) until the dust is back.
  const gale = new Float32Array(count * 3), wait = new Float32Array(count), hold = new Float32Array(count), lit = new Float32Array(count).fill(1), dice = seeded(0x2b17);
  for (let i = 0; i < count; i++) {
    const a = (dice() + dice() - 1) * 1.5, soft = i >= heroes && i < puffs;
    gale[i * 3] = soft ? 1 : 0.12 + 1.9 * dice() ** 2.2; gale[i * 3 + 1] = Math.cos(a); gale[i * 3 + 2] = Math.sin(a); wait[i] = 0.4 + 1.2 * dice();
  }

  const geometry = new THREE.BufferGeometry();
  const attr = (name, array, size, live) => { const a = new THREE.BufferAttribute(array, size); if (live) a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; };
  const aHome = attr('position', home, 2), aOff = attr('aOff', off, 2, true), aSeed = attr('aSeed', seed, 4), aStar = attr('aStar', star, 4), aLit = attr('aLit', lit, 1, true); aLit.addUpdateRange(heroes, puffs - heroes);
  attr('aTint', tint, 3); attr('aScatter', scatter, 2);
  const uniforms = {
    uView: { value: new THREE.Vector2(1, 1) }, uOrigin: { value: new THREE.Vector2() }, uMid: { value: new THREE.Vector2() },
    uPx: { value: 1 }, uTime: { value: 0 }, uGather: { value: 1 }, uAway: { value: 0 }, uFlux: { value: 0 }, uGain: { value: 1 }, uUnit: { value: 100 }, uFine: { value: LOOK.fine }, uRing: { value: [new THREE.Vector4(), new THREE.Vector4()] },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geometry, material);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);   // never culled; this only spares three a pointless scan
  points.frustumCulled = false; points.renderOrder = 50; points.visible = false;

  const origin = uniforms.uOrigin.value, info = { count, ready: false, live: 0, ms: 0, samples: 0, sampleMs: 0 };
  let dimmed = false, key = '', token = 0, size = 100, box = [0, 0, 0, 0], reach = 80, ring = 200, gust = 1;

  function sample({ lines, font, letterSpacing }) {
    const t0 = performance.now();
    size = parseFloat((/(\d*\.?\d+)px/.exec(font) || [0, 100])[1]) || 100;
    const pad = clamp(size * 0.2, 12, 56);
    const draw = (ctx) => { ctx.font = font; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff'; if ('letterSpacing' in ctx) ctx.letterSpacing = `${letterSpacing}px`; if ('fontKerning' in ctx) ctx.fontKerning = 'normal'; };
    const probe = document.createElement('canvas').getContext('2d'); draw(probe);
    const tracked = letterSpacing && !('letterSpacing' in probe);   // older Safari: set the letters one by one
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const l of lines) {
      const m = probe.measureText(l.text), extra = tracked ? letterSpacing * l.text.length : 0;
      x0 = Math.min(x0, l.x - m.actualBoundingBoxLeft); x1 = Math.max(x1, l.x + m.actualBoundingBoxRight + extra);
      y0 = Math.min(y0, l.y - m.actualBoundingBoxAscent); y1 = Math.max(y1, l.y + m.actualBoundingBoxDescent);
    }
    if (!(x1 > x0 && y1 > y0)) return false;
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const s = clamp(Math.sqrt(1e6 / ((x1 - x0) * (y1 - y0))), 1, 4), W = Math.ceil((x1 - x0) * s), H = Math.ceil((y1 - y0) * s);
    const ctx = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
    ctx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); draw(ctx);
    for (const l of lines) {
      if (!tracked) { ctx.fillText(l.text, l.x, l.y); continue; }
      let x = l.x; for (const ch of l.text) { ctx.fillText(ch, x, l.y); x += ctx.measureText(ch).width + letterSpacing; }
    }
    const rgba = ctx.getImageData(0, 0, W, H).data, alpha = new Uint8Array(W * H);
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
    const sdf = distances(alpha, W, H);
    const at = (arr, fx, fy) => {
      const x = clamp(fx - 0.5, 0, W - 1.001), y = clamp(fy - 0.5, 0, H - 1.001), xi = x | 0, yi = y | 0, u = x - xi, v = y - yi, i = yi * W + xi;
      return (arr[i] * (1 - u) + arr[i + 1] * u) * (1 - v) + (arr[i + W] * (1 - u) + arr[i + W + 1] * u) * v;
    };

    // Draw places with a density that depends only on the distance to the outline.
    let hash = 0x9e3779b9; for (const l of lines) for (let i = 0; i < l.text.length; i++) hash = Math.imul(hash ^ l.text.charCodeAt(i), 0x85ebca6b);
    const pick = seeded(hash), rimW = Math.max(0.55, 0.85 / Math.sqrt(s)), haloLen = clamp(size * 0.014, 1.2, 4), most = 1 + LOOK.rim;
    let n = 0, tries = 0, deep = 0;
    const limit = count * 900;
    while (n < count && tries < limit) {
      tries++;
      const fx = pick() * W, fy = pick() * H, near = sdf[(fy | 0) * W + (fx | 0)];
      if (near < -pad * s) continue;
      const inside = at(alpha, fx, fy) >= 150, d = at(sdf, fx, fy) / s;
      const w = inside ? 1 + LOOK.rim * Math.exp(-((Math.max(d, 0) / rimW) ** 2)) : d < -0.5 ? LOOK.halo * Math.exp((d + 0.5) / haloLen) : 0;
      if (pick() * most > w) continue;
      home[n * 2] = x0 + fx / s; home[n * 2 + 1] = y0 + fy / s; edge[n] = inside ? Math.max(d, 0.01) : Math.min(d, -0.01);
      if (d > deep) deep = d;
      n++;
    }
    if (n < 16) return false;
    for (let i = n; i < count; i++) { const k = (pick() * n) | 0; home[i * 2] = home[k * 2]; home[i * 2 + 1] = home[k * 2 + 1]; edge[i] = edge[k]; }
    const weighted = (n / tries) * most * ((W * H) / (s * s));

    const swap = (i, j) => {
      const hx = home[i * 2], hy = home[i * 2 + 1], he = edge[i];
      home[i * 2] = home[j * 2]; home[i * 2 + 1] = home[j * 2 + 1]; edge[i] = edge[j];
      home[j * 2] = hx; home[j * 2 + 1] = hy; edge[j] = he;
    };
    // Clouds: as wide as their room allows, the widest first, and no two closer than their own width,
    // so that together they make an even glow instead of blotches.
    const soft = clamp(size * 0.02, 1.6, 5.5), cell = soft * 1.3, taken = new Map(), spots = [];
    const clear = (x, y, gap) => {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const list = taken.get((cx + u) * 8192 + cy + v);
        if (list) for (const k of list) { const ux = spots[k] - x, uy = spots[k + 1] - y; if (ux * ux + uy * uy < gap * gap) return false; }
      }
      return true;
    };
    let cloud = heroes;
    for (const floor of [2, 1.5, 1.1, 0.8, 0.55]) for (let j = puffs; j < count && cloud < puffs; j++) {
      if (edge[j] < floor * soft) continue;
      const x = home[j * 2], y = home[j * 2 + 1];
      if (!clear(x, y, 1.25 * clamp(edge[j] * 0.5, 0.7, soft))) continue;
      const k = Math.floor(x / cell) * 8192 + Math.floor(y / cell);
      if (!taken.has(k)) taken.set(k, []);
      taken.get(k).push(spots.length); spots.push(x, y);
      swap(cloud++, j);
    }
    // The brightest stars look best with a little room too.
    for (let i = 0; i < count; i++) {
      if ((i >= heroes && i < puffs) || base[i] < 12) continue;
      const need = Math.min(deep * 0.6, i < heroes ? 4 : 1.6);
      for (let k = 0; k < 80 && edge[i] < need; k++) {
        const j = puffs + ((pick() * (count - puffs)) | 0);
        if (base[j] < 12 && edge[j] >= need) swap(i, j);
      }
    }

    const bx0 = x0 + pad, bx1 = x1 - pad, half = Math.max(deep, 1), drift = clamp(size * 0.011, 0.9, 3.2), grain = size * 0.3;
    const lattice = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    const cloud2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi); return (lattice(xi, yi) * (1 - u) + lattice(xi + 1, yi) * u) * (1 - v) + (lattice(xi, yi + 1) * (1 - u) + lattice(xi + 1, yi + 1) * u) * v; };
    let stars = 0, clouds = 0;
    for (let i = 0; i < count; i++) {
      const d = edge[i], x = home[i * 2], y = home[i * 2 + 1], out = d < 0;
      if (i >= heroes && i < puffs) {
        // its light goes with its area, so that every cloud is equally bright; the ones left over stay dark
        const sig = clamp(d * 0.5, 0.7, soft);
        star[i * 4] = i < cloud ? base[i] * sig * sig : 0; star[i * 4 + 1] = sig; clouds += star[i * 4];
      } else {
        star[i * 4] = base[i] * (out ? 0.45 * Math.exp(d / (haloLen * 2)) + 0.1 : 1 - LOOK.core * 0.5 + LOOK.core * smooth(0, half * 0.8, d));
        star[i * 4 + 1] = 0.5 * (1 + LOOK.swell * Math.log2(base[i])); stars += star[i * 4];
      }
      star[i * 4 + 2] = out ? drift * 0.5 : Math.min(drift, Math.max(0, d - 0.5) * 0.7);
      seed[i * 4 + 2] = clamp(0.55 * ((x - bx0) / Math.max(1, bx1 - bx0)) + 0.45 * pick(), 0, 1);
      seed[i * 4 + 3] = clamp(0.62 * cloud2(x / grain, y / grain) + 0.38 * pick(), 0, 1);
    }
    const lift = clouds > 0 ? (LOOK.glow / (1 - LOOK.glow)) * (stars / clouds) : 0;
    for (let i = heroes; i < puffs; i++) star[i * 4] *= lift;
    const total = stars + clouds * lift;
    off.fill(0); vel.fill(0); hold.fill(0); lit.fill(1); aLit.needsUpdate = true;
    aHome.needsUpdate = aOff.needsUpdate = aSeed.needsUpdate = aStar.needsUpdate = true;
    uniforms.uFlux.value = (LOOK.tone * weighted) / total;
    uniforms.uUnit.value = size;
    uniforms.uMid.value.set((x0 + x1) / 2, (y0 + y1) / 2);
    box = [x0, y0, x1, y1];
    reach = clamp(size * 0.3, 44, 120); ring = clamp(size * 0.9, 110, 270); gust = clamp(size / 270, 0.5, 1);
    info.live = 0; info.samples++; info.sampleMs = performance.now() - t0; info.mask = [W, H, +s.toFixed(2)]; info.placed = n; info.area = weighted; info.clouds = cloud - heroes;
    return true;
  }

  // text: the word. font: a CSS font string with a px size. rect: the heading box in CSS pixels.
  // Either give lines [{ text, x, y }] (first glyph origin and baseline of each line, same space as rect),
  // or let one line be placed from rect: x by align, baseline at rect.y + baseline, or by the CSS
  // half-leading rule when baseline is left out. Resolves true once the stars have their places.
  async function setText({ text = '', font = '700 100px sans-serif', rect, baseline, letterSpacing = 0, align = 'left', lines } = {}) {
    if (!rect) return false;
    origin.set(rect.x, rect.y);
    const round = (v) => Math.round(v * 8) / 8;
    const rows = lines && lines.map((l) => ({ text: l.text, x: round(l.x - rect.x), y: round(l.y - rect.y) }));
    const next = JSON.stringify([text, font, letterSpacing, align, baseline ?? null, round(rect.w), round(rect.h), rows || 0]);
    if (next === key) return info.ready;
    key = next;
    const mine = ++token;
    try { await document.fonts.load(font, text || 'M'); } catch { /* an unknown font draws in the fallback */ }
    // placing the stars takes a tenth of a second or so: while a window is being dragged to a new size, wait for it to rest
    if (info.samples) await new Promise((done) => setTimeout(done, 180));
    if (mine !== token) return false;
    let layout = rows;
    if (!layout) {
      const probe = document.createElement('canvas').getContext('2d'); probe.font = font;
      const m = probe.measureText('M'), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
      const y = baseline ?? (rect.h - (up + down)) / 2 + up;
      const wide = (t) => { if ('letterSpacing' in probe) probe.letterSpacing = `${letterSpacing}px`; return probe.measureText(t).width; };
      layout = text.split('\n').map((t, i) => ({ text: t, x: align === 'center' ? (rect.w - wide(t)) / 2 : align === 'right' ? rect.w - wide(t) : 0, y: y + i * rect.h }));
    }
    layout = layout.filter((l) => l.text.trim());
    info.ready = layout.length > 0 && sample({ lines: layout, font, letterSpacing });
    points.visible = info.ready;
    return info.ready;
  }

  // The heading moved (scroll) but did not change: only its top-left corner is needed.
  function move(x, y) { origin.set(x, y); }

  const P = { x: 0, y: 0, vx: 0, vy: 0, on: false }, bursts = [];
  const MAXB = 4, bX = new Float32Array(MAXB), bY = new Float32Array(MAXB), bF = new Float32Array(MAXB), bLo = new Float32Array(MAXB), bHi = new Float32Array(MAXB), bP = new Float32Array(MAXB);

  function simulate(dt, time, wind) {
    const R2 = reach * reach, px = P.x, py = P.y, speed = Math.hypot(P.vx, P.vy), Vx = P.vx / (speed + 1), Vy = P.vy / (speed + 1);
    const push = 6.2 * Math.max(0, speed - 25) * gust, band = ring * 0.14, damp = 2 * ZETA;
    let nb = 0;
    for (const u of bursts) {
      // the front outruns every star it throws, so nothing piles up on it
      const front = ring * BURST * u.age;
      if (front > ring * 1.35) continue;
      bX[nb] = u.x; bY[nb] = u.y; bF[nb] = front; bP[nb] = 15000 * gust * Math.max(0, 1 - front / ring) ** 2;
      bLo[nb] = Math.max(0, front - band * 2.4) ** 2; bHi[nb] = (front + band * 2.4) ** 2; nb++;
    }
    let live = 0; dimmed = false;
    for (let i = 0, j = 0; i < count; i++, j += 2) {
      let ox = off[j], oy = off[j + 1], vx = vel[j], vy = vel[j + 1], fx = 0, fy = 0, wx = 0, wy = 0, hit = false;
      const cx = home[j] + ox, cy = home[j + 1] + oy;
      if (wind) {
        const dx = cx - px, dy = cy - py, r2 = dx * dx + dy * dy;
        if (r2 < R2) {
          // a puff of air: outward from the pointer and a little along with it, each star with its own strength and its own way
          const f = 1 - r2 / R2, g = push * f * f * gale[i * 3], c = gale[i * 3 + 1], s = gale[i * 3 + 2], d = 1 / Math.sqrt(r2 + 30), ux = dx * d + Vx * 0.45, uy = dy * d + Vy * 0.45;
          if (i >= heroes && i < puffs) { if (g > 60) { lit[i] *= Math.exp(-g * dt * 0.0035); hold[i] = 0.7; dimmed = true; } } else { wx = (ux * c - uy * s) * g; wy = (ux * s + uy * c) * g; if (g > 60) { hit = true; hold[i] = wait[i]; } }
        }
      }
      for (let b = 0; b < nb; b++) {
        const dx = cx - bX[b], dy = cy - bY[b], r2 = dx * dx + dy * dy;
        if (r2 >= bHi[b] || r2 < bLo[b]) continue;
        const r = Math.sqrt(r2), u = (r - bF[b]) / band, g = (bP[b] * Math.exp(-u * u)) / (r + 5);
        fx += dx * g; fy += dy * g;
        hit = true;
      }
      if (lit[i] !== 1) { if (hold[i] > 0) { hold[i] -= dt; if (hold[i] < 0) hold[i] = 0; } else { lit[i] += (1.02 - lit[i]) * (1 - Math.exp(-dt * 2.6)); if (lit[i] > 1) lit[i] = 1; } live++; dimmed = true; }
      if (!hit && ox === 0 && oy === 0 && vx === 0 && vy === 0) continue;
      const w = omega[i], m2 = ox * ox + oy * oy, m = light[i], k = skew[i];
      // while it hangs in the air the pull home is almost gone, and comes back over the last half second
      const cloud = i >= heroes && i < puffs, h = cloud ? 0 : hold[i], pull = h > 0 ? Math.max(0.04, 1 - h * 2) : 1, w2 = w * w * pull, slow = damp * w * pull + 3.4 * (1 - pull), curl = 0.5 * w * pull;
      if (h > 0) hold[i] = Math.max(0, h - dt);
      let ax = (fx - k * fy) * m + wx - w2 * ox - slow * vx - curl * oy;
      let ay = (fy + k * fx) * m + wy - w2 * oy - slow * vy + curl * ox;
      if (m2 > 4) {
        // eddies, stronger the further a star has strayed, so the way home is never a straight line;
        // always weaker than the star's own spring, or the lightest dust would never come back
        const amp = Math.min(Math.sqrt(m2), 70) * 0.3 * w2;
        ax += amp * wob(cy * 0.012 + time * 0.31 + (i & 15) * 0.02); ay += amp * wob(cx * 0.011 - time * 0.27 + (i & 7) * 0.035);
      }
      vx += ax * dt; vy += ay * dt; ox += vx * dt; oy += vy * dt;
      if (!hit && m2 < 0.0009 && vx * vx + vy * vy < 0.01) ox = oy = vx = vy = 0; else live++;
      off[j] = ox; off[j + 1] = oy; vel[j] = vx; vel[j + 1] = vy;
    }
    return live;
  }

  // time, dt in seconds; w, h: size of the view in CSS pixels; px: target pixels per CSS pixel;
  // pointer: { x, y, active } in CSS pixels or null; gather, away, gain: 0..1.
  function update({ time = 0, dt = 0, w, h, px = 1, pointer = null, gather = 1, away = 0, gain = 1 } = {}) {
    uniforms.uView.value.set(w || 1, h || 1);
    uniforms.uPx.value = px; uniforms.uTime.value = still ? 0 : time;
    uniforms.uGather.value = clamp(gather, 0, 1); uniforms.uAway.value = clamp(away, 0, 1); uniforms.uGain.value = Math.max(0, gain);
    info.ms = 0;
    if (!info.ready || still) return;
    dt = clamp(dt, 0, 0.05);
    if (pointer && pointer.active !== false) {
      const x = pointer.x - origin.x, y = pointer.y - origin.y;
      if (P.on && dt > 0) {
        const k = 1 - Math.exp(-dt * 26);
        P.vx += ((x - P.x) / dt - P.vx) * k; P.vy += ((y - P.y) / dt - P.vy) * k;
        const v = Math.hypot(P.vx, P.vy); if (v > 2400) { P.vx *= 2400 / v; P.vy *= 2400 / v; }
      } else P.vx = P.vy = 0;
      P.x = x; P.y = y; P.on = true;
    } else P.on = false;
    const held = gather > 0.6 && away < 0.7, far = reach + 90;
    const wind = P.on && held && P.x > box[0] - far && P.x < box[2] + far && P.y > box[1] - far && P.y < box[3] + far;
    if (!wind && !bursts.length && !info.live) return;
    if (!dt) return;
    const t0 = performance.now(), steps = dt > 0.021 ? 2 : 1;
    for (let k = 0; k < steps; k++) {
      for (const b of bursts) b.age += dt / steps;
      info.live = simulate(dt / steps, time, wind);
    }
    for (let b = bursts.length - 1; b >= 0; b--) if (bursts[b].age * BURST > GLINT) bursts.splice(b, 1);
    for (let k = 0; k < 2; k++) {
      const u = bursts[bursts.length - 1 - k], front = u ? ring * BURST * u.age : 0;
      if (u) uniforms.uRing.value[k].set(u.x, u.y, front, 2.6 * Math.max(0, 1 - front / (ring * GLINT)) ** 1.5); else uniforms.uRing.value[k].set(0, 0, 0, 0);
    }
    aOff.needsUpdate = true; if (dimmed) aLit.needsUpdate = true;
    info.ms = performance.now() - t0;
  }

  // A ring that runs outward from a point (CSS pixels) and throws the stars it passes.
  function burst(x, y) {
    if (!info.ready || still) return;
    if (bursts.length >= MAXB) bursts.shift();
    bursts.push({ x: x - origin.x, y: y - origin.y, age: 0 });
  }

  function dispose() { token++; geometry.dispose(); material.dispose(); }

  return { points, setText, move, update, burst, dispose, info };
}
