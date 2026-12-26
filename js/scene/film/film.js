import * as THREE from '../../../vendor/three/three.min.js';
import { BONES } from '../cast/rig.js';
import { skinOf } from '../cast/skin.js';
import { createGlows, createMotes } from '../tour/fx.js';
import { hire, shapeOf } from '../tour/crew.js';
import { MAPS } from '../tour/maps.js';
import { airOf, createAir, createDome } from '../tour/sky.js';
import { createShade, stoneMaterial } from '../tour/stone.js';
import { createBeams, createBeast, createCrystals, createDecals, createLens, createParticles, createRocks, createTrails } from './fx.js';
import { blend, createPuppet } from './pose.js';

const { PI, sin, cos, min, max, abs, exp, hypot } = Math, V = (p = [0, 0, 0]) => new THREE.Vector3(p[0], p[1], p[2]), mix = (a, b, t) => a + (b - a) * t, clamp = (x) => min(1, max(0, x));
export const EASE = { line: (t) => t, io: (t) => t * t * (3 - 2 * t), in: (t) => t * t * t, out: (t) => 1 - (1 - t) ** 3, snap: (t) => 1 - (1 - t) ** 6, back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, hold: () => 0 };
const lerp = (a, b, t) => (typeof a === 'number' ? mix(a, b, t) : a.map((x, i) => mix(x, b[i], t)));
export const keys = (rows, join = lerp) => (t, q) => { let i = 0; while (i < rows.length - 1 && t >= rows[i + 1][0]) i++; const of = (r) => (typeof r[1] === 'function' ? r[1](t, q) : r[1]), a = rows[i], b = rows[i + 1]; if (!b || t <= a[0]) return of(a); return join(of(a), of(b), EASE[b[2] ?? 'io']((t - a[0]) / (b[0] - a[0]))); };
export const poses = (rows) => keys(rows, blend);

