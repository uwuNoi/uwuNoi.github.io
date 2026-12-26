import * as THREE from '../../vendor/three/three.min.js';
import { blend, clamp, egg, limb, skin } from './giant.js';

const cut = (a, b, k) => -blend(-a, b, k), tilt = (p, a, o) => { const y = p[1] - o[1], z = p[2] - o[2], c = Math.cos(a), s = Math.sin(a); return [p[0], o[1] + y * c + z * s, o[2] - y * s + z * c]; };
function face(q) {
  const s = tilt(q, 0.34, [0, -0.7, -0.2]), p = [Math.abs(s[0]), s[1], s[2]]; let d = egg(p, [0, 0.3, -0.24], [0.68, 0.8, 0.88]); d = blend(d, egg(p, [0, -0.06, 0.22], [0.52, 0.86, 0.58]), 0.28); d = blend(d, limb(p, [0.31, -0.32, 0.08], [0.03, -0.84, 0.5], 0.17, 0.085), 0.24); d = blend(d, egg(p, [0, -0.88, 0.57], [0.085, 0.075, 0.09]), 0.16); d = blend(d, egg(p, [0.27, -0.24, 0.47], [0.2, 0.22, 0.21]), 0.22);
  d = cut(d, egg(p, [0.26, 0.03, 1.005], [0.24, 0.1, 0.2]), 0.2); d = blend(d, egg(p, [0.265, -0.01, 0.675], [0.165, 0.1, 0.115]), 0.07); d = cut(d, limb(p, [0.41, -0.085, 0.7], [0.13, -0.08, 0.785], 0.006, 0.008), 0.02); d = blend(d, limb(p, [0.44, 0.13, 0.62], [0.13, 0.2, 0.74], 0.012, 0.02), 0.2);
  d = blend(d, limb(p, [0, 0.2, 0.77], [0, -0.24, 0.94], 0.022, 0.036), 0.12); d = blend(d, egg(p, [0.045, -0.265, 0.865], [0.04, 0.032, 0.055]), 0.06); d = blend(d, limb(p, [0.1, -0.505, 0.745], [0.025, -0.48, 0.805], 0.014, 0.028), 0.05); d = blend(d, limb(p, [0.075, -0.555, 0.745], [0, -0.565, 0.785], 0.022, 0.036), 0.05); d = cut(d, limb(p, [0.115, -0.523, 0.785], [0, -0.52, 0.84], 0.004, 0.006), 0.022); d = blend(d, egg(p, [0.68, -0.05, -0.12], [0.06, 0.18, 0.12]), 0.06);
  return blend(d, limb(q, [0, -0.6, -0.15], [0, -2.1, -0.5], 0.24, 0.36), 0.2);
}
function trunk(q) {
  const p = [Math.abs(q[0]), q[1], q[2]], [x, y, z] = q, low = clamp((-3.4 - y) / 6, 0, 1), a = Math.atan2(x, z + 0.6), vein = Math.sin(a * 7 + y * 0.7 + Math.sin(y * 1.1 + a * 3) * 1.2); let d = limb(q, [0, -1.6, -0.45], [0, -2.6, -0.55], 0.42, 0.75); d = blend(d, limb(p, [0.3, -2.35, -0.55], [1.95, -2.95, -0.6], 0.5, 0.52), 0.5); d = blend(d, egg(q, [0, -3.5, -0.5], [1.55, 1.35, 0.95]), 0.6); d = blend(d, limb(p, [1.95, -2.95, -0.6], [2.5, -5.4, -0.2], 0.52, 0.4), 0.35);
  d = blend(d, limb(q, [0, -4.2, -0.6], [0.2, -11, -1.2], 1.15, 3.1), 0.9); return d + (0.05 + 0.17 * low) * (Math.abs(vein) - 0.6) * clamp((-2.3 - y) / 1.4, 0.15, 1);
}
export function brow(a, e) { const n = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], at = (t) => tilt([n[0] * t, 0.32 + n[1] * t, -0.24 + n[2] * t], -0.34, [0, -0.7, -0.2]); let lo = 0.2, hi = 2.2; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (face(at(m)) < 0) lo = m; else hi = m; } return (o) => at(lo + o); }
const wrap = async (parts, pause) => { const out = { position: [], normal: [], open: [], index: [] }; for (const [f, box, cell] of parts) await skin(f, box, cell, out, pause); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3)); g.setIndex(out.index); return g; };
export async function buildCerces(detail, pause) { const k = 1.9 - detail; return { face: await wrap([[face, [[-1.1, -2.2, -1.6], [1.1, 1.75, 1.5]], 0.022 * k]], pause), trunk: await wrap([[trunk, [[-4.6, -11, -4.8], [4.6, -1.3, 3.2]], 0.15 * k]], pause) }; }
