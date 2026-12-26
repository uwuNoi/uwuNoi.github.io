import * as THREE from '../../vendor/three/three.min.js';
import { KIND, createMason, rough } from './mason.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const limb = (p, a, b, r0, r1, flat = 1) => {
  const x = p[0] - a[0], y = p[1] - a[1], z = (p[2] - a[2]) * flat, u = b[0] - a[0], v = b[1] - a[1], w = (b[2] - a[2]) * flat, h = clamp((x * u + y * v + z * w) / (u * u + v * v + w * w), 0, 1);
  return Math.hypot(x - u * h, y - v * h, z - w * h) - (r0 + (r1 - r0) * h);
};
const egg = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.hypot(x, y, z), g = Math.hypot(x / r[0], y / r[1], z / r[2]); return g < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g; };

export const PALM = [7.55, 4.6, 2.35], ORB = [0.35, 12.6, -6], ORB_R = 5.3;

function body(p) {
  const [x, y, z] = p, low = clamp((4.4 - y) / 2.6, 0, 1), fold = Math.sin(x * 2.3 + y * 1.25 + Math.sin(y * 0.8) * 0.8 + z * 0.7);
  let d = limb(p, [0, -1.5, 0], [0, 3.6, 0], 3.5, 1.45, 1.2) + (Math.abs(fold) - 0.6) * 0.3 * low;
  d = blend(d, limb(p, [0, 3.5, 0.05], [0, 6.3, 0], 1.38, 1.95, 1.5), 0.5);
  d = blend(d, egg(p, [0, 7.15, -0.05], [2.55, 1.5, 1.28]), 0.5);
  d = blend(d, limb(p, [0, 8.75, -0.2], [2.4, 8.35, -0.15], 0.62, 0.82), 0.45);
  d = blend(d, egg(p, [1.05, 7.4, 0.86], [1.18, 0.82, 0.52]), 0.16);
  d = blend(d, limb(p, [2.0, 7.0, -0.1], [1.2, 4.3, 0], 0.7, 0.5), 0.35);
  for (const [u, v, w] of [[0.44, 6.15, 1.12], [0.42, 5.35, 1.08], [0.4, 4.6, 1.02]]) d = blend(d, egg(p, [u, v, w], [0.44, 0.4, 0.17]), 0.1);
  d = blend(d, egg(p, [3.15, 8.1, 0], [1.08, 1.02, 0.98]), 0.24);
  d = blend(d, limb(p, [3.3, 8.0, 0.05], [5.3, 7.3, 0.55], 0.84, 0.6), 0.2);
  d = blend(d, egg(p, [4.2, 7.95, 0.15], [0.95, 0.62, 0.6]), 0.2);
  d = blend(d, limb(p, [5.3, 7.3, 0.55], [5.85, 10.6, 0.1], 0.66, 0.36), 0.16);
  d = blend(d, egg(p, [5.7, 8.7, 0.45], [0.58, 1.05, 0.62]), 0.2);
  d = blend(d, egg(p, [5.82, 11.25, 0.02], [0.27, 0.66, 0.58]), 0.2);
  for (let i = 0; i < 4; i++) { const w = -0.4 + i * 0.28, l = [12.55, 12.85, 12.8, 12.45][i]; d = blend(d, limb(p, [5.8, 11.7, w], [5.66 - i * 0.03, (11.7 + l) / 2 + 0.1, w * 1.12], 0.135, 0.115), 0.07); d = blend(d, limb(p, [5.66 - i * 0.03, (11.7 + l) / 2 + 0.1, w * 1.12], [5.42, l, w * 1.2], 0.115, 0.075), 0.05); }
  d = blend(d, limb(p, [5.75, 11.05, 0.5], [5.45, 11.75, 1.02], 0.15, 0.09), 0.1);
  d = blend(d, limb(p, [2.1, 6.35, 0.25], [4.25, 4.75, 0.75], 0.72, 0.54), 0.2);
  d = blend(d, limb(p, [4.25, 4.75, 0.75], [6.85, 4.72, 2.05], 0.56, 0.31), 0.14);
  d = blend(d, egg(p, [5.1, 4.74, 1.15], [0.85, 0.5, 0.6]), 0.2);
  d = blend(d, egg(p, [7.45, 4.7, 2.35], [0.64, 0.2, 0.5]), 0.16);
  for (let i = 0; i < 4; i++) { const w = 2.02 + i * 0.25, l = [0.72, 0.95, 0.92, 0.7][i]; d = blend(d, limb(p, [7.9, 4.68, w], [7.9 + l * 0.6, 4.76, w + 0.1 + i * 0.05], 0.12, 0.1), 0.06); d = blend(d, limb(p, [7.9 + l * 0.6, 4.76, w + 0.1 + i * 0.05], [7.9 + l * 1.05, 4.62, w + 0.16 + i * 0.08], 0.1, 0.07), 0.05); }
  d = blend(d, limb(p, [7.2, 4.72, 2.75], [7.55, 4.92, 3.2], 0.13, 0.08), 0.08);
  return blend(d, limb(p, [0, 8.5, 0], [0, 9.5, 0.3], 0.82, 0.62), 0.4);
}

