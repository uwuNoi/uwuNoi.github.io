import { blend } from './pose.js';

const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x) => Math.min(1, Math.max(0, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const EASE = { line: (t) => t, io: (t) => t * t * (3 - 2 * t), in: (t) => t * t * t, out: (t) => 1 - (1 - t) ** 3, snap: (t) => 1 - (1 - t) ** 6, back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, hold: () => 0 };
const lerp = (a, b, t) => (typeof a === 'number' ? mix(a, b, t) : a.map((x, i) => mix(x, b[i], t)));
export const keys = (rows, join = lerp) => (t, q) => { let i = 0; while (i < rows.length - 1 && t >= rows[i + 1][0]) i++; const of = (r) => (typeof r[1] === 'function' ? r[1](t, q) : r[1]), a = rows[i], b = rows[i + 1]; if (!b || t <= a[0]) return of(a); return join(of(a), of(b), EASE[b[2] ?? 'io']((t - a[0]) / (b[0] - a[0]))); };
export const poses = (rows) => keys(rows, blend);
const PACE = 0.84;
export function clock(end, slow) {
  const D = 1 / 240, n = Math.ceil(end / D), T = new Float64Array(n + 1); for (let i = 0; i < n; i++) { const a = (i + 0.5) * D; let r = PACE; for (const [from, to, k, soft = 0.3] of slow) { const e = Math.max(0.3, soft); r = Math.min(r, mix(PACE, Math.max(0.26, k), step(from - e, from + 0.04, a) * (1 - step(to - 0.04, to + e, a)))); } T[i + 1] = T[i] + D / r; }
  return { end: T[n], film: (a) => { const x = Math.min(n - 1e-6, Math.max(0, a / D)), i = Math.floor(x); return a > end ? T[n] + a - end : mix(T[i], T[i + 1], x - i); }, action(t) { if (t >= T[n]) return end + t - T[n]; if (t <= 0) return t; let l = 0, h = n; while (h - l > 1) { const m = (l + h) >> 1; if (T[m] <= t) l = m; else h = m; } return (l + (t - T[l]) / (T[h] - T[l])) * D; } };
}
export function spline(rows) {
  const n = rows.length, w = rows[0].length, m = rows.map((r, i) => r.map((_, c) => { if (!c) return 0; const p = rows[Math.max(0, i - 1)], q = rows[Math.min(n - 1, i + 1)]; if (p === r) return (q[c] - r[c]) / (q[0] - r[0]); if (q === r) return (r[c] - p[c]) / (r[0] - p[0]); const h0 = r[0] - p[0], h1 = q[0] - r[0]; const a = (r[c] - p[c]) / h0, b = (q[c] - r[c]) / h1, k = (a * h1 + b * h0) / (h0 + h1); return Math.sign(k) * Math.min(Math.abs(k), 2.6 * Math.max(Math.abs(a), Math.abs(b))); }));
  return (t) => { let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], h = b[0] - a[0], x = clamp((t - a[0]) / h), x2 = x * x, x3 = x2 * x; return Array.from({ length: w }, (_, c) => (2 * x3 - 3 * x2 + 1) * a[c] + (x3 - 2 * x2 + x) * h * m[i][c] + (3 * x2 - 2 * x3) * b[c] + (x3 - x2) * h * m[i + 1][c]); };
}
const RATE = 60, blur = (src, sigma) => { const r = Math.ceil(sigma * RATE * 3), k = Array.from({ length: r + 1 }, (_, i) => Math.exp(-0.5 * (i / (sigma * RATE)) ** 2)), n = src.length, out = new Float64Array(n); for (let i = 0; i < n; i++) { let s = src[i] * k[0], w = k[0]; const e = Math.min(r, i, n - 1 - i); for (let j = 1; j <= e; j++) { s += (src[i - j] + src[i + j]) * k[j]; w += 2 * k[j]; } out[i] = s / w; } return out; };
export function track(rows, end) {
  const raw = spline(rows), n = Math.ceil(end * RATE) + 2, C = Array.from({ length: 9 }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) { const [, x, y, z, a, b, c, fov, roll] = raw(i / RATE), d = [a - x, b - y, c - z], l = Math.hypot(...d) || 1; [x, y, z, d[0] / l, d[1] / l, d[2] / l, Math.log(l), fov, roll].forEach((q, j) => { C[j][i] = q; }); }
  const S = C.map((c, j) => blur(blur(c, [0.2, 0.2, 0.2, 0.17, 0.17, 0.17, 0.2, 0.34, 0.3][j]), [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.2, 0.2][j]));
  return (T, o = []) => { const x = Math.min(n - 1.001, Math.max(0, T * RATE)), i = Math.floor(x), f = x - i, g = (j) => S[j][i] + (S[j][i + 1] - S[j][i]) * f, l = Math.exp(g(6)); o[0] = T; for (let j = 0; j < 3; j++) { o[j + 1] = g(j); o[j + 4] = g(j) + g(j + 3) * l; } o[7] = g(7); o[8] = g(8); return o; };
}
