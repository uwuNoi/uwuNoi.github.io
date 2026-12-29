import * as THREE from '../../vendor/three/three.min.js';
import { INSIDE, UNIVERSE, commonDepth, depthOf, onward } from '../router.js';
import { createAmphoreus } from './amphoreus.js';
import { createBeacon } from './beacon.js';
import { createEarth } from './earth.js';
import { createGalaxy, createSwarm } from './galaxy.js';
import { compileFull, smooth, target } from './glsl.js';
import { createJump } from './jump.js';
import { createPost } from './post.js';
import { createSky } from './sky.js';
import { createSystem } from './system.js';
import { createTrain } from './train.js';
import { createUniverse } from './universe.js';
import { END, createUnknown } from './unknown.js';
import { clamp, smoothDamp, snapDepth, worldTransform } from './zoom.js';

const DIST = 14, FOV = 45, K0 = 14, K1 = 160, K_PLANET = 14, K_DIVE = 40;
const HALF_H = DIST * Math.tan((FOV / 2) * Math.PI / 180);
const HOME = [0, 0.1, 0];
const PLACES = { about: HOME, projects: [4.9, 0.1, 2.1], contact: [-4.7, 0.1, 2.7], amphoreus: [6.4, 0.1, -4.4], unknown: [-5.9, 0.1, -4.6] };
const TALL = { about: HOME, projects: [3.5, 0.1, 4.9], contact: [-3.9, 0.1, 4.2], amphoreus: [2.5, 0.1, -6.6], unknown: [-3.3, 0.1, -6.2] };
const EXIT = { about: 0.5, projects: 0.62, contact: 0.47, amphoreus: 0.5, unknown: 0.5 };
const FULL = { projects: 2, amphoreus: 3 };
const TINT = { about: [0.5, 0.72, 1], projects: [1, 0.82, 0.58], contact: [1, 0.47, 0.18], amphoreus: [0.42, 0.78, 1], unknown: [0.32, 1, 0.52] };
const TIERS = {
  high: { stars: 150000, bake: 3072, sky: 4096, pixels: 3.4e6, galaxies: 1300, dust: 16000, atlas: 2048, msaa: 4, rocks: 7000, swarm: 5000, bg: 5000, shards: 27, ring: 1, maps: '4k', streaks: 900, train: { sparks: 900, detail: 1 } },
  phone: { stars: 48000, bake: 1536, sky: 2048, pixels: 1.25e6, galaxies: 600, dust: 6000, atlas: 1024, msaa: 4, rocks: 2600, swarm: 2200, bg: 1800, shards: 18, ring: 0.6, maps: '2k', streaks: 480, train: { sparks: 420, detail: 0.55 } },
  low: { stars: 6000, bake: 256, sky: 256, pixels: 6e4, galaxies: 150, dust: 800, atlas: 256, msaa: 0, rocks: 400, swarm: 500, bg: 400, shards: 5, ring: 0.2, maps: '2k', streaks: 160, train: { sparks: 60, detail: 0.3 } },
};
const SUN = [1, 0.92, 0.78];
const mix = (a, b, t) => a + (b - a) * t;
const show = { t: 0, end: END, ok: false, seen: false };
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