function head(p) {
  const [x, y, z] = p;
  let d = egg(p, [0, 10.35, 0.25], [0.92, 1.22, 1.02]);
  d = blend(d, limb(p, [0.3, 9.95, 0.72], [0.02, 9.02, 1.12], 0.5, 0.13), 0.2);
  d = blend(d, limb(p, [0.7, 10.6, 0.45], [0.55, 9.5, 0.7], 0.3, 0.2), 0.14);
  d = Math.max(d, -(egg(p, [0, 10.3, 1.36], [0.58 - 0.34 * clamp((10.4 - y) / 1.1, 0, 1), 0.98, 0.5])));
  d = blend(d, egg(p, [0, 10.15, 0.62], [0.46, 0.92, 0.5]), 0.1);
  d = blend(d, limb(p, [0, 10.78, 1.3], [0.52, 11.05, 1.0], 0.08, 0.05), 0.05);
  return blend(d, limb(p, [0, 11.5, 0.7], [0, 10.75, 1.32], 0.09, 0.07), 0.08);
}

async function skin(f, box, cell, out, pause) {
  const n = [0, 1, 2].map((k) => Math.ceil((box[1][k] - box[0][k]) / cell) + 1), [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k), field = new Float32Array(nx * ny * nz), ids = new Int32Array(nx * ny * nz).fill(-1);
  const pos = (i, j, k) => [box[0][0] + i * cell, box[0][1] + j * cell, box[0][2] + k * cell];
  const S = 4, far = S * cell * 1.5;
  for (let c = 0; c < nz; c += S) {
    for (let b = 0; b < ny; b += S) for (let a = 0; a < nx; a += S) {
      const mid = f(pos(a + 1.5, b + 1.5, c + 1.5)), clear = Math.abs(mid) > far;
      for (let k = c; k < Math.min(nz, c + S); k++) for (let j = b; j < Math.min(ny, b + S); j++) for (let i = a; i < Math.min(nx, a + S); i++) field[at(i, j, k)] = clear ? mid : f(pos(i, j, k));
    }
    if (c % 8 === 0) await pause();
  }
  const base = out.position.length / 3, e = cell * 0.4;
  for (let k = 0; k < nz - 1; k++) { if (k % 2) await pause(); for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let count = 0; const s = [0, 0, 0];
    for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) {
      if (a & (1 << b)) continue;
      const c = a | (1 << b), p = [a & 1, (a >> 1) & 1, a >> 2], q = [c & 1, (c >> 1) & 1, c >> 2], u = field[at(i + p[0], j + p[1], k + p[2])], v = field[at(i + q[0], j + q[1], k + q[2])];
      if (u < 0 === v < 0) continue;
      const t = u / (u - v); for (let m = 0; m < 3; m++) s[m] += p[m] + (q[m] - p[m]) * t; count++;
    }
    if (!count) continue;
    const p = pos(i, j, k).map((v, m) => v + (s[m] / count) * cell); if (Math.abs(p[0]) < cell * 0.6 && i <= 1) p[0] = 0;
    const g = [0, 1, 2].map((m) => { const a = [...p], b = [...p]; a[m] += e; b[m] -= e; if (m === 0) b[0] = Math.abs(b[0]); return f(a) - f(b); }), l = Math.hypot(...g) || 1; if (p[0] === 0) g[0] = 0;
    const away = (r) => clamp(f([Math.abs(p[0] + (g[0] / l) * r), p[1] + (g[1] / l) * r, p[2] + (g[2] / l) * r]) / r, 0, 1);
    ids[at(i, j, k)] = out.position.length / 3 - base; out.position.push(...p); out.normal.push(...g.map((v) => v / l)); out.open.push(away(0.35) * 0.4 + away(1.1) * 0.6);
  } }
  const faces = [], add = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; if (flip) faces.push(a, c, b, a, d, c); else faces.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = field[at(i, j, k)] < 0;
    if (v !== field[at(i + 1, j, k)] < 0) add(ids[at(i, j - 1, k - 1)], ids[at(i, j, k - 1)], ids[at(i, j, k)], ids[at(i, j - 1, k)], !v);
    if (i > 0 && v !== field[at(i, j + 1, k)] < 0) add(ids[at(i - 1, j, k - 1)], ids[at(i - 1, j, k)], ids[at(i, j, k)], ids[at(i, j, k - 1)], !v);
    if (i > 0 && v !== field[at(i, j, k + 1)] < 0) add(ids[at(i - 1, j - 1, k)], ids[at(i, j - 1, k)], ids[at(i, j, k)], ids[at(i - 1, j, k)], !v);
  }
  const count = out.position.length / 3 - base;
  for (const i of faces) out.index.push(base + i);
  for (let i = 0; i < count; i++) { const o = (base + i) * 3; out.position.push(-out.position[o], out.position[o + 1], out.position[o + 2]); out.normal.push(-out.normal[o], out.normal[o + 1], out.normal[o + 2]); out.open.push(out.open[base + i]); }
  for (let i = 0; i < faces.length; i += 3) out.index.push(base + count + faces[i], base + count + faces[i + 2], base + count + faces[i + 1]);
}

