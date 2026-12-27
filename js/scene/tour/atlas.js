import * as THREE from '../../../vendor/three/three.min.js';
import { skinOf } from '../cast/skin.js';
import { lookOf } from '../clay/flesh.js';
import { createIca } from '../film/beasts.js';
import { createCinema } from '../film/cinema.js';
import { track } from '../film/time.js';
import { drawFull, fullscreen, smooth, target } from '../glsl.js';
import { createChart } from './chart.js';
import { createGlows, createMotes } from './fx.js';
import { hire, shapeOf } from './crew.js';
import { hourOf, spotOf } from './names.js';
import { airOf, createAir, createDome } from './sky.js';
import { createShade, stoneMaterial } from './stone.js';
import { paper } from './paper.js';
import { ORDER, WORLD as MAPS } from './world.js';

const { PI, sin, cos, tan, min, max, exp, hypot, atan2, abs } = Math, mix = (a, b, t) => a + (b - a) * t, V = (p = [0, 0, 0]) => new THREE.Vector3(...p), WALK = 24, KEEP = 3;
const BODY = { aglaea: [1.36, 1.66], tribbie: [0.93, 1.2], phainon: [1.555, 1.86], castorice: [1.32, 1.62], mydei: [1.555, 1.86], hyacine: [1.36, 1.66], anaxa: [1.555, 1.86], cipher: [1.36, 1.72], hysilens: [1.36, 1.66], cerydra: [1.25, 1.62], danheng: [1.555, 1.86], evernight: [1.36, 1.66], cyrene: [1.36, 1.66] }, PET = { cloudedge: [-0.86, 1.78, -39.05, 0.3] }, HALT = { bloodbathed: 1, abyss: 1, murmuring: 1, lightless: 1, fallen: 1, warbling: 1, radiant: 1 }, halts = new Map(), LEAD = 8.6;
const paths = new Map(), spin = (a) => atan2(sin(a), cos(a));
const wayOf = (name, tall) => {
  const key = name + tall; if (paths.has(key)) return paths.get(key); const d = MAPS[name], raw = (d.path ?? []).map(([, x, y, z, lx, ly, lz, fov = 56]) => [x, y, z, lx, ly, lz, fov]); if (d.path?.[0]?.[0] !== 0) raw.unshift([0, 2.6, -1.2, 0, raw[0]?.[4] ?? 3, -46, 58]);
  let far = 0; const rows = raw.map((r, i) => { if (i) far += hypot(r[0] - raw[i - 1][0], r[1] - raw[i - 1][1], r[2] - raw[i - 1][2]); return [far, ...r.slice(0, 6), tall ? min(84, r[6] * 1.22) : r[6], 0]; }).map((r) => [(r[0] / far) * WALK, ...r.slice(1)]); const at = HALT[name] ?? 1.5, i = min(rows.length - 2, Math.floor(at)); halts.set(name, mix(rows[i][0], rows[i + 1][0], at - i) / WALK); paths.set(key, track(rows, WALK)); return paths.get(key);
};
const GATE = `varying vec2 vUv; uniform sampler2D was, tex; uniform float k, ratio; uniform vec3 hue;
  void main(){ vec2 p = (vUv-.5)*vec2(ratio,1.); float s = .02+k*k*(3.-2.*k)*(1.5+ratio*1.7), y = p.y+.06; vec2 q = vec2(p.x, y)/s; float d = (q.y > 0. ? length(q)-.3 : max(abs(q.x)-.3, -q.y-.52))*s, in1 = smoothstep(.004,-.004,d); vec2 pull = .5+(vUv-.5)*(1.-.07*k), push = .5+(vUv-.5)*(1.-.12*(1.-k)*(1.-k));
    vec3 a = texture2D(was,pull).rgb*(1.-.55*k), b = texture2D(tex,push).rgb, c = mix(a,b,in1); float e = abs(d), on = smoothstep(0.,.08,k)*(1.-smoothstep(.72,1.,k)); c += hue*on*(exp(-e*240.)*4.+exp(-e*34.)*.55*(1.-in1*.6)); gl_FragColor = vec4(c,1.); }`;

