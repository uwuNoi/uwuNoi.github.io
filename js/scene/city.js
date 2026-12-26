import * as THREE from '../../vendor/three/three.min.js';
import { seeded } from './glsl.js';

const TURN = Math.PI * 2;
export const KIND = { house: 0, stone: 1, roof: 2, dome: 3, tree: 4, rock: 5, arcade: 6, floor: 7, ruin: 8 };
export const TIERS = [[4.3, 0.5], [3.45, 1.1], [2.65, 1.95], [1.9, 2.6], [1.2, 3.4]];
export const POOL = [0, 0, 7.6], POOL_R = 2.15;

export function buildCity(detail) {
  const rnd = seeded(2024), out = { position: [], normal: [], info: [] }, index = [], round = Math.max(6, Math.round(14 * detail));
  let frame = { x: 0, y: 0, z: 0, c: 1, s: 0 }, tilt = null, seed = 0;
  const place = (x, y, z, turn = 0) => { frame = { x, y, z, c: Math.cos(turn), s: Math.sin(turn) }; seed = rnd(); };
  const put = (p, n, kind, u = 0, v = 0) => {
    let [x, y, z] = p, [a, b, c] = n;
    if (tilt) { const k = Math.cos(tilt), s = Math.sin(tilt); [x, y] = [x * k - y * s, x * s + y * k]; [a, b] = [a * k - b * s, a * s + b * k]; }
    out.position.push(frame.x + x * frame.c + z * frame.s, frame.y + y, frame.z - x * frame.s + z * frame.c); out.normal.push(a * frame.c + c * frame.s, b, c * frame.c - a * frame.s); out.info.push(kind, u, v, seed);
    return out.position.length / 3 - 1;
  };
  const face = (list, n, kind, uv) => { const ids = list.map((p, i) => put(p, n, kind, ...(uv?.[i] ?? [0, 0]))); for (let i = 2; i < ids.length; i++) index.push(ids[0], ids[i - 1], ids[i]); };
  const box = (x, y, z, w, h, d, kind, top = kind) => {
    const a = w / 2, b = d / 2, q = (s) => [[0, 0], [s, 0], [s, h], [0, h]];
    face([[x - a, y, z + b], [x + a, y, z + b], [x + a, y + h, z + b], [x - a, y + h, z + b]], [0, 0, 1], kind, q(w)); face([[x + a, y, z - b], [x - a, y, z - b], [x - a, y + h, z - b], [x + a, y + h, z - b]], [0, 0, -1], kind, q(w));
    face([[x + a, y, z + b], [x + a, y, z - b], [x + a, y + h, z - b], [x + a, y + h, z + b]], [1, 0, 0], kind, q(d)); face([[x - a, y, z - b], [x - a, y, z + b], [x - a, y + h, z + b], [x - a, y + h, z - b]], [-1, 0, 0], kind, q(d));
    face([[x - a, y + h, z + b], [x + a, y + h, z + b], [x + a, y + h, z - b], [x - a, y + h, z - b]], [0, 1, 0], top);
  };
  const lathe = (x, z, line, kind, sides = round, shape = () => 1) => {
    for (let k = 0; k < line.length - 1; k++) {
      const [r0, y0] = line[k], [r1, y1] = line[k + 1], l = Math.hypot(y1 - y0, r0 - r1) || 1, ny = (r0 - r1) / l, nr = (y1 - y0) / l, ids = [];
      for (let i = 0; i <= sides; i++) { const a = (i / sides) * TURN, c = Math.cos(a), s = Math.sin(a), n = [c * nr, ny, s * nr], b0 = r0 * shape(a, k), b1 = r1 * shape(a, k + 1); ids.push(put([x + c * b0, y0, z + s * b0], n, kind, a * Math.max(r0, r1), y0), put([x + c * b1, y1, z + s * b1], n, kind, a * Math.max(r0, r1), y1)); }
      for (let i = 0; i < sides; i++) { const o = ids[0] + i * 2; index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
  };
  const column = (x, y, z, h, r) => { lathe(x, z, [[r * 1.5, y], [r * 1.5, y + r], [r, y + r * 1.3], [r * 0.86, y + h - r * 1.2], [r * 1.55, y + h - r * 0.6], [r * 1.55, y + h]], KIND.stone, Math.max(5, Math.round(7 * detail))); };
  const gable = (x, y, z, w, h, d, over = 0.03) => {
    const a = w / 2 + over, b = d / 2 + over, l = Math.hypot(a, h), n = [h / l, a / l];
    face([[x - a, y, z + b], [x + a, y, z + b], [x, y + h, z + b]], [0, 0, 1], KIND.stone); face([[x + a, y, z - b], [x - a, y, z - b], [x, y + h, z - b]], [0, 0, -1], KIND.stone);
    face([[x + a, y, z + b], [x + a, y, z - b], [x, y + h, z - b], [x, y + h, z + b]], [n[0], n[1], 0], KIND.roof, [[0, 0], [d, 0], [d, l], [0, l]]); face([[x - a, y, z - b], [x - a, y, z + b], [x, y + h, z + b], [x, y + h, z - b]], [-n[0], n[1], 0], KIND.roof, [[0, 0], [d, 0], [d, l], [0, l]]);
  };
  const dome = (x, y, z, r, k = 1) => { const n = Math.max(3, Math.round(6 * detail)); lathe(x, z, Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 0.5; return [Math.cos(a) * r, y + Math.sin(a) * r * k]; }), KIND.dome); lathe(x, z, [[r * 0.1, y + r * k * 0.97], [r * 0.05, y + r * k + r * 0.5], [0, y + r * k + r * 0.62]], KIND.dome, 5); };
  const temple = (w, h, d, count) => {
    box(0, 0, 0, w + 0.12, 0.05, d + 0.12, KIND.stone); box(0, 0.05, -0.02, w * 0.74, h, d * 0.72, KIND.house);
    for (let i = 0; i < count; i++) { const x = -w / 2 + 0.03 + ((w - 0.06) * i) / (count - 1); column(x, 0.05, d / 2 - 0.02, h, 0.02); }
    box(0, h + 0.05, 0, w + 0.04, 0.05, d + 0.04, KIND.stone); gable(0, h + 0.1, 0, w, w * 0.22, d);
  };
  const house = (w, h, d) => { box(0, 0, 0, w, h, d, KIND.house, KIND.floor); box(0, h, 0, w + 0.03, 0.025, d + 0.03, KIND.stone, KIND.floor); if (rnd() < 0.55) gable(0, h + 0.025, 0, w, 0.07 + rnd() * 0.05, d); else if (rnd() < 0.5) box((rnd() - 0.5) * w * 0.4, h, -d * 0.15, w * 0.45, h * 0.5, d * 0.5, KIND.house, KIND.roof); };
  const tower = (h, r) => { lathe(0, 0, [[r * 1.1, 0], [r, 0.05], [r * 0.92, h], [r * 1.15, h + 0.03], [r * 1.15, h + 0.07]], KIND.house); dome(0, h + 0.07, 0, r, 1.1); };
  const rotunda = (r, h, count) => { lathe(0, 0, [[r * 1.18, 0], [r * 1.18, 0.05], [r * 0.72, 0.05]], KIND.stone, round * 2); lathe(0, 0, [[r * 0.72, 0.05], [r * 0.72, h + 0.05]], KIND.house, round * 2); for (let i = 0; i < count; i++) { const a = (i / count) * TURN; column(Math.cos(a) * r, 0.05, Math.sin(a) * r, h, 0.026); } lathe(0, 0, [[r * 1.12, h + 0.05], [r * 1.12, h + 0.13], [r * 0.9, h + 0.13]], KIND.stone, round * 2); lathe(0, 0, [[r * 0.86, h + 0.13], [r * 0.86, h + 0.3], [r * 0.9, h + 0.32]], KIND.house, round * 2); dome(0, h + 0.32, 0, r * 0.88, 0.9); };
  const cypress = (x, y, z) => { const h = 0.16 + rnd() * 0.16; place(x, y, z, rnd() * TURN); lathe(0, 0, [[0.012, 0], [0.038, h * 0.22], [0.03, h * 0.6], [0, h]], KIND.tree, 5); };

  place(0, 0, 0);
  const wide = Math.round(72 * detail) + 12;
  for (let k = 0; k < 4; k++) {
    const line = [[1.36, -0.9], [1.2, -0.25], [1.09, 0.12], [1.0, 0.24]], y0 = line[k], y1 = line[k + 1]; if (!y1) break;
    const bump = (a, y) => 1 + (y < 0.2 ? 0.07 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 11 + y * 4) + 0.03 * Math.sin(a * 23 - y * 9) : 0), at = (a, [r, y]) => [Math.cos(a) * r * bump(a, y) * TIERS[0][0], y, Math.sin(a) * r * bump(a, y) * TIERS[0][0]];
    for (let i = 0; i < wide; i++) { const [a, b] = [i, i + 1].map((x) => (x / wide) * TURN), p = [at(b, y0), at(a, y0), at(a, y1), at(b, y1)], m = (a + b) / 2, up = 0.55 + rnd() * 0.3, l = Math.hypot(1, up); face(p, [Math.cos(m) / l, up / l, Math.sin(m) / l], KIND.rock, [[b * 4, y0[1]], [a * 4, y0[1]], [a * 4, y1[1]], [b * 4, y1[1]]]); }
  }
  const bend = (i, a) => 1 + (i > 3 ? 0 : (0.045 * Math.sin(a * 2 + i * 1.9) + 0.035 * Math.sin(a * 5 - i * 2.3) + 0.02 * Math.sin(a * 9 + i)) * (1 - Math.exp(-(((a - Math.PI / 2) / 0.34) ** 2))));
  TIERS.forEach(([r, y], i) => {
    const low = i ? TIERS[i - 1][1] : 0.2, rim = (a) => bend(i, a), next = TIERS[i + 1]?.[0] ?? 0;
    place(0, 0, 0); lathe(0, 0, [[r * 1.012, low], [r, y - 0.05]], KIND.arcade, wide, rim); lathe(0, 0, [[r * 1.02, y - 0.05], [r * 1.02, y + 0.03], [r * 0.985, y + 0.03], [r * 0.985, y]], KIND.stone, wide, rim); lathe(0, 0, [[r * 0.985, y], [next * 0.96, y]], KIND.floor, wide, (a, k) => bend(i + k, a));
    if (!next) return;
    const mid = (r + next) / 2, room = r - next, stair = 0.36 / mid;
    for (let a = Math.PI / 2 + stair + 0.06; a < Math.PI * 2.5 - stair - 0.06;) {
      const w = 0.2 + rnd() * 0.24, h = 0.16 + rnd() * 0.22 + 0.2 * rnd() ** 5, pick = rnd(), step = (w + 0.03 + 0.14 * rnd() ** 2) / mid, at = a + step / 2, turn = at % TURN, far = (r * bend(i, turn) + next * bend(i + 1, turn)) / 2;
      place(Math.cos(at) * far, y, Math.sin(at) * far, Math.PI / 2 - at + (rnd() - 0.5) * 0.2);
      if (detail < 0.9 && Math.sin(at) < -0.35) house(w, h, room * 0.5);
      else if (pick < 0.2) temple(w * 1.15, h * 0.95, room * 0.62, detail > 0.8 ? 6 : 4);
      else if (pick < 0.32) tower(h * 1.7 + 0.1, w * 0.28);
      else if (pick < 0.4) rotunda(w * 0.42, h * 0.8, detail > 0.8 ? 9 : 6);
      else house(w, h, room * (0.42 + rnd() * 0.2));
      if (rnd() < 0.7 * detail + 0.1) for (let k = rnd() < 0.4 ? 2 : 1; k--;) cypress(Math.cos(a + k * 0.03) * (far + room * 0.3), y, Math.sin(a + k * 0.03) * (far + room * 0.3));
      a += step;
    }
  });

  const top = TIERS.at(-1);
  for (const [a, i, h] of [[2.5, 0, 1.15], [0.35, 0, 0.95], [1.02, 1, 0.9], [2.95, 1, 1.05], [2.1, 2, 0.75]]) { const r = (TIERS[i][0] * bend(i, a) + TIERS[i + 1][0] * bend(i + 1, a)) / 2; place(Math.cos(a) * r, TIERS[i][1], Math.sin(a) * r); tower(h, 0.12); }
  place(0, top[1], -0.05); rotunda(0.72, 0.62, detail > 0.8 ? 18 : 12);
  for (const x of [-0.86, 0.86]) { place(x, top[1], 0.1); tower(0.95, 0.13); }
  place(0, top[1], 0.82); temple(0.62, 0.3, 0.3, 6);
  TIERS.forEach(([r, y], i) => {
    const low = i ? TIERS[i - 1][1] : 0.02, n = Math.max(4, Math.round(12 * detail)), rise = y - low, from = i ? r + 0.36 : r + 0.62;
    for (let k = 0; k < n; k++) { const f = (k + 1) / n; place(0, low, from + (r - from) * (k / n) - 0.02); box(0, 0, 0, 0.44, rise * f, (from - r) / n + 0.04, KIND.stone, KIND.floor); }
    for (const x of [-0.27, 0.27]) { place(x, low, r + 0.05); box(0, 0, 0, 0.09, rise + 0.08, 0.12, KIND.stone); if (i) { place(x, low, from); box(0, 0, 0, 0.08, 0.14, 0.08, KIND.stone); lathe(0, 0, [[0.02, 0.14], [0.05, 0.2], [0, 0.3]], KIND.dome, 6); } }
  });

  place(0, 0, 0);
  const pier = [TIERS[0][0] + 0.55, POOL[2] - POOL_R - 0.3], long = pier[1] - pier[0];
  box(0, -0.4, (pier[0] + pier[1]) / 2, 0.5, 0.48, long + 0.5, KIND.stone, KIND.floor);
  for (let i = 0; i < 4; i++) for (const x of [-0.24, 0.24]) column(x, 0.08, pier[0] + 0.1 + (long * i) / 3, 0.42, 0.024);
  lathe(POOL[0], POOL[2], [[POOL_R + 0.5, -0.4], [POOL_R + 0.5, 0.05], [POOL_R + 0.34, 0.05], [POOL_R + 0.34, 0.11], [POOL_R + 0.12, 0.11], [POOL_R + 0.02, 0.02], [POOL_R, -0.12]], KIND.stone, wide);
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TURN, h = 0.62 + 0.1 * rnd(); place(POOL[0] + Math.sin(a) * (POOL_R + 0.24), 0.11, POOL[2] + Math.cos(a) * (POOL_R + 0.24), a); box(0, 0, 0, 0.17, 0.07, 0.17, KIND.stone); lathe(0, 0, [[0.052, 0.07], [0.036, h], [0.075, h + 0.03], [0.075, h + 0.06], [0, h + 0.06]], KIND.stone, 7); }

  for (let i = 0; i < Math.round(26 * detail) + 6; i++) {
    const a = rnd() * TURN, r = 9.5 + rnd() * 15, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9 - 3; if (z > 4.5 || (Math.abs(x) < 6 && z < -3)) continue;
    place(x, -0.25, z, rnd() * TURN); tilt = (rnd() - 0.5) * 0.55; const h = 0.6 + rnd() * 1.5, w = 0.1 + rnd() * 0.09;
    lathe(0, 0, [[w * 1.3, 0], [w, 0.12], [w * 0.88, h]], KIND.ruin, 8); lathe(0, 0, [[w * 0.88, h], [0, h + (rnd() - 0.4) * 0.2]], KIND.ruin, 8);
    if (rnd() < 0.5) { tilt = 0; lathe(w * 6, 0, [[w * 1.3, 0], [w, 0.12], [w * 0.88, h * 0.94]], KIND.ruin, 8); box(w * 3, h * 0.94, 0, w * 8.4, w * 1.6, w * 2.4, KIND.ruin); }
    tilt = null;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(out.info, 4)); g.setIndex(index);
  return g;
}
