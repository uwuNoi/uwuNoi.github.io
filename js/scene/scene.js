import * as THREE from '../../vendor/three/three.min.js';
import { INSIDE, PLACES as STOPS, UNIVERSE, commonDepth, depthOf, onward } from '../router.js';
import { createAmphoreus } from './amphoreus.js';
import { createBeacon, createMeteor } from './beacon.js';
import { createBlackHole } from './blackhole.js';
import { createGalaxy, createSwarm } from './galaxy.js';
import { compileFull, drawFull, smooth, target } from './glsl.js';
import { createInside } from './inside.js';
import { createPost } from './post.js';
import { createSky } from './sky.js';
import { createSystem } from './system.js';
import { createTrain } from './train.js';
import { createUniverse } from './universe.js';
import { END, createUnknown } from './unknown.js';
import { clamp, smoothDamp, snapDepth, worldTransform } from './zoom.js';

const DIST = 14, FOV = 45, K0 = 14, K1 = 160, K_PLANET = 14, K_HOLE = 40;
const HALF_H = DIST * Math.tan((FOV / 2) * Math.PI / 180);
const PLACES = { about: [0, 0, 0], projects: [4.9, 0.1, 2.1], contact: [-4.7, 0.1, 2.7], amphoreus: [6.4, 0.1, -4.4], unknown: [-5.9, 0.1, -4.6] };
const TALL = { about: [0, 0, 0], projects: [3.5, 0.1, 4.9], contact: [-3.9, 0.1, 4.2], amphoreus: [2.5, 0.1, -6.6], unknown: [-3.3, 0.1, -6.2] };
const EXIT = { about: 0.5, projects: 0.62, contact: 0.47, amphoreus: 0.5, unknown: 0.5 };
const FULL = { projects: 2, amphoreus: 3 };
const TINT = { about: [1, 0.62, 0.3], projects: [1, 0.82, 0.58], contact: [1, 0.42, 0.52], amphoreus: [0.42, 0.78, 1], unknown: [0.32, 1, 0.52] };
const TIERS = {
  high: { stars: 150000, bake: 3072, sky: 4096, pixels: 3.4e6, galaxies: 1300, dust: 16000, atlas: 2048, steps: 76, msaa: 4, rocks: 7000, swarm: 5000, bg: 5000, shards: 27, ring: 1, maps: '4k', train: { sparks: 900, detail: 1 } },
  phone: { stars: 48000, bake: 1536, sky: 2048, pixels: 1.25e6, galaxies: 600, dust: 6000, atlas: 1024, steps: 58, msaa: 4, rocks: 2600, swarm: 2200, bg: 1800, shards: 18, ring: 0.6, maps: '2k', train: { sparks: 420, detail: 0.55 } },
  low: { stars: 6000, bake: 256, sky: 256, pixels: 6e4, galaxies: 150, dust: 800, atlas: 256, steps: 30, msaa: 0, rocks: 400, swarm: 500, bg: 400, shards: 5, ring: 0.2, maps: '2k', train: { sparks: 60, detail: 0.3 } },
};
const mix = (a, b, t) => a + (b - a) * t;
const show = { t: 0, end: END, ok: false, seen: false }, visit = { place: undefined };
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

