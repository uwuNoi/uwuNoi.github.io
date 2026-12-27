import { hypot, step, table } from './doll.js';

const HER = { thigh: 0.86, knee: 0.85, calf: 0.86, ankle: 0.8, foot: 0.92 }, HIM = { thigh: 0.88, knee: 0.88, calf: 0.88, ankle: 0.86, foot: 0.95 }, KID = { thigh: 1, knee: 1.32, calf: 1.12, ankle: 1, foot: 1 };
export const FIT = {
  phainon: { ...HIM, head: 0.95, rise: 1.055 }, khaslana: { ...HIM, head: 0.95, rise: 1.05 }, mydei: { ...HIM, thigh: 0.9, calf: 0.86, rise: 1.015 }, anaxa: { ...HIM, thigh: 0.68, knee: 0.78, head: 0.96, rise: 1.02 }, danheng: { ...HIM, thigh: 0.93, knee: 0.92, calf: 0.93, head: 0.92, rise: 1.085 },
  castorice: { ...HER, thigh: 0.84, skirt: 0.86 }, aglaea: { ...HER, head: 0.95, rise: 1.01, skirt: 0.78 }, hyacine: { ...HER, thigh: 0.83, calf: 0.84 }, cipher: { ...HER, thigh: 0.97, knee: 0.86, calf: 0.84, head: 0.88, rise: 1.055 }, hysilens: { ...HER, thigh: 0.9, knee: 0.86, calf: 0.84 }, cerydra: { ...HER, head: 0.94, rise: 1.01 }, evernight: { ...HER, rise: 1.015 }, cyrene: { ...HER, head: 0.86, rise: 1.05 }, tribbie: KID, trianne: KID, trinnon: KID,
};
export function stretch({ attrs: { position: [P], normal: [N] }, limbs, hands, chin }, { rise = 1 }) {
  if (rise === 1) return; const legs = limbs.filter((l) => l.at(-1)[1] < chin[1] * 0.2), hip = legs[0][0][1], top = hip * rise, k = (chin[1] - top) / (chin[1] - hip), to = (y) => (y <= 0 || y >= chin[1] ? y : y < hip ? y * rise : top + (y - hip) * k), rate = (y) => (y <= 0 || y >= chin[1] ? 1 : y < hip ? rise : k);
  for (let i = 0; i < P.length; i += 3) { const r = 1 / rate(P[i + 1]), y = N[i + 1] * r, l = hypot(N[i], y, N[i + 2]) || 1; N[i] /= l; N[i + 1] = y / l; N[i + 2] /= l; P[i + 1] = to(P[i + 1]); }
  for (const l of limbs) for (const p of l) p[1] = to(p[1]); for (const h of Object.values(hands)) h.wrist = [h.wrist[0], to(h.wrist[1]), h.wrist[2]];
}
export function trim({ attrs: { position: [P] }, limbs }, J, f, { legs, skirts, head }) {
  const path = { R: null, L: null }; for (const l of limbs) if (l.at(-1)[1] < J.tall * 0.2) path[l.at(-1)[0] < 0 ? 'R' : 'L'] ??= l; path.R ??= path.L?.map(([x, y, z]) => [-x, y, z]); path.L ??= path.R?.map(([x, y, z]) => [-x, y, z]);
  if (f.thigh) for (const s of ['R', 'L']) {
    const l = path[s], [S, E, W] = J[`leg${s}`], size = table([[-1, f.foot], [W[1] * 0.55, f.foot], [W[1] + 0.03, f.ankle], [W[1] + (E[1] - W[1]) * 0.62, f.calf], [E[1], f.knee], [E[1] + (S[1] - E[1]) * 0.45, f.thigh], [S[1] - 0.06, f.thigh], [S[1] + 0.05, 1], [9, 1]]), core = (y) => { let i = 1; while (i < l.length - 1 && l[i][1] > y) i++; const a = l[i - 1], b = l[i], t = Math.min(1, Math.max(0, (a[1] - y) / (a[1] - b[1] || 1))); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; };
    for (const [from, to, side] of legs) if (side === s) for (let i = from * 3; i < to * 3; i += 3) { const y = P[i + 1], k = size(y)[0], [x, z] = core(y); P[i] = x + (P[i] - x) * k; P[i + 2] = z + (P[i + 2] - z) * k; }
  }
  if (f.skirt) { const top = J.hip[1]; for (const [from, to] of skirts) for (let i = from * 3; i < to * 3; i += 3) { const k = 1 + (f.skirt - 1) * step(top + 0.02, top * 0.45, P[i + 1]); P[i] *= k; P[i + 2] *= 1 + (k - 1) * 0.6; } }
  if (f.head) { const [x, y, z] = J.neck; for (let i = 0; i < P.length / 3; i++) { const w = head(i); if (!w) continue; const k = 1 + (f.head - 1) * w; P[i * 3] = x + (P[i * 3] - x) * k; P[i * 3 + 1] = y + (P[i * 3 + 1] - y) * k; P[i * 3 + 2] = z + (P[i * 3 + 2] - z) * k; } }
}
