import { STAND } from './pose.js';

const { sin, hypot, min, atan2, cos } = Math, WAVE = [0.62, 1.07, 0.41];
const get = (p, k) => p[k] ?? STAND[k], join = (list, ws) => list[0].map((_, i) => list.reduce((s, v, j) => s + (v[i] ?? 0) * ws[j], 0));
const LATE = { bend: [0.55, 0.45, 0, 0.2], head: [0.6, 0.4, 0, 0.16], R: [0.5, 0.5, 0, 0.17], L: [0.5, 0.5, 0, 0.17], eR: [0.3, 0.45, 0.25, 0.1], eL: [0.3, 0.45, 0.25, 0.1], wR: [0.25, 0.4, 0.35, 0.2], wL: [0.25, 0.4, 0.35, 0.2], gR: [0.4, 0.35, 0.25, 0.1], gL: [0.4, 0.35, 0.25, 0.1], turn: [0.82, 0.18, 0, 0.08], hip: [0.8, 0.2, 0, 0.1] }, GAP = [0, 0.045, 0.1, 0.17, 0.27];
export function alive(of, t, q, seed = 0, calm = 1) {
  const now = of(t, q); if (!now.pose || calm <= 0) return now; const all = [now.pose, ...GAP.slice(1).map((d) => of(t - d, q).pose)], pose = { ...now.pose }, old = {};
  for (const k in LATE) { const v = all.map((p) => get(p, k)); if (v.every((e) => e === v[0])) continue; const [a, b, c, g] = LATE[k], base = join(v, [a, b, c, 0, 0]), tail = join(v, [0, 0, 0.3, 0.4, 0.3]); pose[k] = base.map((x, i) => x + (x - tail[i]) * g * calm); if (k === 'bend') old.bend = pose[k].map((x, i) => x - (get(now.pose, k)[i] ?? 0)); }
  const fast = min(1, hypot(...join([get(all[0], 'R'), get(all[3], 'R')], [1, -1])) + hypot(...join([get(all[0], 'hip'), get(all[3], 'hip')], [2, -2])) + hypot(...now.p.map((x, i) => x - of(t - 0.1, q).p[i])) * 3), k = calm * (1 - 0.8 * fast), w = (i, o = 0) => sin(t * WAVE[i] * 2 + seed * 2.3 + o) * 0.65 + sin(t * WAVE[i] * 4.7 + seed + o * 1.7) * 0.35, breath = sin(t * 2.3 + seed) ;
  const put = (n, d) => { const v = get(pose, n); pose[n] = v.map((x, i) => x + (d[i] ?? 0) * k); }; put('hip', [0.016 * w(0), -0.004 - 0.004 * breath, 0.008 * w(2, 1)]); put('turn', [0.03 * w(0, 2), 0, 0.02 * w(0)]); put('bend', [0.02 * w(2), 0.012 - 0.03 * breath, -0.03 * w(0)]); put('head', [0.05 * w(1, 3), 0.022 * breath + 0.03 * w(2, 5), 0.035 * w(0, 4)]);
  if (!(pose.use?.[0] > 0.5)) put('R', [0.01 * w(1), 0.016 * breath, 0.02 * w(0, 1)]); if (!(pose.use?.[1] > 0.5)) put('L', [0.01 * w(1, 2), 0.016 * breath, 0.02 * w(0, 3)]); if (pose.use?.[0] > 0.02 || pose.use?.[1] > 0.02) { const pr = get(pose, 'prop'); pose.prop = [pr[0], pr[1] + 0.006 * breath * k, pr[2] + 0.004 * w(0) * k, pr[3] + 0.014 * w(1) * k, pr[4], pr[5] + 0.014 * w(2, 2) * k]; }
  if (old.bend) { const h = get(pose, 'head'); pose.head = [h[0] - old.bend[0] * 0.6, h[1] - old.bend[1] * 0.6, h[2] - old.bend[2] * 0.4]; }
  const blink = now.blink ?? (((t * 0.37 + seed * 0.71) % 1.13) < 0.045 ? 1 : 0); return { ...now, pose, blink };
}
export const sweep = (of, t, q) => { const now = of(t, q), D = [0.05, 0.1, 0.16, 0.24], W = [0.45, 0.35, 0.25, 0.12], d = [0, 0, 0]; let spin = 0; D.forEach((e, j) => { const b = of(t - e, q); now.p.forEach((x, i) => { d[i] += (b.p[i] - x) * W[j]; }); const a = (b.yaw ?? 0) - (now.yaw ?? 0); spin += atan2(sin(a), cos(a)) * W[j]; }); return { d, spin }; };

