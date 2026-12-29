// The night sky: the Milky Way seen from inside, and alive.
//
//   far layer   the river of light (analytic starlight x the measured dust map) with its countless faint stars,
//               baked once into a texture in galactic coordinates and drawn by one full-screen triangle
//   near layer  the catalogue stars as live points: each has a distance, so they shift against the river
//               when the eye moves, and the brightest few thousand twinkle, each in its own rhythm
//
// Both are aimed by the caller (update({ view })), never by the scene's camera position: the sky is at infinity.
// What goes into the HDR target is the light that js/scene/post.js (bloom, then tone mapping) turns back into
// the picture of the approved sample, as far as bloom allows.
import * as THREE from '../../vendor/three/three.min.js';
import { compileFull, drawFull, fullscreen, packed, seeded, target } from './glsl.js';

const D2R = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, t) => clamp((t - a) / (b - a)), ease = (a, b, t) => { const x = ramp(a, b, t); return x * x * x * (x * (6 * x - 15) + 10); };
const curve = (t, k) => { let i = 1; while (i < k.length - 1 && t > k[i][0]) i++; return mix(k[i - 1][1], k[i][1], ramp(k[i - 1][0], k[i][0], t)); };

// ---- where to look. yaw: degrees along the Milky Way (minus the galactic longitude; larger = further right),
// pitch: galactic latitude, roll: degrees, fov: degrees of sky per screen height (stereographic, so wide views stay natural).
// These are the directions of the approved sample, one per page section.
export const NIGHT_VIEWS = {
  desk: {
    hero: { yaw: -29, pitch: -14.5, roll: -20, fov: 62 }, projects: { yaw: -50, pitch: -17, roll: -46, fov: 58 }, about: { yaw: -9, pitch: -23, roll: -66, fov: 60 },
    contact: { yaw: 25, pitch: -19, roll: -78, fov: 58 }, beyond: { yaw: 3, pitch: -5, roll: -33, fov: 60 },
  },
  phone: {
    hero: { yaw: 4, pitch: -17.5, roll: -60, fov: 102 }, projects: { yaw: -36, pitch: -12, roll: -52, fov: 92 }, about: { yaw: -10, pitch: -20, roll: -70, fov: 96 },
    contact: { yaw: 26, pitch: -13, roll: -82, fov: 90 }, beyond: { yaw: 2, pitch: -9, roll: -58, fov: 92 },
  },
};
// Where the sample's opening came from: glideView(view, NIGHT_GLIDE.desk, q) with q going 1 -> 0 arrives at view.
export const NIGHT_GLIDE = { desk: { yaw: -15, pitch: 3.5, roll: 7, fov: 29 }, phone: { yaw: -17, pitch: 4, roll: 7, fov: 47 } };
export const glideView = (view, glide, q) => ({ yaw: view.yaw + glide.yaw * q, pitch: view.pitch + glide.pitch * q, roll: view.roll + glide.roll * q, fov: Math.exp(mix(Math.log(view.fov), Math.log(glide.fov), q)) });

