import * as THREE from '../../vendor/three/three.min.js';
import { KIND, createMason, rough } from './mason.js';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const limb = (p, a, b, r0, r1, flat = 1) => {
  const x = p[0] - a[0], y = p[1] - a[1], z = (p[2] - a[2]) * flat, u = b[0] - a[0], v = b[1] - a[1], w = (b[2] - a[2]) * flat, h = clamp((x * u + y * v + z * w) / (u * u + v * v + w * w), 0, 1);
  return Math.hypot(x - u * h, y - v * h, z - w * h) - (r0 + (r1 - r0) * h);
};
export const egg = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.hypot(x, y, z), g = Math.hypot(x / r[0], y / r[1], z / r[2]); return g < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g; };

export const PALM = [7.55, 3.4, 2.45], ORB = [0.35, 12.6, -6], ORB_R = 5.3;

const hash = (x, y, z, k) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 53.3) * 43758.5453; return s - Math.floor(s); };
const plates = (p, size, deep, gap) => {
  const x = p[0] / size, y = p[1] / size, z = p[2] / size, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let f = 9, g = 9, c = null;
  for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) { const a = i + u, b = j + v, e = k + w, m = [a + hash(a, b, e, 1), b + hash(a, b, e, 2), e + hash(a, b, e, 3), a, b, e], d = Math.hypot(m[0] - x, m[1] - y, m[2] - z); if (d < f) { g = f; f = d; c = m; } else if (d < g) g = d; }
  const t = (n) => hash(c[3], c[4], c[5], n) - 0.5; return deep * (t(4) + (x - c[0]) * t(5) * 2 + (y - c[1]) * t(6) * 2 + (z - c[2]) * t(7) * 2) + gap * Math.max(0, 1 - (g - f) / 0.16);
};
const torso = (q) => {
  const p = [Math.abs(q[0]), q[1], q[2]], [x, y] = p; let d = limb(p, [0, 3.2, 0], [0, 5.7, 0], 1.3, 1.5, 1.35);
  d = blend(d, egg(p, [0, 7.0, -0.15], [2.4, 1.6, 1.25]), 0.45); d = blend(d, limb(p, [2.15, 7.5, -0.35], [1.0, 4.4, 0], 0.8, 0.45), 0.25); d = blend(d, limb(p, [0, 8.85, -0.35], [2.6, 8.35, -0.2], 0.72, 0.8), 0.35);
  d = blend(d, egg(p, [1.12, 7.3, 0.78], [1.22, 0.98, 0.66]), 0.1); d = blend(d, egg(p, [1.55, 6.2, 0.62], [0.72, 0.5, 0.5]), 0.08); for (const [u, v, w, a, b] of [[0.46, 5.7, 1.05, 0.46, 0.42], [0.45, 4.95, 1.0, 0.45, 0.4], [0.42, 4.2, 0.95, 0.43, 0.42]]) d = blend(d, egg(p, [u, v, w], [a, b, 0.3]), 0.05);
  d = Math.max(d, 0.1 - Math.hypot(x, (p[2] - 1.35) * 0.9) * 0.9 - Math.max(0, 5.9 - y) * 2 - Math.max(0, y - 8.2) * 2); d = blend(d, limb(p, [0, 8.5, -0.05], [0, 9.9, 0.2], 0.8, 0.6), 0.3); return d + plates(q, 1.6, 0.07, 0.09);
};
const robe = (p) => {
  const [x, y, z] = p, h = clamp((4.5 - y) / 6.4, 0, 1), a = Math.atan2(x, z * 1.15), n = 9, turn = a / (Math.PI * 2) * n + h * 1.7 + 0.35 * Math.sin(y * 1.1), id = Math.floor(turn), f = turn - id, r = 1.42 + 2.7 * h ** 1.25 + (hash(id, 1, 1, 9) - 0.5) * 0.7 * h + 0.32 * h * (Math.abs(f - 0.5) < 0.42 ? 0 : -1) + 0.2 * h * (0.5 - f);
  return Math.max((Math.hypot(x, z * 1.15) - r) * 0.72, y - 4.6, -2.4 - y) + plates([x, y * 0.42 + x * 0.3, z], 1.25, 0.22, 0.16);
};
const hand = (p, s, lift) => {
  let d = lift ? egg(p, [s * 5.62, 11.2, 0.05], [0.3, 0.68, 0.6]) : egg(p, [s * 7.45, 4.7, 2.35], [0.68, 0.23, 0.55]);
  for (let i = 0; i < 4; i++) { if (lift) { const w = -0.42 + i * 0.3, l = [12.45, 12.8, 12.75, 12.35][i]; d = blend(d, limb(p, [s * 5.6, 11.7, w], [s * 5.5, (11.7 + l) / 2 + 0.1, w * 1.12], 0.155, 0.135), 0.05); d = blend(d, limb(p, [s * 5.5, (11.7 + l) / 2 + 0.1, w * 1.12], [s * 5.24, l, w * 1.2], 0.135, 0.11), 0.03); } else { const w = 1.98 + i * 0.27, l = [0.8, 1.05, 1.0, 0.78][i]; d = blend(d, limb(p, [s * 7.9, 4.68, w], [s * (7.9 + l * 0.6), 4.8, w + 0.1 + i * 0.05], 0.14, 0.125), 0.05); d = blend(d, limb(p, [s * (7.9 + l * 0.6), 4.8, w + 0.1 + i * 0.05], [s * (7.9 + l * 1.05), 4.6, w + 0.16 + i * 0.08], 0.125, 0.1), 0.03); } }
  return lift ? blend(d, limb(p, [s * 5.6, 10.95, 0.5], [s * 5.25, 11.8, 1.0], 0.17, 0.11), 0.08) : blend(d, limb(p, [s * 7.15, 4.72, 2.78], [s * 7.55, 5.0, 3.25], 0.155, 0.1), 0.08);
};
const upper = (s) => (p) => {
  let d = egg(p, [s * 3.1, 8.05, -0.05], [1.18, 1.1, 1.08]); d = blend(d, limb(p, [s * 3.3, 7.9, 0], [s * 5.25, 6.85, 0.45], 0.88, 0.58), 0.14); d = blend(d, egg(p, [s * 4.25, 7.6, 0.2], [0.98, 0.62, 0.68]), 0.1);
  if (s < 0) { d = blend(d, limb(p, [-5.25, 6.85, 0.45], [-5.6, 10.6, 0.1], 0.62, 0.36), 0.08); d = blend(d, egg(p, [-5.5, 8.4, 0.35], [0.62, 1.15, 0.66]), 0.12); } else { d = blend(d, limb(p, [5.25, 6.85, 0.45], [5.0, 9.9, -2.4], 0.64, 0.42), 0.08); d = blend(d, egg(p, [4.96, 10.2, -2.7], [0.5, 0.7, 0.6]), 0.12); }
  d += plates(p, 1.5, 0.06, 0.07); return s < 0 ? blend(d, hand(p, -1, true), 0.1) : d;
};
const lower = (s) => (p) => {
  let d = limb(p, [s * 2.7, 6.0, 0.3], [s * 4.7, 4.1, 0.75], 0.8, 0.6); d = Math.max(d, 2.45 + 0.3 * Math.sin(p[1] * 3.1) - s * p[0]); d = blend(d, egg(p, [s * 3.55, 5.3, 0.5], [0.86, 0.86, 0.76]), 0.1); d = blend(d, limb(p, [s * 4.7, 4.1, 0.75], [s * 6.9, 3.4, 2.15], 0.62, 0.34), 0.1); d = blend(d, egg(p, [s * 5.4, 3.95, 1.2], [0.95, 0.6, 0.68]), 0.12);
  return blend(d + plates(p, 1.4, 0.06, 0.07), hand([p[0], p[1] + 1.2, p[2] - 0.1], s, false), 0.1);
};
const hoodAt = (y) => clamp(1 - Math.abs((y - 10.35) / 1.12) ** 2.2, 0, 1) ** 0.5 * (0.62 - 0.2 * clamp((10.2 - y) / 1.2, 0, 1));
const head = (q) => {
  const p = [Math.abs(q[0]), q[1], q[2]], [x, y, z] = p; let d = egg(p, [0, 10.4, 0.1], [1.08, 1.32, 1.12]); d = blend(d, limb(p, [0, 11.2, 0.2], [0, 12.15, 0.55], 0.62, 0.1), 0.35); d = blend(d, limb(p, [0.72, 10.2, 0.5], [0.16, 8.75, 1.15], 0.42, 0.14), 0.18); d = blend(d, limb(p, [0.8, 9.7, 0.1], [1.3, 8.9, 0.2], 0.5, 0.42), 0.25);
  const cut = Math.max(x - hoodAt(y), 0.35 - z, Math.abs(y - 10.35) - 1.12); d = Math.max(d, -cut); return Math.min(d, Math.max(egg(p, [0, 10.2, 0.42], [0.72, 1.12, 0.66]) + 0.03 * Math.max(0, 1 - x / 0.06), 0));
};

