import * as THREE from '../../../vendor/three/three.min.js';
import { createFlesh, rootOf, solve } from '../clay/flesh.js';
import { createPlush } from '../clay/plush.js';
import { createTrain } from '../train.js';
import { clamp, step } from './time.js';

const { sin, cos, PI, max, min, hypot, atan2, asin } = Math, v = (value) => ({ value }), N = 48, live = (e, t) => t > (e.t ?? -1) && t < (e.end ?? 99);
export const SHAPES = { loong: ['dragons', 'loong'], wyrm: ['dragons', 'netherwing'], ica: ['ica', 'ica'] };
const DARK = 'vec3 night(vec3 c, float lit){ float y = dot(c,vec3(.3,.6,.1)); return lit > .3 ? vec3(1.,.16,.66) : mix(vec3(.035,.03,.07), vec3(.27,.2,.4), y*y); }';
const SCALES = `float rows(vec2 q){ q.x += .5*mod(floor(q.y),2.); vec2 f = vec2(fract(q.x)-.5, fract(q.y)); return smoothstep(.09,.0,abs(length(vec2(f.x, f.y*.95))-.5))*step(.02,f.y); }
  float fret(vec2 g){ vec2 c = floor(g), p = fract(g)-.5; if (mod(c.x,2.) > .5) p.x = -p.x; float m = max(abs(p.x),abs(p.y)), l = smoothstep(.1,.03,abs(fract(m*5.2+.25*step(0.,p.x)*step(abs(p.y),p.x))-.5)); return l*step(m,.46)*step(.06,m); }`;
const LOONG = (tide) => `${SCALES} ${DARK} vec4 base(){ vec4 c = vC; float a = atan(vO.x,vO.y), u = -vO.z, g = 0.; if (vM.z > .5 && vM.z < 1.5) { float side = abs(a); if (side < 2.55) { float s = rows(vec2(a*2.9, u*3.4)); c.rgb *= 1.-.45*s; g = fret(vec2(u*1.25,(side-1.02)/.72))*step(1.02,side)*step(side,1.74); c.rgb *= 1.-.35*step(1.,side)*step(side,1.76); g = max(g, .7*(smoothstep(.03,.01,abs(side-1.))+smoothstep(.03,.01,abs(side-1.78)))); } else c.rgb *= .72+.28*smoothstep(.0,.25,fract(u*4.)); } else if (vM.z > 1.5) c.rgb *= .82+.18*noise(vO*9.);
  ${tide ? 'c.rgb = night(c.rgb, max(c.a,g)); c.a = max(c.a*.75, g*.55); return c;' : 'float rim = pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))),2.); vec3 fire = vec3(1.,.66,.2); c.rgb = mix(c.rgb, mix(fire, vec3(1.,.9,.6), .4*g), max(g, c.a)); c.a = clamp(max(c.a*.8, g*.85)+rim*.45+.2, 0., 1.); return c;'} }`;
const WYRM = (tide) => `${SCALES} ${DARK} vec4 base(){ vec4 c = vC; if (c.a < .05 && vM.x < .995) { float s = rows(vec2(atan(vO.x,vO.y-.1)*3.6, vO.z*4.2+vO.y*2.)); c.rgb *= 1.-.28*s; } if (vM.x > .99 && c.a > .01) { float w = noise(vO*vec3(3.,3.,3.)+vec3(0.,0.,now*.4)); c.a = min(1., c.a*(.7+.7*w)); } ${tide ? 'c.rgb = night(c.rgb, c.a);' : ''} return c; }`;
const BEND = `attribute vec4 tint; attribute vec3 more; uniform vec3 spine[${N}]; uniform vec3 side[${N}]; uniform float size, span, gone; varying vec3 vN, vW, vO; varying vec4 vC; varying vec3 vM; varying float vD;
  vec3 moved(){ float s = clamp(-position.z/span,0.,1.)*${(N - 1).toFixed(1)}; int i = int(min(s,${(N - 2).toFixed(1)})); float k = s-float(i); vec3 a = spine[max(i-1,0)], b = spine[i], c = spine[i+1], d = spine[min(i+2,${N - 1})], f = normalize(mix(a-c, b-d, k)), r = mix(side[i], side[i+1], k), p = .5*(2.*b+(c-a)*k+(2.*a-5.*b+4.*c-d)*k*k+(3.*b-a-3.*c+d)*k*k*k); r = normalize(r-f*dot(r,f)); vec3 u = cross(f,r); float rest = (position.z+span*clamp(-position.z/span,0.,1.))*size; vN = r*normal.x+u*normal.y+f*normal.z; vO = position; vC = tint; vM = more; vD = gone; return p+(r*position.x+u*position.y)*size+f*rest; }`;
const wrapUp = (e, flesh, tick) => { const m = flesh.body; m.dark = flesh.dark; m.free = () => flesh.free(); m.tick = (t) => { m.visible = live(e, t); m.dark.visible = m.visible; if (m.visible) tick(t); }; return m; };