export function createScene(canvas, { sections, projects, reduced, quality, told = true, onFrame, onState, onPlay, onTold, onTitle, onPlace, onSpots, onWalk, onLost, labels }) {
  const small = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
  const tier = TIERS[quality] || (small ? TIERS.phone : TIERS.high);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(1);
  renderer.setClearColor(0, 1);
  renderer.info.autoReset = false;
  if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) throw new Error('這台裝置不支援高動態範圍的畫面');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 1200);
  scene.add(camera);

  const post = createPost(renderer, { samples: tier.msaa });
  const sky = createSky(renderer, { size: tier.sky, count: tier.bg });
  const universe = createUniverse(renderer, tier);
  const galaxy = createGalaxy(renderer, { count: tier.stars, bake: tier.bake });
  const swarm = createSwarm(tier.swarm, 5, false), core = createSwarm(tier.swarm, 6, true);
  const hole = createBlackHole({ steps: tier.steps, sky: sky.texture });
  const meteor = createMeteor(camera), stage = new THREE.Scene();
  const train = createTrain(tier.train); train.group.matrix = camera.matrixWorld;
  scene.add(sky.group, universe.group, galaxy.group, swarm, core, train.group);
  const beacons = {}, systems = {};
  const makeSystem = (s) => { systems[s] = s === 'amphoreus' ? createAmphoreus(tier) : createSystem(s, s === 'projects' ? projects : [], { rocks: tier.rocks, tint: TINT[s] }); systems[s].group.visible = false; scene.add(systems[s].group); };
  function makeSection(s) {
    if (s === 'about' || beacons[s]) return;
    beacons[s] = createBeacon(TINT[s]); beacons[s].visible = false;
    scene.add(beacons[s]);
    if (s !== 'unknown') makeSystem(s);
  }
  sections.forEach(makeSection);

  let w = 1, h = 1, budget = 1, crisp = 1, paper = false, px = 1, fit = { galaxy: 1, system: 1, place: 1, boost: 1, close: 2.3, hole: 0.56, ring: 4 }, panel = [0, 0], low = 0;
  function resize() {
    w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight;
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt((tier.pixels * (paper ? Math.max(budget, crisp) : budget)) / (w * h)));
    const rw = Math.max(2, Math.round(w * ratio)), rh = Math.max(2, Math.round(h * ratio));
    setTargets(rw, rh);
    const halfW = HALF_H * camera.aspect, narrow = w <= 760, reach = systems.projects.reach + 1;
    fit.galaxy = clamp(halfW / 7.4, 0.62, 1.12);
    fit.place = Math.min(1, (halfW * 0.74) / 4.9);
    fit.system = Math.min(1.55, (halfW * 0.8) / reach, (HALF_H * 1.9) / reach);
    if (narrow) fit.system = Math.min(1.55, (halfW * 0.8) / (reach - 1.5));
    fit.boost = (narrow ? 1.22 : 1) / clamp(fit.system, 0.5, 1);
    const side = narrow ? 0 : Math.min(460, w * 0.36) + clamp(w * 0.04, 20, 72);
    panel = narrow ? [0, h * 0.25] : [side / 2, 0]; low = narrow ? h * 0.15 : 0;
    fit.close = narrow ? Math.min(1.5, halfW * 0.5) : Math.min(2.75, ((w - side) / h) * HALF_H * 0.4);
    fit.hole = narrow ? 0.4 : 0.6;
    fit.ring = narrow ? Math.min(halfW * 0.86, HALF_H * 0.48) : Math.min(HALF_H * (h < 480 ? 0.78 : 0.94), ((w - side) / h) * HALF_H * 0.86);
  }
  function setTargets(rw, rh) {
    renderer.setSize(rw, rh, false);
    post.resize(rw, rh);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    px = rh / (2 * Math.tan((FOV / 2) * Math.PI / 180));
  }

  let depth = 0, vel = 0, aim = 0, pace = 0.6, focus = [], queue = null, settled = 0, moving = false;
  let wheelAt = -1e9, origin = 0, born = 1, gain = reduced ? 1 : 0, gate = null;
  let ride = null, rider = 'projects', strolled = -1e9;
  let warming = null;
  const warm = () => (warming ??= (async () => {
    const made = await createUnknown(tier, renderer, nextFrame), small = target(16, 16, { samples: tier.msaa, depthBuffer: true });
    if (off.signal.aborted) return made.dispose();
    made.group.traverse((o) => { o.visible = true; });
    if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([renderer.compileAsync(made.group, camera, scene), new Promise((r) => setTimeout(r, 6000))]);
    for (const t of [0.6, 3, 4.4, 5.2, 9.4]) {
      await nextFrame(); if (off.signal.aborted) return made.dispose();
      made.update({ time: 0, dt: 0, px: 1, depth: 1, t, tall: false }); renderer.setRenderTarget(small); renderer.render(made.group, camera); renderer.setRenderTarget(null);
    }
    small.dispose(); systems.unknown = made; made.group.visible = false; scene.add(made.group);
  })().catch((e) => { console.warn('彩蛋準備失敗', e); show.t = END; show.seen = true; }));
  let inside = null, opening = null, shut = false, later = null, hold = false, picked = -1;
  const open = () => (opening ??= (async () => {
    const made = await createInside(renderer, tier, nextFrame), small = target(16, 16, { samples: tier.msaa, depthBuffer: true });
    try {
      if (off.signal.aborted) return made.dispose();
      const worlds = made.scene.children; worlds.forEach((o) => { o.visible = true; });
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([renderer.compileAsync(made.scene, made.camera), new Promise((r) => setTimeout(r, 8000))]);
      for (const place of ['', 'journey']) { await nextFrame(); if (off.signal.aborted) return made.dispose(); made.update({ ...framing(), clock: 0, dt: 0, depth: place ? 3 : 2, place, yaw: 0, pitch: 0, hovered: -1, picked: -1, fast: true }); const was = renderer.getRenderTarget(); renderer.setRenderTarget(small); renderer.render(made.scene, made.camera); renderer.setRenderTarget(was); }
      made.reset(); inside = made;
    } finally { small.dispose(); }
  })().catch((e) => { console.warn('翁法羅斯裡面沒有準備好', e); shut = true; }));
  let atlas = null, mapping = null, drafting = null, using = false;
  const openMap = () => (mapping ??= import('./tour/atlas.js').then(async ({ createAtlas }) => {
    if (off.signal.aborted) return; const made = drafting = createAtlas(renderer, tier, post, { start: visit.place, still: reduced, held: () => telling && !!theater && theater.T < theater.end - 9, onPlace: (e) => { visit.place = e.place; onPlace(e); } });
    await made.ready; if (off.signal.aborted) return made.dispose(); atlas = made;
  }).catch((e) => { console.warn('地圖沒有準備好', e); shut = true; }));
  const atMaps = () => !!atlas && focus[0] === INSIDE[0] && focus.length === 2 && depth > 1.9 && aim > 1.9 && !queue && !telling;
  let theater = null, staging = null, telling = false, encore = false, sent = false, waited = 0, share = 0, ease = 1, rich = 1;
  async function gauge(made) {
    ease = budget; if (quality) return; const gl = renderer.getContext(), one = new Uint8Array(4), small = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); let worst = 0;
    for (const at of [0.045, 0.1, 0.4, 0.72, 0.9]) { await nextFrame(); if (off.signal.aborted) break; made.T = made.end * at; for (let i = 0; i < 2; i++) { const t = performance.now(); made.draw(small, 1 / 60); renderer.setRenderTarget(small); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); renderer.setRenderTarget(null); if (i) worst = Math.max(worst, performance.now() - t); } } small.dispose(); post.uniforms.film.value = post.uniforms.bars.value = 0; made.T = 0; ease = clamp((budget * 12.5) / worst, 0.12, budget);
  }
  const stageFilm = () => (staging ??= import('./film/theater.js').then(({ createTheater }) => createTheater(renderer, tier, post, { onTitle, onLoad: (x) => { share = x; } })).then(async (made) => { if (off.signal.aborted) return made.close(); await gauge(made); if (off.signal.aborted || staging === null) return made.close(); theater = made; }).catch((e) => { console.warn('進場動畫沒有準備好', e); told = true; staging = null; onTitle(null); }));
  const mustTell = () => !told && !reduced && !wide && !queue && !shut && focus.length === 2 && focus[0] === INSIDE[0] && aim > 1.5;
  const curtain = () => { openMap(); atlas?.rest(); telling = told = true; theater.play(); encore = false; rich = budget; if (ease < budget) { budget = ease; resize(); count = slow = 0; } settled = -9; train.stop(); onTitle(null); onTold(); };
  function endFilm(d = 1.5) { if (!atlas && d < 2) d = 1.28; using = !!atlas; telling = false; atlas?.fresh(); theater?.close(); theater = staging = null; depth = d; vel = 0; settled = -9; spin.yaw = spin.pitch = spin.vx = spin.vy = 0; inside?.reset(); if (budget !== rich) { budget = rich; resize(); } count = slow = 0; }
  const framing = () => { const narrow = w <= 760; return { w, h, px: (px * Math.tan(((FOV / 2) * Math.PI) / 180)) / Math.tan((26 * Math.PI) / 180), offset: [0, 0], wide: { wide: (w / h) * 0.94, high: narrow ? 0.54 : 0.96 }, frame: { wide: ((w - panel[0] * 2) / h) * 0.94, high: narrow ? 0.44 : 0.9 } }; };
  const busy = () => !!inside && focus.length === 3 && focus[0] === INSIDE[0] && depth > 2.6 && inside.at !== '' && (inside.gliding || inside.at !== focus[2]);
  let playing = false;
  const hush = { dark: 0, out: 1 };
  const black = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float a; void main(){ gl_FragColor = vec4(0., 0., 0., a); }' }));
  black.frustumCulled = false; black.renderOrder = 90; black.visible = false; scene.add(black);
  if (reduced) { show.t = END; show.seen = true; }
  const lacks = () => focus[0] === INSIDE[0] && focus.length > 1 && aim > 1.001 && !(focus.length > 2 && depth > 1.6 ? inside : focus.length > 2 ? inside || atlas : atlas);
  const mustPlay = () => focus[0] === 'unknown' && aim === 1 && !queue && !show.seen && !reduced && !wide;
  function tellPlay(on) { const state = on && (show.ok ? 'play' : hush.dark > 2.3 ? 'ask' : 'void'); if (state !== playing) { playing = state; onPlay(state); } }
  function begin() { show.ok = true; }
  function skip() { if (telling) { pace = 0.7; return endFilm(); } if (playing === 'play') { show.t = END; show.seen = true; } }
  function replay() { if (focus[0] === INSIDE[0] && focus.length === 2 && !reduced && !moving) { told = false; encore = true; settled = -9; stageFilm(); return; } if (focus[0] !== 'unknown' || reduced || moving) return; show.t = 0; show.seen = false; settled = -9; }
  const leaf = () => focus.length && focus.length === (FULL[focus[0]] ?? 1);
  const deepest = () => (leaf() ? focus.length + (onward(focus) ? 0 : 1) : focus.length);
  const pathNow = () => (aim < 0 ? UNIVERSE : focus.slice(0, Math.round(aim)));

  function goTo(path) {
    const to = depthOf(path), next = to < 0 ? [] : path, c = commonDepth(focus, next);
    later = null; if (telling && !(to === 2 && path[0] === INSIDE[0])) endFilm(to > 2 ? 2 : 1.5);
    if (busy()) { if (next[2] === focus[2]) return; settled = -9; if (next[2] === inside.from) focus = next; else { later = path; inside.hurry(); } return; }
    queue = null; wheelAt = -1e9;
    if (inside && c === 2 && next.length === 3 && focus.length === 3 && depth > 2.9) { focus = next; aim = 3; settled = -9; return; }
    if (c < focus.length && c < next.length && depth > c + 0.02) { queue = path; aim = c; } else { if (next.length > focus.length || c < focus.length && depth <= c + 0.02) focus = next; aim = to; }
    pace = 0.5 + 0.17 * Math.abs(aim - depth);
    if (!reduced && !wide && to > 0 && (to > depth + 0.3 || queue) && !(path[0] === INSIDE[0] && focus[0] === INSIDE[0] && depth > 1.2)) ride = path; else { ride = null; train.hurry(); }
  }
  function depart() {
    const key = ride[0] === INSIDE[0] ? (depth > 0.9 ? INSIDE.join('/') : ride[0]) : ride.join('/'), p = marks[key]; ride = null; rider = key; pace *= 1.45; if (key === INSIDE.join('/') || focus[0] === INSIDE[0] && focus.length === 2) sent = true;
    train.launch(p ? p.x - w / 2 : 1);
  }
  function hurry() { if (train.flying) { train.hurry(); pace = Math.min(pace, 0.45); } }
  function jumpTo(path) {
    ride = null; later = null; if (telling) endFilm(); inside?.reset(); train.stop();
    depth = aim = settled = depthOf(path); vel = 0; queue = null; wheelAt = -1e9; born = 1; gain = 1; gate = null; spin.yaw = spin.pitch = spin.vx = spin.vy = 0;
    focus = depth < 0 ? [] : path;
    sent = false; if (mustTell()) depth = 1.2; using = !!atlas;
    moving = mustPlay() || mustTell();
    if (moving) settled = -9;
    onState({ moving, path: pathNow() });
  }
  function zoomBy(d, x, y) {
    const now = performance.now();
    if (telling) { if (d > 0) theater?.hurry(); return; }
    if (hold && now - wheelAt < 260) { wheelAt = now; return; }
    hold = false;
    if (atMaps()) { if (atlas.stroll(d, x, y, w, h)) { strolled = now; if (!atlas.over) onWalk(); return; } if (d > 0) { if (now - strolled > (atlas.over ? 260 : 90)) atlas.step(1, x, y, w, h); strolled = now; return; } if (now - strolled < 420) { strolled = now; return; } if (atlas.back()) { strolled = now; return; } }
    if (now - wheelAt > 260) origin = busy() ? 9 : Math.round(settled === -9 ? aim : settled);
    if (busy()) { wheelAt = now; origin = 9; if (d > 0) inside.hurry(); return; }
    wheelAt = now; queue = null; pace = 0.24; ride = null; train.hurry();
    let next = aim + d;
    if (d > 0 && next > 0 && !focus.length) focus = [nearest(sections, x, y)];
    if (d > 0 && next > 1 && focus[0] === 'projects' && focus.length === 1 && projects.length) focus = ['projects', nearest(projects.map((p) => `projects/${p.id}`), x, y).split('/')[1]];
    if (focus[0] === INSIDE[0]) {
      if (d > 0 && next > 1 && focus.length === 1 && origin > 0 && !shut) focus = INSIDE;
      if (origin === 9) next = Math.min(next, 3);
      if (leaf() && origin === 3 && next > 3.2 && onward(focus)) { goTo(onward(focus)); wheelAt = now; origin = 9; return; }
    }
    aim = clamp(next, -1.12, leaf() && origin < focus.length ? focus.length : focus[0] === INSIDE[0] && origin < focus.length ? origin + 1 : origin === 3 && leaf() && onward(focus) ? 3.3 : deepest());
  }
  function nearest(keys, x, y) {
    let best = keys[0], min = Infinity;
    for (const k of keys) { const p = where(k); if (!p) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < min) { min = d; best = k; } }
    return best;
  }

  function advance(dt, now) {
    const wheeling = now - wheelAt < 260;
    if (!wheeling && wheelAt > 0) { if (origin !== 9) aim = snapDepth(origin, aim, deepest()); else if (!busy()) aim = Math.round(aim); pace = 0.42; wheelAt = -1e9; }
    if (later && !busy()) { const p = later; later = null; goTo(p); }
    if (ride && !queue) depart();
    if (!moving && !told && !staging && !reduced && !wide && focus[0] === INSIDE[0] && depth > 0.9 && depth < 1.4) stageFilm();
    const tale = !telling && mustTell() && (depth < 1.6 || encore); if (tale) {
      stageFilm(); if (!sent && !encore && !ride && depth > 0.9) { sent = true; rider = INSIDE.join('/'); train.launch(1); }
      waited = theater || train.flying || !sent && !encore ? 0 : waited + dt; if (waited > 0.7) onTitle({ load: share });
      if (theater && !train.flying && (sent || encore) && depth > 1.46) curtain();
    } else { sent = false; const late = !telling && lacks() && !shut && !train.flying && Math.abs(depth - (depth < 1.6 ? 1.3 : 2)) < 0.06, was = waited > 0.7; waited = late ? waited + dt : 0; if (waited > 0.7) onTitle({ load: drafting?.share ?? 0 }); else if (was) onTitle(null); if (theater && !telling && focus[0] !== INSIDE[0]) { theater.close(); theater = staging = null; } }
    if (telling) { if (playing !== 'play') { playing = 'play'; onPlay('play', true); } if (!moving) { moving = true; onState({ moving, path: pathNow() }); } if (theater.step(dt)) { pace = 1.1; endFilm(); } return; }
    const need = focus[0] === INSIDE[0] && aim > 1.001 && (tale ? (!theater || train.flying || !sent && !encore) && depth < 1.4 : lacks()), deep = need && depth < 1.6, stay = need && depth > 1.6 && lacks();
    if (need) { if (shut) { focus = focus.slice(0, 1); aim = 1; } else if (focus.length > 2) open(); else if (!tale) openMap(); }
    ({ value: depth, vel } = smoothDamp(depth, deep ? Math.min(aim, tale ? 1.2 : 1.3) : stay ? (focus.length > 2 ? 2 : 2.6) : aim, vel, pace * (focus[0] === INSIDE[0] && Math.max(depth, aim) > 1.02 ? (focus.length === 3 && focus[2] !== STOPS[0] && depth > 1.9 ? 2.3 : 1.7) : 1), dt));
    if (queue && depth < aim + 0.03) { const p = queue; queue = null; focus = depthOf(p) < 0 ? [] : p; aim = depthOf(p); pace = 0.5 + 0.17 * Math.abs(aim - depth); }
    while (!queue && focus.length && aim <= depth && aim < focus.length && depth <= focus.length - 1 + 0.004) focus = focus.slice(0, -1);
    if (leaf() && depth > focus.length + EXIT[focus[0]]) {
      hold = wheeling && focus[0] === INSIDE[0]; gate = TINT[focus[0]]; depth = -1; aim = -1; vel = 0; focus = []; born = 0; settled = -9; wheelAt = hold ? now : -1e9; origin = -1;
    }
    const play = mustPlay();
    if (play && depth > 0.9 && (!gate || born > 0.62)) { show.t = Math.min(END, show.t + (show.ok && (show.t < 0.4 || systems.unknown?.ready) ? dt : 0));
      show.seen = show.t === END; }
    if (!play && !show.seen && !(focus[0] === 'unknown' && depth > 0.3)) show.t = 0;
    if (play && !show.ok) { hush.out = 0; if (depth > 0.92 && systems.unknown && (hush.dark < 1.6 || systems.unknown.doom.ready)) hush.dark += dt; }
    else if (hush.out < 1) { hush.out = Math.min(1, hush.out + dt / 1.3); if (hush.out === 1) hush.dark = 0; }
    tellPlay(play && !show.seen && (!show.ok || depth > 0.6));
    if (!wheeling && !queue && Math.abs(depth - aim) < 0.025 && (!gate || born > 0.62) && !mustPlay() && !busy() && !later && !tale) settled = aim;
    const now2 = Math.abs(depth - settled) > 0.06 || Math.abs(aim - settled) > 0.06;
    if (now2 !== moving) { moving = now2; onState({ moving, path: pathNow() }); }
  }

  const spin = { yaw: 0, pitch: 0, vx: 0, vy: 0, held: false };
  const v = new THREE.Vector3(), seek = new THREE.Vector3(), look = { x: 0, y: 0, tx: 0, ty: 0, on: 0 }, wave = { age: 9 };
  let last = 0, time = 0, hovered = '', marks = {}, warp = 0;
  let wide = false;
  let trash = [], kept = 0;
  const where = (key) => marks[key];
  function project(x, y, z) { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h }; }
  function ground(nx, ny, y = 0) {
    v.set(nx, ny, 0.5).unproject(camera).sub(camera.position);
    if (v.y > -1e-3) return null;
    const t = (y - camera.position.y) / v.y;
    return [camera.position.x + v.x * t, camera.position.z + v.z * t];
  }

  function draw(dt, output = null) {
    if (telling) { time += dt; theater.draw(output); return; }
    if (!reduced) time += dt;
    gain = Math.min(1, gain + dt / 1.2); born = Math.min(1, born + dt / 1.7); wave.age += dt;
    look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 2.6)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 2.6));

    if (!spin.held) { spin.yaw += spin.vx * dt; spin.pitch += spin.vy * dt; const drag = Math.exp(-dt * 3.2); spin.vx *= drag; spin.vy *= drag; }
    if (moving) { spin.yaw = Math.atan2(Math.sin(spin.yaw), Math.cos(spin.yaw)) * Math.exp(-dt * 2.2); spin.pitch *= Math.exp(-dt * 2.2); }

    const section = focus[0], inProjects = section === 'projects', isHole = section === 'about', system = systems[section];
    const t0 = clamp(depth + 1), t1 = clamp(depth), t2 = clamp(depth - 1), e1 = smooth(0, 1, depth), e2 = smooth(1, 2, depth);
    const floor = leaf() ? focus.length : 9, portal = clamp(depth - floor);
    const isUnknown = section === 'unknown', isRing = section === 'amphoreus', cover = isUnknown && !show.seen && !reduced && !wide ? smooth(0.06, 0.5, depth) * (show.ok ? 1 - smooth(0.45, 1, hush.out) : 1) : 0, t = !isUnknown || show.seen || reduced || wide ? END : show.t;
    if (isRing && depth > 0.3 && !preparing && !shut) { if (told || reduced || wide) openMap(); if (atlas && !moving && atlas.settled && !staging) open(); } if (depth < 1.5 || depth > 2.32) using = !!atlas && !(focus.length > 2 && !inside && depth > 2.32); else if (isRing && atlas && !using && !moving && !staging && !telling && focus.length === 2) using = true;
    if (isRing && using && depth >= 1.5 && depth <= 2.32) {
      spin.yaw = clamp(spin.yaw, -1.1, 1.1); spin.pitch = clamp(spin.pitch, -0.3, 0.5); if (!spin.held && Math.abs(atlas.pace) > 0.01) { const k = Math.exp(-dt * 1.6); spin.yaw *= k; spin.pitch *= k; } if (train.flying) train.stop(); if (paper !== atlas.over) { paper = atlas.over; count = slow = 0; resize(); }
      atlas.draw(output, { dt, w, h, px, clock: time, yaw: spin.yaw + look.x * 0.06, pitch: -spin.pitch * 0.8 - look.y * 0.03, flash: 1.7 * (Math.exp(-(((depth - 1.5) / 0.13) ** 2)) + Math.exp(-(((depth - 2.32) / 0.11) ** 2))) }); marks = {}; black.visible = false; onFrame(where, { depth, section, moving }); onSpots(atlas.labels(w, h)); return;
    }
    if (paper) { paper = false; count = slow = 0; resize(); }
    const within = isRing && !!inside && depth > 1.5;
    if (within) { spin.yaw = clamp(spin.yaw, -0.62, 0.62); spin.pitch = clamp(spin.pitch, -0.12, 0.42); if (train.flying) train.stop(); }
    const shift = (inProjects ? e2 : e1) * (1 - smooth(0, 0.5, portal)) * (isUnknown ? smooth(8.3, END, t) : isRing ? 1 - smooth(1, 1.4, depth) : 1);
    const down = low && !wide && !isUnknown && !isRing && (!inProjects || projects.find((p) => p.id === focus[1])?.status === 'building') ? low : panel[1] * (isRing ? 1.07 : 1);
    if (shift > 1e-4 && section) camera.setViewOffset(w, h, panel[0] * shift, down * shift, w, h); else camera.clearViewOffset();

    const tall = w < h, pitch0 = tall ? 0.98 : 0.6;
    const base = mix(mix(mix(0.42, pitch0, smooth(-1, 0, depth)), inProjects ? (tall ? 0.66 : 0.4) : isHole ? 0.115 : 0.1, e1), inProjects ? 0.13 : isHole ? 0.115 : 0.1, e2) + look.y * 0.045;
    const pitch = clamp(base + spin.pitch, mix(0.14, -1.2, e1), 1.45);
    if (!within) spin.pitch = pitch - base;
    const yaw = spin.yaw + look.x * 0.075 + (reduced ? 0 : Math.sin(time * 0.06) * 0.045);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(DIST);
    camera.up.set(Math.sin(mix(0.13, 0, e1) * smooth(-1, 0, depth)), 1, 0).normalize();
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const sysFit = inProjects ? fit.system : (isRing ? fit.ring : fit.close) / 1.7;
    const touch = isRing && depth > 0.9 && (spin.held || (look.nx !== undefined && Math.hypot((look.nx * w) / 2 + panel[0] * shift, (look.ny * h) / 2 - down * shift) < (1.3 * sysFit * h) / (2 * HALF_H)));
    const fx = system?.update({ time, dt, px, depth, boost: fit.boost, t, tall, rest: reduced || wide, touch });
    black.visible = cover > 0; black.material.uniforms.a.value = cover; if (isUnknown) system?.doom.update({ ...hush, time, w, h, look });
    if (isUnknown && depth > 0.02 && !preparing) { if (system) system.wake(); else warm(); }
    if (fx && (fx.shake[0] || fx.shake[1]) && depth > 0.8) camera.setViewOffset(w, h, panel[0] * shift + fx.shake[0] * h * 0.011, down * shift + fx.shake[1] * h * 0.011, w, h);
    const goal = inProjects && focus[1] ? system.planets[projects.findIndex((p) => p.id === focus[1])] : null;
    const star = (s) => (tall ? TALL : PLACES)[s].map((c) => c * fit.place);
    const world = worldTransform({
      depth, star: section ? star(section) : [0, 0, 0], planet: goal ? goal.pos.map((c) => c * sysFit) : [0, 0, 0],
      k0: K0, k1: K1, k2: goal ? fit.close / (goal.radius * fit.boost * sysFit) : inProjects ? 1 : K_HOLE, k3: K_PLANET,
    });
    const veil = section ? smooth(EXIT[section] - (isRing ? 0.1 : isHole ? 0.12 : 0.26), EXIT[section] - 0.01, portal) : 0;
    const light = gain * (gate ? 1 : 0.15 + 0.85 * smooth(0, 1, born));

    const dim = fx?.dim ?? 1;
    sky.set(mix(0.12, inProjects ? 1.15 : 0.95, e1) * smooth(-1, -0.4, depth) * dim, mix(0.55, 1, e1) * smooth(-1, -0.3, depth) * dim, px);
    universe.update({ depth, scale: world.universe * (0.72 + 0.28 * smooth(0, 1, born)), px, time, gain: light });
    galaxy.group.scale.setScalar(world.galaxy.scale * fit.galaxy);
    galaxy.group.position.set(...world.galaxy.pos);
    galaxy.update({ depth, px, time, gain: light });
    for (const [s, on] of [[swarm, section && !isHole], [core, isHole]]) {
      s.visible = !!on && depth > 0.02 && depth < 1.6 && dim > 0.3;
      if (!s.visible) continue;
      s.scale.setScalar(world.galaxy.scale); s.position.set(...world.system.pos);
      s.material.uniforms.uPx.value = px; s.material.uniforms.uFade.value = smooth(0.02, 0.3, depth) * (1 - smooth(1.05, 1.6, depth)) * (isHole ? 0.8 : isUnknown || isRing ? 1 - smooth(0.6, 0.95, depth) : 1);
    }

    const near = 1 - smooth(0.05, 0.4, Math.abs(depth));
    if (near > 0) {
      const g = ground(look.nx ?? 0, look.ny ?? 0), k = 1 / fit.galaxy;
      look.on += ((g && look.nx !== undefined ? 1 : 0) * near - look.on) * (1 - Math.exp(-dt * 5));
      if (g) { look.gx = mix(look.gx ?? g[0], g[0], 1 - Math.exp(-dt * 7)); look.gz = mix(look.gz ?? g[1], g[1], 1 - Math.exp(-dt * 7)); galaxy.pull(look.gx * k, look.gz * k, look.on); }
    }
    galaxy.wave(null, null, 0, wave.age);
    meteor(reduced ? 0 : dt, depth > -0.2 && depth < 2.2 && !isHole && !playing);

    marks = {};
    if (depth < 0.5) { const p = project(0, 0, 0); marks.galaxy = { ...p, r: 44 }; }
    for (const s of sections) {
      const at = star(s).map((c, i) => c * world.galaxy.scale + world.galaxy.pos[i]);
      marks[s] = { ...project(...at), r: 30 };
      if (s === 'about') continue;
      const u = beacons[s].material.uniforms, mine = s === section;
      beacons[s].position.set(...at);
      u.fade.value = (s === 'unknown' ? 0.3 : 1) * light * smooth(-0.45, -0.05, depth) * (mine ? 1 - smooth(0.5, 0.85, depth) : 1 - smooth(0.02, 0.3, depth));
      u.size.value = (tall ? 0.1 : 0.15) * (hovered === s ? 1.5 : 1) * (1 + (mine ? e1 * 1.6 : 0)); u.aspect.value = w / h; u.time.value = time;
      beacons[s].visible = u.fade.value > 0.001;
      if (s === 'amphoreus') {
        const ring = systems[s], small = mine ? 1 - smooth(0.1, 0.8, depth) : 1, fade = mine ? light * smooth(-0.45, -0.05, depth) : u.fade.value;
        if (!mine) { ring.update({ time, dt, px, depth: 0, rest: reduced || wide, tall }); ring.group.position.set(...at); }
        ring.group.scale.setScalar(Math.max(mine ? world.system.scale * sysFit : 0, (tall ? 0.33 : 0.38) * (hovered === s ? 1.25 : 1) * fit.place * small));
        ring.place(fade, small, camera); ring.group.visible = fade > 0.001;
        continue;
      }
      if (systems[s]) systems[s].group.visible = mine && depth > 0.25 && (s !== 'unknown' || systems[s].ready || show.t < 1);
    }
    if (isRing) marks[INSIDE.join('/')] = { ...project(...world.system.pos), r: (1.25 * sysFit * h) / (2 * HALF_H) };
    if (system) {
      const k = world.system.scale * sysFit;
      if (!isRing) system.group.scale.setScalar(k); system.group.position.set(...world.system.pos);
      for (const [i, p] of system.planets.entries()) {
        p.group.visible = !goal || p === goal || t2 < 0.5;
        marks[`projects/${projects[i].id}`] = { ...project(...p.pos.map((c, j) => c * k + world.system.pos[j])), r: (p.radius * fit.boost * k * h) / (2 * HALF_H), ring: !!projects[i].planet.ring };
      }
      system.group.updateMatrixWorld(true);
      system.sync();
      if (inProjects && trash.length && system.group.visible) kept++;
    }

    const rs = fit.hole * world.system.scale, bent = isHole && rs > 0.006;
    if (train.flying || train.group.visible) {
      const m = seek.set(...(rider.includes('/') && goal ? goal.pos.map((c, j) => c * world.system.scale * sysFit + world.system.pos[j]) : world.system.pos));
      train.update({ dt, time, target: m.applyMatrix4(camera.matrixWorldInverse), tint: TINT[rider.split('/')[0]], tall, aspect: w / h, px, quiet: rider === 'unknown' });
      const home = bent ? stage : scene; if (train.group.parent !== home) home.add(train.group);
    }

    let went = null, aside = [panel[0] * shift, down * shift];
    if (within) {
      const place = focus[2] ?? '', on = place ? smooth(2, 3, depth) * (1 - smooth(0, 0.5, portal)) : 0, frames = framing(), idx = hovered.startsWith(`${INSIDE.join('/')}/titans/`) ? Number(hovered.split('/')[3]) : -1;
      aside = [panel[0] * on, panel[1] * on + (w <= 760 ? h * 0.09 * (1 - on) * smooth(1.5, 2, depth) * (place && portal ? 0 : 1) : 0)];
      went = inside.update({ ...frames, offset: aside, clock: time, dt, depth, place, yaw: spin.yaw + look.x * 0.05, pitch: spin.pitch + look.y * 0.02, hovered: idx, picked, fast: reduced });
      const spot = (at, r) => { v.set(...at).project(inside.camera); return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, r }; };
      for (const p of STOPS) marks[[...INSIDE, p].join('/')] = spot(inside.places[p], 34);
      const size = went.vault ? Math.abs(spot([inside.titans[0][0], inside.titans[0][1] + 1, inside.titans[0][2]]).y - spot(inside.titans[0]).y) : 24;
      inside.titans.forEach((at, i) => { marks[[...INSIDE, 'titans', i].join('/')] = spot(at, size * 1.25); });
    }
    renderer.setRenderTarget(post.main);
    renderer.clear();
    renderer.render(within ? inside.scene : scene, within ? inside.camera : camera);
    if (kept > 1 || trash.length > 12) { trash.splice(0).forEach((free) => free()); kept = 0; }
    let shown = post.main;
    if (bent) {
      const u = hole.uniforms;
      u.scene.value = post.main.texture; u.invProj.value.copy(camera.projectionMatrixInverse); u.camWorld.value.copy(camera.matrixWorld);
      u.viewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.eye.value.copy(camera.position); u.hole.value.set(...world.system.pos); u.rs.value = rs; u.time.value = time; u.power.value = smooth(0.2, 0.7, depth);
      u.skyGain.value = 0.95 * e1;
      drawFull(renderer, hole, post.lens);
      if (train.group.visible) { renderer.autoClear = false; renderer.render(stage, camera); renderer.autoClear = true; }
      shown = post.lens;
    }
    const u = post.uniforms;
    warp += (clamp(Math.abs(vel) * (within ? 0.05 : 0.13) + (1 - born) * 0.25 - 0.012, 0, 0.32) * (reduced ? 0 : 1) - warp) * (1 - Math.exp(-dt * 12));
    u.warp.value = warp * (1 - 0.86 * train.close); u.center.value.set(0.5 - aside[0] / w, 0.5 + aside[1] / h);
    u.iris.value = gate && born < 1 ? 0.02 + 1.7 * born ** 2.2 : 9; if (gate) u.rim.value.set(...gate); u.time.value = time; u.veil.value = veil; u.glow.value = went ? (went.vault ? 0.1 : 0.035) : isHole ? mix(0.2, 0.15, e1) : fx?.glow ?? 0.2;
    u.flash.value = isRing && depth > 1.02 ? 1.7 * (Math.exp(-(((depth - 1.5) / 0.13) ** 2)) + (using ? Math.exp(-(((depth - 2.32) / 0.11) ** 2)) : 0)) : fx?.flash ?? 0; u.shock.value.set(...(!within && fx?.shock || [0, 0]));
    post.render(shown, output);
    onFrame(where, { depth, section, moving });
  }

  let running = false, paused = true, preparing = false, slow = 0, count = 0;
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    const dt = clamp(raw, 0, 0.066);
    advance(dt, performance.now());
    draw(dt);
    if (quality || raw > 0.4) return;
    slow = slow ? slow * 0.94 + raw * 0.06 : raw;
    if (++count > 70 && slow > 0.0205 && (paper ? crisp > budget : budget > 0.2)) { if (paper) crisp *= 0.68; else budget *= 0.68; count = 0; slow = 0; resize(); }
  }
  const start = () => { if (running) return; running = true; last = performance.now(); count = 0; requestAnimationFrame(frame); };

  let grab = null, dragged = false;
  const off = new AbortController(), on = { signal: off.signal };
  const drag = (e) => {
    if (!e.isPrimary || moving && depth > 1) return;
    dragged = false; grab = { x: e.clientX, y: e.clientY, t: performance.now(), from: [e.clientX, e.clientY] }; spin.held = true; spin.vx = spin.vy = 0;
    if (e.currentTarget === canvas) canvas.setPointerCapture(e.pointerId);
  };
  const turn = (e) => {
    if (!grab || !e.isPrimary) return;
    const { from } = grab;
    if (!dragged && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8) { dragged = true; if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId); }
    if (!dragged && e.currentTarget !== canvas) return;
    const now = performance.now(), dt = Math.max(0.004, (now - grab.t) / 1000), dx = -(e.clientX - grab.x) * 0.0042, dy = (e.clientY - grab.y) * 0.0034;
    spin.yaw += dx; spin.pitch += dy; spin.vx = mix(spin.vx, dx / dt, 0.4); spin.vy = mix(spin.vy, dy / dt, 0.4);
    grab = { x: e.clientX, y: e.clientY, t: now, from };
  };
  const letGo = (e) => { if (!grab) return; if (playing && !telling && !dragged && e.type === 'pointerup' && e.currentTarget === canvas) skip();
    if (reduced || performance.now() - grab.t > 90) spin.vx = spin.vy = 0; grab = null; spin.held = false; };
  addEventListener('pointerdown', hurry, on);
  for (const el of [canvas, labels]) {
    el.addEventListener('pointerdown', drag, on); el.addEventListener('pointermove', turn, on);
    el.addEventListener('pointerup', letGo, on); el.addEventListener('pointercancel', letGo, on);
  }
  labels.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); dragged = false; } }, { capture: true, ...on });

  resize();
  const sized = new ResizeObserver(() => { if (canvas.clientWidth && (canvas.clientWidth !== w || canvas.clientHeight !== h) && !preparing) resize(); });
  sized.observe(canvas);
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else if (!paused) start(); }, on);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; paused = true; onLost(); }, on);
  if (!reduced) {
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; look.tx = (e.clientX / w) * 2 - 1; look.ty = (e.clientY / h) * 2 - 1; look.nx = look.tx; look.ny = -look.ty; }, { passive: true, ...on });
    canvas.addEventListener('pointerdown', (e) => { const g = Math.abs(depth) < 0.3 && ground((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2); if (g) { wave.age = 0; galaxy.wave(g[0] / fit.galaxy, g[1] / fit.galaxy, 1, 0); } }, on);
  }

  return {
    goTo, jumpTo, zoomBy, begin, skip, replay, show,
    warm: () => { if (sections.includes('unknown')) return warm(); },
    ready: (path) => (path[0] === 'unknown' ? warm() : path[0] === INSIDE[0] && path.length > 1 ? (path.length > 2 ? open() : told || reduced ? openMap() : null) : null),
    setTitan(i) { picked = i; }, select(name) { atlas?.select(name); }, hint(name) { atlas?.hint(name); }, turn(on) { atlas?.turn(on); }, back() { return atMaps() && atlas.back(); }, meet(i) { spin.yaw = spin.pitch = spin.vx = spin.vy = 0; atlas?.meet(i); }, tale(on) { atlas?.tale(on); }, get maps() { return atlas; },
    update(nextSections, nextProjects) {
      const was = projects, old = systems.projects, look = (p) => JSON.stringify([p.planet, p.status]);
      projects = nextProjects;
      for (const s of sections) if (!nextSections.includes(s)) { beacons[s].visible = false; if (systems[s]) systems[s].group.visible = false; }
      sections = nextSections;
      sections.forEach(makeSection);
      if (projects.length === was.length && projects.every((p, i) => p.id === was[i].id)) {
        projects.forEach((p, i) => { if (look(p) !== look(was[i])) { trash.push(old.replace(i, p)); kept = 0; } });
        return;
      }
      old.group.removeFromParent(); trash.push(old.dispose); kept = 0;
      makeSystem('projects');
      resize();
    },
    setWide(on) { wide = on; },
    get film() { return telling ? { T: theater.T, end: theater.end } : null; }, seek(t) { if (telling) theater.T = t; },
    get ringClock() { return systems.amphoreus?.clock; },
    get riding() { return train.flying; },
    get memory() { return { ...renderer.info.memory, programs: renderer.info.programs.length }; },
    async prepare(progress) {
      const stops = [[-1, []], [-0.5, []], [0, []], ...sections.filter((s) => s !== 'unknown').flatMap((s) => [[0.5, [s]], [1, [s]]]), ...projects.map((p) => [2, ['projects', p.id]])];
      scene.traverse((o) => { o.userData.shown = o.visible; o.visible = true; });
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([Promise.all([renderer.compileAsync(scene, camera), compileFull(renderer, [hole, ...post.materials])]), new Promise((r) => setTimeout(r, 12000))]);
      scene.traverse((o) => { o.visible = o.userData.shown; });
      progress(0.4);
      const save = [w, h];
      preparing = true;
      setTargets(96, 60);
      train.launch(1);
      for (const [i, [d, f]] of stops.entries()) {
        depth = aim = d; focus = f; gain = 1;
        draw(0);
        progress(0.4 + (0.6 * (i + 1)) / stops.length);
        await nextFrame();
      }
      [w, h] = save; preparing = false; train.stop();
      resize();
      if (!quality) {
        const gl = renderer.getContext(), one = new Uint8Array(4), cost = (d, f) => {
          let ms = 0;
          for (let i = 0; i < 3; i++) { const t = performance.now(); depth = aim = d; focus = f; draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); ms = performance.now() - t; }
          return ms;
        };
        const worst = Math.max(cost(0, []), cost(1, ['about']));
        if (worst > 13) { budget = clamp(13 / worst, 0.18, 1); resize(); }
      }
      gain = reduced ? 1 : 0; time = 0;
    },
    intro() {
      const home = aim === 0;
      if (home) { depth = -1; pace = 1.3; setTimeout(() => { wave.age = 0; galaxy.wave(0, 0, 0.8, 0); }, 2600); }
      vel = 0; settled = -9; born = 0; gain = 1; gate = [1, 0.86, 0.66]; moving = true;
      onState({ moving, path: pathNow() });
    },
    dive() { if (leaf() && !busy()) { queue = null; aim = focus.length + 1; pace = 0.85; } },
    start: () => { paused = false; start(); },
    pause: () => { paused = true; running = false; },
    dispose() { paused = true; running = false; off.abort(); sized.disconnect(); theater?.close(); drafting?.dispose(); inside?.dispose(); renderer.dispose(); },
    setHover: (key) => { hovered = key; },
  };
}