export async function skin(f, box, cell, out, pause, twin = false) {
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
    const p = pos(i, j, k).map((v, m) => v + (s[m] / count) * cell); if (twin && Math.abs(p[0]) < cell * 0.6 && i <= 1) p[0] = 0;
    const g = [0, 1, 2].map((m) => { const a = [...p], b = [...p]; a[m] += e; b[m] -= e; if (twin && m === 0) b[0] = Math.abs(b[0]); return f(a) - f(b); }), l = Math.hypot(...g) || 1; if (twin && p[0] === 0) g[0] = 0;
    const away = (r) => clamp(f([p[0] + (g[0] / l) * r, p[1] + (g[1] / l) * r, p[2] + (g[2] / l) * r]) / r, 0, 1);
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
  if (!twin) return; for (let i = 0; i < count; i++) { const o = (base + i) * 3; out.position.push(-out.position[o], out.position[o + 1], out.position[o + 2]); out.normal.push(-out.normal[o], out.normal[o + 1], out.normal[o + 2]); out.open.push(out.open[base + i]); }
  for (let i = 0; i < faces.length; i += 3) out.index.push(base + count + faces[i], base + count + faces[i + 2], base + count + faces[i + 1]);
}

const PARTS = [[torso, [[-3.6, 2.9, -2], [3.6, 10, 2.1]], 1], [robe, [[-5.4, -2.5, -4.8], [5.4, 4.9, 4.8]], 1.35], [upper(-1), [[-6.7, 5.9, -1.4], [-1.7, 13.1, 1.6]], 0.85], [upper(1), [[1.7, 5.9, -3.6], [6.3, 11.2, 1.6]], 1], [lower(-1), [[-9.2, 2.5, -0.7], [-2, 6.9, 3.8]], 0.8], [lower(1), [[2, 2.5, -0.7], [9.2, 6.9, 3.8]], 0.8], [head, [[-1.8, 8.5, -1.3], [1.8, 12.4, 1.6]], 0.5]];
export async function buildGiant(detail, pause) {
  const out = { position: [], normal: [], open: [], index: [] }, cell = 0.095 + 0.11 * (1 - detail); for (const [f, box, k] of PARTS) await skin(f, box, cell * k, out, pause);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3)); g.setAttribute('open', new THREE.Float32BufferAttribute(out.open, 1)); g.setIndex(out.index); return g;
}