export function createAtlas(renderer, tier, post, { start = null, still = false, held, onPlace } = {}) {
  const fine = tier.ring >= 1 ? 1 : tier.ring > 0.3 ? 0.6 : 0.3, job = { size: fine === 1 ? 2048 : 1024, quality: fine === 1 ? 1 : fine > 0.4 ? 0.62 : 0.4, detail: fine === 1 ? 1 : fine > 0.4 ? 0.7 : 0.4 };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.08, 460), air = createAir(), dome = createDome(air), motes = createMotes(Math.round(160 + 420 * tier.ring)), shade = createShade(renderer, fine > 0.4 ? 2048 : 1024), crew = hire(1), cinema = createCinema(renderer, { samples: tier.msaa, fine: tier.ring }); scene.add(dome, motes);
  const was = target(4, 4), mixed = target(4, 4), gate = fullscreen(GATE, { was: { value: was.texture }, tex: { value: null }, k: { value: 0 }, ratio: { value: 1 }, hue: { value: new THREE.Vector3(1.5, 1, 0.45) } }), copy = fullscreen('varying vec2 vUv; uniform sampler2D tex; void main(){ gl_FragColor = texture2D(tex,vUv); }', { tex: { value: null } }), chart = createChart(renderer, tier), nap = async () => { do await new Promise((r) => requestAnimationFrame(r)); while (held?.() && !dead); };
  const stages = new Map(); let cur = null, want = start, age = 0, walk = 0, gait = 0, fade = 1, last = null, dead = false, over = !start, leave = false, share = 0, meet = -1, close = 0, pose = null, lead = 1, rest = 0, told = false, lean = 0; const eye = V(), seen = V();

  async function build(name, detail, folk) {
    const def = MAPS[name], s = { name, def, air: airOf(def.air), group: new THREE.Group(), heirs: [], used: performance.now(), rough: !folk }, [made] = await Promise.all([crew.ask({ map: name, detail, bare: true }), paper(fine === 1 ? 512 : 256)]); if (folk) share = max(share, 0.5); await nap(); if (dead) return null;
    const m = stoneMaterial(air, s.air, def.look), put = (p) => { const o = new THREE.Mesh(shapeOf(p), m); o.frustumCulled = false; s.group.add(o); return o; }; made.lamps.slice(0, 6).forEach(([x, y, z, r, c], i) => { m.uniforms.lamp.value[i].set(x, y, z, r); m.uniforms.tint.value[i].set(...c); });
    s.mesh = put(made); if (made.back) put(made.back); s.glow = createGlows(made.fx.sort((p, q) => p.z - q.z), air, { next: airOf(MAPS[ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]].air) }); s.group.add(s.glow); s.group.visible = false; scene.add(s.group);
    for (const h of folk ? def.heirs ?? [] : []) { const got = await crew.ask({ who: h.who, size: job.size, quality: job.quality }); await nap(); if (dead) { free(s); return null; } stand(s, h, got); }
    if (folk && PET[name]) { const [x, y, z, yaw] = PET[name], { joints, up, ...got } = await crew.ask({ clay: ['ica', 'ica'], detail: job.detail }); await nap(); if (dead) { free(s); return null; } s.pet = createIca({ r: 0.62, at: () => [x, y, z], act: (t) => ({ yaw, joy: max(0, sin(t * 0.7) * 3 - 2.2) * 0.8 }), end: 1e9, t: -1 }, air, { ...lookOf(), sun: air.uniforms.sun, glim: { value: new THREE.Vector4(0, -99, 0, 1) }, glimC: { value: V() }, dusk: { value: V(s.air.doll) }, shade3: { value: V(s.air.shadow) } }, { geometry: shapeOf(got), joints, parents: up }); s.group.add(s.pet); }
    share = max(share, 0.8); await nap(); if (dead) { free(s); return null; } bake(s); await warm(s); share = 1; if (dead) { free(s); return null; } return s;
  }
  function stand(s, h, made) {
    const map = new THREE.DataTexture(made.pixels, made.size, made.size); map.flipY = true; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 8; map.colorSpace = THREE.NoColorSpace; map.needsUpdate = true; renderer.initTexture(map);
    const g = shapeOf(made), skin = skinOf(map, made), group = new THREE.Group(), turn = h.face ?? 0; for (const [m, order] of [[skin.body, 1], [skin.outline, 1], [skin.veil, 3]]) { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; group.add(o); }
    group.position.set(...h.at); group.rotation.y = turn; s.group.add(group); const u = skin.uniforms; u.neck.value.set(0, made.chin[1] - 0.01, made.chin[2] - 0.05, made.h); u.center.value.set(h.at[0], h.at[1] + made.chin[1] + made.h * 0.49, h.at[2]); u.sun.value.set(0.45, 0.7, 0.75).normalize().applyAxisAngle(V([0, 1, 0]), turn + (h.lit ?? 0)); u.dusk.value.set(...s.air.doll); u.sky.value.set(...s.air.rim); s.heirs.push({ ...h, group, body: group.children[0], skin, map, yaw: 0, nod: 0 });
  }
  const bake = (s) => { s.depth = shade.target(); s.group.updateMatrixWorld(true); shade.bake(s.depth, [s.mesh, ...s.heirs.map((h) => h.body)].map((o) => { const c = new THREE.Object3D(); o.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.geometry = o.geometry; return c; }), s.air.sun, V([0, 6, -s.def.len / 2]), s.mesh.material); };
  async function warm(s) { if (!renderer.extensions.has('KHR_parallel_shader_compile')) return; await Promise.race([renderer.compileAsync(s.group, camera, scene), new Promise((r) => setTimeout(r, 5000))]); }
  const free = (s) => { scene.remove(s.group); s.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); s.depth?.depthTexture.dispose(); s.depth?.dispose(); s.heirs.forEach((h) => h.map.dispose()); s.pet?.free(); };
  const load = (name) => { if (!stages.has(name)) { const e = { p: build(name, job.detail, true).then((s) => { e.s = s; return s; }) }; stages.set(name, e); e.p.catch((x) => { console.warn(`翁法羅斯：${name} 沒有準備好`, x); stages.delete(name); }); } return stages.get(name).p; };
  const trim = () => { const all = [...stages].filter(([n, e]) => e.s && n !== cur?.name && n !== want).sort((a, b) => a[1].s.used - b[1].s.used); while (all.length > KEEP - 1) { const [n, e] = all.shift(); free(e.s); stages.delete(n); } };

  function facing(s, h, tall, yaw, pitch) { const [chin, high] = BODY[h.who], { a, v, e = [0.1, 0.02], y = [0.56, 0] } = h.shot, fov = tall ? 38 : 30, k = 0.72, size = mix(v[0], v[1], k) * (tall ? 1.2 : 1.12), d = size / 2 / tan((fov * PI) / 360), t = (h.face ?? 0) + mix(a[0], a[1], k) + yaw, n = max(-0.12, min(0.5, mix(e[0], e[1], k) + pitch)), aim = h.at[1] + mix(high * y[0], chin - 0.05 + y[1], k); return { p: [h.at[0] + sin(t) * d * cos(n), aim + sin(n) * d, h.at[2] + cos(t) * d * cos(n)], yaw: t, up: -n, fov }; }
  function place(s, u, { w, h, yaw = 0, pitch = 0, clock = 0, sway = 1, near = 0, side = 0, open = 1 }) {
    const [, x, y, z, a, b, c, fov] = wayOf(s.name, w < h)(u * WALK), dir = [a - x, b - y, c - z]; let eyeAt = [x + sin(clock * 0.5) * 0.05 * sway, y + sin(clock * 0.62 + 1) * 0.04 * sway, z], face = atan2(-dir[0], -dir[2]) + yaw * (1 - near), up = atan2(dir[1], hypot(dir[0], dir[2])) + pitch * (1 - near) + 0.05 * (1 - open), lens = fov;
    if (near > 0 && pose) { const q = near * near * (3 - 2 * near), g = facing(s, pose, w < h, yaw, pitch); eyeAt = eyeAt.map((v, i) => mix(v, g.p[i], q)); face += spin(g.yaw - face) * q; up = mix(up, g.up, q); lens = mix(fov, g.fov, q); }
    camera.position.set(...eyeAt); camera.rotation.set(max(-1.2, min(1.35, up)), face, 0, 'YXZ'); camera.fov = min(96, lens * (1 + 0.1 * (1 - open))); camera.aspect = w / h; const aside = max(near * near * (3 - 2 * near), side * side * (3 - 2 * side)); if (aside > 0.001) camera.setViewOffset(w, h, w < h ? 0 : -w * 0.13 * aside, w < h ? h * 0.13 * aside : h * 0.03 * aside, w, h); else { camera.clearViewOffset(); camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
    air.blend(s.air, s.air, 0); air.uniforms.time.value = clock; air.uniforms.ground.value = 0; for (const [, e] of stages) if (e.s) e.s.group.visible = false; s.group.visible = true; s.glow.material.uniforms.door.value = 1;
  }
  function folk(s, dt, clock) { let near = 0; for (const h of s.heirs) { const u = h.skin.uniforms; eye.copy(camera.position); seen.set(...h.at); const d = eye.distanceTo(seen), a = spin(atan2(eye.x - seen.x, eye.z - seen.z) - (h.face ?? 0)), lift = atan2(eye.y - (seen.y + u.neck.value.y + 0.1), hypot(eye.x - seen.x, eye.z - seen.z)), on = (1 - smooth(4, 11, d)) * (abs(a) < 1.8 ? 1 : 0); h.yaw = mix(h.yaw, max(-0.6, min(0.6, a)) * on, 1 - exp(-dt * 3.5)); h.nod = mix(h.nod, max(-0.2, min(0.24, -lift)) * on * 0.7, 1 - exp(-dt * 3.5)); u.turn.value.set(h.yaw, h.nod); u.time.value = clock; const c = clock % 3.9; u.blink.value = c > 3.7 && c < 3.82 ? 1 : 0; u.far.value.set(...air.now.low, 1 - exp(-((d * air.now.fog) ** 1.35))); h.group.visible = d > 0.75; if (d < 9) near = d; } return near; }
  function dust(px, clock) { const m = motes.material.uniforms; m.time.value = clock; m.px.value = px / tan((camera.fov * PI) / 360); m.eye.value.copy(camera.position); m.color.value.set(...air.now.mote); m.rise.value = air.now.rise; m.size.value = air.now.size; m.amount.value = air.now.motes; }
  function shoot(near, dt) { const { width: w, height: h } = post.main; cinema.resize(w, h); renderer.setRenderTarget(cinema.main); renderer.clear(); renderer.render(scene, camera); return cinema.render(camera, { focus: near || 16, open: near ? 0.012 : 0.004, dt, dim: 1, sun: cur.def.core, shine: cur.def.shine ?? 1 }); }
  function grade(u, now, clock) { u.film.value = 0.4; u.bars.value = 0; u.glow.value = 0.035 * now.glow; u.mono.value = u.warp.value = u.veil.value = 0; u.center.value.set(0.5, 0.5); u.shock.value.set(0, 0); u.iris.value = 9; u.time.value = clock; }

  const veil = () => { if (!last || still) return; const { width: w, height: h } = last; was.setSize(w, h); mixed.setSize(w, h); copy.uniforms.tex.value = last.texture; drawFull(renderer, copy, was); fade = 0; }, tell = () => onPlace?.({ place: over ? null : cur?.name ?? null, want, meet, hour: chart.hour, told });
  const dive = (t) => { const s = smooth(0.08, 1, t); return 1 - (1 - s) ** 1.5; }, settle = () => { if (lead < 1) { lead = 1; rest = 0; } };
  function enter(s) { meet = -1; close = 0; pose = null; veil(); over = leave = false; cur = s; s.used = performance.now(); age = walk = gait = rest = lean = 0; wayOf(s.name, false); lead = still ? 1 : 0; told = still; if (still) { walk = halts.get(s.name); lean = 1; } cinema.cut(); trim(); if (hourOf(s.name) >= 0) chart.turn(hourOf(s.name), true); tell(); }
  const me = {
    get place() { return over ? null : cur?.name ?? want; }, get pace() { return over ? 0 : gait; }, get want() { return want; }, get waiting() { return !!want && (over || want !== cur?.name); }, get settled() { return fade >= 1 && !(over && want); }, get over() { return over; }, names: ORDER,
    ready: chart.warmUp().then(() => (start ? load(start).then((s) => { if (s && !cur) { last = null; enter(s); } }) : (share = 1))),
    get share() { return share; },
    select(name) {
      if (!ORDER.includes(name) || name === want) return; want = name; if (over) { if (hourOf(name) >= 0) chart.turn(hourOf(name)); chart.warm(spotOf(name)); chart.dive(spotOf(name)); } tell(); if (cur?.name === name && !over) return;
      load(name).then((s) => { if (s && want === name && !dead && !over) enter(s); }, () => { if (want !== name) return; want = over ? null : cur?.name ?? null; chart.dive(null); tell(); });
    },
    hint(name) { if (over && !want) chart.warm(name && spotOf(name)); if (!name || !over || want || fine < 1 || stages.has(name)) return; const all = [...stages].filter(([, e]) => e.s).sort((a, b) => a[1].s.used - b[1].s.used); if (stages.size - all.length > 0) return; while (stages.size >= KEEP && all.length) { const [n, e] = all.shift(); if (e.s === cur) cur = null; free(e.s); stages.delete(n); } load(name).catch(() => {}); },
    turn(on) { if (over) { if (want) return; chart.turn(on); tell(); return; } },
    back() { if (over) { if (!want) return false; want = null; chart.dive(null); chart.warm(null); tell(); return true; } if (fade < 1 && !still) { leave = true; return true; } leave = false; veil(); chart.last = spotOf(cur.name); over = true; want = null; meet = -1; close = 0; pose = null; chart.surface(still ? 0 : 1); chart.warm(null); tell(); return true; },
    labels: (w, h) => (over ? chart.labels(w, h) : null),
    step(d, x, y, w, h) { if (over) { if (want || !w) return false; const [spot, far] = chart.under(x, y, w, h); if (far > 2.2) return false; const name = ORDER.find((n) => spotOf(n) === spot && (hourOf(n) < 0 || hourOf(n) === chart.hour)); me.select(name); return true; } const n = ORDER[ORDER.indexOf(want) + d]; if (n) me.select(n); return !!n; },
    meet(i) { if (over) return; const h = cur?.heirs[i]; meet = h && i !== meet ? i : -1; if (h && meet >= 0) { pose = h; settle(); } tell(); },
    tale(on) { if (over || told === on) return; told = on; tell(); },
    jump(u) { settle(); walk = u; gait = 0; age = 0; cinema.cut(); },
    stroll(d, x, y, w, h) { if (over) return want || fade < 1 ? true : chart.zoomBy(d, w ? chart.at(x, y, w, h) : null); if (want !== cur?.name || fade < 1) return true; if (meet >= 0) { if (d < 0) me.meet(meet); return true; } if (d < 0 ? walk <= 0.004 && gait <= 0 : walk >= 0.985) return false; settle(); gait += d * 0.62; if (told) me.tale(false); if (walk > 0.35) { const n = ORDER[ORDER.indexOf(cur.name) + 1]; if (n) load(n).catch(() => {}); } return true; },
    fresh() { cinema.cut(); age = 0; if (!over) { over = true; want = null; meet = -1; close = 0; } chart.surface(0); chart.born(still ? 12 : 0); tell(); }, rest() { want = over ? null : cur?.name ?? null; for (const [n, e] of [...stages]) if (e.s && e.s !== cur) { free(e.s); stages.delete(n); } },
    draw(output, { dt, w, h, px, clock, yaw, pitch, flash }) {
      if (leave && fade >= 1) { leave = false; if (!over) me.back(); } const p = post.uniforms, ready = over && want && stages.get(want)?.s; if (ready && (still || chart.deep >= 0.985)) enter(ready); let shot;
      if (over) { shot = chart.draw({ dt, w, h, clock, yaw, pitch, still }); chart.grade(p, clock); }
      else { age += dt; close = max(0, min(1, close + (still ? 9 : dt / 1.7) * (meet >= 0 ? 1 : -1))); cur.pet?.tick(clock); walk = max(0, min(1, walk + gait * (1 - exp(-dt * 5)))); gait *= exp(-dt * 5); if (lead < 1) { const was = lead; lead = min(1, lead + dt / LEAD); walk = dive(lead) * halts.get(cur.name); if (was < 0.62 && lead >= 0.62) me.tale(true); } else rest += dt; lean = max(0, min(1, lean + (still ? 9 : dt / 1.6) * (told && meet < 0 ? 1 : -1))); const u = min(1, max(0, walk + (still ? 0 : 0.007 * sin(rest * 0.3)))); place(cur, u, { w, h, yaw, pitch, clock, sway: still ? 0 : 1, near: close, side: lean, open: lead < 1 ? dive(lead) : 1 }); const near = folk(cur, dt, clock); dust(px, clock); shot = shoot(near, dt); grade(p, air.now, clock); }
      if (fade < 1) { fade = min(1, fade + dt / 1.25); mixed.setSize(shot.width, shot.height); gate.uniforms.tex.value = shot.texture; gate.uniforms.k.value = fade; gate.uniforms.ratio.value = w / h; drawFull(renderer, gate, mixed); last = shot; shot = mixed; } else last = shot;
      p.flash.value = flash; post.render(shot, output); p.film.value = 0;
    },
    dispose() { dead = true; crew.stop(); chart.dispose(); for (const [, e] of stages) if (e.s) free(e.s); stages.clear(); shade.dispose(); cinema.dispose(); for (const t of [was, mixed]) t.dispose(); for (const m of [gate, copy]) m.dispose(); for (const o of [dome, motes]) { o.geometry.dispose(); o.material.dispose(); } },
  };
  return me;
}