const lift = (p) => [p[0] / 1.16, 9.3 + (p[1] - 9.3) / 1.16, p[2] / 1.16], skull = (p) => head(lift(p)) * 1.16;

export async function buildGiant(detail, pause) {
  const out = { position: [], normal: [], open: [], index: [] }, cell = 0.14 + 0.1 * (1 - detail);
  await skin(body, [[-cell, -0.6, -2.6], [9.1, 13.1, 3.6]], cell, out, pause);
  await skin(skull, [[-cell * 0.4, 8.6, -1.1], [1.45, 12.4, 2]], cell * 0.4, out, pause);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3)); g.setAttribute('open', new THREE.Float32BufferAttribute(out.open, 1)); g.setIndex(out.index);
  return g;
}

export function buildCrown(detail) {
  const m = createMason(() => 0.5, Math.max(0.6, detail)); m.place(0, 0, 0); const grow = (p) => [p[0] * 1.2, 9.3 + (p[1] - 9.3) * 1.2, p[2] * 1.16];
  for (const s of [1, -1]) for (const [base, bend, tip, w] of [[[0.62, 9.15, 0.95], [1.05, 9.7, 0.95], [1.75, 10.35, 0.75], 0.2], [[0.74, 9.55, 0.8], [1.25, 10.3, 0.7], [2.15, 11.55, 0.35], 0.32], [[0.8, 10.2, 0.6], [1.35, 11.3, 0.4], [1.95, 12.95, 0], 0.36], [[0.62, 10.9, 0.55], [1.05, 11.9, 0.35], [1.02, 13.25, 0.1], 0.3]]) m.blade(...[base, bend, tip].map((p) => { const [x, y, z] = grow(p); return [s * x, y, z]; }), w * 1.25, KIND.gold, 0.35);
  return m.build();
}

export function buildShell(detail) {
  const g = new THREE.SphereGeometry(ORB_R, Math.round(72 * detail) + 24, Math.round(48 * detail) + 16), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.012 * Math.round(rough(n.getX(i) * 3 + 5, n.getY(i) * 3 + 5, n.getZ(i) * 3 + 5) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  return g;
}