export function createFilm(renderer, tier, reel) {
  const job = { size: tier.ring >= 1 ? 2048 : 1024, quality: tier.ring >= 1 ? 1 : tier.ring > 0.3 ? 0.62 : 0.46, detail: tier.ring >= 1 ? 1 : tier.ring > 0.3 ? 0.72 : 0.5, more: tier.ring >= 1 ? 1 : tier.ring > 0.3 ? 0.6 : 0.35 };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.06, 600), air = createAir(), sky = airOf({ ...MAPS[reel.map].air, ...reel.air }), crew = hire(), shade = createShade(renderer, tier.ring > 0.3 ? 2048 : 1024), cast = {}, fx = [], ground = reel.ground ?? 0.1;
  const look = { sun: { value: V(sky.sun) }, far: { value: new THREE.Vector4(0, 0, 0, 0) }, glim: { value: new THREE.Vector4(0, -99, 0, 1) }, glimC: { value: V() }, dusk: { value: V(sky.doll) } }, lens = createLens(), motes = createMotes(tier.ring > 0.3 ? 900 : 380), ink = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false }), inkScene = new THREE.Scene(), inkCam = new THREE.Camera(), floor = new THREE.Vector4(0, ground, 0, 15), scratch = V(), qy = new THREE.Quaternion(), Y = V([0, 1, 0]); let stone = null, dead = false;
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, uniforms: { ink: { value: ink.texture } }, vertexShader: 'varying vec2 u; void main(){ u = position.xz*.5+.5; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D ink; void main(){ float s = 0.; for (int y=-2;y<=2;y++) for (int x=-2;x<=2;x++) s += texture2D(ink, u+vec2(float(x),float(y))/420.).r; s /= 25.; vec2 e = abs(u-.5)*2.; s *= smoothstep(1.,.85,max(e.x,e.y)); gl_FragColor = vec4(mix(vec3(1.), vec3(.3,.29,.42), s), 1.); }' })); mark.renderOrder = 1; mark.frustumCulled = false;
  const stage = new THREE.Group(); air.blend(sky, sky, 0); stage.add(createDome(air), motes, mark); scene.add(stage, lens);

  const place = (c, a) => { const s = c.def.at(a, query); c.state = s; c.puppet.solve(s.pose); return s; };
  const world = (c, v, s = c.state) => v.clone().multiplyScalar(c.def.scale ?? 1).applyQuaternion(qy.setFromAxisAngle(Y, s.yaw ?? 0)).add(scratch.set(s.p[0], s.p[1] + ground, s.p[2]));
  const query = {
    spot(who, part, a) { const c = cast[who]; const s = place(c, a); return world(c, c.puppet.at[part], s).toArray(); },
    lance(who, at, a) { const c = cast[who], s = place(c, a), o = c.puppet.at; return world(c, o.prop.clone().addScaledVector(o.propDir, at * o.propS), s).toArray(); },
  };
  async function loadMap() {
    const made = await crew.ask({ map: reel.map, detail: job.detail }); if (dead) return; stone = stoneMaterial(air, sky, { ...MAPS[reel.map].look, ...reel.look }); const put = (p) => { const o = new THREE.Mesh(shapeOf(p), stone); o.frustumCulled = false; stage.add(o); return o; };
    made.lamps.slice(0, 5).forEach(([x, y, z, r, c], i) => { stone.uniforms.lamp.value[i].set(x, y, z, r); stone.uniforms.tint.value[i].set(...c); }); const body = put(made); if (made.back) put(made.back); stage.add(createGlows(made.fx.filter((f) => f.t !== 'gate').sort((p, q) => p.z - q.z), air, { next: sky }));
    const depth = shade.target(), o = new THREE.Object3D(); o.geometry = body.geometry; shade.bake(depth, [o], sky.sun, V(reel.center), stone); cast.depth = depth;
  }
  async function loadActor(name, def) {
    const made = await crew.ask({ who: def.who ?? name, size: job.size, quality: job.quality * (def.fine ?? 1), rig: true }); if (dead) return;
    const map = new THREE.DataTexture(made.pixels, made.size, made.size); map.flipY = true; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 8; map.colorSpace = THREE.NoColorSpace; map.needsUpdate = true; renderer.initTexture(map);
    const g = shapeOf(made), skin = skinOf(map, { ...made, bones: BONES.length }), group = new THREE.Group(), u = skin.uniforms; group.scale.setScalar(def.scale ?? 1); for (const [m, order] of [[skin.body, 1], [skin.outline, 1], [skin.veil, 3], [skin.ghost, 6]]) { if (m === skin.veil && def.face === false) continue; if (m === skin.ghost && !def.halo) continue; const o = new THREE.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; group.add(o); }
    const dark = new THREE.Mesh(g, skin.shadow); dark.frustumCulled = false; dark.matrixAutoUpdate = false; skin.shadow.uniforms.floor.value = floor; inkScene.add(dark); scene.add(group); group.updateMatrixWorld(true);
    u.neck.value.set(0, made.chin[1] - 0.01, made.chin[2] - 0.05, made.h); u.center.value.set(0, made.chin[1] + made.h * 0.49, 0); u.sun = look.sun; u.dusk.value.set(...(def.dusk ?? sky.doll)); u.sky.value.set(...sky.rim); u.line.value = 0.0016 * (def.line ?? 1); u.glim.value = look.glim.value; u.glimC.value = look.glimC.value; for (const m of [skin.body, skin.outline, skin.veil, skin.ghost, skin.shadow]) m.uniforms.sun = look.sun; cast[name] = { def, skin, group, dark, map, puppet: createPuppet(made.joints), head: made.chin[1] + made.h * 0.45 };
  }
  async function load() {
    await Promise.all([loadMap(), ...Object.entries(reel.cast).map(([n, d]) => loadActor(n, d))]); if (dead) return; const l = reel.fx(query), more = job.more, add = (o) => { scene.add(o); fx.push(o); };
    if (l.particles?.length) add(createParticles(l.particles, { ground, more })); if (l.crystals?.length) add(createCrystals(l.crystals, look)); if (l.rocks?.length) add(createRocks(l.rocks, look, { ground, more })); if (l.decals?.length) add(createDecals(l.decals)); if (l.trails?.length) add(createTrails(l.trails)); if (l.beams?.length) add(createBeams(l.beams)); for (const b of l.beasts ?? []) add(createBeast(b)); film.lights = l.lights ?? [];
  }
  const eye = V(), aim = V(), e2 = V(), l2 = V(), inv = new THREE.Matrix4(), head = V();
  const film = {
    scene, camera, end: reel.end, lights: [], cast, query, ready: load,
    update({ T, w, h, px }) {
      const a = reel.pace(T), tall = h > w; air.uniforms.time.value = T;
      for (const n in reel.cast) {
        const c = cast[n], b = c.def.at(a - 0.05, query).p, s = place(c, a), u = c.skin.uniforms; c.puppet.write(u.rig.value); c.group.visible = c.dark.visible = s.show !== false; c.group.position.set(s.p[0], s.p[1] + ground, s.p[2]); c.group.rotation.y = s.yaw ?? 0; c.group.updateMatrixWorld(true); c.dark.matrixWorld.copy(c.group.matrixWorld); c.dark.matrix.copy(c.group.matrixWorld);
        scratch.set(b[0] - s.p[0], b[1] - s.p[1], b[2] - s.p[2]).multiplyScalar(2.6 / (c.def.scale ?? 1)); const m = scratch.length(); if (m > 0.75) scratch.multiplyScalar(0.75 / m); u.drag.value.copy(scratch).applyAxisAngle(Y, -(s.yaw ?? 0)); u.time.value = T * 1.6; u.wind.value = s.wind ?? 0.03; u.blink.value = s.blink ?? 0; u.heat.value.set(...(s.heat ?? [0, 0, 0, 0])); u.burst.value.set(...(s.burst ?? [0, 0, 0, 0])); if (u.blaze) u.blaze.value = s.blaze ?? 0; if (c.skin.ghost) c.skin.ghost.uniforms.power.value = s.power ?? 1;
      }
      const ctx = { a, T, spot: (n, part) => world(cast[n], cast[n].puppet.at[part]), pos: (n) => cast[n].state.p, face: (n, up = 0, out = 0) => { const c = cast[n], q = c.puppet.at; return world(c, V([0, 0.2 + up, 0.05 + out]).applyQuaternion(q.headQ).add(q.head)); } };
      const shots = reel.shots; let i = 0; while (i < shots.length - 1 && T >= shots[i + 1].t) i++; const see = (j) => { const s = shots[j], r = s.at((T - s.t) / ((shots[j + 1]?.t ?? reel.end) - s.t), ctx, tall); return { p: Array.isArray(r.p) ? V(r.p) : r.p, l: Array.isArray(r.l) ? V(r.l) : r.l, fov: r.fov ?? 50, roll: r.roll ?? 0 }; }, now = see(i), join = shots[i].mix ?? 0;
      if (i && T < shots[i].t + join) { const old = see(i - 1), k = EASE.io((T - shots[i].t) / join); now.p = old.p.lerp(now.p, k); now.l = old.l.lerp(now.l, k); now.fov = mix(old.fov, now.fov, k); now.roll = mix(old.roll, now.roll, k); }
      let shake = 0; for (const [t, k, life = 0.5] of reel.shakes) if (T >= t) shake += k * exp(-(T - t) / life * 2.2); const n = (f, s) => sin(T * f + s) * 0.6 + sin(T * f * 1.73 + s * 2.1) * 0.4; shake = min(shake, 0.9) * min(1, max(0.1, now.p.distanceTo(now.l) / 8)); eye.copy(now.p).add(scratch.set(n(41, 1), n(47, 3), n(37, 5)).multiplyScalar(shake)); eye.y = max(eye.y, ground + 0.12); aim.copy(now.l).add(scratch.set(n(43, 2), n(39, 4), 0).multiplyScalar(shake * 0.8));
      camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(aim); camera.rotateZ(now.roll + shake * 0.05 * n(33, 7)); camera.fov = min(100, tall ? 2 * Math.atan(Math.tan((now.fov * PI) / 360) * mix(1, h / w, 0.42)) * 180 / PI : now.fov); camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      for (const k in reel.cast) { const c = cast[k], u = c.skin.uniforms; inv.copy(c.group.matrixWorld).multiply(c.puppet.mats[c.puppet.id.head]).invert(); u.eye.value.copy(eye).applyMatrix4(inv); const d = eye.distanceTo(c.group.position), f = 1 - exp(-((d * air.now.fog) ** 1.35)); u.far.value.set(...air.now.low, f * 0.8); }
      let best = 0, light = null; for (const l of film.lights) { if (a < l.t || a > l.t + l.life * 5) continue; const k = exp(-(a - l.t) / l.life) * max(...l.c); if (k > best) { best = k; light = l; } } if (light) { const k = exp(-(a - light.t) / light.life); look.glim.value.set(...light.at, light.r); look.glimC.value.set(...light.c.map((x) => x * k)); stone.uniforms.lamp.value[5].set(...light.at, light.r * 2.4); stone.uniforms.tint.value[5].set(...light.c.map((x) => x * k * 1.3)); } else { look.glim.value.y = -99; look.glimC.value.set(0, 0, 0); stone.uniforms.lamp.value[5].w = 0; }
      const mid = ctx.pos(reel.lead); floor.set(mid[0], ground, mid[2] - 4, 16); mark.position.set(mid[0], ground + 0.02, mid[2] - 4); mark.scale.set(16, 1, 16); mark.updateMatrixWorld(); const keep = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.setRenderTarget(ink); renderer.setClearColor(0, 1); renderer.clear(); renderer.autoClear = false; renderer.render(inkScene, inkCam); renderer.autoClear = auto; renderer.setRenderTarget(keep);
      for (const o of fx) { o.material.uniforms.now.value = a; o.tick?.(a); } const p = reel.post(T, a), L = lens.material.uniforms, at = V(p.at ?? [0, 0, 0]); { const v = at.clone().applyMatrix4(camera.matrixWorldInverse); if (!p.at || v.z > -1) at.set(0, 0, 0); else { at.project(camera); const m = max(abs(at.x), abs(at.y)); if (m > 0.9) at.multiplyScalar(0.9 / m); } } L.rush.value = p.rush ?? 0; L.time.value = T; L.ratio.value = w / h; L.mid.value.set(at.x, at.y); L.veil.value.set(...(p.veil ?? [0, 0, 0, 0])); L.lines.value.set(...(p.lines ?? [1.4, 1.2, 1])); stage.visible = !p.mono; if (p.mono) { L.rush.value = 2.6; L.lines.value.set(3, 3, 3); p.flash = 0; p.glow = 0.004; p.warp = 0; }
      const mu = motes.material.uniforms; mu.time.value = T; mu.px.value = px / Math.tan((camera.fov * PI) / 360); mu.eye.value.copy(eye); mu.color.value.set(...sky.mote); mu.rise.value = sky.rise; mu.size.value = sky.size; mu.amount.value = sky.motes;
      return { glow: 0.05 * sky.glow, ...p, bars: tall ? 0 : p.bars ?? 0, center: [at.x * 0.5 + 0.5, at.y * 0.5 + 0.5] };
    },
    dispose() { dead = true; for (const o of fx) o.free?.(); crew.stop(); shade.dispose(); ink.dispose(); cast.depth?.depthTexture?.dispose(); cast.depth?.dispose(); for (const n in reel.cast) cast[n]?.map.dispose(); for (const s of [scene, inkScene]) s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
  return film;
}
