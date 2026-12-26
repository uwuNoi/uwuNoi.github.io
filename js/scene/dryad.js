import * as THREE from '../../vendor/three/three.min.js';
import { blend, clamp, egg, limb, skin } from './giant.js';

const cut = (a, b, k) => -blend(-a, b, k), tilt = (p, a, o) => { const y = p[1] - o[1], z = p[2] - o[2], c = Math.cos(a), s = Math.sin(a); return [p[0], o[1] + y * c + z * s, o[2] - y * s + z * c]; };
function face(q) {
  const s = tilt(q, 0.34, [0, -0.7, -0.2]), p = [Math.abs(s[0]), s[1], s[2]], [x, y] = p; let d = egg(p, [0, 0.3, -0.24], [0.7, 0.8, 0.88]); d = blend(d, egg(p, [0, -0.1, 0.22], [0.55, 0.84, 0.58]), 0.28); d = blend(d, limb(p, [0.4, -0.3, 0.02], [0.05, -0.83, 0.5], 0.2, 0.11), 0.24); d = blend(d, egg(p, [0, -0.85, 0.6], [0.12, 0.09, 0.11]), 0.16); d = blend(d, egg(p, [0.31, -0.24, 0.46], [0.21, 0.2, 0.22]), 0.2);
  d = cut(d, egg(p, [0.27, 0.04, 0.95], [0.22, 0.1, 0.2]), 0.12); d = blend(d, egg(p, [0.27, 0.0, 0.67], [0.16, 0.085, 0.115]), 0.04); d = cut(d, limb(p, [0.42, -0.045, 0.7], [0.12, -0.065, 0.79], 0.012, 0.012), 0.02); d = blend(d, limb(p, [0.46, 0.17, 0.62], [0.12, 0.16, 0.79], 0.014, 0.022), 0.05);
  d = blend(d, limb(p, [0, 0.16, 0.77], [0, -0.22, 0.95], 0.035, 0.052), 0.1); d = blend(d, egg(p, [0.06, -0.255, 0.87], [0.05, 0.04, 0.065]), 0.05); d = blend(d, limb(p, [0.14, -0.505, 0.72], [0.035, -0.465, 0.815], 0.02, 0.036), 0.04); d = blend(d, limb(p, [0.11, -0.555, 0.735], [0, -0.57, 0.79], 0.026, 0.044), 0.04); d = cut(d, limb(p, [0.15, -0.522, 0.77], [0, -0.512, 0.85], 0.008, 0.01), 0.018); d = blend(d, egg(p, [0.71, -0.05, -0.12], [0.06, 0.18, 0.12]), 0.06);
  return blend(d, limb(q, [0, -0.6, -0.15], [0, -2.1, -0.5], 0.28, 0.4), 0.2);
}
function trunk(q) {
  const p = [Math.abs(q[0]), q[1], q[2]], [x, y, z] = q, low = clamp((-3.4 - y) / 6, 0, 1), a = Math.atan2(x, z + 0.6), vein = Math.sin(a * 7 + y * 0.7 + Math.sin(y * 1.1 + a * 3) * 1.2); let d = limb(q, [0, -1.6, -0.45], [0, -2.6, -0.55], 0.42, 0.75); d = blend(d, limb(p, [0.3, -2.35, -0.55], [1.95, -2.95, -0.6], 0.5, 0.52), 0.5); d = blend(d, egg(q, [0, -3.5, -0.5], [1.55, 1.35, 0.95]), 0.6); d = blend(d, limb(p, [1.95, -2.95, -0.6], [2.5, -5.4, -0.2], 0.52, 0.4), 0.35);
  d = blend(d, limb(q, [0, -4.2, -0.6], [0.2, -11, -1.2], 1.15, 3.1), 0.9); return d + (0.05 + 0.17 * low) * (Math.abs(vein) - 0.6) * clamp((-2.3 - y) / 1.4, 0.15, 1);
}
const wrap = async (parts, pause) => { const out = { position: [], normal: [], open: [], index: [] }; for (const [f, box, cell] of parts) await skin(f, box, cell, out, pause); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3)); g.setIndex(out.index); return g; };
export async function buildCerces(detail, pause) { const k = 1.9 - detail; return { face: await wrap([[face, [[-1.1, -2.2, -1.6], [1.1, 1.75, 1.5]], 0.027 * k]], pause), trunk: await wrap([[trunk, [[-4.6, -11, -4.8], [4.6, -1.3, 3.2]], 0.15 * k]], pause) }; }
