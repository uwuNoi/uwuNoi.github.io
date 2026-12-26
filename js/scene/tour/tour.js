import * as THREE from '../../../vendor/three/three.min.js';
import { skinOf } from '../cast/skin.js';
import { smooth } from '../glsl.js';
import { createGlows, createMotes } from './fx.js';
import { loads, make } from './make.js';
import { MAPS, ORDER } from './maps.js';
import { airOf, createAir, createDome } from './sky.js';
import { createShade, stoneMaterial } from './stone.js';

const { PI, sin, cos, tan, min, max, abs, hypot, atan2 } = Math, mix = (a, b, t) => a + (b - a) * t, V = (p = [0, 0, 0]) => new THREE.Vector3(...p);
const BODY = { aglaea: [1.36, 1.66], tribbie: [0.93, 1.2], phainon: [1.555, 1.86], castorice: [1.32, 1.62], mydei: [1.555, 1.86], hyacine: [1.36, 1.66], anaxa: [1.555, 1.86], cipher: [1.36, 1.72], hysilens: [1.36, 1.66], cerydra: [1.25, 1.62], danheng: [1.555, 1.86], evernight: [1.36, 1.66], cyrene: [1.36, 1.66] };
const FAR = 54, CLOSE = 30, GATE = 7, PACE = 0.77;

function plan() {
  const stages = [], keys = [], meets = []; let t = 0, z = 0, up = 0;
  for (const name of ORDER) {
    const d = MAPS[name], s = { name, def: d, t, z, y: up, end: z - d.len, until: t + d.time * PACE, air: airOf(d.air) }, i = stages.push(s) - 1;
    if (d.path?.[0]?.[0] !== 0) keys.push({ t, p: [0, 2.5 + up, z], yaw: 0, pitch: 0, fov: FAR });
    const own = (d.path ?? []).map(([at, x, y, q, lx, ly, lz, fov = FAR]) => ({ t: t + at * PACE, p: [x, y + up, z + q], look: [lx, ly + up, z + lz], fov }));
    for (const h of d.heirs ?? []) {
      const [chin, tall] = BODY[h.who], turn = h.face ?? 0, meet = { ...h, stage: i, t0: t + h.t[0] * PACE, t1: t + h.t[1] * PACE, place: name, at: [h.at[0], h.at[1] + up, z + h.at[2]] }; meets.push(meet);
      const { a, v, e = [0.1, 0.02], y = [0.56, 0] } = h.shot; for (let j = 0; j <= 8; j++) { const k = j / 8, q = 0.55 * k * k * (3 - 2 * k) + 0.45 * k * (2 - k); own.push({ t: mix(meet.t0, meet.t1, k), who: meet, a: turn + mix(a[0], a[1], k), v: mix(v[0], v[1], q), e: mix(e[0], e[1], q), aim: mix(tall * y[0], chin - 0.05 + y[1], q), fov: CLOSE }); }
    }
    keys.push(...own.sort((a, b) => a.t - b.t)); t += d.time * PACE; z -= d.len; up += d.rise ?? 0;
  }
  keys.push({ t, p: [0, 2.5 + up, z], yaw: 0, pitch: 0, fov: FAR }); return { stages, keys, meets, end: t, last: z };
}
function rail(keys, tallScreen) {
  const wideFov = (f) => (tallScreen ? (f === CLOSE ? 40 : 66) : f), rows = keys.map((k) => {
    const fov = wideFov(k.fov); let p = k.p, look = k.look;
    if (k.who) { const d = (k.v * (tallScreen ? 1.16 : 1)) / 2 / tan((fov * PI) / 360), o = k.who.at; look = [o[0], o[1] + k.aim, o[2]]; p = [o[0] + sin(k.a) * d * cos(k.e), look[1] + sin(k.e) * d, o[2] + cos(k.a) * d * cos(k.e)]; }
    let { yaw, pitch } = k; if (look) { const e = [look[0] - p[0], look[1] - p[1], look[2] - p[2]]; yaw = atan2(-e[0], -e[2]); pitch = atan2(e[1], hypot(e[0], e[2])); } return [k.t, ...p, yaw, pitch, fov];
  });
  for (let i = 1; i < rows.length; i++) { while (rows[i][4] - rows[i - 1][4] > PI) rows[i][4] -= 2 * PI; while (rows[i][4] - rows[i - 1][4] < -PI) rows[i][4] += 2 * PI; }
  const n = rows.length, slope = rows.map((r, i) => r.map((_, c) => { if (!c) return 0; if (!i || i === n - 1) return 0; const h0 = r[0] - rows[i - 1][0], h1 = rows[i + 1][0] - r[0], a = (r[c] - rows[i - 1][c]) / h0, b = (rows[i + 1][c] - r[c]) / h1; return a * b <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b); }));
  for (const [i, j] of [[0, 1], [n - 1, n - 2]]) for (let c = 1; c < 7; c++) slope[i][c] = (rows[j][c] - rows[i][c]) / (rows[j][0] - rows[i][0]);
  return (t) => { let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], h = b[0] - a[0], x = min(1, max(0, (t - a[0]) / h)), x2 = x * x, x3 = x2 * x; return a.map((_, c) => (2 * x3 - 3 * x2 + 1) * a[c] + (x3 - 2 * x2 + x) * h * slope[i][c] + (3 * x2 - 2 * x3) * b[c] + (x3 - x2) * h * slope[i + 1][c]); };
}
function hire() {
  let worker = null, id = 0, alive = false; const jobs = new Map(), wait = [];
  const local = async (job) => { await new Promise((r) => setTimeout(r)); return make(job); };
  const fall = () => { if (!worker) return; worker.terminate(); worker = null; for (const [, j] of jobs) wait.push(j); jobs.clear(); flush(); };
  const flush = () => { for (const j of wait.splice(0)) { if (worker) { jobs.set(++id, j); worker.postMessage([id, j.job]); } else local(j.job).then(j.ok, j.no); } };
  try {
    if (typeof OffscreenCanvas === 'undefined') throw new Error('不支援');
    worker = new Worker(new URL('./make.worker.js', import.meta.url), { type: 'module' }); worker.onerror = fall;
    worker.onmessage = ({ data: [n, made, err] }) => { if (n === 'ready') { alive = true; return flush(); } const j = jobs.get(n); jobs.delete(n); if (made) j?.ok(made); else if (j) local(j.job).then(j.ok, () => j.no(new Error(err))); };
    setTimeout(() => { if (!alive) { fall(); flush(); } }, 8000);
  } catch { worker = null; }
  return { ask: (job) => new Promise((ok, no) => { wait.push({ job, ok, no }); if (alive || !worker) flush(); }), stop() { worker?.terminate(); worker = null; jobs.clear(); } };
}
const shapeOf = ({ attrs, index }) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g; };

