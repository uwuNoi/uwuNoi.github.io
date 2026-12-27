import * as THREE from '../../vendor/three/three.min.js';

const TURN = Math.PI * 2;
export const KIND = { wall: 0, stone: 1, roof: 2, dome: 3, gold: 4, leaf: 5, rock: 6, ground: 7, blue: 8, cloth: 9, water: 10, night: 11 };

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1640531527); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function rough(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), mix = (a, b, t) => a + (b - a) * t;
  const row = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

export function createMason(rnd, detail) {
  const out = { position: [], normal: [], info: [] }, index = [], round = Math.max(7, Math.round(16 * detail)), n1 = (v) => Math.max(1, Math.round(v * detail));
  let at = { x: 0, y: 0, z: 0, c: 1, s: 0, k: 1 }, wrap = 0, seed = 0;
  const place = (x, y, z, turn = 0, r = 0, k = 1, tip = null) => { at = { x, y, z, c: Math.cos(turn), s: Math.sin(turn), k, tip: tip && [Math.cos(tip[0]), Math.sin(tip[0]), Math.cos(tip[1]), Math.sin(tip[1])] }; wrap = r; seed = rnd(); };
  const put = (p, n, kind, u = 0, v = 0) => {
    let [x, y, z] = p, [a, b, c] = n;
    if (wrap) { const t = x / wrap, r = wrap + z, k = Math.cos(t), s = Math.sin(t); x = s * r; z = k * r; [a, c] = [a * k + c * s, c * k - a * s]; }
    if (at.tip) { const [e, f, g, h] = at.tip; [x, y] = [x * g - y * h, x * h + y * g]; [y, z] = [y * e - z * f, y * f + z * e]; [a, b] = [a * g - b * h, a * h + b * g]; [b, c] = [b * e - c * f, b * f + c * e]; }
    if (at.k !== 1) { x *= at.k; y *= at.k; z *= at.k; }
    out.position.push(at.x + x * at.c + z * at.s, at.y + y, at.z - x * at.s + z * at.c); out.normal.push(a * at.c + c * at.s, b, c * at.c - a * at.s); out.info.push(kind, u, v, seed);
    return out.position.length / 3 - 1;
  };
  const mark = (v) => { seed = v; };
  const face = (list, n, kind, uv) => { const ids = list.map((p, i) => put(p, n, kind, ...(uv?.[i] ?? [p[0] + p[2], p[1]]))); for (let i = 2; i < ids.length; i++) index.push(ids[0], ids[i - 1], ids[i]); };
  const box = (x, y, z, w, h, d, kind, top = kind) => {
    const a = w / 2, b = d / 2, q = (s) => (kind === 14 && h > s ? [[0, 0], [0, s], [h, s], [h, 0]] : [[0, 0], [s, 0], [s, h], [0, h]]), o = w >= d ? [[0, 0], [w, 0], [w, d], [0, d]] : [[0, 0], [0, w], [d, w], [d, 0]];
    face([[x - a, y, z + b], [x + a, y, z + b], [x + a, y + h, z + b], [x - a, y + h, z + b]], [0, 0, 1], kind, q(w)); face([[x + a, y, z - b], [x - a, y, z - b], [x - a, y + h, z - b], [x + a, y + h, z - b]], [0, 0, -1], kind, q(w));
    face([[x + a, y, z + b], [x + a, y, z - b], [x + a, y + h, z - b], [x + a, y + h, z + b]], [1, 0, 0], kind, q(d)); face([[x - a, y, z - b], [x - a, y, z + b], [x - a, y + h, z + b], [x - a, y + h, z - b]], [-1, 0, 0], kind, q(d));
    face([[x - a, y + h, z + b], [x + a, y + h, z + b], [x + a, y + h, z - b], [x - a, y + h, z - b]], [0, 1, 0], top, o);
  };
  const lathe = (x, z, line, kind, { sides = round, from = 0, to = TURN, shape = () => 1 } = {}) => {
    for (let k = 0; k < line.length - 1; k++) {
      const [r0, y0] = line[k], [r1, y1] = line[k + 1], l = Math.hypot(y1 - y0, r0 - r1) || 1, ny = (r0 - r1) / l, nr = (y1 - y0) / l, big = Math.max(r0, r1), o = out.position.length / 3;
      for (let i = 0; i <= sides; i++) { const a = from + (i / sides) * (to - from), c = Math.cos(a), s = Math.sin(a), n = [c * nr, ny, s * nr], b0 = r0 * shape(a, k), b1 = r1 * shape(a, k + 1); put([x + c * b0, y0, z + s * b0], n, kind, a * big, y0); put([x + c * b1, y1, z + s * b1], n, kind, a * big, y1); }
      for (let i = 0; i < sides; i++) { const q = o + i * 2; index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  };
  const column = (x, y, z, h, r, kind = KIND.stone, sides = Math.max(5, n1(8))) => {
    lathe(x, z, [[r * 1.5, y], [r * 1.5, y + r * 0.9], [r, y + r * 1.3]], KIND.stone, { sides }); lathe(x, z, [[r, y + r * 1.3], [r * 0.86, y + h - r * 1.6]], kind, { sides }); lathe(x, z, [[r * 0.86, y + h - r * 1.6], [r * 1.6, y + h - r * 0.7], [r * 1.6, y + h]], KIND.stone, { sides });
  };
  const arch = (x, y, z, w, h, d, g, s, kind = KIND.stone) => {
    const a = w / 2, f = d / 2, n = Math.max(5, n1(10)), at2 = (i) => { const t = (Math.PI * i) / n; return [x - Math.cos(t) * g, y + s + Math.sin(t) * g, t]; };
    box(x - (a + g) / 2, y, z, a - g, h, d, kind); box(x + (a + g) / 2, y, z, a - g, h, d, kind);
    for (let i = 0; i < n; i++) {
      const [p0, p1, t0] = at2(i), [q0, q1, t1] = at2(i + 1), m = (t0 + t1) / 2, top = y + h;
      face([[p0, p1, z + f], [q0, q1, z + f], [q0, top, z + f], [p0, top, z + f]], [0, 0, 1], kind); face([[q0, q1, z - f], [p0, p1, z - f], [p0, top, z - f], [q0, top, z - f]], [0, 0, -1], kind);
      face([[p0, p1, z - f], [q0, q1, z - f], [q0, q1, z + f], [p0, p1, z + f]], [Math.cos(m), -Math.sin(m), 0], kind); face([[p0, top, z + f], [q0, top, z + f], [q0, top, z - f], [p0, top, z - f]], [0, 1, 0], kind);
    }
  };
  const gable = (x, y, z, w, h, d, over = 0.04) => {
    const a = w / 2 + over, b = d / 2 + over, l = Math.hypot(a, h), n = [h / l, a / l];
    face([[x - a, y, z + b], [x + a, y, z + b], [x, y + h, z + b]], [0, 0, 1], KIND.stone); face([[x + a, y, z - b], [x - a, y, z - b], [x, y + h, z - b]], [0, 0, -1], KIND.stone);
    face([[x + a, y, z + b], [x + a, y, z - b], [x, y + h, z - b], [x, y + h, z + b]], [n[0], n[1], 0], KIND.roof, [[0, 0], [d, 0], [d, l], [0, l]]); face([[x - a, y, z - b], [x - a, y, z + b], [x, y + h, z + b], [x, y + h, z - b]], [-n[0], n[1], 0], KIND.roof, [[0, 0], [d, 0], [d, l], [0, l]]);
  };
  const hip = (x, y, z, w, h, d, over = 0.05) => {
    const a = w / 2 + over, b = d / 2 + over, r = Math.max(0, a - b), l = Math.hypot(b, h), n = [h / l, b / l];
    face([[x - a, y, z + b], [x + a, y, z + b], [x + r, y + h, z], [x - r, y + h, z]], [0, n[1], n[0]], KIND.roof, [[0, 0], [2 * a, 0], [a + r, l], [a - r, l]]); face([[x + a, y, z - b], [x - a, y, z - b], [x - r, y + h, z], [x + r, y + h, z]], [0, n[1], -n[0]], KIND.roof, [[0, 0], [2 * a, 0], [a + r, l], [a - r, l]]);
    face([[x + a, y, z + b], [x + a, y, z - b], [x + r, y + h, z]], [n[0], n[1], 0], KIND.roof, [[0, 0], [2 * b, 0], [b, l]]); face([[x - a, y, z - b], [x - a, y, z + b], [x - r, y + h, z]], [-n[0], n[1], 0], KIND.roof, [[0, 0], [2 * b, 0], [b, l]]);
  };
  const temple = (w, h, d, count) => {
    box(0, 0, 0, w + 0.18, 0.05, d + 0.18, KIND.stone); box(0, 0.05, 0, w + 0.08, 0.04, d + 0.08, KIND.stone); box(0, 0.09, -0.03, w * 0.72, h, d * 0.72, KIND.wall);
    for (let i = 0; i < count; i++) for (const s of [1, -1]) { const x = -w / 2 + 0.04 + ((w - 0.08) * i) / (count - 1); column(x, 0.09, s * (d / 2 - 0.03), h, 0.028); }
    for (let i = 1; i < 3; i++) for (const s of [1, -1]) column(s * (w / 2 - 0.04), 0.09, d / 2 - (d * i) / 3, h, 0.028);
    box(0, h + 0.09, 0, w + 0.05, 0.05, d + 0.05, KIND.stone); box(0, h + 0.14, 0, w + 0.09, 0.03, d + 0.09, KIND.blue); gable(0, h + 0.17, 0, w, w * 0.23, d);
  };
  const house = (w, h, d) => {
    box(0, 0, 0, w, h, d, KIND.wall, KIND.ground); box(0, h, 0, w + 0.05, 0.03, d + 0.05, KIND.stone);
    const pick = rnd(); if (pick < 0.62) hip(0, h + 0.03, 0, w, 0.1 + rnd() * 0.06, d); else if (pick < 0.85) gable(0, h + 0.03, 0, w, 0.12 + rnd() * 0.05, d); else { box(0, h + 0.03, 0, w * 0.98, 0.07, 0.03, KIND.stone); box(w * 0.18, h + 0.03, -d * 0.12, w * 0.5, h * 0.55, d * 0.55, KIND.wall, KIND.ground); hip(w * 0.18, h * 1.55 + 0.03, -d * 0.12, w * 0.5, 0.09, d * 0.55); }
    if (rnd() < 0.45) { const k = 0.12 + rnd() * 0.08, y = h * 0.52; face([[-w * 0.36, y - 0.05, d / 2 + k], [w * 0.36, y - 0.05, d / 2 + k], [w * 0.36, y + 0.03, d / 2], [-w * 0.36, y + 0.03, d / 2]], [0, 0.85, 0.5], KIND.cloth, [[0, 0], [w, 0], [w, 1], [0, 1]]); }
  };
  const blob = (x, y, z, r, kind, tone) => {
    const m = Math.max(3, n1(5)), k = Math.max(5, n1(8)), o = out.position.length / 3;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= k; i++) { const b = (j / m) * Math.PI, a = (i / k) * TURN, d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], s = r * (0.86 + 0.34 * rough(d[0] * 2.2 + x * 9, d[1] * 2.2 + y * 9, d[2] * 2.2 + z * 9)); put([x + d[0] * s, y + d[1] * s * 0.84, z + d[2] * s], d, kind, d[1], tone); }
    for (let j = 0; j < m; j++) for (let i = 0; i < k; i++) { const q = o + j * (k + 1) + i; index.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1); }
  };
  const tree = (x, y, z, s) => { place(x, y, z, rnd() * TURN); const tone = rnd(); lathe(0, 0, [[s * 0.1, -0.05], [s * 0.05, s * 0.8]], KIND.rock, { sides: 4 }); blob(0, s * 1.1, 0, s * 0.62, KIND.leaf, tone); blob(s * 0.42, s * 0.86, s * 0.12, s * 0.42, KIND.leaf, tone); if (detail > 0.5) blob(-s * 0.38, s * 0.92, -s * 0.2, s * 0.44, KIND.leaf, tone); };
  const cypress = (x, y, z, s) => { place(x, y, z, rnd() * TURN); const k = rnd(); lathe(0, 0, [[s * 0.05, 0], [s * 0.17, s * 0.2], [s * 0.19, s * 0.42], [s * 0.11, s * 0.76], [0, s]], KIND.leaf, { sides: Math.max(5, n1(7)), shape: (a, i) => 1 + 0.18 * Math.sin(a * 3 + i * 2 + k * 6) }); };
  const bush = (x, y, z, r) => { place(x, y, z, 0); blob(0, 0, 0, r, KIND.leaf, 0.2 + 0.5 * rnd()); };
  const cliff = (x, z, top, bottom, outline, { flare = 0.24, grain = 1, sides = n1(64) + 18, rows = n1(12) + 5, cap = KIND.ground, bump = 0.3 } = {}) => {
    place(x, 0, z); const o = out.position.length / 3, rim = (a, f, y) => { const r = outline(a), c = Math.cos(a), s = Math.sin(a), px = (x + c * r) * grain, pz = (z + s * r) * grain, big = rough(px * 0.9, y * 0.22 * grain, pz * 0.9), cut = Math.floor(rough(px * 2.1 + 9, y * 0.5 * grain, pz * 2.1) * 4) / 4, wave = f < 0.02 ? 0.4 : 1; return r * (1 + flare * f * f - 0.07 * Math.sin(Math.min(1, f * 5) * Math.PI)) + ((big - 0.5) * 2.2 + (cut - 0.4)) * bump * wave / grain; };
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) { const f = (j / rows) ** 1.25, a = ((i % sides) / sides) * TURN, y = top + (bottom - top) * f, r = rim(a, f, y); put([Math.cos(a) * r, y - (j ? 0 : 0.02), Math.sin(a) * r], [Math.cos(a), 0.2, Math.sin(a)], KIND.rock, a * r, f); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const q = o + j * (sides + 1) + i; index.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); }
    const c = put([0, top, 0], [0, 1, 0], cap, 0, 0), ring = []; for (let i = 0; i <= sides; i++) { const a = ((i % sides) / sides) * TURN, r = rim(a, 0, top); ring.push(put([Math.cos(a) * r, top - 0.02, Math.sin(a) * r], [0, 1, 0], cap, 0, 1)); }
    for (let i = 0; i < sides; i++) index.push(c, ring[i + 1], ring[i]);
    return (a) => rim(a, 0, top);
  };
  const sweep = (points, size, kind, sides = Math.max(4, n1(7)), flat = 1) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), m = Math.max(4, n1(points.length * 5)), o = out.position.length / 3, up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), nor = new THREE.Vector3();
    for (let j = 0; j <= m; j++) { const t = j / m, p = curve.getPoint(t), d = curve.getTangent(t); side.crossVectors(up, d); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); nor.crossVectors(d, side).normalize(); const r = typeof size === 'function' ? size(t) : size;
      for (let i = 0; i <= sides; i++) { const a = (i / sides) * TURN, c = Math.cos(a), s = Math.sin(a); put([p.x + side.x * c * r + nor.x * s * r * flat, p.y + side.y * c * r + nor.y * s * r * flat, p.z + side.z * c * r + nor.z * s * r * flat], [side.x * c + nor.x * s, side.y * c + nor.y * s, side.z * c + nor.z * s], kind, i / sides, t * m * 0.3); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < sides; i++) { const q = o + j * (sides + 1) + i; index.push(q, q + sides + 1, q + 1, q + 1, q + sides + 1, q + sides + 2); }
  };
  const blade = (base, bend, tip, wide, kind, lift = 0.25) => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...base), new THREE.Vector3(...bend), new THREE.Vector3(...tip)), m = Math.max(5, n1(10)), o = out.position.length / 3, z = new THREE.Vector3(0, 0, 1), side = new THREE.Vector3();
    for (let j = 0; j <= m; j++) { const t = j / m, p = curve.getPoint(t), d = curve.getTangent(t); side.crossVectors(d, z).normalize(); const w = wide * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.8 * (t > 0.98 ? 0 : 1), n = Math.hypot(1, lift);
      put([p.x - side.x * w, p.y - side.y * w, p.z - side.z * w - w * lift], [-side.x * lift / n, -side.y * lift / n, 1 / n], kind, 0, t); put([p.x, p.y, p.z], [0, 0, 1], kind, 0.5, t); put([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w - w * lift], [side.x * lift / n, side.y * lift / n, 1 / n], kind, 1, t); }
    for (let j = 0; j < m; j++) for (const i of [0, 1]) { const q = o + j * 3 + i; index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  };
  const stairs = (w, rise, run, n) => { for (let i = 0; i < n; i++) box(0, 0, run - ((i + 0.5) * run) / n, w, (rise * (i + 1)) / n, run / n + 0.01, KIND.stone); for (const s of [1, -1]) face([[s * (w / 2 + 0.05), 0.12, run], [s * (w / 2 - 0.02), 0.12, run], [s * (w / 2 - 0.02), rise + 0.12, 0], [s * (w / 2 + 0.05), rise + 0.12, 0]], [0, 0.8, 0.6], KIND.blue); };
  const build = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(out.info, 4)); g.setIndex(index); return g; };
  return { rnd, detail, round, n1, place, put, mark, face, box, lathe, column, arch, gable, hip, temple, house, blob, tree, cypress, bush, cliff, sweep, blade, stairs, build, index, get count() { return index.length / 3; } };
}
