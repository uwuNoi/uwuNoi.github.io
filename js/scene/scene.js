import * as THREE from '../../vendor/three/three.min.js';
import { INSIDE, UNIVERSE, commonDepth, depthOf, onward } from '../router.js';
import { RING_END, createAmphoreus } from './amphoreus.js';
import { createBeacon } from './beacon.js';
import { createEarth } from './earth.js';
import { createFlight } from './flight.js';
import { createGalaxy, createSwarm } from './galaxy.js';
import { compileFull, drawFull, fullscreen, smooth, target } from './glsl.js';
import { createHomeView } from './homeview.js';
import { createPost } from './post.js';
import { litRing, risingRocks } from './silhouette.js';
import { createSky } from './sky.js';
import { createSystem } from './system.js';
import { createTrain } from './train.js';
import { createUniverse } from './universe.js';
import { END, createUnknown } from './unknown.js';
import { clamp, smoothDamp, snapDepth, worldTransform } from './zoom.js';

const DIST = 14, FOV = 45, K0 = 14, K1 = 160, K_PLANET = 14, K_DIVE = 40;
const HALF_H = DIST * Math.tan((FOV / 2) * Math.PI / 180);
const HOME = [0.2, 0.1, -5.34];
const PLACES = { about: HOME, projects: [4.9, 0.1, 2.1], contact: [-4.7, 0.1, 2.7], amphoreus: [6.4, 0.1, -4.4], unknown: [-5.9, 0.1, -4.6] };
const TALL = { about: HOME, projects: [3.5, 0.1, 4.9], contact: [-3.9, 0.1, 4.2], amphoreus: [2.5, 0.1, -6.6], unknown: [-3.3, 0.1, -6.2] };
const EXIT = { about: 0.5, projects: 0.62, contact: 0.47, amphoreus: 0.5, unknown: 0.5 };
const FULL = { projects: 2, amphoreus: 3 };
const TINT = { about: [0.5, 0.72, 1], projects: [1, 0.82, 0.58], contact: [1, 0.47, 0.18], amphoreus: [0.42, 0.78, 1], unknown: [0.32, 1, 0.52] };
const TIERS = {
  high: { stars: 150000, bake: 3072, sky: 4096, pixels: 3.4e6, galaxies: 300, dust: 5000, atlas: 2048, msaa: 4, rocks: 7000, swarm: 1200, bg: 1300, shards: 27, ring: 1, maps: '4k', train: { sparks: 900, detail: 1 } },
  phone: { stars: 48000, bake: 1536, sky: 2048, pixels: 1.25e6, galaxies: 170, dust: 2200, atlas: 1024, msaa: 4, rocks: 2600, swarm: 600, bg: 600, shards: 18, ring: 0.6, maps: '2k', train: { sparks: 420, detail: 0.55 } },
  low: { stars: 6000, bake: 256, sky: 256, pixels: 1.92e5, galaxies: 150, dust: 800, atlas: 256, msaa: 0, rocks: 400, swarm: 500, bg: 400, shards: 5, ring: 0.2, maps: '2k', train: { sparks: 60, detail: 0.3 } },
};
const SUN = [1, 0.92, 0.78];
const mix = (a, b, t) => a + (b - a) * t;
const show = { t: 0, end: END, ok: false, seen: false };
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