const front = (x, y, f = (p) => Math.min(torso(p), robe(p))) => { let z = 5; for (let i = 0; i < 60; i++) { const d = f([x, y, z]); if (d < 0.01) break; z -= Math.max(0.02, d * 0.8); if (z < -2) return 0; } return z; };
const loop = (m, c, u, v, r, w, from = 0, to = Math.PI * 2, n = 26) => m.sweep(Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [0, 1, 2].map((k) => c[k] + u[k] * Math.cos(a) * r[0] + v[k] * Math.sin(a) * r[1]); }), w, KIND.gold, 6);
const cuff = (m, a, b, t, r, w) => { const d = b.map((x, i) => x - a[i]), l = Math.hypot(...d), n = d.map((x) => x / l), u = [n[1], -n[0], 0], q = Math.hypot(...u) || 1, e = u.map((x) => x / q), v = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]]; loop(m, a.map((x, i) => x + d[i] * t), e, v, [r, r], w); };
const flame = (m, a, b, c, w, kind) => {
  const at = (t) => a.map((x, i) => x * (1 - t) ** 2 + 2 * b[i] * t * (1 - t) + c[i] * t * t), N = 14, row = (t) => { const p = at(t), q = at(Math.min(1, t + 0.02)), o = at(Math.max(0, t - 0.02)), d = [q[0] - o[0], q[1] - o[1]], l = Math.hypot(...d) || 1, n = [-d[1] / l, d[0] / l], k = w * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92) ** 0.72) ** 0.9 * (1 - t * 0.25); return [-1, 0, 1].map((e) => m.put([p[0] + n[0] * k * e, p[1] + n[1] * k * e, p[2] + (e ? -0.12 : 0.1)], [n[0] * e * 0.6, n[1] * e * 0.6, 0.8], kind, 0.2 + e * 0.05, 0.3 + t * 0.05)); };
  let last = row(0); for (let i = 1; i <= N; i++) { const r = row(i / N); for (const e of [0, 1]) m.index.push(last[e], last[e + 1], r[e], last[e + 1], r[e + 1], r[e]); last = r; }
};
const flames = (m, s, kind) => { for (const [a, b, c, w] of [[[1.2, 9.2, 0], [2.0, 9.9, 0], [2.35, 11.5, -0.1], 0.24], [[1.5, 10.0, -0.15], [2.75, 12.3, -0.2], [0.72, 14.7, -0.2], 0.52], [[1.42, 11.9, -0.1], [1.75, 12.9, -0.1], [0.2, 13.4, -0.05], 0.24], [[1.5, 9.5, 0.1], [2.0, 10.4, 0.1], [2.0, 12.0, 0], 0.17]]) flame(m, [s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], [s * c[0], c[1], c[2]], w, kind); };
export function buildCrown(detail, lit = true) {
  const m = createMason(() => 0.5, Math.max(0.7, detail)); m.place(0, 0, 0); loop(m, [0, 10.75, -0.25], [1, 0, 0], [0, 1, 0.05], [1.62, 1.72], (t) => 0.13 + 0.07 * Math.sin(t * Math.PI), -1.1, Math.PI + 1.1, 40); loop(m, [0, 10.75, -0.12], [1, 0, 0], [0, 1, 0.05], [1.48, 1.56], 0.05, -1.0, Math.PI + 1.0, 40);
  for (const s of [-1, 1]) { if (lit) flames(m, s, KIND.gold);
    const rim = Array.from({ length: 13 }, (_, i) => { const y = 9.26 + (i / 12) * 2.2; return [s * hoodAt(y) * 1.03, y, 0.98 - 0.34 * Math.abs((y - 10.4) / 1.1) ** 2 + 0.12 * clamp((9.9 - y) / 0.6, 0, 1)]; }); m.sweep(rim, 0.055, KIND.gold, 5); m.sweep([[s * 0.86, 10.5, 0.72], [s * 0.7, 9.7, 0.98], [s * 0.36, 9.0, 1.22], [s * 0.06, 8.5, 1.4]], 0.06, KIND.gold, 5); m.sweep([[0, 10.0, 1.12], [s * 0.3, 10.03, 1.06], [s * 0.6, 10.14, 0.86]], 0.035, KIND.gold, 5);
    for (const [a, b, t, r] of [[[3.3, 7.9, 0], [5.25, 6.85, 0.45], 0.18, 0.98], [[3.3, 7.9, 0], [5.25, 6.85, 0.45], 0.82, 0.74], [[2.7, 6.0, 0.3], [4.7, 4.1, 0.75], 0.78, 0.72], [[4.7, 4.1, 0.75], [6.9, 3.4, 2.15], 0.3, 0.69], [[4.7, 4.1, 0.75], [6.9, 3.4, 2.15], 0.92, 0.42]]) cuff(m, [s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], t, r, 0.06); }
  m.sweep([[0, 11.35, 0.85], [0, 10.7, 1.07], [0, 10.0, 1.13], [0, 9.35, 0.98]], 0.035, KIND.gold, 5); cuff(m, [-5.25, 6.85, 0.45], [-5.6, 10.6, 0.1], 0.35, 0.7, 0.06); cuff(m, [-5.25, 6.85, 0.45], [-5.6, 10.6, 0.1], 0.9, 0.46, 0.06); return m.build();
}
export function buildVeins(kind) {
  const m = createMason(() => 0.5, 1); m.place(0, 0, 0); const at = ([x, y]) => [x, y, front(x, y) + 0.05], vein = (pts, w) => { const P = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 3; j++) P.push([pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * j) / 3, pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * j) / 3]); P.push(pts.at(-1)); P.forEach((p, i) => { if (!i) return; const q = P[i - 1], d = [p[0] - q[0], p[1] - q[1]], l = Math.hypot(...d) || 1, n = [-d[1] / l, d[0] / l], k = (u) => w * (0.35 + 0.65 * Math.sin(Math.min(1, u / (P.length - 1)) * Math.PI * 0.9 + 0.2)) * (0.8 + 0.4 * hash(u, w * 9, 0, 1)), a = k(i - 1), b = k(i); m.face([at([q[0] + n[0] * a, q[1] + n[1] * a]), at([q[0] - n[0] * a, q[1] - n[1] * a]), at([p[0] - n[0] * b, p[1] - n[1] * b]), at([p[0] + n[0] * b, p[1] + n[1] * b])], [0, 0, 1], kind); }); }, shard = (l) => m.face(l.map(at), [0, 0, 1], kind);
  for (const s of [-1, 1]) flames(m, s, kind); for (const s of [-1, 1]) { const S = (l) => l.map(([x, y]) => [s * x, y]); vein(S([[0, 7.75], [0.35, 8.0], [0.75, 7.95], [1.2, 8.22], [1.6, 8.12], [2.2, 8.4]]), 0.11); for (const l of [[[0.3, 8.0], [0.55, 8.0], [0.5, 8.42]], [[0.75, 7.9], [1.05, 8.1], [0.98, 7.62]], [[1.15, 8.2], [1.45, 8.2], [1.5, 8.55]], [[0, 7.9], [0.3, 8.02], [0, 7.35]], [[1.6, 8.1], [1.85, 8.25], [1.95, 7.85]]]) shard(S(l)); vein(S([[0, 6.5], [0.3, 6.28], [0.75, 6.12], [1.2, 5.82], [1.62, 5.6]]), 0.08); for (const l of [[[0.95, 6.0], [1.65, 5.62], [1.5, 5.25]], [[0.95, 6.0], [1.5, 5.25], [1.1, 5.4]], [[1.6, 5.7], [1.95, 5.95], [1.65, 5.45]]]) shard(S(l)); vein(S([[1.1, 5.4], [0.92, 4.9], [1.05, 4.4]]), 0.05); }
  vein([[0, 7.8], [0.03, 7.2], [-0.03, 6.8], [0, 6.45]], 0.09); for (const l of [[[0, 6.4], [0.12, 5.9], [-0.1, 5.3], [0.06, 4.7], [-0.25, 4.1], [0.2, 3.4], [0, 2.7]], [[-0.25, 4.1], [-0.9, 3.4], [-1.0, 2.5], [-1.7, 1.5], [-1.8, 0.4]], [[0.2, 3.4], [0.9, 2.6], [1.0, 1.6], [1.8, 0.8], [2.1, -0.4]], [[0, 2.7], [-0.4, 1.7], [0.2, 0.8], [-0.3, -0.4]], [[1.0, 1.6], [0.6, 0.6], [0.9, -0.6]]]) vein(l, 0.07);
  for (const s of [-1, 1]) for (const [x, z, w, h] of [[8.75, 2.2, 0.07, 9], [8.95, 2.5, 0.1, 12], [8.9, 2.85, 0.07, 10], [8.65, 3.2, 0.06, 8], [7.5, 2.9, 0.08, 11]]) for (const r of [0, 1]) m.face([[s * x - w * (1 - r), 3.42, z - w * r], [s * x + w * (1 - r), 3.42, z + w * r], [s * x + 0.01, 3.42 - h, z + 0.01], [s * x - 0.01, 3.42 - h, z - 0.01]], r ? [1, 0, 0] : [0, 0, 1], kind); return m.build();
}

export function buildShell(detail) {
  const g = new THREE.SphereGeometry(ORB_R, Math.round(72 * detail) + 24, Math.round(48 * detail) + 16), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.012 * Math.round(rough(n.getX(i) * 3 + 5, n.getY(i) * 3 + 5, n.getZ(i) * 3 + 5) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  return g;
}
