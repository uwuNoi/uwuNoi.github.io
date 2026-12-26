import * as THREE from '../../vendor/three/three.min.js';
import { createDay, SUN } from './day.js';
import { smooth } from './glsl.js';
import { HOLE, PALACE, SEA } from './okhema.js';
import { createVault, HEART, RING } from './vault.js';

const FOV = 52, HALF = Math.tan((FOV / 2) * Math.PI / 180), GLIDE = 4.2;
const VIEWS = {
  inside: { look: [0, 7.7, 0], from: [0, 0.2, 28.5], fit: [8.6, 12] },
  okhema: { look: [-0.2, 1.75, 0.2], from: [3.4, 2.5, 11.2], fit: [5.1, 3.9] },
  titans: { look: [HEART[0], HEART[1] - 1.4, HEART[2]], from: [0, -5.4, 27], fit: [RING * 1.33, RING * 1.27], vault: true },
  journey: { look: [0, 4.3, -1], from: [1.0, 1.0, 10.6], fit: [3.8, 5], vault: true },
};
const GATES = {
  titans: { via: [9, 17, 2], eye: [5.4, SUN[1] + 1.5, SUN[2] + 13], look: [SUN[0], SUN[1], SUN[2]], start: { eye: [0, 11, 26], look: [0, 17, -40] }, tint: [7, 5.2, 2.6] },
  journey: { via: [-6.4, 7.5, 13], eye: [HOLE[0], SEA + 1.6, HOLE[2] + 0.4], look: [HOLE[0] - 0.1, SEA - 6, HOLE[2] - 0.6], start: { eye: [0.4, 24, 9], look: [0, 8, -4] }, tint: [0.35, 0.5, 2.1] },
};
const V = (p = [0, 0, 0]) => new THREE.Vector3(...p), ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export async function createInside(renderer, tier, pause) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 420), detail = tier.ring;
  const day = await createDay(renderer, detail, pause), vault = await createVault(detail, pause); scene.add(day.group, vault.group);
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { tint: { value: V([4, 4, 4]) }, a: { value: 0 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform vec3 tint; uniform float a; void main(){ gl_FragColor = vec4(tint, a); }' }));
  mist.frustumCulled = false; mist.renderOrder = 99; scene.add(mist);

  const up = V([0, 1, 0]), axis = V(), out = V(), eye = V(), look = V(), a = { eye: V(), look: V() }, b = { eye: V(), look: V() }, c = { eye: V(), look: V() }, glow = new Float32Array(12);
  const stand = (name, frame, spin, into) => {
    const { look: l, from: f, fit } = VIEWS[name], base = Math.hypot(...f), need = Math.max(base, fit[1] / (HALF * frame.high), fit[0] / (HALF * frame.wide));
    out.set(...f).multiplyScalar(need / base).applyAxisAngle(up, spin.yaw * (name === 'titans' ? 0.35 : 1)); axis.crossVectors(up, out).normalize(); out.applyAxisAngle(axis, -spin.pitch * (name === 'titans' ? 0.35 : 1));
    into.look.set(...l); into.eye.copy(into.look).add(out); into.eye.y = Math.max(into.eye.y, VIEWS[name].vault ? 0.9 : 0.2); return into;
  };
  const bend = (p, q, r, t, into) => into.set((1 - t) ** 2 * p.x + 2 * t * (1 - t) * q.x + t * t * r.x, (1 - t) ** 2 * p.y + 2 * t * (1 - t) * q.y + t * t * r.y, (1 - t) ** 2 * p.z + 2 * t * (1 - t) * q.z + t * t * r.z);
  const via = V(), gateEye = V(), gateLook = V();
  let place = '', leg = null, rush = 1;
  function travel(from, to, t, frames, spin) {
    if (VIEWS[from].vault && !VIEWS[to].vault) return travel(to, from, 1 - t, frames, spin);
    stand(from, frames(from), spin, a); stand(to, frames(to), spin, b);
    if (!!VIEWS[from].vault === !!VIEWS[to].vault) { const mid = via.copy(a.eye).lerp(b.eye, 0.5); mid.y += a.eye.distanceTo(b.eye) * 0.06; bend(a.eye, mid, b.eye, t, eye); look.copy(a.look).lerp(b.look, t); return { vault: !!VIEWS[to].vault, cover: 0, tint: null, t }; }
    const g = GATES[to];
    if (t < 0.5) { const s = (t * 2) ** 1.35; gateEye.set(...g.eye); gateLook.set(...g.look); bend(a.eye, via.set(...g.via), gateEye, s, eye); look.copy(a.look).lerp(gateLook, smooth(0, to === 'titans' ? 0.75 : 0.95, s)); }
    else { const s = 1 - (2 - t * 2) ** 1.6; c.eye.set(...g.start.eye); c.look.set(...g.start.look); if (to === 'titans') c.eye.z = b.eye.z + 16; eye.copy(c.eye).lerp(b.eye, s); look.copy(c.look).lerp(b.look, s); }
    return { vault: t >= 0.5, cover: smooth(0.4, 0.497, t) * (1 - smooth(0.503, 0.64, t)), tint: g.tint, t };
  }
  return {
    scene, camera, titans: vault.seats,
    get gliding() { return !!leg; }, get at() { return place; }, get vault() { return vault.group.visible; }, get from() { return leg?.from; },
    hurry() { rush = 2.6; },
    places: { okhema: [PALACE[0] + 0.4, PALACE[1] + 3.1, PALACE[2]], titans: [SUN[0] + 11, SUN[1] + 4.5, SUN[2]], journey: [HOLE[0], SEA + 0.6, HOLE[2]] },
    reset() { leg = null; place = ''; rush = 1; },
    update({ clock, dt, px, depth, place: next, yaw, pitch, frame, wide, hovered, picked, w, h, offset, fast }) {
      if (next !== place && !(leg && next && next !== leg.from)) { leg = place && next && depth > 2.6 && !fast ? { from: place, t: leg ? 1 - leg.t : 0 } : null; place = next; if (!leg) rush = 1; }
      if (leg) leg.t = Math.min(1, leg.t + (dt / GLIDE) * rush);
      const frames = (name) => (name === 'inside' ? wide : frame), spin = { yaw, pitch }, went = leg ? travel(leg.from, place, ease(leg.t), frames, spin) : place ? travel('inside', place, Math.min(1, Math.max(0, depth - 2)), frames, spin) : (stand('inside', wide, spin, a), eye.copy(a.eye), look.copy(a.look), { vault: false, cover: 0, t: 0 });
      if (leg?.t === 1) { leg = null; rush = 1; }
      const enter = 1 - smooth(1.5, 2, depth), leave = place && depth > 3 ? smooth(3, 3.5, depth) : 0;
      out.copy(eye).sub(look); if (enter) { eye.add(out.multiplyScalar(enter * 0.55)); eye.y += enter * 4; look.y += enter * 5; } if (leave) { look.lerp(c.look.set(...(went.vault ? HEART : SUN)), smooth(0, 0.45, leave)); eye.lerp(c.look, leave * 0.94); }
      camera.aspect = w / h; if (offset[0] || offset[1]) camera.setViewOffset(w, h, offset[0], offset[1], w, h); else { camera.clearViewOffset(); camera.updateProjectionMatrix(); }
      camera.position.copy(eye); camera.up.set(0, 1, 0); if (Math.abs(look.y - eye.y) > 0.98 * eye.distanceTo(look)) camera.up.set(0, 0, -1); camera.lookAt(look); camera.updateMatrixWorld();
      day.group.visible = !went.vault; vault.group.visible = went.vault; mist.material.uniforms.a.value = Math.max(went.cover, enter ? smooth(0.55, 1, enter) : 0, smooth(0.5, 0.86, leave)); mist.material.uniforms.tint.value.set(...(went.cover ? went.tint : leave ? [2.2, 2.4, 4.6] : [4, 4, 4])); mist.visible = mist.material.uniforms.a.value > 0.001;
      for (let i = 0; i < 12; i++) glow[i] += ((picked === i ? 1 : hovered === i ? 0.6 : 0) - glow[i]) * (1 - Math.exp(-dt * 8));
      if (day.group.visible) day.update(clock, px, Math.max(20, Math.min(eye.length() - 2, 60)));
      if (vault.group.visible) vault.update(clock, px, place === 'titans' ? 1 : 0, place === 'titans' ? smooth(0.5, 1, leg ? ease(leg.t) : went.t) : 1, glow);
      return went;
    },
    dispose() { day.dispose(); scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
}