export function createScene(canvas, { sections, projects, reduced, quality, told = true, onFrame, onState, onPlay, onGate, onTitle, onPlace, onSpots, onLost, onShut, arm, gaze, labels }) {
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
  const swarm = createSwarm(Math.round(tier.swarm * 0.56), 5);
  const train = createTrain(tier.train); train.group.matrix = camera.matrixWorld;
  const jump = createJump(tier); jump.group.matrix = camera.matrixWorld;
  scene.add(sky.group, universe.group, galaxy.group, swarm, train.group, jump.group);
  const beacons = {}, systems = {};
  const makeSystem = (s) => { systems[s] = s === 'about' ? createEarth(tier, renderer) : s === 'amphoreus' ? createAmphoreus(tier) : createSystem(s, s === 'projects' ? projects : [], { rocks: tier.rocks, tint: TINT[s] }); systems[s].group.visible = false; scene.add(systems[s].group); };
  function makeSection(s) {
    if (beacons[s]) return;
    beacons[s] = createBeacon(s === 'about' ? SUN : TINT[s]); beacons[s].visible = false;
    scene.add(beacons[s]);
    if (s !== 'unknown') makeSystem(s);
  }
  sections.forEach(makeSection);

  let w = 1, h = 1, budget = 1, crisp = 1, paper = false, px = 1, fit = { galaxy: 1, system: 1, place: 1, boost: 1, close: 2.3, ring: 4, unit: 0.016 }, panel = [0, 0], low = 0;
  function resize() {
    w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight;
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt((tier.pixels * (paper ? Math.max(budget, crisp) : budget)) / (w * h)));
    const rw = Math.max(2, Math.round(w * ratio)), rh = Math.max(2, Math.round(h * ratio));
    setTargets(rw, rh);
    const halfW = HALF_H * camera.aspect, narrow = w <= 760, reach = systems.projects.reach + 1;
    fit.unit = (2 * HALF_H) / h;
    fit.galaxy = clamp(halfW / 7.4, 0.62, 1.12);
    fit.place = Math.min(1, (halfW * 0.74) / 4.9);
    fit.system = Math.min(1.55, (halfW * 0.8) / reach, (HALF_H * 1.9) / reach);
    if (narrow) fit.system = Math.min(1.55, (halfW * 0.8) / (reach - 1.5));
    fit.boost = (narrow ? 1.22 : 1) / clamp(fit.system, 0.5, 1);
    const side = narrow ? 0 : Math.min(460, w * 0.36) + clamp(w * 0.04, 20, 72);
    panel = narrow ? [0, h * 0.25] : [side / 2, 0]; low = narrow ? h * 0.235 : 0;
    fit.close = narrow ? Math.min(1.5, halfW * 0.5) : Math.min(2.75, ((w - side) / h) * HALF_H * 0.4);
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
  let shut = false, hold = false;
  let atlas = null, mapping = null, drafting = null, gazing = false, foot = 0;
  const openMap = () => (mapping ??= import('./tour/atlas.js').then(async ({ createAtlas }) => {
    if (off.signal.aborted) return; const made = drafting = createAtlas(renderer, tier, post, { still: reduced, arm, onPlace });
    await made.ready; if (off.signal.aborted) return made.dispose(); atlas = made;
  }).catch((e) => { console.warn('地圖沒有準備好', e); shut = true; }));
  const atMaps = () => !!atlas && focus[0] === INSIDE[0] && focus.length === 2 && depth > 1.9 && aim > 1.9 && !queue;
  let sent = false, waited = 0;
  const mustTell = () => !told && !reduced && !wide && !queue && !shut && focus.length > 1 && focus[0] === INSIDE[0] && aim > 1.5;
  const busy = () => focus.length === 3 && focus[0] === INSIDE[0] && depth > 2.6 && (gaze.busy || gaze.at !== focus[2]);
  let playing = false;
  const hush = { dark: 0, out: 1 };
  const black = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float a; void main(){ gl_FragColor = vec4(0., 0., 0., a); }' }));
  black.frustumCulled = false; black.renderOrder = 90; black.visible = false; scene.add(black);
  if (reduced) { show.t = END; show.seen = true; }
  const lacks = () => focus[0] === INSIDE[0] && focus.length > 1 && aim > 1.001 && !atlas && !(shut && focus.length > 2) && (aim < 2.4 || depth < 2.32);
  const mustPlay = () => focus[0] === 'unknown' && aim === 1 && !queue && !show.seen && !reduced && !wide;
  function tellPlay(on) { const state = on && (show.ok ? 'play' : hush.dark > 2.3 ? 'ask' : 'void'); if (state !== playing) { playing = state; onPlay(state); } }
  function begin() { show.ok = true; }
  function skip() { if (playing === 'play') { show.t = END; show.seen = true; } }
  function replay() { if (focus[0] !== 'unknown' || reduced || moving) return; show.t = 0; show.seen = false; settled = -9; }
  const leaf = () => focus.length && focus.length === (FULL[focus[0]] ?? 1);
  const deepest = () => (leaf() ? focus.length + (onward(focus) ? 0 : 1) : focus.length);
  const pathNow = () => (aim < 0 ? UNIVERSE : focus.slice(0, Math.round(aim)));

  function goTo(path) {
    const to = depthOf(path), next = to < 0 ? [] : path, c = commonDepth(focus, next);
    queue = null; wheelAt = -1e9;
    if (c === 2 && next.length === 3 && focus.length === 3 && depth > 2.9) { focus = next; aim = 3; settled = -9; return; }
    if (c < focus.length && c < next.length && depth > c + 0.02) { queue = path; aim = c; } else { if (next.length > focus.length || c < focus.length && depth <= c + 0.02) focus = next; aim = to; }
    pace = 0.5 + 0.17 * Math.abs(aim - depth);
    if (!reduced && !wide && to > 0 && (to > depth + 0.3 || queue) && !(path[0] === INSIDE[0] && focus[0] === INSIDE[0] && depth > 1.2)) ride = path; else { ride = null; rush(); }
  }
  function depart() {
    const key = ride[0] === INSIDE[0] ? (depth > 0.9 ? INSIDE.join('/') : ride[0]) : ride.join('/'), p = marks[key]; ride = null; rider = key; if (rider.split('/')[0] !== INSIDE[0]) { train.stop(); jump.launch(); return; }
    jump.stop(); pace *= 1.45; if (key === INSIDE.join('/') || focus[0] === INSIDE[0] && focus.length === 2) sent = true;
    train.launch(p ? p.x - w / 2 : 1);
  }
  function rush() { train.hurry(); jump.hurry(); }
  function hurry() { jump.hurry(); if (train.flying) { train.hurry(); pace = Math.min(pace, 0.45); } }
  function jumpTo(path) {
    ride = null; train.stop(); jump.stop();
    depth = aim = settled = depthOf(path); vel = 0; queue = null; wheelAt = -1e9; born = 1; gain = 1; gate = null; spin.yaw = spin.pitch = spin.vx = spin.vy = 0;
    focus = depth < 0 ? [] : path;
    sent = false; if (mustTell()) depth = 1.47;
    moving = mustPlay() || mustTell();
    if (moving) settled = -9;
    onState({ moving, path: pathNow() });
  }
  function zoomBy(d, x, y) {
    const now = performance.now();
    if (hold && now - wheelAt < 260) { wheelAt = now; return; }
    hold = false;
    if (atMaps()) { if (atlas.zoomBy(d, x, y, w, h)) { strolled = now; return; } if (d > 0) { if (now - strolled > 260) atlas.step(x, y, w, h); strolled = now; return; } if (now - strolled < 420) { strolled = now; return; } if (atlas.back()) { strolled = now; return; } }
    if (now - wheelAt > 260) origin = busy() ? 9 : Math.round(settled === -9 ? aim : settled);
    if (busy()) { wheelAt = now; origin = 9; return; }
    wheelAt = now; queue = null; pace = 0.24; ride = null; rush();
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
    if (ride && !queue) depart();
    const tale = depth < 1.6 && mustTell(); if (tale && !sent && !ride && depth > 0.9 && depth < 1.3) { sent = true; rider = INSIDE.join('/'); train.launch(1); }
    if (tale && depth > 1.46 && !train.flying) { told = true; sent = false; onGate(); } else if (!tale) sent = false;
    const need = !tale && lacks(), late = need && !shut && !train.flying && Math.abs(depth - (depth < 1.6 ? 1.3 : 2.45)) < 0.06, was = waited > 0.7; waited = late ? waited + dt : 0; if (waited > 0.7) onTitle({ load: drafting ? 0.7 : 0.3 }); else if (was) onTitle(null);
    const deep = need && depth < 1.6, stay = need && depth > 1.6; if (need) { if (shut) { focus = focus.slice(0, 1); aim = 1; if (!moving) { moving = true; onState({ moving, path: pathNow() }); } onShut?.(); } else openMap(); }
    ({ value: depth, vel } = smoothDamp(depth, deep || tale && train.flying ? Math.min(aim, 1.3) : stay ? 2.45 : aim, vel, pace * jump.tempo * (focus[0] === INSIDE[0] && Math.max(depth, aim) > 1.02 ? 1.7 : 1), dt));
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
    if (!wheeling && !queue && Math.abs(depth - aim) < 0.025 && (!gate || born > 0.62) && !mustPlay() && !busy() && !tale) settled = aim;
    const now2 = Math.abs(depth - settled) > 0.06 || Math.abs(aim - settled) > 0.06;
    if (now2 !== moving) { moving = now2; onState({ moving, path: pathNow() }); }
  }

  const spin = { yaw: 0, pitch: 0, vx: 0, vy: 0, held: false };
  const v = new THREE.Vector3(), seek = new THREE.Vector3(), look = { x: 0, y: 0, tx: 0, ty: 0, on: 0 }, wave = { age: 9 };
  let last = 0, time = 0, hovered = '', marks = {}, warp = 0, lit = 0;
  let wide = false;
  let trash = [], kept = 0;
  const where = (key) => marks[key];
  function project(x, y, z) { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h }; }
  function sunlight(at, k) {
    const sun = beacons.about.position.addScaledVector(systems.about.sun, k), ray = v.copy(sun).sub(camera.position), far = ray.length(), to = seek.set(...at).sub(camera.position), along = to.dot(ray) / far, R = systems.about.reach * k;
    return along < 0 || along > far ? 1 : smooth(R * 0.985, R * 1.02, Math.sqrt(Math.max(0, to.lengthSq() - along * along)));
  }
  function ground(nx, ny, y = 0) {
    v.set(nx, ny, 0.5).unproject(camera).sub(camera.position);
    if (v.y > -1e-3) return null;
    const t = (y - camera.position.y) / v.y;
    return [camera.position.x + v.x * t, camera.position.z + v.z * t];
  }

  function draw(dt, output = null) {
    if (!reduced) time += dt;
    gain = Math.min(1, gain + dt / 1.2); born = Math.min(1, born + dt / 1.7); wave.age += dt;
    lit += ((hovered === 'about' && !moving ? 1 : 0) - lit) * (1 - Math.exp(-dt * 7));
    look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 2.6)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 2.6));

    if (!spin.held) { spin.yaw += spin.vx * dt; spin.pitch += spin.vy * dt; const drag = Math.exp(-dt * 3.2); spin.vx *= drag; spin.vy *= drag; }
    if (moving) { spin.yaw = Math.atan2(Math.sin(spin.yaw), Math.cos(spin.yaw)) * Math.exp(-dt * 2.2); spin.pitch *= Math.exp(-dt * 2.2); }

    const section = focus[0], inProjects = section === 'projects', isHome = section === 'about', system = systems[section];
    const t0 = clamp(depth + 1), t1 = clamp(depth), t2 = clamp(depth - 1), e1 = smooth(0, 1, depth), e2 = smooth(1, 2, depth);
    const floor = leaf() ? focus.length : 9, portal = clamp(depth - floor);
    const isUnknown = section === 'unknown', isRing = section === 'amphoreus', cover = isUnknown && !show.seen && !reduced && !wide ? smooth(0.06, 0.5, depth) * (show.ok ? 1 - smooth(0.45, 1, hush.out) : 1) : 0, t = !isUnknown || show.seen || reduced || wide ? END : show.t;
    if (isRing && depth > 0.3 && !preparing && !shut) openMap();
    gazing = isRing && focus.length > 2 && depth > 2.32; if (gazing) { if (train.flying) train.stop(); marks = {}; black.visible = false; gaze.draw(focus[2], depth, dt, [w, h, panel[0] * 2]); if (focus[2] === 'titans') gaze.spots.forEach((p, i) => { marks[[...INSIDE, 'titans', i].join('/')] = p; }); onFrame(where, { depth, section, moving, fit }); return; }
    gaze.hide(); if (isRing && atlas && depth >= 1.5 && depth <= 2.32) {
      spin.yaw = clamp(spin.yaw, -1.1, 1.1); spin.pitch = clamp(spin.pitch, -0.3, 0.5); if (train.flying) train.stop(); if (!paper) { paper = true; count = slow = 0; resize(); }
      atlas.draw(output, { dt, w, h, foot, clock: time, yaw: spin.yaw + look.x * 0.06, pitch: -spin.pitch * 0.8 - look.y * 0.03, flash: 1.7 * (Math.exp(-(((depth - 1.5) / 0.13) ** 2)) + Math.exp(-(((depth - 2.32) / 0.11) ** 2))) }); marks = {}; black.visible = false; onFrame(where, { depth, section, moving, fit }); foot = onSpots(atlas.labels(w, h)) ?? 0; return;
    }
    if (paper) { paper = false; count = slow = 0; resize(); }
    const shift = (inProjects ? e2 : e1) * (1 - smooth(0, 0.5, portal)) * (isUnknown ? smooth(8.3, END, t) : isRing ? 1 - smooth(1, 1.4, depth) : 1);
    const down = low && !wide && !isUnknown && !isRing && (!inProjects || projects.find((p) => p.id === focus[1])?.status === 'building') ? low : panel[1] * (isRing ? 1.07 : 1);
    const rise = low * 0.3 * smooth(0.3, 0.9, -depth);
    if (shift > 1e-4 && section) camera.setViewOffset(w, h, panel[0] * shift, down * shift, w, h); else if (rise > 0) camera.setViewOffset(w, h, 0, rise, w, h); else camera.clearViewOffset();

    const tall = w < h, pitch0 = tall ? 0.98 : 0.6;
    const base = mix(mix(mix(0.42, pitch0, smooth(-1, 0, depth)), inProjects ? (tall ? 0.66 : 0.4) : 0.1, e1), inProjects ? 0.13 : 0.1, e2) + look.y * 0.045;
    const pitch = clamp(base + spin.pitch, mix(0.14, -1.2, e1), 1.45);
    spin.pitch = pitch - base;
    const yaw = spin.yaw + look.x * 0.075 + (reduced ? 0 : Math.sin(time * 0.06) * 0.045);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(DIST);
    camera.up.set(Math.sin(mix(0.13, 0, e1) * smooth(-1, 0, depth)), 1, 0).normalize();
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const sysFit = inProjects ? fit.system : (isRing ? fit.ring : fit.close) / 1.7;
    const touch = isRing && depth > 0.9 && (spin.held || (look.nx !== undefined && Math.hypot((look.nx * w) / 2 + panel[0] * shift, (look.ny * h) / 2 - down * shift) < (1.3 * sysFit * h) / (2 * HALF_H)));
    const fx = system?.update({ time, dt, px, depth, boost: fit.boost, t, tall, rest: reduced || wide, touch });
    black.visible = cover > 0; black.material.uniforms.a.value = cover; if (isUnknown) system?.doom.update({ ...hush, time, w, h, look });
    if (isHome && depth > 0.02 && !preparing) system?.wake();
    if (isUnknown && depth > 0.02 && !preparing) { if (system) system.wake(); else warm(); }
    if (fx && (fx.shake[0] || fx.shake[1]) && depth > 0.8) camera.setViewOffset(w, h, panel[0] * shift + fx.shake[0] * h * 0.011, down * shift + fx.shake[1] * h * 0.011, w, h);
    const goal = inProjects && focus[1] ? system.planets[projects.findIndex((p) => p.id === focus[1])] : null;
    const star = (s) => (tall ? TALL : PLACES)[s].map((c) => c * (s === 'about' ? fit.galaxy : fit.place));
    const world = worldTransform({
      depth, star: section ? star(section) : [0, 0, 0], planet: goal ? goal.pos.map((c) => c * sysFit) : [0, 0, 0],
      k0: K0, k1: K1, k2: goal ? fit.close / (goal.radius * fit.boost * sysFit) : inProjects ? 1 : K_DIVE, k3: K_PLANET,
    });
    const veil = section ? smooth(EXIT[section] - (isRing ? 0.1 : isHome ? 0.14 : 0.26), (isHome ? Math.min(EXIT.about, Math.log(DIST / fit.close) / Math.log(K_DIVE)) : EXIT[section]) - 0.01, portal) : 0;
    const light = gain * (gate ? 1 : 0.15 + 0.85 * smooth(0, 1, born));

    const dim = fx?.dim ?? 1;
    sky.set((inProjects ? 1.15 : 0.95) * smooth(0.55, 0.95, depth) * dim, mix(0.38, 1, e1) * smooth(-1, -0.3, depth) * dim, px);
    universe.update({ depth, scale: world.universe * (0.72 + 0.28 * smooth(0, 1, born)), px, time, gain: light, dt });
    galaxy.group.scale.setScalar(world.galaxy.scale * fit.galaxy);
    galaxy.group.position.set(...world.galaxy.pos);
    galaxy.update({ depth, px, time, gain: light, heart: isHome, lit: lit * 0.6 });
    swarm.visible = !!section && !isHome && depth > 0.02 && depth < 1.6 && dim > 0.3;
    if (swarm.visible) {
      swarm.scale.setScalar(world.galaxy.scale); swarm.position.set(...world.system.pos);
      swarm.material.uniforms.uPx.value = px; swarm.material.uniforms.uFade.value = smooth(0.02, 0.3, depth) * (1 - smooth(1.05, 1.6, depth)) * (isUnknown || isRing ? 1 - smooth(0.6, 0.95, depth) : 1);
    }

    const near = 1 - smooth(0.05, 0.4, Math.abs(depth));
    if (near > 0) {
      const g = ground(look.nx ?? 0, look.ny ?? 0), k = 1 / fit.galaxy;
      look.on += ((g && look.nx !== undefined ? 1 : 0) * near - look.on) * (1 - Math.exp(-dt * 5));
      if (g) { look.gx = mix(look.gx ?? g[0], g[0], 1 - Math.exp(-dt * 7)); look.gz = mix(look.gz ?? g[1], g[1], 1 - Math.exp(-dt * 7)); galaxy.pull(look.gx * k, look.gz * k, look.on); }
    }
    galaxy.wave(null, null, 0, wave.age);

    marks = {};
    if (depth < 0.5) { const p = project(0, 0, 0); marks.galaxy = { ...p, r: 44 }; }
    if (depth < -0.6) for (const [id, at, r] of universe.spots(seek)) marks[`~${id}`] = { ...project(...at), r: (r * h) / (2 * HALF_H) };
    for (const s of sections) {
      const at = star(s).map((c, i) => c * world.galaxy.scale + world.galaxy.pos[i]);
      marks[s] = { ...project(...at), r: s === 'about' ? (tall ? 40 : 54) : 30 };
      const u = beacons[s].material.uniforms, mine = s === section;
      beacons[s].position.set(...at);
      u.fade.value = (s === 'unknown' ? 0.3 : 1) * light * smooth(-0.45, -0.05, depth) * (mine ? (isHome ? sunlight(at, world.system.scale * sysFit * Math.max(1e-4, smooth(0, 0.3, depth))) * (1 - smooth(1.05, 1.25, depth)) * smooth(0.02, 0.2, depth) : 1 - smooth(0.5, 0.85, depth)) : s === 'about' ? 0 : 1 - smooth(0.02, 0.3, depth));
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

    if (train.flying || train.group.visible) {
      const m = seek.set(...(rider.includes('/') && goal ? goal.pos.map((c, j) => c * world.system.scale * sysFit + world.system.pos[j]) : world.system.pos));
      train.update({ dt, time, target: m.applyMatrix4(camera.matrixWorldInverse), tint: TINT[rider.split('/')[0]], tall, aspect: w / h, px, quiet: false });
    }

    if (jump.flying || jump.group.visible) {
      const m = seek.set(...(rider.includes('/') && goal ? goal.pos.map((c, j) => c * world.system.scale * sysFit + world.system.pos[j]) : world.system.pos));
      jump.update({ dt, target: m.applyMatrix4(camera.matrixWorldInverse), tint: TINT[rider.split('/')[0]], tall, aspect: w / h, dim: 1 - cover });
    }

    renderer.setRenderTarget(post.main);
    renderer.clear();
    renderer.render(scene, camera);
    if (kept > 1 || trash.length > 12) { trash.splice(0).forEach((free) => free()); kept = 0; }
    const u = post.uniforms;
    warp += (clamp(Math.abs(vel) * 0.13 + (1 - born) * 0.25 - 0.012, 0, 0.32) * (reduced ? 0 : 1) - warp) * (1 - Math.exp(-dt * 12));
    u.warp.value = warp * (1 - 0.86 * train.close) + 0.2 * jump.push; u.center.value.set(0.5 - (panel[0] * shift) / w, 0.5 + (section ? down * shift : rise) / h);
    u.iris.value = gate && born < 1 ? 0.02 + 1.7 * born ** 2.2 : 9; if (gate) u.rim.value.set(...gate); u.time.value = time; u.veil.value = veil; u.glow.value = fx?.glow ?? 0.2;
    const flare = isUnknown ? 0 : 0.7 * jump.flash; u.ray.value.set(1, 0.88, 0.78); if (flare > 0.01) u.ray.value.lerp(seek.set(...TINT[rider.split('/')[0]]), 0.55);
    u.flash.value = flare > 0.01 ? flare : isRing && depth > 1.02 ? 1.7 * Math.exp(-(((depth - 1.5) / 0.13) ** 2)) : fx?.flash ?? 0; u.shock.value.set(...(fx?.shock ?? [0, 0]));
    post.render(post.main, output);
    onFrame(where, { depth, section, moving, fit });
  }

  let running = false, paused = true, preparing = false, slow = 0, count = 0, raf = 0;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    const dt = clamp(raw, 0, 0.066);
    advance(dt, performance.now());
    draw(dt);
    if (quality || gazing || raw > 0.4) return;
    slow = slow ? slow * 0.94 + raw * 0.06 : raw;
    if (++count > 70 && slow > 0.0205 && (paper ? crisp > budget : budget > 0.2)) { if (paper) crisp *= 0.68; else budget *= 0.68; count = 0; slow = 0; resize(); }
  }
  const start = () => { if (running) return; running = true; last = performance.now(); count = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };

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
  const letGo = (e) => { if (!grab) return; if (playing && !dragged && e.type === 'pointerup' && e.currentTarget === canvas) skip();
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
    ready: (path) => (path[0] === 'unknown' ? warm() : path[0] !== INSIDE[0] || path.length < 2 ? null : !told ? void openMap() : path.length > 2 ? gaze.ready(path[2]) : openMap()),
    setTitan(i) { gaze.pick(i); }, select(name) { atlas?.select(name); }, hint(name) { atlas?.hint(name); }, turn(on) { atlas?.turn(on); }, back() { const done = atMaps() && atlas.back(); if (done) strolled = performance.now(); return done; }, leave() { atlas?.leave(); }, get maps() { return atlas; }, fresh() { atlas?.fresh(); },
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
    get ringClock() { return systems.amphoreus?.clock; },
    get riding() { return train.flying; }, get jumping() { return jump.flying; },
    get memory() { return { ...renderer.info.memory, programs: renderer.info.programs.length }; },
    async prepare(progress) {
      const stops = [[-1, []], [-0.5, []], [0, []], ...sections.filter((s) => s !== 'unknown').flatMap((s) => [[0.5, [s]], [1, [s]]]), ...projects.map((p) => [2, ['projects', p.id]])];
      scene.traverse((o) => { o.userData.shown = o.visible; o.visible = true; });
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([Promise.all([renderer.compileAsync(scene, camera), compileFull(renderer, post.materials)]), new Promise((r) => setTimeout(r, 12000))]);
      scene.traverse((o) => { o.visible = o.userData.shown; });
      progress(0.4);
      const save = [w, h];
      preparing = true;
      setTargets(96, 60);
      train.launch(1); jump.launch();
      for (const [i, [d, f]] of stops.entries()) {
        depth = aim = d; focus = f; gain = 1;
        draw(0);
        progress(0.4 + (0.6 * (i + 1)) / stops.length);
        await nextFrame();
      }
      [w, h] = save; preparing = false; train.stop(); jump.stop();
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
      gain = reduced ? 1 : 0; time = 0; systems.about?.wake();
    },
    intro() {
      const home = aim === 0;
      if (home) { depth = -1; pace = 1.3; setTimeout(() => { wave.age = 0; galaxy.wave(0, 0, 0.8, 0); }, 2600); }
      vel = 0; settled = -9; born = 0; gain = 1; gate = [1, 0.86, 0.66]; moving = true;
      onState({ moving, path: pathNow() });
    },
    dive() { if (leaf() && !busy()) { queue = null; aim = focus.length + 1; pace = 0.85; } },
    start: () => { paused = false; start(); },
    pause: () => { paused = true; running = false; gaze.rest(); },
    dispose() { paused = true; running = false; off.abort(); sized.disconnect(); drafting?.dispose(); gaze.hide(); renderer.dispose(); },
    setHover: (key) => { hovered = key; }, setNear: (id) => universe.pick(id),
  };
}