export function createTour(renderer, tier, pause) {
  const { stages, keys, meets, end, last } = plan(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FAR, 1, 0.08, 460), air = createAir(), dome = createDome(air), motes = createMotes(Math.round(120 + 420 * tier.ring)), shade = createShade(renderer, tier.ring > 0.8 ? 2048 : 1024);
  const crew = hire(), job = tier.ring > 0.8 ? { size: 2048, quality: 1, detail: 1 } : tier.ring > 0.4 ? { size: 1536, quality: 0.66, detail: 0.62 } : { size: 256, quality: 0.3, detail: 0.2 }; scene.add(dome, motes);
  stages.forEach((s, i) => { s.group = new THREE.Group(); s.group.position.set(0, s.y, s.z); s.group.visible = false; s.heirs = meets.filter((m) => m.stage === i); scene.add(s.group); });
  let t = 0, rate = 1, dead = false, rush = 0, cur = 0, path = null, shape = '', trash = [];
  const frame = () => (pause ? pause() : Promise.resolve());
  const bake = (s) => { if (!s.mesh) return; s.depth ??= shade.target(); shade.bake(s.depth, [s.mesh, ...s.heirs.filter((h) => h.body).map((h) => h.body)].map((o) => { o.updateWorldMatrix(true, false); const c = new THREE.Object3D(); o.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.geometry = o.geometry; return c; }), s.air.sun, V([0, s.y + 6, (s.z + s.end) / 2]), s.mesh.material); };
  async function loadMap(s) {
    const made = await crew.ask({ map: s.name, detail: job.detail }); if (dead || s.gone) return; await frame();
    const m = stoneMaterial(air, s.air, s.def.look), put = (p) => { const o = new THREE.Mesh(shapeOf(p), m); o.frustumCulled = false; s.group.add(o); return o; }; made.lamps.slice(0, 6).forEach(([x, y, z, r, c], i) => { m.uniforms.lamp.value[i].set(x, y + s.y, z + s.z, r); m.uniforms.tint.value[i].set(...c); });
    s.mesh = put(made); if (made.back) s.back = put(made.back); s.glow = createGlows(made.fx.sort((p, q) => p.z - q.z), air, { next: stages[stages.indexOf(s) + 1]?.air ?? s.air }); s.group.add(s.glow); bake(s);
  }
  async function loadHeir(h) {
    const s = stages[h.stage], made = await crew.ask({ who: h.who, size: job.size, quality: job.quality }); if (dead || s.gone) return; await frame();
    const map = new THREE.DataTexture(made.pixels, made.size, made.size); map.flipY = true; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 8; map.colorSpace = THREE.NoColorSpace; map.needsUpdate = true; renderer.initTexture(map); await frame(); if (dead || s.gone) return map.dispose();
    const g = shapeOf(made), skin = skinOf(map, made), group = new THREE.Group(), turn = h.face ?? 0; for (const [m, order] of [[skin.body, 1], [skin.outline, 1], [skin.veil, 3]]) { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; group.add(o); }
    group.position.set(h.at[0], h.at[1] - s.y, h.at[2] - s.z); group.rotation.y = turn; s.group.add(group); const u = skin.uniforms; u.neck.value.set(0, made.chin[1] - 0.01, made.chin[2] - 0.05, made.h); u.center.value.set(h.at[0], h.at[1] + made.chin[1] + made.h * 0.49, h.at[2]);
    u.sun.value.set(0.45, 0.7, 0.75).normalize().applyAxisAngle(V([0, 1, 0]), turn + (h.lit ?? 0)); u.dusk.value.set(...s.air.doll); u.sky.value.set(...s.air.rim); h.body = group.children[0]; h.group = group; h.skin = skin; h.map = map; group.updateMatrixWorld(true); bake(s);
  }
  const load = (i) => { const s = stages[i]; if (!s || s.asked) return s?.asked; s.gone = false; const safe = (p) => p.catch((e) => console.warn(`翁法羅斯：${s.name} 沒有準備好`, e)); return (s.asked = Promise.all([safe(loadMap(s)).then(() => { s.ok = true; }), ...s.heirs.map((h) => safe(loadHeir(h)).then(() => { h.ok = true; }))])); };
  const drop = (s) => { if (!s.asked) return; s.gone = true; s.asked = null; s.ok = false; s.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); s.group.clear(); s.mesh = s.back = s.glow = null; s.depth?.depthTexture.dispose(); s.depth?.dispose(); s.depth = null; for (const h of s.heirs) { h.map?.dispose(); h.map = h.body = h.skin = h.group = null; h.ok = false; } };
  const limit = () => { let l = Infinity; for (let i = cur; i < stages.length; i++) { const s = stages[i]; if (!s.ok) l = min(l, s.t - 0.5); for (const h of s.heirs) if (!h.ok) l = min(l, h.t0 - 1.4); if (l < Infinity || i > cur + 2) break; } return l; };
  const eye = V(), seen = V(), turnOf = { yaw: 0, nod: 0 }, spin = (a) => atan2(sin(a), cos(a));
  function pose(w, h) { const key = w < h ? 'tall' : 'wide'; if (key !== shape) { shape = key; path = rail(keys, key === 'tall'); } return path(t); }
  return {
    scene, camera, end, meets, stages, get t() { return t; }, set t(v) { t = v; }, get done() { return t >= end; },
    get now() { const s = stages[cur], m = meets.find((q) => t > q.t0 - 0.35 && t < q.t1 + 0.1); return { place: s?.name, who: m?.who ?? '', side: m?.side ?? 1 }; },
    ready: (i = 0) => load(i).then(() => { load(i + 1); }), load, hurry() { rush = 1.1; },
    reset() { t = 0; rate = 1; rush = 0; cur = 0; stages.forEach((s, i) => { if (i > 1) drop(s); }); load(0); },
    clear() { stages.forEach(drop); },
    update({ dt, w, h, px, clock, still }) {
      rush = max(0, rush - dt); const hold = min(1, max(0, (limit() - t) / 0.8)); rate += ((rush > 0 ? 3 : 1) - rate) * (1 - Math.exp(-dt * 4)); if (!still) t = min(end, t + min(dt, 0.05) * rate * hold);
      const [, x, y, z, yaw, pitch, fov] = pose(w, h), ahead = path(min(end, t + 0.12)), wide = w >= h; while (cur < stages.length - 1 && z < stages[cur].end) cur++; while (cur > 0 && z >= stages[cur].z) cur--;
      const s = stages[cur], n = stages[cur + 1], left = z - s.end, near = !!n && left < GATE, turn = near ? 1 - smooth(0, GATE - 0.6, left) : 0; air.blend(s.air, (n ?? s).air, turn); air.uniforms.time.value = clock; air.uniforms.ground.value = s.y; load(cur); load(cur + 1); if (t > s.t + (s.until - s.t) * 0.4) load(cur + 2);
      stages.forEach((q, i) => { q.group.visible = i === cur || (i === cur + 1 && near) || (i === cur - 1 && z > s.z - 3); if (q.back) q.back.visible = i === cur && !near; if (q.glow) q.glow.material.uniforms.door.value = i === cur ? smooth(0.9, GATE - 0.5, left) : 0; if (i < cur - 1) drop(q); });
      const sway = 1 - 0.75 * smooth(50, 32, fov), bob = [sin(clock * 0.7) * 0.05 * sway, sin(clock * 0.9 + 1) * 0.04 * sway]; camera.position.set(x + bob[0], y + bob[1], z); camera.rotation.set(pitch, yaw, max(-0.16, min(0.16, (ahead[4] - yaw) * 0.55)), 'YXZ'); camera.fov = fov; camera.aspect = w / h;
      const m = meets.find((q) => t > q.t0 - 1.2 && t < q.t1 + 0.7), k = m ? smooth(m.t0 - 1.1, m.t0 + 0.1, t) * (1 - smooth(m.t1, m.t1 + 0.7, t)) : 0, side = m?.side ?? 1, off = k > 0.001 ? (wide ? [w * 0.14 * side * k, 0] : [0, h * 0.07 * k]) : null; if (off) camera.setViewOffset(w, h, off[0], off[1], w, h); else { camera.clearViewOffset(); camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
      for (const i of [cur - 1, cur, cur + 1]) for (const q of stages[i]?.heirs ?? []) { if (!q.skin) continue; q.group.visible = t > q.t0 - 4 && t < q.t1 + 1.2; if (!q.group.visible) continue; const u = q.skin.uniforms; eye.copy(camera.position); seen.set(...q.at); const face = q.face ?? 0, d = eye.distanceTo(seen), want = spin(atan2(eye.x - seen.x, eye.z - seen.z) - face), lift = atan2(eye.y - (seen.y + u.neck.value.y + 0.1), hypot(eye.x - seen.x, eye.z - seen.z)), on = smooth(9, 3.4, d) * smooth(q.t0 - 0.9, q.t0 + 0.7, t) * (abs(want) < 1.7 ? 1 : 0); q.yaw = mix(q.yaw ?? 0, max(-0.5, min(0.5, want)) * on, 1 - Math.exp(-dt * 5)); q.nod = mix(q.nod ?? 0, max(-0.2, min(0.24, -lift)) * on * 0.7, 1 - Math.exp(-dt * 5)); u.turn.value.set(q.yaw, q.nod); u.time.value = clock; const c = (clock + q.stage * 1.7) % 3.7; u.blink.value = c > 3.5 && c < 3.62 ? 1 : 0; const f = 1 - Math.exp(-((d * air.now.fog) ** 1.35)); u.far.value.set(...air.now.low, f); }
      const mu = motes.material.uniforms; mu.time.value = clock; mu.px.value = px / tan((fov * PI) / 360); mu.eye.value.copy(camera.position); mu.color.value.set(...air.now.mote); mu.rise.value = air.now.rise; mu.size.value = air.now.size; mu.amount.value = air.now.motes;
      return { glow: 0.035 * air.now.glow, close: k };
    },
    dispose() { dead = true; crew.stop(); stages.forEach(drop); shade.dispose(); scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
}