// A view for scroll position y from stops [[y0, view0], [y1, view1], ...] (y rising): a monotone cubic through every stop,
// so the sky passes each direction exactly and never swings past one.
export function nightView(stops, y) {
  const n = stops.length, K = stops.map(([at, v]) => [at, [v.yaw, v.pitch, v.roll, Math.log(v.fov)]]);
  if (n === 1) return { ...stops[0][1] };
  y = clamp(y, K[0][0], K[n - 1][0]); let i = 0; while (i < n - 2 && y > K[i + 1][0]) i++;
  const d = (j, c) => (K[j + 1][1][c] - K[j][1][c]) / Math.max(1e-6, K[j + 1][0] - K[j][0]);
  const m = (j, c) => { if (j === 0 || j === n - 1) return 0; const a = d(j - 1, c), b = d(j, c); if (a * b <= 0) return 0; const h0 = K[j][0] - K[j - 1][0], h1 = K[j + 1][0] - K[j][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / a + w2 / b); };
  const h = Math.max(1e-6, K[i + 1][0] - K[i][0]), u = (y - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
  const [yaw, pitch, roll, lf] = K[i][1].map((v, c) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m(i, c) + (3 * u2 - 2 * u3) * K[i + 1][1][c] + (u3 - u2) * h * m(i + 1, c));
  return { yaw, pitch, roll, fov: Math.exp(lf) };
}

// ---- sizes per tier. river: most texels per degree of the baked river (180 x 70 degrees; it is baked at the picture's own scale, up to this);
// grain: size of the tile of unresolved starlight; files: catalogue parts (brightest first); twinkle: stars brighter than this magnitude twinkle;
// faint: baked faint stars per square degree where the river is full; pixels: the picture's budget, as in TIERS of scene.js.
const SIZES = {
  high: { river: 24, grain: 2048, files: ['stars.bin', 'stars-faint.bin'], dust: 'dust.webp', twinkle: 6.5, faint: 21.8, pixels: 3.4e6 },
  phone: { river: 16, grain: 1024, files: ['stars.bin'], dust: 'dust-half.webp', twinkle: 6, faint: 10, pixels: 1.25e6 },
  low: { river: 4, grain: 256, files: ['stars.bin'], dust: 'dust-half.webp', twinkle: 5, faint: 8, pixels: 6e4, count: 6000 },
};
const DUST = { 'dust.webp': 28.8, 'dust-half.webp': 14.4 };          // texels per degree
const sizeOf = (tier) => SIZES[tier] || (tier && typeof tier === 'object' ? (tier.pixels >= 3e6 ? SIZES.high : tier.pixels >= 5e5 ? SIZES.phone : SIZES.low) : SIZES.high);
const file = (name) => new URL(`../../images/sky/${name}`, import.meta.url).href;

// ---- how the eye drifts by itself (all of it stops when still)
// the sky never stands still: the direction goes round an ellipse while the whole sky tips to and fro, so when it slides least along the river
// it tips most. Something like 6 pixels a second on a laptop, at every moment; begin: seconds until the ellipse is as large as it gets
const DRIFT = { yaw: 7.5, pitch: 5, roll: 4, period: 60, begin: 8 };
const FALLING = { every: [8, 15], lasts: [0.7, 1.1], length: [0.16, 0.34] };   // a shooting star: seconds between two, seconds one lasts, length of its path in screen heights
const WANDER = [0.02, 47, 0.014, 61];                                   // the eye's own slow path, sideways and up: gives the near stars a breath of depth
const EYE = { ahead: 0.22, pointer: 0.035, scroll: 0.05, look: [0.45, 0.3] };   // eye in front of its pivot; eye travel for pointer and scroll; degrees the whole sky turns for the pointer
const HOME = [-12, -16];                                                // yaw and pitch from where the catalogue is seen undisplaced: the middle of the named views

const PCG = 'uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }';
// seen(): the approved sample's own rendering of linear light (toe, a little less colour, shoulder), as display light.
// unpost(): the light the site's tone mapping (post.js: aces(x*.66), gamma 2.2) turns into exactly that.
const LOOK = `
  vec3 seen(vec3 c, float grain){
    c = max(c - vec3(.0045,.0040,.0036), 0.); c = c*c/(c + vec3(.022,.020,.018));
    float l = dot(c, vec3(.3,.55,.15)); c = mix(vec3(l), c, .80);
    float m = max(c.r, max(c.g, c.b)) + 1e-5; c = mix(c/m*(1.-exp(-m)), 1.-exp(-c), .6);
    c = pow(c*grain, vec3(1.12));
    return c*c/(c + .0045); }                                             // sRGB out, gamma 2.2 back in: the same to within a display step
  vec3 unpost(vec3 y){ y = min(y, vec3(.98)); vec3 a = 2.51 - 2.43*y, b = .03 - .59*y; return (sqrt(b*b + .56*a*y) - b)/(2.*a*.66); }`;

// the river of light, as the sample painted it per pixel; here once per texel, with the faint stars drawn from the same light
const RIVER = `varying vec2 vUv; uniform sampler2D uDust, uMottle; uniform vec2 uSize; uniform float uDustLod, uFaint, uAmp, uSharp, uCell; ${PCG}
  float G(float x, float s){ return exp(-x*x/(2.*s*s)); }
  void main(){
    float x = vUv.x*180.-100., b = vUv.y*70.-34.; vec2 uv = vec2(vUv.x, 1.-vUv.y);
    float bs = sqrt(b*b+1.2);
    float run = .62*G(x+3.,15.)+.21*G(x+27.,9.)+.150*G(x+45.,13.)+.110*G(x+70.,18.)+.20*G(x-28.,14.); run *= smoothstep(-100.,-86.,x);
    float disk = run*(exp(-bs/2.35)*1.62+.015*exp(-bs/7.));
    float rb = length(vec2((x-.5)/2.1, b+1.)); float bulge = 1.7*exp(-rb/2.5)+.03*exp(-rb/6.);
    float mot = exp((texture2D(uMottle, uv).r*2.-1.)*.50-.02);
    vec3 cool = vec3(.80,.90,1.06), warm = vec3(1.14,.905,.69);
    vec3 L0 = (disk*mix(cool, warm, clamp(.85*G(x,19.)+.06, 0., 1.)) + bulge*warm)*mot;
    float e = textureLod(uDust, uv, uDustLod).r; float t = 4.*pow(e, 1./.6); t = 1.9*t*(.85+.18*t);
    vec3 L = L0*(.012*vec3(1.05,.95,.85) + .988*exp(-t*vec3(.80,1.,1.24)));
    float Ls = (disk+bulge)*mot*(.012 + .988*exp(-t));
    // faint stars: one candidate per cell of a few texels, more of them and brighter where the river is
    vec2 p = vUv*uSize/uCell, c0 = floor(p-.5); float chance = uFaint*min(.8, .95*Ls+.003); vec3 S = vec3(0.);
    for (int j=0;j<2;j++) for (int i=0;i<2;i++) {
      vec2 c = c0 + vec2(float(i), float(j));
      vec3 r1 = vec3(pcg(uvec3(ivec3(c, 7))))/4294967295., r2 = vec3(pcg(uvec3(ivec3(c, 19))))/4294967295.;
      vec2 d = (c + r1.xy - p)*uCell;
      S += step(r1.z, chance)*min(.045*pow(max(r2.x, 1e-4), -.72), 1.5)*exp(-dot(d,d)*uSharp)*mix(vec3(1.12,.93,.72), vec3(.82,.92,1.10), smoothstep(.15,.95,r2.y));
    }
    L += S*(.35+.65*min(1., Ls*3.))*uAmp;
    vec3 r = vec3(pcg(uvec3(gl_FragCoord.xy, 3.)))/4294967295.; L *= 1. + (r.x+r.y-1.)*vec3(.011,.011,.022);      // hides the steps of the packed float format
    gl_FragColor = vec4(L, 1.);
  }`;
// unresolved starlight: a tile of point stars one texel apart, read at the screen's own scale
const GRAIN = `uniform float uSigma, uTile; ${PCG}
  void main(){ vec2 q = gl_FragCoord.xy; ivec2 id = ivec2(floor(q)), S = ivec2(int(uTile)); float s = 0.;
    for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) { ivec2 c = id + ivec2(i,j), w = (c+S)%S; vec3 r = vec3(pcg(uvec3(w, 1)))/4294967295.;
      float f = min(.40*pow(1.-r.z*.9999, -.55), 12.); vec2 d = vec2(c)+r.xy-q; s += f*exp(-dot(d,d)/(2.*uSigma*uSigma))/(6.283*uSigma*uSigma); }
    gl_FragColor = vec4(s*1.25/8., 0., 0., 1.); }`;

const DOME = `uniform vec2 uR; uniform mat3 uMc; uniform float uDeg, uEx, uGain, uBeta, uLod, uLevel, uBase, uTile; uniform sampler2D uRiver, uGrain; ${LOOK}
  void main(){
    vec2 q = (gl_FragCoord.xy - uR*.5)*uDeg; float r2 = dot(q,q)*.25;
    vec3 d = (vec3(q, 1.-r2)/(1.+r2))*uMc;
    vec2 g = vec2(atan(d.x, d.z), asin(clamp(d.y, -1., 1.)))*57.29578, uv = vec2((g.x+100.)/180., (g.y+34.)/70.);
    vec2 in2 = smoothstep(vec2(0.), vec2(.004,.012), uv)*smoothstep(vec2(1.), vec2(.996,.988), uv); float win = in2.x*in2.y;
    if (win <= 0. || uEx <= 0.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
    float lod = uLod - log2(1.+r2);
    vec3 L = textureLod(uRiver, uv, lod).rgb*win;
    if (max(L.r, max(L.g, L.b))*uEx*.95 < .0036) { gl_FragColor = vec4(0., 0., 0., 1.); return; }       // under the black level: most of the sky
    // the site's bloom will lay a haze of this light over it; take that much away first, so the dust lanes stay as dark as they can
    vec3 Lb = (textureLod(uRiver, uv, lod+3.).rgb*.55 + textureLod(uRiver, uv, lod+5.5).rgb*.45)*win;
    // unresolved starlight, fixed to the sky; its octaves cross-fade when the lens zooms
    float n = floor(uLevel), f = smoothstep(0., 1., uLevel-n); vec2 gg = mat2(.848,.53,-.53,.848)*g/uTile;
    float ga = textureLod(uGrain, gg*exp2(n)*uBase + vec2(.13,.71)*n, f).r, gb = f < .004 ? ga : textureLod(uGrain, gg*exp2(n+1.)*uBase + vec2(.13,.71)*(n+1.), 0.).r;
    vec3 X = unpost(seen(L*uEx*.95, mix(1., mix(ga, gb, f)*8., .42)));
    gl_FragColor = vec4(max(X - uBeta*unpost(seen(Lb*uEx*.95, 1.)), 0.)*uGain, 1.);
  }`;

const STAR_V = `attribute vec3 mag; varying vec3 vK; varying vec3 vS;
  uniform vec2 uR; uniform mat3 uMc; uniform vec3 uO; uniform float uDeg, uPx, uLim, uStar, uTime, uTwinkle, uTwLim;
  void main(){
    float m = mag.x, bv = mag.y, h = mag.z, on = smoothstep(m-.25, m+.35, uLim);                  // strictly brightest first
    float D = mix(2.1, 16., smoothstep(0., 7.5, m))*(.75+.7*h);                                 // bright ones are near
    vec3 v = position*D - uO; float l = length(v), near = clamp(D*D/(l*l), .3, 2.6); v = uMc*(v/l);
    if (v.z < -.5 || on <= 0.) { gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = 1.; return; }
    vec3 t = bv < .4 ? mix(vec3(.74,.86,1.16), vec3(.95,.98,1.05), clamp((bv+.3)/.7, 0., 1.)) : mix(vec3(1.,.97,.93), vec3(1.22,.88,.58), clamp((bv-.4)/1.3, 0., 1.));
    float tw = 1.;
    if (uTwinkle > 0. && m < uTwLim) {                                                          // scintillation: a slow swell, a beat, a fast shimmer, and a breath of colour
      float A = uTwinkle*(.08 + .2*smoothstep(uTwLim, uTwLim-3.5, m) + .3*smoothstep(3.4, 2.4, m));      // the two hundred brightest most of all
      vec4 ph = fract(h*vec4(13.37, 7.13, 29.71, 3.91) + vec4(.1,.4,.7,.2))*6.2832, w = vec4(2.2, 5.9, .9, 13.)*(.7 + .6*fract(h*vec4(91.7, 47.3, 61.9, 23.1)));
      tw = 1. + A*(.5*sin(uTime*w.x+ph.x) + .3*sin(uTime*w.y+ph.y)*sin(uTime*w.z+ph.z) + .2*sin(uTime*w.w+ph.w));
      float cs = sin(uTime*w.y*.83+ph.w); t *= 1. + .35*A*vec3(cs, 0., -cs);
    }
    vec3 k = t*(pow(10., -.4*(m-3.6)*.86)*near*(uPx > 1.2 ? .8 : .9)*on*uStar*tw);
    float s = (uPx > 1.2 ? .40 : .52)*uPx, f = max(k.r, k.b);
    float halo = f > .6 ? clamp(1.6+.9*log(1.+f*3.), 1.8, 9.)*uPx*max(1., s/(.55*uPx)) : 0., size = 2.*max(2.7*s, halo)+1.;
    vK = k; vS = vec3(s, halo, size); gl_PointSize = size;
    gl_Position = vec4(2.*v.xy/max(1.+v.z, .05)/uDeg/(uR*.5), 0., 1.);
  }`;
const STAR_F = `varying vec3 vK; varying vec3 vS; uniform float uPx, uGain; ${LOOK}
  void main(){
    vec2 q = (gl_PointCoord-.5)*vS.z; float r2 = dot(q,q), e = exp(-r2/(2.*vS.x*vS.x));
    float w = vS.y > 0. ? .0045/(1.+r2/(uPx*uPx)*1.6)*smoothstep(1., .5, sqrt(r2)/vS.y) : 0.;
    vec3 c = vK*e/(1.+max(vK.r, max(vK.g, vK.b))/6.9) + min(vK, vec3(9.))*w;
    gl_FragColor = vec4(unpost(seen(c*1.5, 1.))*uGain, 1.);
  }`;

// a shooting star: one thin quad from its tail to its head, bright at the head
const FALL_V = `attribute vec2 at; uniform vec2 uR, uA, uB; uniform float uWide, uPx; varying vec2 q;
  void main(){ q = at; vec2 d = normalize(uB-uA+1e-4), p = mix(uA, uB, at.x) + vec2(-d.y, d.x)*at.y*uWide*uPx; gl_Position = vec4(p/(uR*.5)-1., 0., 1.); }`;
const FALL_F = 'varying vec2 q; uniform float uPower; void main(){ float x = q.x, w = .25+.75*x, y = q.y/w; gl_FragColor = vec4(vec3(.82,.92,1.1)*(x*x*x*exp(-y*y*5.)*smoothstep(1.,.985,x))*uPower, 1.); }';

const picture = (src) => new Promise((done, fail) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => done(i), () => done(i)) : done(i)); i.onerror = () => fail(new Error(`cannot load ${src}`)); i.src = src; });
function mapOf(image) {
  const t = new THREE.Texture(image);
  t.format = THREE.RedFormat; t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

// createNight(renderer, { tier, still, follow, pause, probe }) -> { group, update, dispose, ready, info }
//   tier    'high' | 'phone' | 'low', or an entry of TIERS in scene.js
//   still   reduced motion: no drift, no twinkle, no wandering eye, no easing, no pointer or scroll parallax; the sky then moves only as far as view does
//   follow  false: the scene camera does not matter at all. true: the camera's turning (never its position) is added to view
//   pause   () => Promise, awaited between the slices of the one-time bake (default: a zero timeout)
//   probe   demo only: read a pixel back after every slice, which waits for the GPU, so info.gpuMs is the true cost of the bake
// The promise resolves as soon as the stars can be drawn; the river is baked afterwards, a slice per pause, and fades in (ready resolves then).
export async function createNight(renderer, { tier = 'high', still = false, follow = false, pause = () => new Promise((r) => setTimeout(r, 0)), probe = false } = {}) {
  const T = sizeOf(tier), budget = (tier && typeof tier === 'object' && tier.pixels) || T.pixels, t0 = performance.now(), info = { tier: Object.keys(SIZES).find((k) => SIZES[k] === T), stars: 0, twinkling: 0, river: null, grain: T.grain, loadMs: 0, bakeMs: 0, gpuMs: 0 };
  const pics = Promise.all([picture(file(T.dust)), picture(file('mottle.webp'))]); pics.catch(() => {});
  const parts = await Promise.all(T.files.map((f) => fetch(file(f)).then((r) => { if (!r.ok) throw new Error(`cannot load ${f}`); return r.arrayBuffer(); })));

  // ---- the catalogue: direction, then magnitude, colour index and a number of its own
  const total = parts.reduce((n, b) => n + (b.byteLength >> 3), 0), count = Math.min(total, T.count ?? total), rnd = seeded(11);
  const pos = new Float32Array(count * 3), mag = new Float32Array(count * 3);
  let at = 0;
  for (const part of parts) {
    const a = new Int16Array(part, 0, (part.byteLength >> 3) * 4);
    for (let i = 0; i < a.length && at < count; i += 4, at++) {
      const x = -a[i] / 32767 * Math.PI, b = a[i + 1] / 32767 * Math.PI / 2, m = a[i + 2] / 1000;
      pos.set([Math.sin(x) * Math.cos(b), Math.sin(b), Math.cos(x) * Math.cos(b)], at * 3); mag.set([m, a[i + 3] / 1000, rnd()], at * 3);
      if (m < T.twinkle) info.twinkling++;
    }
  }
  info.stars = count;
  const points = new THREE.BufferGeometry();
  points.setAttribute('position', new THREE.BufferAttribute(pos, 3)); points.setAttribute('mag', new THREE.BufferAttribute(mag, 3));
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

  const U = {
    uR: { value: new THREE.Vector2(1, 1) }, uMc: { value: new THREE.Matrix3() }, uO: { value: new THREE.Vector3() }, uDeg: { value: 0.001 }, uPx: { value: 1 }, uGain: { value: 1 },
    uEx: { value: 0 }, uBeta: { value: 0 }, uLod: { value: 0 }, uLevel: { value: 0 }, uBase: { value: 1 }, uTile: { value: T.grain }, uRiver: { value: null }, uGrain: { value: null },
    uLim: { value: 9.5 }, uStar: { value: 1 }, uTime: { value: 0 }, uTwinkle: { value: still ? 0 : 1 }, uTwLim: { value: T.twinkle },
  };
  const flat = { depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: false };
  const dome = new THREE.Mesh(tri, new THREE.ShaderMaterial({ ...flat, uniforms: U, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: DOME }));
  const stars = new THREE.Points(points, new THREE.ShaderMaterial({ ...flat, uniforms: U, vertexShader: STAR_V, fragmentShader: STAR_F }));
  const strip = new THREE.BufferGeometry(); strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); strip.setAttribute('at', new THREE.BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, -1, 1, 1, 0, 1]), 2));
  const V = { uR: U.uR, uPx: U.uPx, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uWide: { value: 1.7 }, uPower: { value: 0 } };
  const falling = new THREE.Mesh(strip, new THREE.ShaderMaterial({ ...flat, side: THREE.DoubleSide, uniforms: V, vertexShader: FALL_V, fragmentShader: FALL_F })); falling.renderOrder = -998; falling.frustumCulled = false; falling.visible = false;
  dome.renderOrder = -1000; stars.renderOrder = -999; dome.frustumCulled = stars.frustumCulled = false; dome.visible = false;
  const group = new THREE.Group(); group.name = 'night'; group.add(dome, stars, falling);
  // both programs are built now, off the main thread where the browser can, so that neither the first frame nor the river's arrival stalls
  const twins = new THREE.Scene(); twins.add(new THREE.Mesh(tri, dome.material), new THREE.Points(points, stars.material), new THREE.Mesh(strip, falling.material));
  try { if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([renderer.compileAsync(twins, new THREE.Camera()), new Promise((r) => setTimeout(r, 8000))]); } catch { /* built on first use instead */ }

  // ---- state
  let dead = false, clock = 0, last, river = null, grain = null, baked = false, aimed = false, shown = 0, per = T.river;
  const S = { view: { ...NIGHT_VIEWS.desk.hero }, goal: { ...NIGHT_VIEWS.desk.hero }, pointer: [0, 0], scroll: 0, h: 0, px: 0 };
  const R = new THREE.Vector3(), Up = new THREE.Vector3(), F = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), size = new THREE.Vector2();
  const F0 = new THREE.Vector3(Math.sin(HOME[0] * D2R) * Math.cos(HOME[1] * D2R), Math.sin(HOME[1] * D2R), Math.cos(HOME[0] * D2R) * Math.cos(HOME[1] * D2R));
  const turn = (a, b, angle) => { const c = Math.cos(angle), s = Math.sin(angle); A.copy(a).multiplyScalar(c).addScaledVector(b, s); b.multiplyScalar(c).addScaledVector(a, -s); a.copy(A); };

  // everything that depends on the picture being drawn (its size, and the camera when it is followed) is set just before the draw
  function aim(now, scene, camera) {
    const to = now.getRenderTarget(); if (to) size.set(to.width, to.height); else now.getDrawingBufferSize(size);
    const v = S.view, W = size.x, H = size.y, t = still ? 0 : clock;
    const go = 6.2832 * t / DRIFT.period, k = 1 - Math.exp(-t / DRIFT.begin);
    const x = (v.yaw + DRIFT.yaw * Math.sin(go)) * D2R, b = (v.pitch - DRIFT.pitch * Math.cos(go) * k) * D2R, r = (v.roll + DRIFT.roll * Math.cos(go) * k) * D2R, cr = Math.cos(r), sr = Math.sin(r);
    A.set(Math.cos(x), 0, -Math.sin(x)); B.set(-Math.sin(x) * Math.sin(b), Math.cos(b), -Math.cos(x) * Math.sin(b)); F.set(Math.sin(x) * Math.cos(b), Math.sin(b), Math.cos(x) * Math.cos(b));
    R.copy(A).multiplyScalar(cr).addScaledVector(B, -sr); Up.copy(A).multiplyScalar(sr).addScaledVector(B, cr);
    if (follow && camera) {                                               // the camera's own right, up and forward, read in the sky's frame
      const e = camera.matrixWorld.elements, k = [0, 4, 8].map((o) => { const n = Math.hypot(e[o], e[o + 1], e[o + 2]) || 1; return [e[o] / n, e[o + 1] / n, e[o + 2] / n]; });
      const [r0, u0, f0] = [k[0], k[1], k[2].map((c) => -c)].map((c) => new THREE.Vector3().addScaledVector(R, c[0]).addScaledVector(Up, c[1]).addScaledVector(F, -c[2]));
      R.copy(r0); Up.copy(u0); F.copy(f0);
    }
    const [px, py] = S.pointer;
    turn(F, R, px * EYE.look[0] * D2R); turn(F, Up, -py * EYE.look[1] * D2R);     // the whole sky answers the pointer a little: look right, look down
    U.uMc.value.set(R.x, R.y, R.z, Up.x, Up.y, Up.z, F.x, F.y, F.z);
    const wx = still ? 0 : WANDER[0] * Math.sin(6.2832 * t / WANDER[1]), wy = still ? 0 : WANDER[2] * Math.sin(6.2832 * t / WANDER[3] + 1.3), sc = 3 * Math.tanh(S.scroll / 3);
    U.uO.value.copy(C.copy(F).sub(F0).multiplyScalar(EYE.ahead).addScaledVector(R, px * EYE.pointer + wx).addScaledVector(Up, -py * EYE.pointer - sc * EYE.scroll + wy));
    U.uR.value.set(W, H); U.uDeg.value = v.fov * D2R / H;
    U.uPx.value = S.px > 0.2 && S.px < 4 ? S.px : S.h > 0 ? clamp(H / S.h, 0.25, 4) : 1;
    const rest = H / (W < H ? 97 : 61), base = rest / 2 ** Math.round(Math.log2(rest));        // the grain is one device pixel wide at the view a screen of this shape rests in
    U.uBase.value = base; U.uLevel.value = Math.log2(H / v.fov / base);
    U.uLod.value = Math.log2(per / (H / v.fov)) - 0.5;
    suit(rest);
  }
  dome.onBeforeRender = stars.onBeforeRender = aim;

  // ---- a shooting star now and then, in the upper part of the picture, never two at once
  const any = ([a, b]) => mix(a, b, Math.random()); let next = 4 + 4 * Math.random(), fall = null;
  function shoot(dt, free) {
    if (!fall) { falling.visible = false; if (!free || (next -= dt) > 0) return; const W = S.w / S.h, a = (Math.random() < 0.5 ? 20 + 35 * Math.random() : 125 + 35 * Math.random()) * D2R; fall = { t: 0, T: any(FALLING.lasts), x: W * (0.1 + 0.8 * Math.random()), y: 0.55 + 0.4 * Math.random(), a, l: any(FALLING.length) }; }
    fall.t += dt; const u = fall.t / fall.T; if (u >= 1) { fall = null; next = any(FALLING.every); falling.visible = false; return; }
    const head = 1 - (1 - u) ** 1.7, tail = Math.max(0, head - 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7), H = S.h * (S.px || 1), put = (v, k) => v.set((fall.x + Math.cos(fall.a) * fall.l * (k - 0.5)) * H, (fall.y - Math.sin(fall.a) * fall.l * (k - 0.5)) * H);
    put(V.uA.value, tail); put(V.uB.value, head); V.uPower.value = 1.6 * ramp(0, 0.15, u) * ramp(1, 0.6, u) * U.uGain.value; falling.visible = true;
  }

  // ---- once: the grain and the river, a slice at a time
  const slices = async (material, to, texels) => {
    const n = Math.max(1, Math.ceil(to.width * to.height / texels)), gl = renderer.getContext();
    to.scissorTest = true;
    for (let i = 0; i < n && !dead; i++) {
      const y0 = Math.round(to.height * i / n), y1 = Math.round(to.height * (i + 1) / n), then = performance.now(), back = renderer.getRenderTarget();
      to.scissor.set(0, y0, to.width, y1 - y0); to.texture.generateMipmaps = i === n - 1;
      drawFull(renderer, material, to);
      if (probe) { const float = to.texture.type !== THREE.UnsignedByteType; gl.readPixels(0, y0, 1, 1, gl.RGBA, float ? gl.FLOAT : gl.UNSIGNED_BYTE, float ? new Float32Array(4) : new Uint8Array(4)); info.gpuMs += performance.now() - then; }
      renderer.setRenderTarget(back);
      await pause();
    }
    to.scissorTest = false; to.scissor.set(0, 0, to.width, to.height); to.texture.generateMipmaps = true;
  };
  const compiled = async (materials) => { try { if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([compileFull(renderer, materials), new Promise((r) => setTimeout(r, 8000))]); } catch { /* compiled on first use instead */ } };
  const mips = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter };
  const dpr = globalThis.devicePixelRatio || 1, fine = dpr > 1.2, lean = packed(renderer);
  const most = Math.min(T.river * (lean.type ? 1 : 0.7), renderer.capabilities.maxTextureSize / 180);       // without the packed format a texel costs twice as much: fewer of them
  const fit = (perDegree) => clamp(perDegree * 1.04, 3, most);
  // picture pixels per degree of sky at the view a screen of this shape rests in, before anything has been drawn: scene.js's own sum
  const guess = () => { const el = renderer.domElement, cw = el.clientWidth || globalThis.innerWidth || 1280, ch = el.clientHeight || globalThis.innerHeight || 800; return ch * Math.min(2, dpr, Math.sqrt(budget / (cw * ch))) / (cw < ch ? 97 : 61); };
  async function paintRiver(texels, sources) {
    const [dustPic, mottlePic] = await sources; if (dead) return null;
    const w = Math.round(180 * texels), h = Math.round(70 * texels), to = target(w, h, { ...mips, ...lean });
    // a faint star is a texel or so wide and is read back between texels: what arrives on screen is as wide and as bright as the sample's
    const sigma = fine ? 0.5 : 0.35, cell = fine ? 3 : 2, wide = fine ? 0.36 * Math.min(2, dpr) : 0.52, dust = mapOf(dustPic), mottle = mapOf(mottlePic);
    const paint = fullscreen(RIVER, {
      uDust: { value: dust }, uMottle: { value: mottle }, uSize: { value: new THREE.Vector2(w, h) }, uDustLod: { value: Math.max(0, Math.log2(DUST[T.dust] / texels)) },
      uCell: { value: cell }, uFaint: { value: T.faint * (cell / texels) ** 2 }, uSharp: { value: 1 / (2 * sigma * sigma) }, uAmp: { value: 1.35 * wide * wide / (sigma * sigma) },
    });
    await compiled([paint]);
    if (!dead) { renderer.initRenderTarget(to); await slices(paint, to, 1e6); }
    for (const x of [dust, mottle, paint]) x.dispose();
    if (dead) { to.dispose(); return null; }
    return to;
  }
  const hang = (to, texels) => { river?.dispose(); river = to; per = texels; U.uRiver.value = to.texture; info.river = [to.width, to.height]; };
  const ready = (async () => {
    await pics; info.loadMs = performance.now() - t0;
    if (dead) return info;
    const began = performance.now(), g = Math.min(T.grain, renderer.capabilities.maxTextureSize), texels = fit(guess());
    grain = target(g, g, { ...mips, type: THREE.UnsignedByteType, format: THREE.RedFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const paintGrain = fullscreen(GRAIN, { uSigma: { value: fine ? 0.62 : 0.54 }, uTile: { value: g } });
    await compiled([paintGrain]);
    if (!dead) { renderer.initRenderTarget(grain); await slices(paintGrain, grain, 1.1e6); }
    paintGrain.dispose();
    const to = await paintRiver(texels, pics);
    if (!to) { grain.dispose(); return info; }
    U.uTile.value = g; U.uGrain.value = grain.texture; info.grain = g; hang(to, texels); info.bakeMs = performance.now() - began;
    baked = true;
    return info;
  })();
  ready.catch(() => {});
  // a picture that has become much larger or smaller than the river was baked for (a window made full screen, say) gets a new river
  let odd = 0, busy = false;
  function suit(perDegree) {
    const need = fit(perDegree);
    if (!baked || busy || dead || (need < per * 1.35 && need > per / 1.35)) { odd = 0; return; }
    if (!odd) { odd = performance.now(); return; }
    if (performance.now() - odd < 1200) return;
    odd = 0; busy = true;
    paintRiver(need, Promise.all([picture(file(T.dust)), picture(file('mottle.webp'))])).then((to) => { if (to) { hang(to, need); info.rebaked = (info.rebaked || 0) + 1; } }).catch(() => {}).finally(() => { busy = false; });
  }

  // update({ time, dt, w, h, px, view, pointer, scroll, exposure, gain, glow, snap })
  //   time, dt   seconds; dt is what moves the sky's own clock (drift, twinkle); when it is left out it is taken from time
  //   w, h       size of the canvas in CSS pixels;  px: picture pixels per CSS pixel (not the focal length scene.js calls px). Leave px out and it is read from the target being drawn
  //   view       { yaw, pitch, roll, fov } in degrees, see NIGHT_VIEWS; followed softly (0.11 s), at once with snap or when still
  //   pointer    { x, y } in -1..1 from the middle of the screen, x to the right, y down (a tilted phone gives the same); may be left out
  //   scroll     how far the page is scrolled, in screen heights (scrollY / innerHeight)
  //   exposure   0 black .. about 0.35 only the bright stars .. 1 the whole river, as a long exposure gathers it
  //   gain       overall brightness;  glow: the value post.uniforms.glow has this frame (default 0.2), so that its haze can be taken out beforehand
  function update({ time, dt, w, h, px, view, pointer, scroll = 0, exposure = 1, gain = 1, glow = 0.2, snap = false } = {}) {
    if (dt === undefined) dt = time === undefined || last === undefined ? 0 : time - last;
    if (time !== undefined) last = time;
    dt = clamp(dt, 0, 0.1);
    if (!still) clock += dt;
    const hard = still || snap || (!!view && !aimed);
    if (view) { Object.assign(S.goal, view); aimed = true; }
    const k = hard ? 1 : 1 - Math.exp(-dt / 0.11), v = S.view, to = S.goal;
    v.yaw = mix(v.yaw, to.yaw, k); v.pitch = mix(v.pitch, to.pitch, k); v.roll = mix(v.roll, to.roll, k); v.fov = Math.exp(mix(Math.log(v.fov), Math.log(to.fov), k));
    const kp = hard ? 1 : 1 - Math.exp(-dt / 0.35), tx = still || !pointer ? 0 : clamp(pointer.x, -1, 1), ty = still || !pointer ? 0 : clamp(pointer.y, -1, 1);
    S.pointer[0] = mix(S.pointer[0], tx, kp); S.pointer[1] = mix(S.pointer[1], ty, kp);
    S.scroll = still ? 0 : mix(S.scroll, scroll, hard ? 1 : 1 - Math.exp(-dt / 0.12));
    S.w = w || 0; S.h = h || 0; S.px = px || 0;
    if (baked) shown = still || snap ? 1 : Math.min(1, shown + dt / 0.8);                             // the river comes up like the rest of an exposure once it is baked
    // the entrance, on the sample's own clock: stars come strictly brightest first, the river as an exposure that doubles and doubles
    const e = clamp(exposure), o = 0.5 + 3.2 * e, on = ramp(0, 0.03, e) * Math.max(0, gain);
    U.uLim.value = curve(o, [[0.5, -1], [0.8, 2.2], [1.3, 3.6], [1.7, 4.8], [2.1, 5.8], [2.6, 7], [3.1, 8.6], [3.5, 9.5]]);
    U.uStar.value = 1 + 0.5 * ease(0.6, 1, o) * (1 - ease(1.9, 3.2, o));
    U.uEx.value = e > 0 ? 1.5 * 2 ** (-8.5 * (1 - ramp(0.6, 3.7, o)) ** 1.5) * shown : 0;
    U.uGain.value = on; U.uTime.value = clock;
    const haze = Math.max(0, glow) * 4.686; U.uBeta.value = haze / (1 + haze);                 // post.js: six bloom levels, each 0.9 of the one before
    if (!still && S.w && S.h) shoot(dt, e === 1 && !snap);
    stars.visible = on > 0; dome.visible = baked && on > 0 && U.uEx.value > 0;
  }

  function dispose() {
    dead = true; group.clear();
    for (const x of [points, tri, strip, dome.material, stars.material, falling.material, river, grain]) x?.dispose();
    U.uRiver.value = U.uGrain.value = null;
  }
  update();
  return { group, update, dispose, ready, info };
}
