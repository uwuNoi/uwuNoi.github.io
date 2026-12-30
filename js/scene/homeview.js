// 首頁背後的畫面：會動的星空、星塵寫成的名字，以及每一段旁邊那個原本的世界。
// 每個世界都有自己的鏡頭：捲動時是鏡頭繞著它飛，世界本身和它的陽光照原本的樣子不動。
// 全部畫進 post.main 同一張圖：星空 → 看得到的世界（各清一次深度）→ 名字 → 後製。
import * as THREE from '../../vendor/three/three.min.js';
import { compileFull, smooth, target } from './glsl.js';
import { NIGHT_GLIDE, NIGHT_VIEWS, createNight, glideView, nightView } from './night.js';
import { darkPlanet, darkRing, darkRocks } from './silhouette.js';
import { createRocks } from './unknown.js';
import { LOOK, createStardust, measureHeading } from './stardust.js';
import { createDawn } from './dawn.js';
import { clamp } from './zoom.js';

const FOV = 45, DIST = 14, TAN = Math.tan((FOV / 2) * Math.PI / 180);
// 開場從這個方向開始：畫面正中央剛好是一顆亮星（桌機是牛郎星），載入時那一顆就是它，js/genesis.js 畫在同一個位置
const GLIDE = { desk: NIGHT_GLIDE.desk, phone: { yaw: -12, pitch: 4.1, roll: 7, fov: 47 } };
const DUST = { high: 52000, phone: 16000 };
Object.assign(LOOK, { tone: 0.78, glow: 0.48 });                             // 首頁的光暈比較弱，名字自己要亮一點
// 首頁上時間走得比較快，停著看兩三秒就看得出每個世界自己在動；飛進去的路上慢慢回到原本的速度
const RATE = { about: 8, projects: 4, contact: 3.5 };
const RING_TURN = 6.2832 / 64, GLINT = { every: 6.5, lasts: 2.6, sweep: 2.6 }, ROCKS = 2;   // 環轉一圈的秒數；一點光多久走過一次、走多久、走多遠；石頭的速度
const GLOW = { sky: 0.1, about: 0.16, projects: 0.18, contact: 0.2 };
const mix = (a, b, t) => a + (b - a) * t, ramp = (a, b, v) => clamp((v - a) / (b - a)), ease = (x) => x * x * x * (x * (6 * x - 15) + 10);
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export function createHomeView({ renderer, post, home, tier, reduced, systems, makeSystem, flush, nextFrame }) {
  const level = tier.pixels >= 3e6 ? 'high' : tier.pixels >= 5e5 ? 'phone' : 'low';
  const back = new THREE.Scene(), front = new THREE.Scene(), lens = new THREE.PerspectiveCamera(FOV, 1, 0.05, 1200);
  const horizon = createDawn(renderer, tier, home.root);
  back.add(horizon.mesh);
  const planet = darkPlanet(), rocks = darkRocks(createRocks(Math.round(40 + tier.rocks / 12), {}), planet.own), far = new THREE.Group(); far.add(planet, rocks);
  const off = new AbortController(), on = { signal: off.signal, passive: true };
  let w = 1, h = 1, rw = 1, rh = 1, spare = 0, night = null, dust = null, ringSkin = null, loaded = false, dead = false;

  // ---- 版面：只在內容或視窗改變時量整頁，捲動時才量一次框的位置
  const top = () => home.top;                                                // 離開首頁時整頁凍在原地，位置一樣量得到
  let stale = true, seenY = NaN, stops = [[0, NIGHT_VIEWS.desk.hero]], places = [], headTop = 0, headX = 0, wordy = true, asking = 0;
  function layout() {
    stale = false; seenY = NaN;
    const y = top(), views = w < h ? NIGHT_VIEWS.phone : NIGHT_VIEWS.desk;
    stops = [[0, views.hero]]; keys = ['hero'];
    for (const s of home.root.querySelectorAll('section[id^="home-"]')) {
      const key = s.id.slice(5), r = s.getBoundingClientRect(), at = r.top + y + r.height / 2 - h / 2;
      if (views[key] && at > stops.at(-1)[0] + 1) { stops.push([at, views[key]]); keys.push(key); }
    }
    places = home.worlds().map(({ world, el }) => ({ world, el, sec: el.closest('section'), pinned: getComputedStyle(el).position === 'sticky', body: places.find((p) => p.world === world)?.body ?? { u: NaN } }));
    const head = home.heading.el.getBoundingClientRect(); headTop = head.top + y; headX = head.left;
  }
  let keys = ['hero'];
  function measure() {
    seenY = top();
    for (const p of places) {
      const r = p.el.getBoundingClientRect(), s = p.pinned ? p.sec.getBoundingClientRect() : r;
      // u：這個世界（桌機上是整段文字）從畫面底部進來是 0，從頂端離開是 1
      p.x = r.left + r.width / 2; p.y = r.top + r.height / 2; p.size = r.width; p.to = clamp((h - s.top) / (h + s.height));
      p.near = r.bottom > -r.height * 0.45 && r.top < h + r.height * 0.45;
    }
  }

  // ---- 名字
  const fits = () => !!dust && rw / w > 0.6 && !home.editing;                // 畫面太粗的時候星塵讀不清楚，就用原本的字
  async function write() {
    wordy = false; const mine = ++asking, { font, text } = home.heading;
    try { await document.fonts.load(font, text); } catch { /* 用替代字型量 */ }
    if (mine !== asking || dead || !dust) return;
    if (home.away) { wordy = true; return; }
    await dust.setText(measureHeading(home.heading.el));
  }

  // ---- 滑鼠、手指、傾斜的手機
  const look = { x: 0, y: 0, tx: 0, ty: 0 }, hand = { x: 0, y: 0, active: false };
  let hot = '', baseTilt = null;
  for (const n of ['keydown', 'pointerdown', 'wheel', 'touchmove']) addEventListener(n, () => { show.fast = true; }, on);   // 開場隨時可以跳過
  const follow = (x, y) => { hand.x = x; hand.y = y; hand.active = true; };
  if (!reduced) {
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; look.tx = (e.clientX / w) * 2 - 1; look.ty = (e.clientY / h) * 2 - 1; follow(e.clientX, e.clientY); }, on);
    document.documentElement.addEventListener('pointerleave', () => { hand.active = false; }, on);
    for (const n of ['touchstart', 'touchmove']) addEventListener(n, (e) => { const t = e.touches[0]; if (e.touches.length === 1) follow(t.clientX, t.clientY); else hand.active = false; }, on);
    for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { hand.active = false; }, on);
    addEventListener('click', (e) => { if (!home.away && scrollY < h * 0.5 && !(e.target instanceof Element && e.target.closest('button, a, input'))) dust?.burst(e.clientX, e.clientY); }, on);
    // 只用不必問許可的傾斜（iPhone 要先問，就不用）；手怎麼拿都算水平，慢慢跟上
    if (matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') addEventListener('deviceorientation', (e) => {
      if (e.gamma === null || e.beta === null || Math.abs(e.beta) > 80) return;
      const g = w < h ? [e.gamma, e.beta] : [e.beta, -e.gamma]; baseTilt ??= [...g];
      g.forEach((v, i) => { baseTilt[i] += (v - baseTilt[i]) * 0.006; });
      look.tx = clamp((g[0] - baseTilt[0]) / 22, -1, 1); look.ty = clamp((g[1] - baseTilt[1]) / 22, -1, 1);
    }, on);
  }
  const over = (e) => { const q = e.target instanceof Element && (e.type !== 'focusin' || e.target.matches(':focus-visible')) && e.target.closest('.q')?.querySelector('[data-world]'); hot = q ? places.find((p) => p.el === q)?.world ?? '' : ''; };
  for (const n of ['pointerover', 'focusin']) home.root.addEventListener(n, over, on);
  home.root.addEventListener('pointerleave', () => { hot = ''; }, on); home.root.addEventListener('focusout', () => { hot = ''; }, on);
  const heard = [home.on('render', () => { stale = wordy = true; }), home.on('heading', () => { stale = wordy = true; }), home.on('return', () => { stale = true; })];
  const grown = new ResizeObserver(() => { stale = true; }); grown.observe(home.root);

  // ---- 出場：曝光從 0 到 1，然後星星聚成名字。載入的進度是真的，曝光不會超過它
  const show = {
    kind: 'wait', t: 0, e: 0, q: 0, g: 0, p: 0, fast: false, done: null,
    start(kind) { if (kind === 'back') { this.g = 0; this.q = 0; } else { this.q = kind === 'first' ? 1 : 0; this.g = kind === 'first' ? 0 : 1; } this.kind = kind; this.t = this.e = 0; this.fast = false; },
    // 從某個地方飛回來：星空一開始就在，名字等快到了才聚起來
    fly() { this.kind = 'fly'; this.e = 1; this.q = 0; this.g = 0; },
    step(dt, near = true) {
      if (this.kind === 'done' || this.kind === 'wait' || !night && !loaded) return;
      if (reduced) { this.e = toward(this.e, 1, dt / 0.5); this.g = 1; this.q = 0; } else if (this.kind === 'first') {
        this.t += dt; const quick = this.fast ? 7 : 1;
        const allowed = this.p >= 1 ? 1 : 0.1 + 0.62 * this.p, wish = Math.min(allowed, this.fast ? 1 : ramp(0, 3, this.t));
        this.e = toward(this.e, wish, Math.max(0, wish - this.e) * (1 - Math.exp(-dt * 3.2 * quick)) + dt * 0.02 * quick);
        this.q = 1 - ease(this.e);
        if (this.p >= 1 && this.e > 0.72) this.g = toward(this.g, 1, (dt / 1.9) * (this.fast ? 5 : 1));
      } else { this.e = toward(this.e, 1, dt / 0.8); if (near) this.g = toward(this.g, 1, dt / 1.3); }
      if (this.g > 0.72 && this.done) { this.done(); this.done = null; }
      if (this.g === 1 && this.e > 0.998) { this.e = 1; this.q = 0; this.kind = 'done'; }
    },
  };

  // ---- 每個世界怎麼看：u 是捲動的位置；距離、角度都是鏡頭的，不是世界的
  const spin = (yaw, pitch, dist) => { lens.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist); lens.up.set(0, 1, 0); lens.lookAt(0, 0, 0); };
  const near = (u) => Math.sin(Math.PI * clamp(u));
  const VIEW = {
    // 從白天那一面出發，越過晨昏線，繞到亮著燈的夜晚。太陽沒有動
    about: (u) => { const s = mix(ramp(0.1, 0.8, u), smooth(0.1, 0.8, u), 0.4); return { yaw: 0.12 - 2.45 * s, pitch: 0.1 + 0.22 * s, dist: 15.6 - 2.4 * near(u), fill: w < h ? 0.88 : 1.07, drift: 0.16 }; },
    // 軌道面從幾乎側看，抬到從上面看
    projects: (u) => { const s = smooth(0.1, 0.92, u); return { yaw: 0.5 - 1.1 * u, pitch: 0.07 + 1.08 * s, dist: 15.5 - 3 * near(u), fill: w < h ? 0.94 : 1.15, drift: 0.12 }; },
    // 從星球旁邊飛過去：靠近時變大變亮，然後落在後面
    contact: (u) => ({ yaw: 0.2 - 0.6 * u, pitch: 0.05, dist: 23 - 11 * near(u) ** 1.4, fill: 0.86, drift: 0.34, slide: 0.1 }),
    amphoreus: (u) => ({ yaw: 0.75 - 1.1 * u, pitch: 0.52 - 0.46 * u, dist: 15 - 1.6 * near(u), fill: w < h ? 1.15 : 1.28, drift: 0.05 }),
    unknown: (u) => ({ yaw: -0.3 + 0.8 * u, pitch: 0.12, dist: 15.5 - 2.6 * near(u), fill: 1.06, drift: 0.28 }),
  };

  // 這個世界現在在首頁上怎麼被看著：鏡頭的角度和距離、世界的大小、中心在畫面上的位置。飛行的起點和終點也是問這裡
  function stance(p, dt, time) {
    const b = p.body, to = reduced ? 0.5 : p.to;
    if (!(Math.abs(b.u - to) < 0.6)) b.u = to; else b.u += (to - b.u) * (1 - Math.exp(-dt / 0.13));
    const v = VIEW[p.world](b.u), reach = p.world === 'projects' ? systems.projects.reach + 0.75 : 1.7;
    b.k = ((p.size * v.fill) / h) * TAN * DIST / reach; b.near = near(b.u);
    b.yaw = v.yaw + look.x * 0.09 + (reduced ? 0 : Math.sin(time * 0.06) * 0.03); b.pitch = clamp(v.pitch + look.y * 0.05, -1.45, 1.45); b.dist = v.dist;
    if (b.lift) b.k *= 1 + 0.015 * (b.lift - 1);                             // 指到的剪影亮一點、近一點
    // 比星空近，所以跟文字也有一點錯開
    b.x = p.x + (v.slide ?? 0) * p.size * (b.u - 0.5) - look.x * 7; b.y = p.y + v.drift * p.size * (0.5 - b.u) * 2 - look.y * 5;
    // 只有一個作品時，放在中間的是那顆行星，不是它繞的太陽：整個環才都在畫面裡
    const only = p.world === 'projects' && systems.projects.planets.length === 1 && systems.projects.planets[0].pos;
    if (only) {
      const [x, , z] = only, sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), sp = Math.sin(b.pitch), toward = x * sy + z * cy;
      const px = (h * b.k) / (2 * TAN * (b.dist - toward * Math.cos(b.pitch) * b.k));
      b.x -= (x * cy - z * sy) * px; b.y -= toward * sp * px;
    }
    // 0.84：地球的月亮和軌道線只在走進去的路上才出現，首頁用不到
    b.depth = p.world === 'about' ? 0.84 : p.world === 'contact' ? 0.46 + 0.54 * smooth(0, 0.9, b.near) : 1; b.boost = p.world === 'projects' ? 1.7 : 1;
    return b;
  }
  function pose(b, x, y) { spin(b.yaw, b.pitch, b.dist); lens.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h); lens.updateMatrixWorld(); }

  const flatten = (group, k) => { group.position.set(0, 0, 0); group.scale.setScalar(k); group.visible = true; };
  // 回傳要畫的東西（seen 已經濾掉還沒做好的）；世界自己的 update 每一格都跑
  function ready(p, b, { dt, time, px }) {
    const tall = w < h, s = systems[p.world], clock = reduced ? 0 : dt; live(p.world, dt, 1, time);
    if (p.world === 'unknown') {
      darkStep(b.k); return far;
    }
    flatten(s.group, b.k);
    if (p.world === 'amphoreus') {
      if (s.clock < 5) s.update({ time, dt: 0, px, depth: 1, silhouette: true, rest: true, tall });
      s.update({ time, dt: clock, px, depth: 1, silhouette: true, rest: reduced, tall }); s.place(1, 0, lens);
      const band = ringSkin.band;
      s.group.updateMatrixWorld(true); return band;
    }
    s.update({ time: time + ahead(p.world), dt, px, depth: b.depth, boost: b.boost, tall, rest: reduced, spin: RATE[p.world] }); breathe(p.world, 1, time);
    s.group.updateMatrixWorld(true); s.sync(); plateOf(p.world);
    return s.group;
  }
  // 恆星是疊加上去的，首頁後面的銀河很亮會透過來：原本只寫深度的那塊圓板這時順便塗黑
  const plateOf = (world) => { const b = places.find((p) => p.world === world)?.body; if (!b || !systems[world]) return null; if (b.of !== systems[world]) { b.of = systems[world]; b.plate = find(systems[world].group, (o) => o.material && !o.material.colorWrite) ?? null; } return b.plate; };
  // 暗的那顆行星和它的石頭（還沒進去以前，首頁和飛過去的路上看到的都是它）
  function darkStep(k) { flatten(far, k * 1.7); }
  // 每個世界在首頁上自己的動作。k 是 1 時完全是首頁的樣子，飛進去的路上走到 0，剩下原本的速度和姿勢
  const passed = {}, ahead = (world) => passed[world] ?? 0;
  let ringTurn = 0;
  function live(world, dt, k, time) {
    if (RATE[world]) { if (!reduced) passed[world] = ahead(world) + dt * (RATE[world] - 1) * k; return; }
    const b = places.find((p) => p.world === world)?.body; if (!b) return;
    b.lift = mix(b.lift ?? 1, k === 1 && hot === world ? 3 : 1, 1 - Math.exp(-dt * 12));
    if (world === 'amphoreus') {
      if (!ringSkin) return;
      if (!reduced) ringTurn += dt * RING_TURN; if (k === 1) ringTurn = Math.atan2(Math.sin(ringTurn), Math.cos(ringTurn));   // 在首頁上隨時收回半圈以內，飛進去時只要轉回一點點
      ringSkin.band.rotation.z = ringTurn * k; ringSkin.own.lift.value = b.lift;
      const u = (time % GLINT.every) / GLINT.lasts, turn = Math.floor(time / GLINT.every) * 2.4;
      ringSkin.own.glint.value.set(turn - GLINT.sweep * u, u < 1 && !reduced ? Math.sin(Math.PI * u) ** 2 * k : 0);
    } else {
      // 光繞著它的邊緣慢慢爬，像是有顆看不見的星在後面走
      const a = 0.62 * Math.sin(time * 0.29) + 0.16 * Math.sin(time * 0.13 + 1) - 0.135;
      planet.own.sun.value.set(-0.72 * Math.cos(a) - 0.6 * Math.sin(a), 0.6 * Math.cos(a) - 0.72 * Math.sin(a), 0.12).normalize();
      planet.own.lift.value = b.lift; planet.rotation.set(0.25, time * 0.02, 0); rocks.own.idle.value = time * ROCKS;
    }
  }
  // 恆星的日冕五秒左右一次輕輕起伏
  function breathe(world, k, time) { if (world !== 'contact' || reduced || !systems.contact) return; stars ??= find(systems.contact.group, (o) => o.material?.uniforms?.power); if (stars) stars.material.uniforms.power.value *= 1 + 0.07 * Math.sin(time * 1.25) * k; }
  let stars = null;
  const find = (o, f) => { let hit = null; o.traverse((c) => { if (!hit && f(c)) hit = c; }); return hit; };

  // ---- 一格
  let cut = 1, shown = 'hero', glow = GLOW.sky;
  const count = { calls: 0, points: 0, triangles: 0, worlds: [] };
  // trip：正在飛（js/scene/flight.js 的狀態）。這時 trip.main() 畫主角和原本的場景，這裡只畫它後面的星空、讓到兩旁的別的世界、散開或聚起來的名字
  function draw({ dt, time, px, output = null, trip = null }) {
    if (!home.away || trip) { if (stale) layout(); if (top() !== seenY) measure(); }
    if (!home.away && wordy && loaded && fits()) write();
    look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 2.6)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 2.6));
    show.step(dt, !trip || trip.s < 0.3);
    const y = home.away && !trip ? seenY || 0 : seenY, u = post.uniforms;
    const seen = loaded ? places.filter((p) => p.near && VIEW[p.world] && (p.world === 'unknown' || systems[p.world])) : [];

    let view = nightView(stops, y);
    if (reduced) {                                                           // 減少動態：星空不跟著轉，換到下一段時暗一下再換方向
      let at = 0; stops.forEach(([sy], i) => { if (Math.abs(sy - y) < Math.abs(stops[at][0] - y)) at = i; });
      if (keys[at] !== shown) { cut = toward(cut, 0, dt / 0.2); if (!cut) shown = keys[at]; } else cut = toward(cut, 1, dt / 0.3);
      view = stops[Math.max(0, keys.indexOf(shown))][1];
    } else if (show.q > 0) view = glideView(view, w < h ? GLIDE.phone : GLIDE.desk, show.q);
    if (trip) view = { yaw: view.yaw + trip.sky.yaw, pitch: view.pitch + trip.sky.pitch, roll: view.roll + trip.sky.roll, fov: view.fov * trip.sky.fov };
    let want = GLOW.sky; for (const p of seen) if (GLOW[p.world]) want = Math.max(want, mix(GLOW.sky, GLOW[p.world] + (p.world === 'contact' ? 0.1 * (p.body.near ?? 0) ** 2 : 0), smooth(0, 0.6, near(p.to))));
    glow += (want - glow) * (1 - Math.exp(-dt * 6));
    night?.update({ time, dt: reduced ? 0 : dt, w, h, px: rw / w, view, pointer: look, scroll: y / h, exposure: show.e, gain: cut * (trip ? trip.night : 1), glow, snap: show.kind === 'wait' || !!trip });

    horizon.update({ w, h, y, spare, time, look, still: reduced, reveal: trip ? 0 : show.e * (1 - show.q) });
    const away = Math.max(reduced ? 0 : smooth(0.06, 0.62, y / Math.max(1, h)), trip?.to ? smooth(0, 0.2, trip.s) : 0), word = fits() && dust.info.ready && show.kind !== 'wait';
    if (dust) {
      dust.points.visible = word && away < 1 && show.g > 0 && y < headTop + h;
      if (dust.points.visible) { dust.move(headX, headTop - y); dust.update({ time, dt, w, h, px: rw / w, pointer: hand, gather: show.g, away, gain: smooth(0, 0.2, show.g) * (reduced ? show.e : 1) }); }
      home.dust(word);
    }

    const info = renderer.info.render; renderer.info.reset(); count.worlds = [];
    renderer.setRenderTarget(post.main); renderer.autoClear = false; renderer.clear();
    // 中間每一道都不用收斂多重取樣，最後一道才收：手機的 GPU 省下來回搬整張圖
    const last = dust?.points.visible;
    const pass = (what, hold) => { const n = post.main.samples; if (hold) post.main.samples = 0; renderer.render(what, lens); post.main.samples = n; };
    pass(back, seen.length > 0 || last || !!trip);
    const others = trip ? seen.filter((p) => p.world !== trip.world && trip.s < 0.62) : seen, lead = trip && places.find((p) => p.world === trip.world);
    others.forEach((p, i) => {
      const b = stance(p, dt, time); let { x, y } = b;
      if (lead) {                                                            // 我們飛向主角，旁邊的世界往外退，離得越遠退得越快
        const out = Math.exp(3.4 * trip.s); x = lead.body.x + (x - lead.body.x) * out + trip.shift[0]; y = lead.body.y + (y - lead.body.y) * out + trip.shift[1];
        const r = p.size * 0.8; if (x < -r || x > w + r || y < -r || y > h + r) return;
      }
      pose(b, x, y); const what = ready(p, b, { dt, time, px });
      count.worlds.push(p.world); if (count.worlds.length > 1) renderer.clearDepth();
      const skin = what === ringSkin?.band && what.material; if (skin) what.material = ringSkin;
      if (b.plate) b.plate.material.colorWrite = true;
      pass(what, i < others.length - 1 || last || !!trip);
      if (skin) what.material = skin; if (b.plate) b.plate.material.colorWrite = false;
      if (p.world === 'projects') flush();
      if (systems[p.world]) systems[p.world].group.visible = false; if (what === far) far.visible = false;
    });
    if (trip) { renderer.clearDepth(); const n = post.main.samples; if (last) post.main.samples = 0; trip.main(); post.main.samples = n; count.worlds.push(trip.world); }
    if (last) pass(front, false);
    renderer.autoClear = true;
    if (trip) return;
    u.warp.value = 0; u.center.value.set(0.5, 0.5); u.iris.value = 9; u.veil.value = 0; u.flash.value = 0; u.shock.value.set(0, 0); u.time.value = time; u.glow.value = glow;
    post.render(post.main, output);
    Object.assign(count, { calls: info.calls, points: info.points, triangles: info.triangles });
  }

  // ---- 載入。lit：第一批星星畫得出來了，可以把黑幕拿掉；之後一邊畫一邊載入
  let loading = null, begun = false, ready1; const firstLight = new Promise((r) => { ready1 = r; });
  const compile = (list) => (renderer.extensions.has('KHR_parallel_shader_compile') ? Promise.race([Promise.all(list), new Promise((r) => setTimeout(r, 12000))]) : null);
  const load = (progress = () => {}, lit = () => {}, sections = []) => (loading ??= (async () => {
    const all = sections.length + 4; let n = 0; const step = () => { show.p = Math.min(0.98, ++n / all); progress(show.p); };
    try { night = await createNight(renderer, { tier: level, still: reduced, pause: nextFrame }); } catch (e) { console.warn('星空沒有載入', e); }
    if (dead) { night?.dispose(); return; }
    if (night) back.add(night.group);
    await compile([compileFull(renderer, post.materials)]); step(); begun = true; ready1(); lit();
    if (DUST[level]) { await nextFrame(); dust = createStardust({ count: DUST[level], still: reduced }); front.add(dust.points); }
    for (const s of sections) { await nextFrame(); if (dead) return; if (s !== 'unknown' && !systems[s]) makeSystem(s); step(); }
    const ring = systems.amphoreus && find(systems.amphoreus.group, (o) => o.material?.uniforms?.outer);
    if (ring) { ringSkin = darkRing(ring); ringSkin.band = ring; }
    const twin = ring && new THREE.Mesh(ring.geometry, ringSkin), made = sections.map((s) => systems[s]?.group).filter(Boolean);
    await compile([...made, planet, twin, front].filter(Boolean).map((o) => renderer.compileAsync(o, lens))); step();
    // 每個世界先畫一次很小的：貼圖和頂點現在就送上去，捲到的時候不會卡
    const small = target(16, 16, { samples: tier.msaa, depthBuffer: true });
    for (const o of [...made, planet]) { await nextFrame(); if (dead) return; const was = o.visible; o.visible = true; lens.position.set(0, 0, DIST); lens.lookAt(0, 0, 0); renderer.setRenderTarget(small); renderer.render(o, lens); renderer.setRenderTarget(null); o.visible = was; }
    small.dispose(); step();
    loaded = true; if (fits()) await write(); wordy = !dust?.info.ready;
    await night?.ready.catch((e) => console.warn('銀河沒有畫好', e)); step();
    show.p = 1; progress(1); if (!dead) systems.about?.wake();
  })());

  return {
    load, draw, count, far, plateOf, darkStep, planet, rocks, live, breathe, ahead, spin: (world, k) => 1 + ((RATE[world] ?? 1) - 1) * k, still() { if (ringSkin) ringSkin.band.rotation.z = 0; }, lit: firstLight, get begun() { return begun; },
    // 這個地方在首頁上有沒有自己的框；以及它現在在首頁上的樣子
    has(world) { if (stale) layout(); return !!VIEW[world] && places.some((p) => p.world === world); },
    stance(world, dt, time) { if (stale) layout(); if (top() !== seenY) measure(); const p = places.find((q) => q.world === world); return p ? stance(p, dt, time) : null; },
    get glow() { return glow; }, get skin() { return ringSkin; },
    get loaded() { return loaded; }, get night() { return night; }, get dust() { return dust; }, get show() { return show; }, get places() { return places; },
    resize(...size) { [w, h, rw, rh, spare] = size; lens.aspect = w / h; lens.updateProjectionMatrix(); stale = wordy = true; },
    // 開場：'first' 是這次來訪的第一次，其他只是淡入。名字聚好時完成
    open(kind) { show.start(kind); return new Promise((r) => { show.done = r; }); },
    dispose() { dead = true; off.abort(); grown.disconnect(); horizon.dispose(); heard.forEach((f) => f()); home.dust(false); night?.dispose(); dust?.dispose(); show.done?.(); },
  };
}
