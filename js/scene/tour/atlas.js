import * as THREE from '../../../vendor/three/three.min.js';
import { skinOf } from '../cast/skin.js';
import { createCinema } from '../film/cinema.js';
import { track } from '../film/time.js';
import { drawFull, fullscreen, smooth, target } from '../glsl.js';
import { createGlows, createMotes } from './fx.js';
import { hire, shapeOf } from './crew.js';
import { MAPS, ORDER } from './maps.js';
import { airOf, createAir, createDome } from './sky.js';
import { createShade, stoneMaterial } from './stone.js';

const { PI, sin, cos, tan, min, max, exp, hypot, atan2, abs } = Math, mix = (a, b, t) => a + (b - a) * t, V = (p = [0, 0, 0]) => new THREE.Vector3(...p), WALK = 24, KEEP = 3, SHOT = [336, 180];
const shots = new Map(), paths = new Map(), spin = (a) => atan2(sin(a), cos(a));
const wayOf = (name, tall) => {
  const key = name + tall; if (paths.has(key)) return paths.get(key); const d = MAPS[name], raw = (d.path ?? []).map(([, x, y, z, lx, ly, lz, fov = 56]) => [x, y, z, lx, ly, lz, fov]); if (d.path?.[0]?.[0] !== 0) raw.unshift([0, 2.6, -1.2, 0, raw[0]?.[4] ?? 3, -46, 58]);
  let far = 0; const rows = raw.map((r, i) => { if (i) far += hypot(r[0] - raw[i - 1][0], r[1] - raw[i - 1][1], r[2] - raw[i - 1][2]); return [far, ...r.slice(0, 6), tall ? min(84, r[6] * 1.22) : r[6], 0]; }).map((r) => [(r[0] / far) * WALK, ...r.slice(1)]); paths.set(key, track(rows, WALK)); return paths.get(key);
};
const GATE = `varying vec2 vUv; uniform sampler2D was, tex; uniform float k, ratio; uniform vec3 hue;
  void main(){ vec2 p = (vUv-.5)*vec2(ratio,1.); float s = .02+k*k*(3.-2.*k)*(1.5+ratio*1.7), y = p.y+.06; vec2 q = vec2(p.x, y)/s; float d = (q.y > 0. ? length(q)-.3 : max(abs(q.x)-.3, -q.y-.52))*s, in1 = smoothstep(.004,-.004,d); vec2 pull = .5+(vUv-.5)*(1.-.07*k), push = .5+(vUv-.5)*(1.-.12*(1.-k)*(1.-k));
    vec3 a = texture2D(was,pull).rgb*(1.-.55*k), b = texture2D(tex,push).rgb, c = mix(a,b,in1); float e = abs(d), on = smoothstep(0.,.08,k)*(1.-smoothstep(.72,1.,k)); c += hue*on*(exp(-e*240.)*4.+exp(-e*34.)*.55*(1.-in1*.6)); gl_FragColor = vec4(c,1.); }`;

