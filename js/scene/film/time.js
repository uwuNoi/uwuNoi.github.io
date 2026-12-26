import { blend } from './pose.js';

const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x) => Math.min(1, Math.max(0, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const EASE = { line: (t) => t, io: (t) => t * t * (3 - 2 * t), in: (t) => t * t * t, out: (t) => 1 - (1 - t) ** 3, snap: (t) => 1 - (1 - t) ** 6, back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, hold: () => 0 };
const lerp = (a, b, t) => (typeof a === 'number' ? mix(a, b, t) : a.map((x, i) => mix(x, b[i], t)));
export const keys = (rows, join = lerp) => (t, q) => { let i = 0; while (i < rows.length - 1 && t >= rows[i + 1][0]) i++; const of = (r) => (typeof r[1] === 'function' ? r[1](t, q) : r[1]), a = rows[i], b = rows[i + 1]; if (!b || t <= a[0]) return of(a); return join(of(a), of(b), EASE[b[2] ?? 'io']((t - a[0]) / (b[0] - a[0]))); };
export const poses = (rows) => keys(rows, blend);
export function clock(end, slow) {
  const D = 1 / 240, n = Math.ceil(end / D), T = new Float64Array(n + 1); for (let i = 0; i < n; i++) { const a = (i + 0.5) * D; let r = 1; for (const [from, to, k, soft = 0.12] of slow) r = Math.min(r, mix(1, k, step(from - soft, from, a) * (1 - step(to, to + soft, a)))); T[i + 1] = T[i] + D / r; }
  return { end: T[n], film: (a) => { const x = Math.min(n - 1e-6, Math.max(0, a / D)), i = Math.floor(x); return a > end ? T[n] + a - end : mix(T[i], T[i + 1], x - i); }, action(t) { if (t >= T[n]) return end + t - T[n]; if (t <= 0) return t; let l = 0, h = n; while (h - l > 1) { const m = (l + h) >> 1; if (T[m] <= t) l = m; else h = m; } return (l + (t - T[l]) / (T[h] - T[l])) * D; } };
}
export function spline(rows) {
  const n = rows.length, w = rows[0].length, m = rows.map((r, i) => r.map((_, c) => { if (!c) return 0; const p = rows[Math.max(0, i - 1)], q = rows[Math.min(n - 1, i + 1)]; if (p === r) return (q[c] - r[c]) / (q[0] - r[0]); if (q === r) return (r[c] - p[c]) / (r[0] - p[0]); const h0 = r[0] - p[0], h1 = q[0] - r[0]; const a = (r[c] - p[c]) / h0, b = (q[c] - r[c]) / h1, k = (a * h1 + b * h0) / (h0 + h1); return a * b <= 0 ? 0 : Math.sign(k) * Math.min(Math.abs(k), 2.6 * Math.abs(a), 2.6 * Math.abs(b)); }));
  return (t) => { let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], h = b[0] - a[0], x = clamp((t - a[0]) / h), x2 = x * x, x3 = x2 * x; return Array.from({ length: w }, (_, c) => (2 * x3 - 3 * x2 + 1) * a[c] + (x3 - 2 * x2 + x) * h * m[i][c] + (3 * x2 - 2 * x3) * b[c] + (x3 - x2) * h * m[i + 1][c]); };
}