export function createLoong(e, air, look, shape, floor) {
  const size = (e.r ?? 1) * 0.92, long = 26, L = size * long, spine = Array.from({ length: N }, () => new THREE.Vector3()), side = Array.from({ length: N }, () => new THREE.Vector3(1, 0, 0)), gone = v(0), tide = e.skin === 'tide';
  const flesh = createFlesh(shape.geometry, 1, 1, air, look, { floor, move: BEND, skin: LOONG(tide), vein: tide ? [2.2, 0.3, 1.5] : [2.6, 1.5, 0.4], glowing: tide ? 1.9 : 1.55, crack: tide ? 0.8 : 0, more: { spine: v(spine), side: v(side), size: v(size), span: v(long), gone } }), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), f0 = new THREE.Vector3(), f1 = new THREE.Vector3();
  return wrapUp(e, flesh, (t) => {
    const gap = L / (N - 1); a.set(...e.at(t)); spine[0].copy(a); let n = 1, back = 0, h = 0.012; d.set(...e.at(t)).sub(b.set(...e.at(t - 0.03))); if (d.lengthSq() < 1e-8) d.set(0, 0, 1); d.normalize();
    while (n < N) { let hit = false; for (let i = 0; i < 40 && back < 9; i++) { back += h; b.set(...e.at(t - back)); if (b.distanceTo(spine[n - 1]) >= gap) { hit = true; break; } } if (hit) { f0.copy(b).sub(spine[n - 1]).normalize(); d.copy(f0).negate(); } else f0.copy(d).negate(); spine[n].copy(spine[n - 1]).addScaledVector(f0, gap); n++; }
    for (let i = 1; i < N; i++) { const u = i / N, w = sin(t * 3.4 - u * 13) * 0.42 * size * u; spine[i].y += w; }
    f0.copy(spine[0]).sub(spine[1]).normalize(); side[0].set(f0.z, 0, -f0.x); if (side[0].lengthSq() < 1e-4) side[0].set(1, 0, 0); side[0].normalize(); for (let i = 1; i < N; i++) { f1.copy(spine[i - 1]).sub(spine[min(N - 1, i + 1)]).normalize(); q.setFromUnitVectors(f0, f1); side[i].copy(side[i - 1]).applyQuaternion(q); a.set(f1.z, 0, -f1.x); if (a.lengthSq() > 0.02) side[i].addScaledVector(a.normalize(), 0.08).normalize(); f0.copy(f1); } gone.value = e.gone?.(t) ?? 0;
  });
}

export function createWyrm(e, air, look, shape, floor) {
  const s = (e.r ?? 1) * 0.86, tide = e.skin === 'tide', flesh = createFlesh(shape.geometry, shape.joints.length, 1, air, look, { floor, skin: `uniform float now; ${WYRM(tide)}`, vein: [2.2, 0.5, 1.9], glowing: tide ? 1.9 : 1.9, crack: tide ? 0.9 : 0, lift: tide ? 0.15 : 0.55 }), way = (t) => { const a = e.at(t), b = e.at(t - 0.05), d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = hypot(...d) || 1; return [l < 1e-5 ? 0 : atan2(d[0], d[2]), l < 1e-5 ? 0 : asin(clamp(d[1] / l, -1, 1))]; }, off = (a, b) => atan2(sin(a - b), cos(a - b));
  return wrapUp(e, flesh, (t) => {
    const [yaw, up] = way(t), P = e.at(t - 0.02), lag = [0.1, 0.2, 0.32, 0.46].map((x) => way(t - x)), ahead = way(t + 0.12), bank = clamp(off(ahead[0], lag[0][0]) * 1.4, -0.9, 0.9), beat = t * (e.beat ?? 5.2), f = sin(beat), g = sin(beat - 0.75), h = sin(beat - 1.35), glide = 1 - 0.55 * max(0, -up), climb = clamp(up, -1, 1);
    const tail = (i, a, b) => [clamp((b[1] - a[1]) * 0.8, -0.5, 0.5) + 0.09 * sin(beat * 0.6 - i * 0.9), clamp(off(b[0], a[0]) * 0.9, -0.55, 0.55) + 0.07 * sin(t * 2.2 - i), 0], arm = (k) => [[0.06 * g, 0.12 * k, k * (0.15 + 0.62 * f * glide)], [0, 0.18 * k * h, k * (-0.06 + 0.42 * g * glide)], [0, 0.22 * k * h, k * (-0.05 + 0.5 * h * glide)]], look1 = clamp(off(ahead[0], yaw), -0.6, 0.6);
    const turn = [[0, 0, 0], [0.05 * f, 0, 0], [-0.12 - climb * 0.16 + 0.05 * g, look1 * 0.4, 0], [0.1 - 0.05 * g, look1 * 0.4, 0], [0.42 + climb * 0.22, look1 * 0.4, 0], [0.08 + 0.42 * (e.roar?.(t) ?? 0.25 + 0.2 * sin(t * 2.1)), 0, 0], tail(0, [yaw, up], lag[0]), tail(1, lag[0], lag[1]), tail(2, lag[1], lag[2]), ...arm(-1), ...arm(1), [0.5 + 0.1 * g, 0, 0], [0.5 + 0.1 * g, 0, 0], [0.75 + 0.1 * h, 0, 0], [0.75 + 0.1 * h, 0, 0], tail(3, lag[2], lag[3])];
    const c = cos(yaw), d = sin(yaw), a = cos(up), b = sin(up), p = cos(bank), q = sin(bank), X = [c, 0, -d], F = [d * a, b, c * a], Y = [-d * b, a, -c * b], R = X.map((x, i) => x * p + Y[i] * q), U = Y.map((x, i) => x * p - X[i] * q), rise = -0.16 * f * s; solve(flesh.data, 0, [R[0] * s, U[0] * s, F[0] * s, P[0], R[1] * s, U[1] * s, F[1] * s, P[1] + rise, R[2] * s, U[2] * s, F[2] * s, P[2]], shape.joints, shape.parents, turn); flesh.gone(0, e.gone?.(t) ?? 0); flesh.send(1); flesh.uniforms.now.value = t;
  });
}