export function createAtlas(renderer, tier, post, { start = ORDER[0], still = false, onShot, onPlace } = {}) {
  const fine = tier.ring >= 1 ? 1 : tier.ring > 0.3 ? 0.6 : 0.3, job = { size: fine === 1 ? 2048 : 1024, quality: fine === 1 ? 1 : fine > 0.4 ? 0.62 : 0.4, detail: fine === 1 ? 1 : fine > 0.4 ? 0.7 : 0.4 };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, 0.08, 460), air = createAir(), dome = createDome(air), motes = createMotes(Math.round(160 + 420 * tier.ring)), shade = createShade(renderer, fine > 0.4 ? 2048 : 1024), crew = hire(1), cinema = createCinema(renderer, { samples: tier.msaa, fine: tier.ring }); scene.add(dome, motes);
  const was = target(4, 4), mixed = target(4, 4), gate = fullscreen(GATE, { was: { value: was.texture }, tex: { value: null }, k: { value: 0 }, ratio: { value: 1 }, hue: { value: new THREE.Vector3(1.5, 1, 0.45) } }), copy = fullscreen('varying vec2 vUv; uniform sampler2D tex; void main(){ gl_FragColor = texture2D(tex,vUv); }', { tex: { value: null } }), small = new THREE.WebGLRenderTarget(...SHOT, { depthBuffer: false }), pixels = new Uint8Array(SHOT[0] * SHOT[1] * 4);
  const stages = new Map(); let cur = null, want = start, age = 0, walk = 0, gait = 0, fade = 1, last = null, dead = false, rest = 0, busy = false, dt0 = 0.016; const eye = V(), seen = V();

  async function build(name, detail, folk) {
    const def = MAPS[name], s = { name, def, air: airOf(def.air), group: new THREE.Group(), heirs: [], used: performance.now(), rough: !folk }, made = await crew.ask({ map: name, detail }); if (dead) return null;
    const m = stoneMaterial(air, s.air, def.look), put = (p) => { const o = new THREE.Mesh(shapeOf(p), m); o.frustumCulled = false; s.group.add(o); return o; }; made.lamps.slice(0, 6).forEach(([x, y, z, r, c], i) => { m.uniforms.lamp.value[i].set(x, y, z, r); m.uniforms.tint.value[i].set(...c); });
    s.mesh = put(made); if (made.back) put(made.back); s.glow = createGlows(made.fx.sort((p, q) => p.z - q.z), air, { next: airOf(MAPS[ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]].air) }); s.group.add(s.glow); s.group.visible = false; scene.add(s.group);
    for (const h of folk ? def.heirs ?? [] : []) { const got = await crew.ask({ who: h.who, size: job.size, quality: job.quality }); if (dead) { free(s); return null; } stand(s, h, got); }
    bake(s); await warm(s); if (dead) { free(s); return null; } return s;
  }
  function stand(s, h, made) {
    const map = new THREE.DataTexture(made.pixels, made.size, made.size); map.flipY = true; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 8; map.colorSpace = THREE.NoColorSpace; map.needsUpdate = true; renderer.initTexture(map);
    const g = shapeOf(made), skin = skinOf(map, made), group = new THREE.Group(), turn = h.face ?? 0; for (const [m, order] of [[skin.body, 1], [skin.outline, 1], [skin.veil, 3]]) { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; group.add(o); }
    group.position.set(...h.at); group.rotation.y = turn; s.group.add(group); const u = skin.uniforms; u.neck.value.set(0, made.chin[1] - 0.01, made.chin[2] - 0.05, made.h); u.center.value.set(h.at[0], h.at[1] + made.chin[1] + made.h * 0.49, h.at[2]); u.sun.value.set(0.45, 0.7, 0.75).normalize().applyAxisAngle(V([0, 1, 0]), turn + (h.lit ?? 0)); u.dusk.value.set(...s.air.doll); u.sky.value.set(...s.air.rim); s.heirs.push({ ...h, group, body: group.children[0], skin, map, yaw: 0, nod: 0 });
  }
  const bake = (s) => { s.depth = shade.target(); s.group.updateMatrixWorld(true); shade.bake(s.depth, [s.mesh, ...s.heirs.map((h) => h.body)].map((o) => { const c = new THREE.Object3D(); o.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.geometry = o.geometry; return c; }), s.air.sun, V([0, 6, -s.def.len / 2]), s.mesh.material); };
  async function warm(s) { if (!renderer.extensions.has('KHR_parallel_shader_compile')) return; await Promise.race([renderer.compileAsync(s.group, camera, scene), new Promise((r) => setTimeout(r, 5000))]); }
  const free = (s) => { scene.remove(s.group); s.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); s.depth?.depthTexture.dispose(); s.depth?.dispose(); s.heirs.forEach((h) => h.map.dispose()); };
  const load = (name) => { if (!stages.has(name)) { const e = { p: build(name, job.detail, true).then((s) => { e.s = s; return s; }) }; stages.set(name, e); e.p.catch((x) => { console.warn(`翁法羅斯：${name} 沒有準備好`, x); stages.delete(name); }); } return stages.get(name).p; };
  const trim = () => { const all = [...stages].filter(([n, e]) => e.s && n !== cur?.name && n !== want).sort((a, b) => a[1].s.used - b[1].s.used); while (all.length > KEEP - 1) { const [n, e] = all.shift(); free(e.s); stages.delete(n); } };

  function place(s, u, { w, h, yaw = 0, pitch = 0, clock = 0, sway = 1 }) {
    const [, x, y, z, a, b, c, fov] = wayOf(s.name, w < h)(u * WALK), dir = [a - x, b - y, c - z], face = atan2(-dir[0], -dir[2]), up = atan2(dir[1], hypot(dir[0], dir[2])); camera.position.set(x + sin(clock * 0.5) * 0.05 * sway, y + sin(clock * 0.62 + 1) * 0.04 * sway, z); camera.rotation.set(max(-1.2, min(1.35, up + pitch)), face + yaw, 0, 'YXZ'); camera.fov = fov; camera.aspect = w / h; camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    air.blend(s.air, s.air, 0); air.uniforms.time.value = clock; air.uniforms.ground.value = 0; for (const [, e] of stages) if (e.s) e.s.group.visible = false; s.group.visible = true; s.glow.material.uniforms.door.value = 1;
  }
  function folk(s, dt, clock) { let near = 0; for (const h of s.heirs) { const u = h.skin.uniforms; eye.copy(camera.position); seen.set(...h.at); const d = eye.distanceTo(seen), a = spin(atan2(eye.x - seen.x, eye.z - seen.z) - (h.face ?? 0)), lift = atan2(eye.y - (seen.y + u.neck.value.y + 0.1), hypot(eye.x - seen.x, eye.z - seen.z)), on = smooth(11, 4, d) * (abs(a) < 1.8 ? 1 : 0); h.yaw = mix(h.yaw, max(-0.6, min(0.6, a)) * on, 1 - exp(-dt * 3.5)); h.nod = mix(h.nod, max(-0.2, min(0.24, -lift)) * on * 0.7, 1 - exp(-dt * 3.5)); u.turn.value.set(h.yaw, h.nod); u.time.value = clock; const c = clock % 3.9; u.blink.value = c > 3.7 && c < 3.82 ? 1 : 0; u.far.value.set(...air.now.low, 1 - exp(-((d * air.now.fog) ** 1.35))); h.group.visible = d > 0.75; if (d < 9) near = d; } return near; }
  function dust(px, clock) { const m = motes.material.uniforms; m.time.value = clock; m.px.value = px / tan((camera.fov * PI) / 360); m.eye.value.copy(camera.position); m.color.value.set(...air.now.mote); m.rise.value = air.now.rise; m.size.value = air.now.size; m.amount.value = air.now.motes; }
  function shoot(near, dt) { const { width: w, height: h } = post.main; cinema.resize(w, h); renderer.setRenderTarget(cinema.main); renderer.clear(); renderer.render(scene, camera); return cinema.render(camera, { focus: near || 16, open: near ? 0.012 : 0.004, dt, dim: 1 }); }
  function grade(u, now, clock) { u.film.value = 0.8; u.bars.value = 0; u.glow.value = 0.035 * now.glow; u.mono.value = u.warp.value = u.veil.value = 0; u.center.value.set(0.5, 0.5); u.shock.value.set(0, 0); u.iris.value = 9; u.time.value = clock; }

  async function snap(name) {
    let s = stages.get(name)?.s; const own = !s; if (own) s = await build(name, 0.34, false); if (dead || !s) return; const list = stages.get(cur?.name)?.s; if (list) list.group.visible = false; if (own) stages.set(' ', { s });
    place(s, name === 'okhema' ? 0.02 : 0.2, { w: SHOT[0], h: SHOT[1], sway: 0 }); folk(s, 1, 0); dust(SHOT[1] / 2, 0); cinema.cut(); grade(post.uniforms, air.now, 0); post.uniforms.flash.value = 0; post.render(shoot(0, 0), small); renderer.readRenderTargetPixels(small, 0, 0, ...SHOT, pixels); post.uniforms.film.value = 0; cinema.cut(); renderer.setRenderTarget(null);
    const c = document.createElement('canvas'); [c.width, c.height] = SHOT; const g = c.getContext('2d'), im = g.createImageData(...SHOT), row = SHOT[0] * 4; for (let y = 0; y < SHOT[1]; y++) im.data.set(pixels.subarray((SHOT[1] - 1 - y) * row, (SHOT[1] - y) * row), y * row); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); shots.set(name, c); s.group.visible = false; if (own) { stages.delete(' '); free(s); } onShot?.(name, c);
  }
  function chores(dt) { rest += dt; if (busy || rest < 0.35 || fade < 1 || !cur || want !== cur.name) return; const from = ORDER.indexOf(cur.name), next = [...ORDER].sort((a, b) => abs(ORDER.indexOf(a) - from) - abs(ORDER.indexOf(b) - from)).find((n) => !shots.has(n)); if (!next) return; busy = true; snap(next).catch((e) => { console.warn(`翁法羅斯：${next} 的小圖沒有畫出來`, e); shots.set(next, null); }).finally(() => { busy = false; rest = 0; }); }

  function enter(s) { if (last && !still) { const { width: w, height: h } = last; was.setSize(w, h); mixed.setSize(w, h); copy.uniforms.tex.value = last.texture; drawFull(renderer, copy, was); fade = 0; } cur = s; s.used = performance.now(); age = walk = gait = 0; cinema.cut(); trim(); onPlace?.(s.name); }
  const me = {
    get place() { return cur?.name ?? want; }, get want() { return want; }, get waiting() { return want !== cur?.name; }, get settled() { return fade >= 1; }, get walked() { return min(1, walk); }, names: ORDER,
    ready: load(start).then((s) => { if (s && !cur) enter(s); }),
    select(name) { if (!ORDER.includes(name)) return; want = name; if (cur?.name === name) return; const from = cur; load(name).then((s) => { if (s && want === name && !dead && cur === from) enter(s); else if (s && want === name && !dead) enter(s); }).catch(() => { if (want === name && cur) { want = cur.name; onPlace?.(want); } }); },
    stroll(d) { if (d < 0 && walk <= 0.004) return false; if (d > 0 && walk >= 0.996) return false; gait += d * 0.9; return true; },
    shots, fresh() { cinema.cut(); age = 0; },
    draw(output, { dt, w, h, px, clock, yaw, pitch, flash }) {
      dt0 = dt; age += dt; walk = max(0, min(1, walk + gait * (1 - exp(-dt * 5)))); gait *= exp(-dt * 5); const u = min(1, max(0, walk + (still ? 0.03 : (0.02 + 0.13 * (1 - exp(-age / 16)) + 0.008 * sin(age * 0.23)) * (1 - smooth(0.6, 1, walk))))); place(cur, u, { w, h, yaw, pitch, clock, sway: still ? 0 : 1 }); const near = folk(cur, dt, clock); dust(px, clock); let shot = shoot(near, dt);
      if (fade < 1) { fade = min(1, fade + dt / 1.25); mixed.setSize(shot.width, shot.height); gate.uniforms.tex.value = shot.texture; gate.uniforms.k.value = fade; gate.uniforms.ratio.value = w / h; drawFull(renderer, gate, mixed); last = shot; shot = mixed; } else last = shot;
      const p = post.uniforms; grade(p, air.now, clock); p.flash.value = flash; post.render(shot, output); p.film.value = 0; if (!still || shots.size < ORDER.length) chores(dt);
    },
    dispose() { dead = true; crew.stop(); for (const [, e] of stages) if (e.s) free(e.s); stages.clear(); shade.dispose(); cinema.dispose(); for (const t of [was, mixed, small]) t.dispose(); for (const m of [gate, copy]) m.dispose(); for (const o of [dome, motes]) { o.geometry.dispose(); o.material.dispose(); } },
  };
  return me;
}
