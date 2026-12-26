import { dice } from './fx.js';

const { sin, cos, PI } = Math;
export const mold = () => {
  const p = [], n = [], bend = [], part = [], tint = [];
  const tri = (a, b, c, m) => { const u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]), k = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...k) || 1; for (const q of [a, b, c]) { p.push(...q); n.push(k[0] / l, k[1] / l, k[2] / l); bend.push(...m.bend); part.push(m.part, m.sub ?? 0); tint.push(...m.c, m.lit ?? 0); } };
  const block = (m, a, s, b, t = s, turn = 0) => { const up = b.map((x, i) => x - a[i]), l = Math.hypot(...up) || 1, y = up.map((x) => x / l), x0 = Math.abs(y[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0], d = x0[0] * y[0] + x0[1] * y[1] + x0[2] * y[2]; let x = x0.map((e, i) => e - d * y[i]); const h = Math.hypot(...x); x = x.map((e) => e / h); const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], ring = (o, q) => [0, 1, 2, 3].map((i) => { const g = turn + PI / 4 + (i * PI) / 2, e = cos(g) * 1.414 * q[0], f = sin(g) * 1.414 * q[1]; return o.map((k, j) => k + x[j] * e + z[j] * f); }), A = ring(a, s), B = ring(b, t); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(A[i], B[j], A[j], m); tri(A[i], B[i], B[j], m); } tri(B[0], B[2], B[1], m); tri(B[0], B[3], B[2], m); tri(A[0], A[1], A[2], m); tri(A[0], A[2], A[3], m); };
  return { block, tri, done: () => ({ p, n, bend, part, tint }) };
};
export const horde = (n, seed, of) => { const R = dice(seed); return Array.from({ length: n }, (_, i) => of(R, i)).filter(Boolean); };