export function createExpress(e, air, look, shape, floor, { more }) {
  const S = e.r ?? 3, train = createTrain({ sparks: more > 0.4 ? 700 : 300, detail: more > 0.4 ? 1 : 0.6, world: true }), box = new THREE.Group(), n = Math.ceil((e.end - e.t) * 60), P = [], run = new Float32Array(n + 1), base = e.at(0); box.matrixAutoUpdate = false; box.matrix.makeScale(S, S, S).setPosition(...base); box.add(train.group); box.material = { uniforms: { now: v(0) }, dispose() {} };
  for (let i = 0; i <= n; i++) { P.push(e.at(e.t + i / 60).map((x, k) => (x - base[k]) / S)); if (i) run[i] = run[i - 1] + hypot(...P[i].map((x, k) => x - P[i - 1][k])); }
  const place = (s, o, d) => { let a = 0, b = n; if (s <= 0) b = 1; else if (s >= run[n]) a = n - 1; else while (b - a > 1) { const m = (a + b) >> 1; if (run[m] <= s) a = m; else b = m; } const p = P[a], q = P[b], k = (s - run[a]) / max(1e-6, run[b] - run[a]); o.set(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k); const l = P[max(0, a - 2)], r = P[min(n, b + 2)]; d.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]).normalize(); };
  box.tick = (t, { px, aspect }) => { box.visible = train.group.visible = live(e, t); if (!box.visible) return; const x = clamp((t - e.t) * 60 / n) * n, i = min(n - 1, Math.floor(x)); train.ride({ head: run[i] + (run[i + 1] - run[i]) * (x - i), place, time: t + 20, px, aspect, fade: step(e.t, e.t + 0.25, t) * (1 - step(e.end - 0.5, e.end, t)) }); box.updateMatrixWorld(true); }; return box;
}

export function createIca(e, air, look, shape, floor) {
  const flesh = createPlush(shape.geometry, shape.joints.length, air, look, { floor }), u = flesh.uniforms;
  return wrapUp(e, flesh, (t) => { const s = e.act?.(t) ?? {}, p = e.at(t), joy = s.joy ?? 0, b = t * 2.6, w = sin(t * 15), wink = (t + 0.9) % 3.1; u.joy.value = joy; u.shutEye.value = wink < 0.13 ? 1 : 0;
    solve(flesh.data, 0, rootOf([p[0], p[1] + 0.05 * sin(b), p[2]], s.yaw ?? 0, e.r ?? 1, s.spin ? [[1, 0, 0], s.spin, 0.45] : null), shape.joints, shape.parents, [[0.05 * sin(b), 0, 0.05 * sin(b * 0.7)], [(s.nod ?? 0) + 0.04 * sin(b - 0.6), s.look ?? 0, 0.09 * sin(b * 0.6)], [0, 0, 0], [0, 0, 0.1 * sin(t * 7)], [0, 0, -0.1 * sin(t * 7 + 0.5)], [-1.1 * joy - 0.12 * sin(b), 0, -0.3 * joy], [-1.1 * joy - 0.12 * sin(b + 1), 0, 0.3 * joy], [0.22 * sin(b + 0.4), 0, 0], [0.22 * sin(b + 2.2), 0, 0], [0, 0.3 * w, -0.4 * w], [0, -0.3 * w, 0.4 * w], [0, 0.12 * sin(t * 4), 0.16 * sin(t * 4 + 0.6)]]); flesh.gone(0, 0); flesh.send(1); });
}