export function createScene(canvas, { home, sections, projects, reduced, quality, told = true, onFrame, onState, onPlay, onGate, onTitle, onPlace, onSpots, onLost, onShut, arm, gaze, labels }) {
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
  const beacons = {}, systems = {};
  const makeSystem = (s) => { systems[s] = s === 'about' ? createEarth(tier, renderer) : s === 'amphoreus' ? createAmphoreus(tier) : createSystem(s, s === 'projects' ? projects : [], { rocks: tier.rocks, tint: TINT[s] }); systems[s].group.visible = false; scene.add(systems[s].group); };
  function makeSection(s) {
    if (beacons[s]) return;
    beacons[s] = createBeacon(s === 'about' ? SUN : TINT[s]); beacons[s].visible = false;
    scene.add(beacons[s]);
    if (s !== 'unknown' && !systems[s]) makeSystem(s);
  }
  // 第一次要用到時才做，一格做一樣，畫面不會停。near：飛到一個地方要的東西；整張星圖（銀河和宇宙）等真的要去才做
  let sky, universe, galaxy, swarm, train, close = false, mapped = false, nearing = null, making = null, picked = '';
  async function build(steps, fresh) {
    for (const make of steps) { make(); await nextFrame(); if (off.signal.aborted) return false; }
    if (!view?.loaded) return true;                                           // 直接打開星圖或某個地方：後面的 prepare 會編譯和暖機
    const shown = new Map(); scene.traverse((o) => { shown.set(o, o.visible); o.visible = true; });
    const built = renderer.extensions.has('KHR_parallel_shader_compile') ? renderer.compileAsync(scene, camera) : null;
    for (const [o, was] of shown) o.visible = was;
    if (built) await Promise.race([built, new Promise((r) => setTimeout(r, 6000))]);
    const small = target(16, 16, { samples: tier.msaa, depthBuffer: true });
    for (const o of fresh()) { await nextFrame(); if (off.signal.aborted) return false; const was = o.visible; o.visible = true; renderer.setRenderTarget(small); renderer.render(o, camera); renderer.setRenderTarget(null); o.visible = was; }
    small.dispose(); return true;
  }
  const makeNear = () => (nearing ??= (async () => {
    if (mode === 'home') await view.load(undefined, undefined, sections);    // 開場還沒載入完就要走：先等世界都做好
    close = await build([() => { sky = createSky(renderer, { size: tier.sky, count: tier.bg }); }, () => { swarm = createSwarm(Math.round(tier.swarm * 0.56), 5); train = createTrain(tier.train); train.group.matrix = camera.matrixWorld; scene.add(sky.group, swarm, train.group); if (trip) scene.add(trip.near); sections.forEach(makeSection); }], () => [sky.group, train.group, ...(trip ? [trip.near] : [])]);
  })());
  const makeMap = () => (making ??= (async () => {
    await makeNear(); if (!close) return;
    mapped = await build([() => { universe = createUniverse(renderer, tier); universe.pick(picked); universe.group.visible = false; }, () => { galaxy = createGalaxy(renderer, { count: tier.stars, bake: tier.bake }); galaxy.group.visible = false; scene.add(universe.group, galaxy.group); }], () => [universe.group, galaxy.group]);
  })());

  let w = 1, h = 1, budget = 1, crisp = 1, paper = false, approaching = false, px = 1, fit = { galaxy: 1, system: 1, place: 1, boost: 1, close: 2.3, ring: 4, unit: 0.016 }, panel = [0, 0], low = 0;
  // 城市細線需要比遠景更多像素，裝置吃力時仍可逐步降低。
  const chartPixels = Math.max(tier.pixels, 640000);
  function resize() {
    w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight;
    const pixels = Math.max(tier.pixels * budget, paper ? chartPixels * crisp : approaching ? 360000 * budget : 0);
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(pixels / (w * h)));
    const rw = Math.max(2, Math.round(w * ratio)), rh = Math.max(2, Math.round(h * ratio));
    setTargets(rw, rh);
    const halfW = HALF_H * camera.aspect, narrow = w <= 760, reach = (systems.projects?.reach ?? 2.4) + 1;
    fit.unit = (2 * HALF_H) / h;
    fit.galaxy = clamp(halfW / 7.4, 0.62, 1.12);
    fit.place = Math.min(1, (halfW * 0.74) / 4.9);
    const side = narrow ? 0 : Math.min(460, w * 0.36) + clamp(w * 0.04, 20, 72);
    const solo = projects.length === 1;
    // 星球和作品清單各有自己的範圍，直式畫面把半個螢幕留給清單。
    const room = Math.min((w - side) * 0.43, (narrow ? 0.22 : 0.39) * h);
    fit.system = Math.min(solo ? 1.92 : 1.65, room * fit.unit / (solo ? 2.15 : reach - 1));
    fit.boost = solo ? 1.51 : clamp(1 / fit.system, 1, 1.2);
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
    if (!preparing) view?.resize(w, h, rw, rh);
  }

  let depth = 0, vel = 0, aim = 0, pace = 0.6, focus = [], queue = null, settled = 0, moving = false;
  let wheelAt = -1e9, origin = 0, born = 1, gain = reduced ? 1 : 0, gate = null;
  let ride = null, rider = 'projects', strolled = -1e9;
  let warming = null, gone = false;
  const warm = () => (warming ??= (async () => {
    const made = await createUnknown(tier, renderer, nextFrame), small = target(16, 16, { samples: tier.msaa, depthBuffer: true });
    if (off.signal.aborted) return made.dispose();
    made.group.traverse((o) => { o.visible = true; });
    if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([renderer.compileAsync(made.group, camera, scene), new Promise((r) => setTimeout(r, 6000))]);
    for (const t of [0.6, 3, 4.4, 5.2, 9.4]) {
      await nextFrame(); if (off.signal.aborted) return made.dispose();
      made.update({ time: 0, dt: 0, px: 1, depth: 1, t, tall: false }); renderer.setRenderTarget(small); renderer.render(made.group, camera); renderer.setRenderTarget(null);
    }
    small.dispose(); if (focus[0] === 'unknown') made.wake(); systems.unknown = made; made.group.visible = false; scene.add(made.group);
  })().catch((e) => { console.warn('彩蛋準備失敗', e); show.t = END; show.seen = gone = true; }));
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
  function replay() { if (focus[0] !== 'unknown' || reduced || moving || mode !== 'map') return; show.t = 0; show.seen = false; settled = -9; }
  const leaf = () => focus.length && focus.length === (FULL[focus[0]] ?? 1);
  const deepest = () => (leaf() ? focus.length + (onward(focus) ? 0 : 1) : focus.length);
  const pathNow = () => (aim < 0 ? UNIVERSE : focus.slice(0, Math.round(aim)));

  // 現在畫的是哪一個：home 首頁、map 原本的星圖和每個地方、fly 正在兩者之間飛
  let mode = home && !home.away ? 'home' : 'map', want = null, still = null, fade = 0, long = 0.4, shade = 0, idle = 0;
  const page = () => !!home && !home.away, trip = home ? createFlight(Math.round(tier.swarm * 1.6)) : null;
  const stopOf = (path) => path.slice(0, path[0] === 'projects' ? 2 : 1), flies = (path) => path.length > 0 && !reduced && !!view?.has(path[0]);
  const fliesTo = (path) => (path[0] === INSIDE[0] ? 'ring' : path[0] !== 'unknown' ? 'plain' : show.seen || wide ? 'dawn' : 'dark');
  const tell = () => { if (!moving) { moving = true; onState({ moving, path: pathNow() }); } };
  // 等東西做好再繼續；等的時候如果又改去別的地方，這一次就作廢
  const after = (what, then = steer) => { const mine = want; what.then(() => { if (want === mine && mine && !off.signal.aborted) then(); }); };

  // 兩張畫面溶過去：留下現在這一張，蓋在新的上面慢慢淡掉
  const cover = fullscreen('varying vec2 vUv; uniform sampler2D tex; uniform float a; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb, a); }', { tex: { value: null }, a: { value: 1 } }, { transparent: true });
  function dissolve(seconds) {
    if (gazing || !renderer.domElement.width) return;
    const next = target(renderer.domElement.width, renderer.domElement.height, { type: THREE.UnsignedByteType });
    if (mode === 'home') drawHome(0, next); else draw(0, next);
    if (fade > 0) lay(next);
    still?.dispose(); still = next; cover.uniforms.tex.value = still.texture; fade = 1; long = seconds;
  }
  function lay(to = null) { cover.uniforms.a.value = fade * fade * (3 - 2 * fade); const was = renderer.autoClear; renderer.autoClear = false; drawFull(renderer, cover, to); renderer.autoClear = was; }
  function melt(dt) { if (!still) return; fade = Math.max(0, fade - dt / long); if (fade) lay(); else { still.dispose(); still = null; } }

  function toHome() {
    mode = 'home'; depth = aim = settled = vel = 0; focus = []; count = slow = 0; shade = 0; train?.stop(); ride = null;
    for (const s in systems) systems[s].group.visible = false;
  }
  function toMap() { view?.still(); view?.show.done?.(); mode = 'map'; count = slow = 0; gain = born = 1; gate = null; }
  // 從首頁起飛，或是回頭飛回首頁
  function fly(path, from) {
    const kind = fliesTo(path); let hold = 0;
    if (from) {
      if (playing === 'play') hold = 0.32;                                     // 動畫播到一半就走：先暗下來，再從那片暗裡退出去
      home.seek(path); view.show.fly(); tellPlay(false);
    }
    trip.begin(path, kind, { from, hold, clock: wide ? RING_END : from && kind === 'ring' ? systems.amphoreus.clock : 0 });
    mode = 'fly'; count = slow = 0; gain = born = 1; gate = null; focus = path; aim = settled = path.length; if (!from) { depth = aim; vel = 0; }
    wheelAt = -1e9; spin.held = false; ride = null; queue = null;
    if (!from) { spin.yaw = spin.pitch = spin.vx = spin.vy = 0; shade = 0; }
  }
  function head(to) {
    const was = trip.to; trip.turn(to);
    if (to && kindRides() && !trip.train) { const at = view.stance(trip.world, 0, time); trip.train = true; rider = trip.world; train.launch(at.x - w / 2, 1.22); }
    if (!to) { if (train.flying) train.hurry(); if (was) tellPlay(false); }
  }
  const kindRides = () => trip.world === INSIDE[0] && trip.s < 0.05 && !wide;
  function landed() {
    const path = trip.path, up = trip.to === 1, dark = trip.kind === 'dark'; trip.done(); trip.train = false; restore();
    if (up) {
      home.fade(null); toMap(); depth = aim = path.length; vel = 0; focus = path; settled = -9; if (dark) { shade = show.ok ? 1 : 0; show.t = 0; if (!show.ok) hush.dark = Math.max(hush.dark, 0.85); }
      if (want && !want.home && !samePath(want.path, path)) { const to = want.path; want = null; travel(to); } else want = null;
      return;
    }
    toHome(); if (!show.seen) { show.t = 0; hush.dark = 0; hush.out = 1; }
    if (want && !want.home) { steer(); return; }
    want = null; home.fade(null); moving = false; onState({ moving, path: [], from: path });
  }

  // 要去哪裡。每走完一段就再問一次下一段怎麼走，所以隨時可以改變主意
  function goTo(path, homeward = false) { want = { path, home: !!home && homeward }; steer(); }
  function steer() {
    if (!want) return;
    const { path, home: homeward } = want;
    if (mode === 'fly') {
      const on = !homeward && path[0] === trip.path[0]; tell();
      if (trip.hold > 0 && on) { trip.done(); trip.train = false; restore(); home.fade(null); toMap(); settled = -9; want = null; return; }
      head(on ? 1 : 0); return;
    }
    if (mode === 'home') {
      if (homeward) { want = null; home.fade(null); if (moving) { moving = false; onState({ moving, path: [], from: [] }); } return; }
      tell();
      if (flies(path)) { if (!close) { home.fade(1); after(makeNear()); return; } fly(stopOf(path), 0); head(1); return; }
      if (!mapped) { after(makeMap()); return; }
      dissolve(0.45); toHome(); toMap(); home.fade(null); want = null; if (depthOf(path)) travel(path); else settled = 0;
      return;
    }
    if (homeward) {
      const near = clamp(Math.round(depth), 1, stopOf(focus).length || 1), stop = focus.slice(0, near); tell();
      if (depth > 0.5 && flies(stop)) {
        if (!view.loaded) { after(Promise.race([view.load(undefined, undefined, sections), new Promise((r) => setTimeout(r, 5000))])); return; }
        if (Math.abs(depth - near) < 0.06 && Math.abs(vel) < 0.4 && !(gate && born < 1)) { aim = near; fly(stop, 1); head(0); return; }
        travel(stop); return;
      }
      if (depth > 0.004 || depth < -0.004 || focus.length) { if (!mapped) { after(makeMap()); return; } travel([]); return; }
      if (!view.begun) { view.load(undefined, undefined, sections); after(view.lit); return; }
      const from = focus; dissolve(0.45); toHome(); view.show.start('back'); view.show.e = 1; want = null; moving = false; onState({ moving, path: [], from });
      return;
    }
    // 在同一個地方裡面往深處走，或是還在星圖裡：都照原本的走法
    if (!mapped && !(path[0] && path[0] === focus[0])) { tell(); after(makeMap()); return; }
    want = null; travel(path);
  }
  const samePath = (a, b) => a.length === b.length && a.every((p, i) => p === b[i]);
  // 原本的走法：在星圖裡放大、縮小、換地方
  function travel(path) {
    const to = depthOf(path), next = to < 0 ? [] : path, c = commonDepth(focus, next);
    queue = null; wheelAt = -1e9;
    if (c === 2 && next.length === 3 && focus.length === 3 && depth > 2.9) { focus = next; aim = 3; settled = -9; return; }
    if (c < focus.length && c < next.length && depth > c + 0.02) { queue = path; aim = c; } else { if (next.length > focus.length || c < focus.length && depth <= c + 0.02) focus = next; aim = to; }
    pace = 0.5 + 0.17 * Math.abs(aim - depth);
    // 列車只開往翁法羅斯
    if (path[0] === INSIDE[0] && !reduced && !wide && (to > depth + 0.3 || queue) && !(focus[0] === INSIDE[0] && depth > 1.2)) ride = path; else { ride = null; train?.hurry(); }
  }
  // 往外拉一點點：順著回首頁的那條路退一小段（0 到 1），放手就回來
  let pulled = 0;
  function lean(v) {
    pulled = performance.now(); if (playing || reduced || !view?.loaded) return false;
    if (mode === 'map' && !moving && focus.length === 1 && Math.abs(depth - 1) < 0.02 && flies(focus)) { if (v <= 0) return true; const yaw = spin.yaw, pitch = spin.pitch; fly(focus, 1); spin.yaw = yaw; spin.pitch = pitch; trip.pull(v); }
    else if (mode === 'fly' && trip.lean) trip.pull(v);
    return mode === 'fly';
  }
  function depart() {
    const key = depth > 0.9 ? INSIDE.join('/') : ride[0], p = marks[key]; ride = null; rider = key; pace *= 1.45; if (key === INSIDE.join('/') || focus[0] === INSIDE[0] && focus.length === 2) sent = true;
    train.launch(p ? p.x - w / 2 : 1);
  }
  function hurry() { if (train?.flying) { train.hurry(); pace = Math.min(pace, 0.45); if (mode === 'fly' && trip.to === 1) trip.rate = 1.8; } }
  let jumped = false;
  // 不飛，直接換過去：剛打開網頁，或是使用者要求減少動態（那時用很短的溶接）
  function jumpTo(path, homeward = page()) {
    want = { path, home: !!home && homeward };
    if (want.home ? !view.begun : !close || path[0] === UNIVERSE[0] || !path.length ? !(close && mapped) : false) { if (jumped) tell(); if (want.home) view.load(undefined, undefined, sections); after(want.home ? view.lit : path.length && path[0] !== UNIVERSE[0] ? makeNear() : makeMap(), () => jumpTo(path, homeward)); return; }
    want = null; if (jumped) dissolve(0.28); if (trip?.on) { trip.done(); trip.train = false; restore(); } home?.fade(null); shade = 0;
    if (home && homeward) { const back = mode !== 'home', from = focus; if (back && jumped) home.seek(from); toHome(); if (back) { view.show.start('back'); if (jumped) view.show.e = view.show.g = 1; } }
    else if (mode !== 'map') toMap();
    jumped = true;
    ride = null; train?.stop();
    depth = aim = settled = depthOf(path); vel = 0; queue = null; wheelAt = -1e9; born = 1; gain = 1; gate = null; spin.yaw = spin.pitch = spin.vx = spin.vy = 0;
    focus = depth < 0 ? [] : path; if (mode === 'home') { moving = false; onState({ moving, path: [] }); return; }
    sent = false; if (mustTell()) depth = 1.47;
    moving = mustPlay() || mustTell();
    if (moving) settled = -9;
    onState({ moving, path: pathNow() });
  }
  // floor：最多往外退到哪一層；through：能不能從最裡面穿出去，回到宇宙
  function zoomBy(d, x, y, floor = -1.12, through = true) {
    const now = performance.now();
    if (hold && now - wheelAt < 260) { wheelAt = now; return; }
    hold = false;
    if (atMaps()) { if (atlas.zoomBy(d, x, y, w, h)) { strolled = now; return; } if (d > 0) { if (now - strolled > 260) atlas.step(x, y, w, h); strolled = now; return; } if (now - strolled < 420) { strolled = now; return; } if (atlas.back()) { strolled = now; return; } }
    if (now - wheelAt > 260) origin = busy() ? 9 : Math.round(settled === -9 ? aim : settled);
    if (busy()) { wheelAt = now; origin = 9; return; }
    if (mode === 'fly' || want || !mapped && (d < 0 && aim <= 1.001 || d > 0 && leaf() && !onward(focus) && through)) { if (mode !== 'fly' && !want) makeMap(); return; }
    wheelAt = now; queue = null; pace = 0.24; ride = null; train.hurry();
    let next = aim + d;
    if (d > 0 && next > 0 && !focus.length) focus = [nearest(sections, x, y)];
    if (d > 0 && next > 1 && focus[0] === 'projects' && focus.length === 1 && projects.length) focus = ['projects', nearest(projects.map((p) => `projects/${p.id}`), x, y).split('/')[1]];
    if (focus[0] === INSIDE[0]) {
      if (d > 0 && next > 1 && focus.length === 1 && origin > 0 && !shut) focus = INSIDE;
      if (origin === 9) next = Math.min(next, 3);
      if (leaf() && origin === 3 && next > 3.2 && onward(focus)) { goTo(onward(focus)); wheelAt = now; origin = 9; return; }
    }
    aim = clamp(next, floor, leaf() && origin < focus.length ? focus.length : focus[0] === INSIDE[0] && origin < focus.length ? origin + 1 : origin === 3 && leaf() && onward(focus) ? 3.3 : through ? deepest() : focus.length);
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
    ({ value: depth, vel } = smoothDamp(depth, deep || tale && train.flying ? Math.min(aim, 1.3) : stay ? 2.45 : aim, vel, pace * (focus[0] === INSIDE[0] && Math.max(depth, aim) > 1.02 ? 1.7 : 1), dt));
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
    if (!now2 && want) { steer(); return; }
    // 要飛回首頁：鏡頭停好、開場的光圈也開完就能走，不必等「???」的問題有答案（它還在問的時候永遠不算停下來）
    if (want?.home && view?.loaded && !queue && depth > 0.5 && Math.abs(depth - aim) < 0.05 && Math.abs(vel) < 0.4 && !(gate && born < 1)) { steer(); return; }
    if (now2 !== moving) { moving = now2; onState({ moving, path: pathNow() }); }
  }

  const spin = { yaw: 0, pitch: 0, vx: 0, vy: 0, held: false };
  const v = new THREE.Vector3(), seek = new THREE.Vector3(), look = { x: 0, y: 0, tx: 0, ty: 0, on: 0 }, wave = { age: 9 };
  let tail = 0, last = 0, time = 0, hovered = '', marks = {}, warp = 0;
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

  const flush = () => { if (kept > 1 || trash.length > 12) { trash.splice(0).forEach((free) => free()); kept = 0; } };
  const view = home ? createHomeView({ renderer, post, home, tier, reduced, systems, makeSystem, nextFrame, flush: () => { if (trash.length) kept++; flush(); } }) : null;
  if (view) { view.far.visible = false; scene.add(view.far); }
  function drawHome(dt, output = null) { if (!reduced) time += dt; view.draw({ dt, time, px, output }); }

  // ---- 飛行中：原本的 draw() 照「已經在那個地方」畫，只把鏡頭、世界的大小和位置換成路上的樣子（trip.pose），後面墊上首頁的星空
  let lit = null, risen = null;
  let rising = null;
  const sunward = new THREE.Vector3(), night0 = new THREE.Vector3(-0.72, 0.6, -0.3).normalize(), dusk = new THREE.Vector3(0.38, 0.65, 1), dawn = new THREE.Vector3(0.4, 0.55, 0.78), rolled = new THREE.Quaternion(), axisZ = new THREE.Vector3(0, 0, 1);
  function restore() {
    view?.still(); if (risen) { risen.stones.material = risen.was; risen = null; }
    if (lit) lit.band.material = lit.was;
    if (sky) { sky.dome.material.blending = THREE.NormalBlending; sky.group.rotation.y = 0; }
    if (swarm) { swarm.rotation.y = 0; swarm.material.uniforms.uMax.value = 26; }
    const plate = trip && view?.plateOf(trip.world); if (plate) plate.material.colorWrite = false;
    if (view) { view.far.visible = false; view.planet.own.veil.value = 1; view.planet.own.tint.value.copy(dusk); view.planet.material.transparent = view.rocks.material.transparent = false; }
    if (systems.unknown) systems.unknown.sun.visible = systems.unknown.group.children[0].visible = true;
  }
  // 飛行中的鏡頭：a 是首頁上的樣子，b 是那個地方的樣子
  function steerCamera(b) {
    const a = view.stance(trip.world, 0, time) ?? b, q = trip.pose(a, b, h);
    camera.position.set(Math.sin(q.yaw) * Math.cos(q.pitch), Math.sin(q.pitch), Math.cos(q.yaw) * Math.cos(q.pitch)).multiplyScalar(q.dist);
    camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); if (q.roll) camera.quaternion.multiply(rolled.setFromAxisAngle(axisZ, q.roll));
    camera.setViewOffset(w, h, w / 2 - q.x, h / 2 - q.y, w, h); camera.updateMatrixWorld();
    return { ...q, home: a };
  }
  function dress(q, k) {
    sky.dome.material.blending = THREE.AdditiveBlending; sky.group.rotation.y = q.back * 0.6; swarm.rotation.y = q.back * 0.5;
    const most = Math.max(3, 12 * renderer.domElement.height / h); swarm.material.uniforms.uMax.value = trip.near.material.uniforms.uMax.value = most;
    const plate = view.plateOf(trip.world); if (plate) plate.material.colorWrite = true;
    if (trip.kind === 'ring') {
      const band = view.skin?.band; if (!band) return;
      if (lit?.band !== band) lit = { band, was: band.material, skin: litRing(band, view.skin) };
      const u = lit.skin.own.front; u.value = 1.4 * trip.lit; band.material = trip.lit < 1 ? lit.skin : lit.was;
    }
    if (trip.world === 'unknown') {
      const real = trip.kind === 'dawn' ? systems.unknown : null, up = trip.lit, veil = real ? 1 - smooth(0.05, 0.6, up) : 1, m = view.planet;
      view.darkStep(real ? k * mix(1, 1.92 / 1.7, trip.s) : k); view.far.visible = veil > 0; m.own.veil.value = veil; m.material.transparent = view.rocks.material.transparent = veil < 1; m.own.tint.value.copy(dusk).lerp(dawn, smooth(0, 0.4, up));
      if (real) { // 大氣、石頭、太陽都跟著天亮一起出現，沒有一樣是忽然冒出來的
        real.group.visible = up > 0; if (up < 1 && !risen) { risen = { stones: real.stones, was: real.stones.material }; real.stones.material = rising ??= risingRocks(real.stones); } if (risen) { if (up === 1) { real.stones.material = risen.was; risen = null; } else rising.on.value = smooth(0.1, 0.7, up); }
        real.shell.material.uniforms.power.value *= smooth(0.02, 0.7, up); real.sun.material.uniforms.power.value *= smooth(0.7, 1, up);
        real.group.scale.setScalar(k * mix(1.7 / 1.92, 1, trip.s) * 0.997); real.light.copy(sunward.copy(night0).lerp(real.light, smooth(0.1, 1, trip.lit))).normalize();; }
      else if (systems.unknown) { systems.unknown.group.children[0].visible = false; systems.unknown.group.visible = hush.out < 1 && hush.dark > 0; }   // 那張臉在同一個群組裡，要讓它慢慢淡掉
    }
  }

  function draw(dt, output = null) {
    if (!reduced) time += dt;
    const tr = mode === 'fly' ? trip : null;
    gain = Math.min(1, gain + dt / 1.2); born = Math.min(1, born + dt / 1.7); wave.age += dt;
    look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 2.6)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 2.6));

    if (!spin.held) { spin.yaw += spin.vx * dt; spin.pitch += spin.vy * dt; const drag = Math.exp(-dt * 3.2); spin.vx *= drag; spin.vy *= drag; }
    if (moving) { spin.yaw = Math.atan2(Math.sin(spin.yaw), Math.cos(spin.yaw)) * Math.exp(-dt * 2.2); spin.pitch *= Math.exp(-dt * 2.2); }

    const section = focus[0], inProjects = section === 'projects', isHome = section === 'about', system = systems[section];
    const t0 = clamp(depth + 1), t1 = clamp(depth), t2 = clamp(depth - 1), e1 = smooth(0, 1, depth), e2 = smooth(1, 2, depth);
    const floor = leaf() ? focus.length : 9, portal = clamp(depth - floor);
    const isUnknown = section === 'unknown', isRing = section === 'amphoreus', cover = isUnknown && !show.seen && !reduced && !wide ? smooth(0.06, 0.5, depth) * (show.ok ? 1 - smooth(0.45, 1, hush.out) : 1) : 0, dark = tr && !(tr.hold > 0) ? (tr.kind === 'dark' ? smooth(0.84, 0.982, tr.s) : 0) : Math.max(cover, shade), t = !isUnknown || show.seen || reduced || wide ? END : show.t;
    if (isRing && depth > 0.3 && !preparing && !shut) openMap();
    gazing = isRing && focus.length > 2 && depth > 2.32; if (gazing) { if (train.flying) train.stop(); marks = {}; black.visible = false; gaze.draw(focus[2], depth, dt, [w, h, panel[0] * 2]); if (focus[2] === 'titans') gaze.spots.forEach((p, i) => { marks[[...INSIDE, 'titans', i].join('/')] = p; }); onFrame(where, { depth, section, moving, fit }); return; }
    gaze.hide(); if (isRing && atlas && depth >= 1.5 && depth <= 2.32) {
      spin.yaw = clamp(spin.yaw, -1.1, 1.1); spin.pitch = clamp(spin.pitch, -0.3, 0.5); if (train.flying) train.stop(); if (!paper) { paper = true; count = slow = 0; resize(); }
      atlas.draw(output, { dt, w, h, foot, clock: time, yaw: spin.yaw + look.x * 0.06, pitch: -spin.pitch * 0.8 - look.y * 0.03, flash: 1.7 * (Math.exp(-(((depth - 1.5) / 0.13) ** 2)) + Math.exp(-(((depth - 2.32) / 0.11) ** 2))) }); marks = {}; black.visible = false; onFrame(where, { depth, section, moving, fit }); foot = onSpots(atlas.labels(w, h)) ?? 0; return;
    }
    if (paper) { paper = false; count = slow = 0; resize(); }
    const shift = (inProjects && wide ? e2 : e1) * (1 - smooth(0, 0.5, portal)) * (isUnknown ? smooth(8.3, END, t) : isRing ? 1 - smooth(1, 1.4, depth) : 1);
    const down = low && !wide && !isUnknown && !isRing && (!inProjects || projects.find((p) => p.id === focus[1])?.status === 'building') ? low : panel[1] * (isRing ? 1.07 : 1);
    const catalog = inProjects && !wide;
    const solo = catalog && projects.length === 1, mobile = w <= 760;
    const indexX = panel[0] + (solo ? Math.min(w * (mobile ? 0.26 : 0.15), h * 0.25) : 0);
    const indexY = mobile ? h * (solo ? 0.285 : 0.215) : solo ? h * 0.23 : 0;
    const offsetX = catalog ? mix(indexX, mobile ? 0 : -w * 0.416, e2) : panel[0];
    const offsetY = catalog ? mix(indexY, mobile ? 0 : -h * 0.425, e2) : down;
    const rise = low * 0.3 * smooth(0.3, 0.9, -depth);
    if (shift > 1e-4 && section) camera.setViewOffset(w, h, offsetX * shift, offsetY * shift, w, h); else if (rise > 0) camera.setViewOffset(w, h, 0, rise, w, h); else camera.clearViewOffset();

    const tall = w < h, pitch0 = tall ? 0.98 : 0.6;
    const base = mix(mix(mix(0.42, pitch0, smooth(-1, 0, depth)), inProjects ? (projects.length > 5 ? 1.17 : solo ? 0.98 : 0.83) : 0.1, e1), inProjects ? 0.13 : 0.1, e2) + look.y * 0.045;
    const minPitch = catalog ? mix(0.14, projects.length > 5 ? 1.02 : 0.34, e1 - e2) : mix(0.14, -1.2, e1);
    const pitch = clamp(base + spin.pitch, minPitch, 1.45);
    spin.pitch = pitch - base;
    const yaw = spin.yaw + look.x * 0.075 + (reduced ? 0 : Math.sin(time * 0.06) * 0.045);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(DIST);
    camera.up.set(Math.sin(mix(0.13, 0, e1) * smooth(-1, 0, depth)), 1, 0).normalize();
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const sysFit = inProjects ? fit.system : (isRing ? fit.ring : fit.close) / 1.7;
    const touch = !tr && isRing && depth > 0.9 && (spin.held || (look.nx !== undefined && Math.hypot((look.nx * w) / 2 + panel[0] * shift, (look.ny * h) / 2 - down * shift) < (1.3 * sysFit * h) / (2 * HALF_H)));
    const start = tr && view.stance(section, dt, time), ts = tr ? tr.s : 1, boost = start ? mix(start.boost, fit.boost, ts) : fit.boost;
    if (start) view.live(section, dt, 1 - smooth(0, 0.9, ts), time);
    const fx = system?.update({ time: time + (view?.ahead(section) ?? 0), dt, px, hovered, showcase: solo ? (e1 - e2) * ts : 0, spin: start ? view.spin(section, 1 - ts) : 1, depth: !start ? depth : isRing ? 0.3 + 0.7 * tr.lit : mix(start.depth, depth, ts), boost, t, tall, rest: reduced || wide, touch, at: start && isRing ? tr.at : undefined });
    if (start) view.breathe(section, 1 - ts, time);
    black.visible = dark > 0; black.material.uniforms.a.value = dark; if (isUnknown) system?.doom.update({ ...hush, time, w, h, look });
    if (isHome && depth > 0.02 && !preparing) system?.wake();
    if (isUnknown && depth > 0.02 && !preparing) { if (system) system.wake(); else if (!tr || tr.kind === 'dawn' || tr.s > 0.86) warm(); }
    if (!tr && fx && (fx.shake[0] || fx.shake[1]) && depth > 0.8) camera.setViewOffset(w, h, panel[0] * shift + fx.shake[0] * h * 0.011, down * shift + fx.shake[1] * h * 0.011, w, h);
    const goal = inProjects && focus[1] ? system.planets[projects.findIndex((p) => p.id === focus[1])] : null;
    const star = (s) => (tall ? TALL : PLACES)[s].map((c) => c * (s === 'about' ? fit.galaxy : fit.place));
    const world = worldTransform({
      depth, star: section ? star(section) : [0, 0, 0], planet: goal ? goal.pos.map((c) => c * sysFit) : [0, 0, 0],
      k0: K0, k1: K1, k2: goal ? (catalog && !mobile ? 0.73 : fit.close) / (goal.radius * fit.boost * sysFit) : inProjects ? 1 : K_DIVE, k3: K_PLANET,
    });
    const veil = section ? smooth(EXIT[section] - (isRing ? 0.1 : isHome ? 0.14 : 0.26), (isHome ? Math.min(EXIT.about, Math.log(DIST / fit.close) / Math.log(K_DIVE)) : EXIT[section]) - 0.01, portal) : 0;
    const light = gain * (gate ? 1 : 0.15 + 0.85 * smooth(0, 1, born));

    // size 是這個世界的大小，spot 是它的中心；平常照原本的走法，飛行時照路上的樣子
    let size = world.system.scale * sysFit, spot = world.system.pos, path = null;
    if (start) {
      path = steerCamera({ yaw, pitch, dist: DIST, k: tr.kind === 'dark' ? filling() : size, x: w / 2 - (tr.kind === 'dark' ? 0 : offsetX * shift), y: h / 2 - (tr.kind === 'dark' ? 0 : offsetY * shift) });
      size = path.k; spot = goal ? goal.pos.map((c) => c * (start.k * (1 - ts) ** 2 - size)) : [0, 0, 0];
    }
    const come = tr ? tr.there : 1, dim = fx?.dim ?? 1;
    sky.set((catalog ? 0.75 : 0.3) * smooth(0.55, 0.95, depth) * dim * come, mix(0.38, catalog ? 1.5 : 1, e1) * smooth(-1, -0.3, depth) * dim * come, px);
    if (mapped) { universe.update({ depth, scale: world.universe * (0.72 + 0.28 * smooth(0, 1, born)), px, time, gain: light, dt });
    galaxy.group.scale.setScalar(world.galaxy.scale * fit.galaxy);
    galaxy.group.position.set(...world.galaxy.pos);
    galaxy.update({ depth, px, time, gain: light }); if (tr) universe.group.visible = galaxy.group.visible = false; }
    swarm.visible = !!section && !isHome && depth > 0.02 && depth < 1.6 && dim > 0.3;
    if (swarm.visible) {
      swarm.scale.setScalar(world.galaxy.scale * (tr ? 0.05 ** (1 - ts) : 1)); swarm.position.set(...spot);
      swarm.material.uniforms.uPx.value = px; swarm.material.uniforms.uFade.value = smooth(0.02, 0.3, depth) * (1 - smooth(1.05, 1.6, depth)) * (isUnknown || isRing ? 1 - smooth(0.6, 0.95, depth) : 1) * come;
    }

    const near = 1 - smooth(0.05, 0.4, Math.abs(depth));
    if (near > 0 && mapped) {
      const g = ground(look.nx ?? 0, look.ny ?? 0), k = 1 / fit.galaxy;
      look.on += ((g && look.nx !== undefined ? 1 : 0) * near - look.on) * (1 - Math.exp(-dt * 5));
      if (g) { look.gx = mix(look.gx ?? g[0], g[0], 1 - Math.exp(-dt * 7)); look.gz = mix(look.gz ?? g[1], g[1], 1 - Math.exp(-dt * 7)); galaxy.pull(look.gx * k, look.gz * k, look.on); }
    }
    galaxy?.wave(null, null, 0, wave.age);

    marks = {};
    if (depth < 0.5) { const p = project(0, 0, 0); marks.galaxy = { ...p, r: 44 }; }
    if (depth < -0.6) for (const [id, at, r] of universe?.spots(seek) ?? []) marks[`~${id}`] = { ...project(...at), r: (r * h) / (2 * HALF_H) };
    for (const s of sections) {
      const at = tr && s === section ? spot : star(s).map((c, i) => c * world.galaxy.scale + world.galaxy.pos[i]);
      marks[s] = { ...project(...at), r: 30 };
      const u = beacons[s].material.uniforms, mine = s === section;
      beacons[s].position.set(...at);
      u.fade.value = (s === 'unknown' ? 0.3 : 1) * light * smooth(-0.45, -0.05, depth) * (mine ? (isHome ? sunlight(at, size * Math.max(1e-4, smooth(0, 0.3, depth))) * (1 - smooth(1.05, 1.25, depth)) * come : 1 - smooth(0.5, 0.85, depth)) : 1 - smooth(0.02, 0.3, depth));
      u.size.value = (tall ? 0.1 : 0.15) * (hovered === s ? 1.5 : 1) * (1 + (mine ? e1 * 1.6 : 0)); u.aspect.value = w / h; u.time.value = time;
      beacons[s].visible = u.fade.value > 0.001;
      if (s === 'amphoreus') {
        const ring = systems[s], small = mine ? 1 - smooth(0.1, 0.8, depth) : 1, fade = mine ? light * smooth(-0.45, -0.05, depth) : u.fade.value;
        if (tr && !mine) continue;
        if (!mine) { ring.update({ time, dt, px, depth: 0, rest: reduced || wide, tall }); ring.group.position.set(...at); }
        ring.group.scale.setScalar(Math.max(mine ? size : 0, (tall ? 0.33 : 0.38) * (hovered === s ? 1.25 : 1) * fit.place * small));
        ring.place(fade, small, camera); ring.group.visible = fade > 0.001;
        continue;
      }
      if (systems[s]) systems[s].group.visible = mine && depth > 0.25 && (s !== 'unknown' || systems[s].ready || show.t < 1);
    }
    if (isRing) marks[INSIDE.join('/')] = { ...project(...spot), r: (1.25 * sysFit * h) / (2 * HALF_H) };
    if (system) {
      const k = size;
      if (!isRing) system.group.scale.setScalar(k); system.group.position.set(...spot);
      for (const [i, p] of system.planets.entries()) {
        p.group.visible = !goal || p === goal || t2 < 0.5 || !!tr && ts < 0.9; if (tr && goal && p !== goal) p.group.scale.multiplyScalar(1 - smooth(0.6, 0.9, ts));
        marks[`projects/${projects[i].id}`] = { ...project(...p.pos.map((c, j) => c * k + spot[j])), r: (p.radius * boost * k * h) / (2 * HALF_H), ring: !!projects[i].planet.ring };
      }
      system.group.updateMatrixWorld(true);
      system.sync();
      if (inProjects && trash.length && system.group.visible) kept++;
    }

    if (path) { dress(path, size); tr.stars(spot, path.back, px); }
    if (train.flying || train.group.visible) {
      const m = seek.set(...(rider.includes('/') && goal ? goal.pos.map((c, j) => c * size + spot[j]) : spot));
      train.update({ dt, time, target: m.applyMatrix4(camera.matrixWorldInverse), tint: TINT[rider.split('/')[0]], ring: rider.split('/')[0] === INSIDE[0], tall, aspect: w / h, px, quiet: !!tr && !tr.to });
    }

    if (tr) { tr.main = () => renderer.render(scene, camera); view.draw({ dt, time, px, trip: tr }); }
    else { renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(scene, camera); }
    flush();
    const u = post.uniforms;
    warp += (clamp(Math.abs(vel) * 0.13 + (1 - born) * 0.25 - 0.012, 0, 0.32) * (reduced ? 0 : 1) - warp) * (1 - Math.exp(-dt * 12));
    u.warp.value = warp * (1 - 0.86 * train.close); if (tr) u.warp.value = warp = 0; u.center.value.set(0.5 - (offsetX * shift * ts) / w, 0.5 + ((section ? offsetY * shift : rise) * ts) / h);
    u.iris.value = gate && born < 1 ? 0.02 + 1.7 * born ** 2.2 : 9; if (gate) u.rim.value.set(...gate); u.time.value = time; u.veil.value = tr ? 0 : veil; u.glow.value = mix(tr ? view.glow : 0, fx?.glow ?? 0.2, isRing && tr ? 1 - tr.night : come);
    u.flash.value = isRing && depth > 1.02 ? 1.7 * Math.exp(-(((depth - 1.5) / 0.13) ** 2)) : fx?.flash ?? 0; u.shock.value.set(...(fx?.shock ?? [0, 0]));
    // 那個地方的閃光還沒退完就走：讓它自己很快退完，不要一格切掉
    if (tr) { u.flash.value = tail *= Math.exp(-dt * 12); u.shock.value.set(0, 0); } else tail = u.flash.value;
    post.render(post.main, output);
    onFrame(where, { depth, section, moving, fit });
  }
  // 暗的那顆行星要多大，才會把整個畫面蓋住
  function filling() { const t = (Math.hypot(w, h) / h) * 1.2 * Math.tan((FOV / 2) * Math.PI / 180); return (DIST * t) / Math.hypot(1, t) / 1.7; }

  // 真的畫幾次、等顯示卡做完，太慢就先降低解析度
  function judge(shots) {
    const gl = renderer.getContext(), one = new Uint8Array(4);
    const worst = Math.max(...shots.map((shot) => { let ms = 0; for (let i = 0; i < 3; i++) { const t = performance.now(); shot(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); ms = performance.now() - t; } return ms; }));
    if (worst > 13) { budget = clamp(13 / worst, 0.18, 1); resize(); }
  }

  // 飛行的每一格：先走一步，到了就換手
  function voyage(dt) {
    if (trip.lean && performance.now() - pulled > 260) trip.pull(0);
    trip.step(dt, { homeward: want?.home || !want, ready: trip.kind !== 'dawn' || !!systems.unknown?.ready || show.seen && !systems.unknown && !!gone });
    if (trip.hold > 0) shade = Math.min(1, shade + dt / 0.28);
    ({ value: depth, vel } = smoothDamp(depth, trip.depth, vel, 0.3, dt));
    if (hush.out < 1) { hush.out = Math.min(1, hush.out + dt / 0.6); if (hush.out === 1) hush.dark = 0; }
    if (trip.kind === 'dark' && trip.to && !show.ok && trip.s > 0.12 && !playing) { playing = 'void'; onPlay('void'); }
    if (!trip.lean) home.fade(trip.text > 0.001 ? +trip.text.toFixed(3) : 0);
    if (trip.resting) { trip.done(); restore(); home.fade(null); toMap(); settled = aim = depth = 1; } else if (trip.landed) landed();
  }
  // 到了一個地方、安靜下來以後，趁空檔把銀河和宇宙做好，之後往外看就不用等
  function spare(dt) {
    shade = Math.max(0, shade - dt / 0.7);
    if (mapped || making || moving || playing || focus[0] === INSIDE[0] && systems.amphoreus.clock < RING_END) idle = 0; else if ((idle += dt) > 2.5) makeMap();
  }
  let running = false, paused = true, preparing = false, slow = 0, count = 0, raf = 0;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    const dt = clamp(raw, 0, 0.066);
    if (mode === 'fly') voyage(dt);
    // 低畫質只在兩個入口的近景提高取樣，保留環上的刻紋和領地的分界。
    const closeUp = mode !== 'home' && (focus[0] === INSIDE[0] && depth < 1.5 || focus[0] === 'unknown' && depth > .82);
    if (closeUp !== approaching && !preparing) {
      approaching = closeUp;
      if (!paper && tier.pixels < 360000) resize();
    }
    if (mode === 'home') drawHome(dt); else { if (mode === 'map') { advance(dt, performance.now()); if (mode === 'map') spare(dt); } draw(dt); }
    melt(dt);
    if (quality || gazing || raw > 0.4 || mode === 'fly' || still) return;
    slow = slow ? slow * 0.94 + raw * 0.06 : raw;
    if (++count > 70 && slow > 0.0205 && (paper ? chartPixels * crisp > tier.pixels * budget : budget > 0.2)) { if (paper) crisp *= 0.68; else budget *= 0.68; count = 0; slow = 0; resize(); }
  }
  const start = () => { if (running) return; running = true; last = performance.now(); count = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };

  let grab = null, dragged = false;
  const off = new AbortController(), on = { signal: off.signal };
  const drag = (e) => {
    if (mode === 'fly' || !e.isPrimary || moving && depth > 1) return;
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
    canvas.addEventListener('pointerdown', (e) => { const g = galaxy && Math.abs(depth) < 0.3 && ground((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2); if (g) { wave.age = 0; galaxy.wave(g[0] / fit.galaxy, g[1] / fit.galaxy, 1, 0); } }, on);
  }

  return {
    goTo, jumpTo, zoomBy, begin, skip, replay, show,
    warm: (textures = false) => {
      if (!sections.includes('unknown')) return;
      return textures ? warm().then(() => { if (!off.signal.aborted) systems.unknown?.wake(); }) : warm();
    },
    ready: (path) => (path[0] === 'unknown' ? warm() : path[0] !== INSIDE[0] || path.length < 2 ? null : !told ? void openMap() : path.length > 2 ? gaze.ready(path[2]) : openMap()),
    setTitan(i) { gaze.pick(i); }, select(name) { atlas?.select(name); }, hint(name) { atlas?.hint(name); }, turn(on) { atlas?.turn(on); }, back() { const done = atMaps() && atlas.back(); if (done) strolled = performance.now(); return done; }, leave() { atlas?.leave(); }, get maps() { return atlas; }, fresh() { atlas?.fresh(); },
    update(nextSections, nextProjects) {
      const was = projects, old = systems.projects, look = (p) => JSON.stringify([p.planet, p.status]);
      projects = nextProjects;
      for (const s of sections) if (!nextSections.includes(s)) { if (beacons[s]) beacons[s].visible = false; if (systems[s]) systems[s].group.visible = false; }
      sections = nextSections;
      sections.forEach(close ? makeSection : (s) => { if (s !== 'unknown' && !systems[s]) makeSystem(s); });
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
    get riding() { return !!train?.flying; }, get mapped() { return mapped; },
    get memory() { return { ...renderer.info.memory, programs: renderer.info.programs.length }; },
    // 快要去別的地方了（游標停在按鈕上、手指按下去）：先開始準備，按下去就不用等
    intent(all) { if (view?.loaded) { if (all) makeMap(); else makeNear(); } }, welcome() { view?.load(undefined, undefined, sections); }, lean,
    get trip() { return trip?.on ? trip : null; },
    get view() { return view; }, get mode() { return mode; }, roomy: tier === TIERS.high, get depth() { return depth; },
    async prepare(progress, { kind = 'quick', lit } = {}) {
      if (page()) {
        jumped = false; mode = 'home'; const opened = view.open(kind);
        await view.load(progress, () => { paused = false; start(); lit?.(); }, sections);
        if (!quality && !off.signal.aborted) judge([() => drawHome(0)]);
        await opened; return;
      }
      mode = 'map'; await makeMap(); if (off.signal.aborted) return; resize();
      const stops = [[-1, []], [-0.5, []], [0, []], ...sections.filter((s) => s !== 'unknown').flatMap((s) => [[0.5, [s]], [1, [s]]]), ...projects.map((p) => [2, ['projects', p.id]])];
      scene.traverse((o) => { o.userData.shown = o.visible; o.visible = true; });
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await Promise.race([Promise.all([renderer.compileAsync(scene, camera), compileFull(renderer, post.materials)]), new Promise((r) => setTimeout(r, 12000))]);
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
      if (!quality) judge([[0, []], [1, ['about']]].map(([d, f]) => () => { depth = aim = d; focus = f; draw(0); }));
      gain = reduced ? 1 : 0; time = 0; systems.about?.wake();
    },
    intro() {
      const home = aim === 0;
      if (home) { depth = -1; pace = 1.3; setTimeout(() => { wave.age = 0; galaxy.wave(0, 0, 0.8, 0); }, 2600); }
      vel = 0; settled = -9; born = 0; gain = 1; gate = [1, 0.86, 0.66]; moving = true;
      onState({ moving, path: pathNow() });
    },
    dive() { if (leaf() && !busy() && !want && mode === 'map') { if (!mapped) { after((want = { path: focus, home: false }, makeMap()), () => { want = null; this.dive(); }); return; } queue = null; aim = focus.length + 1; pace = 0.85; } },
    start: () => { paused = false; start(); },
    pause: () => { paused = true; running = false; gaze.rest(); },
    dispose() { paused = true; running = false; off.abort(); view?.dispose(); sized.disconnect(); drafting?.dispose(); still?.dispose(); home?.fade(null); gaze.hide(); renderer.dispose(); },
    setHover: (key) => { hovered = key; }, setNear: (id) => { picked = id; universe?.pick(id); },
  };
}
