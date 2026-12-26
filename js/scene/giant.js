import * as THREE from '../../vendor/three/three.min.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const limb = (p, a, b, r0, r1, flat = 1) => {
  const x = p[0] - a[0], y = p[1] - a[1], z = (p[2] - a[2]) * flat, u = b[0] - a[0], v = b[1] - a[1], w = (b[2] - a[2]) * flat, h = clamp((x * u + y * v + z * w) / (u * u + v * v + w * w), 0, 1);
  return Math.hypot(x - u * h, y - v * h, z - w * h) - (r0 + (r1 - r0) * h);
};
const egg = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.hypot(x, y, z), g = Math.hypot(x / r[0], y / r[1], z / r[2]); return g < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g; };

export const DEVICE = [0, 14.1, 0.2];

function body(p) {
  const [x, y, z] = p, folds = Math.sin(x * 4.6 + Math.sin(y * 0.5) * 1.3 + z * 1.5) * 0.11 * clamp((5.2 - y) / 3, 0, 1);
  let d = limb(p, [0, -1.5, 0], [0, 4, 0.05], 3.1, 1.62, 1.35) + folds;
  d = blend(d, limb(p, [0, 4, 0.05], [0, 7, 0], 1.85, 2.3, 1.55), 0.6);
  d = blend(d, limb(p, [0, 8.1, -0.15], [2.55, 8.15, -0.1], 0.95, 0.98), 0.7);
  d = blend(d, egg(p, [0.98, 7.05, 0.95], [1.12, 0.78, 0.55]), 0.35);
  for (const [u, v] of [[0.42, 5.9], [0.42, 5.1], [0.4, 4.4]]) d = blend(d, egg(p, [u, v, 1.06], [0.42, 0.42, 0.16]), 0.16);
  d = blend(d, limb(p, [2.7, 8.2, -0.05], [4.15, 10.05, 0.35], 0.95, 0.62), 0.45);
  d = blend(d, egg(p, [3.35, 9.25, -0.2], [0.75, 0.95, 0.72]), 0.4);
  d = blend(d, limb(p, [4.15, 10.05, 0.35], [2.5, 12.3, 0.35], 0.66, 0.4), 0.3);
  d = blend(d, egg(p, [2.2, 12.72, 0.35], [0.62, 0.42, 0.55]), 0.28);
  for (let i = 0; i < 4; i++) d = blend(d, limb(p, [2.05, 12.85, -0.15 + i * 0.32], [1.5 - (i === 1 || i === 2 ? 0.12 : 0), 13.1 + i * 0.02, -0.12 + i * 0.31], 0.15, 0.1), 0.12);
  d = blend(d, limb(p, [0, 8.3, 0], [0, 9.4, 0.42], 0.78, 0.62), 0.5);
  d = blend(d, limb(p, [0, 4.55, 0.02], [1.4, 4.75, 0.02], 1.12 + folds * 0.8, 0.95, 0.9), 0.12);
  return blend(d, limb(p, [0.5, 4.5, 1.05], [0.95, 0.5, 1.75], 0.34, 0.5) + folds * 0.8, 0.2);
}

function head(p) {
  const [x, y, z] = p, wave = Math.sin(y * 9 + x * 7) * Math.sin(x * 11 - y * 4 + z * 8);
  let d = egg(p, [0, 10.45, 0.72], [0.74, 0.98, 0.86]);
  d = blend(d, egg(p, [0, 10.0, 1.12], [0.52, 0.62, 0.52]), 0.22);
  d = -blend(-d, egg(p, [0.27, 10.42, 1.62], [0.2, 0.13, 0.2]), 0.12);
  d = blend(d, limb(p, [0.05, 10.62, 1.5], [0.46, 10.62, 1.3], 0.1, 0.07), 0.08);
  d = blend(d, limb(p, [0, 10.55, 1.55], [0, 10.18, 1.76], 0.075, 0.12), 0.07);
  d = blend(d, egg(p, [0.27, 10.4, 1.4], [0.13, 0.07, 0.09]), 0.04);
  d = blend(d, limb(p, [0.05, 9.95, 1.58], [0.36, 9.8, 1.42], 0.09, 0.06), 0.06);
  d = blend(d, limb(p, [0.12, 9.75, 1.3], [0.05, 8.75, 1.38], 0.46, 0.16) + wave * 0.05, 0.12);
  d = blend(d, egg(p, [0, 10.62, 0.42], [0.98, 1.05, 0.98]) + wave * 0.07 + clamp(z - 0.95, 0, 1) * 1.6, 0.1);
  d = blend(d, limb(p, [0.72, 10.3, 0.4], [0.86, 9.1, 0.25], 0.36, 0.2) + wave * 0.05, 0.16);
  const crown = Math.hypot(Math.hypot(x, (z - 0.55) * 0.95) - 0.93, (y - 11.0 + (z - 0.55) * 0.18) * 0.8) - 0.09;
  return Math.min(d, crown);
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
    ids[at(i, j, k)] = out.position.length / 3 - base; out.position.push(...p); out.normal.push(...g.map((v) => v / l));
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
  for (let i = 0; i < count; i++) { const o = (base + i) * 3; out.position.push(-out.position[o], out.position[o + 1], out.position[o + 2]); out.normal.push(-out.normal[o], out.normal[o + 1], out.normal[o + 2]); }
  for (let i = 0; i < faces.length; i += 3) out.index.push(base + count + faces[i], base + count + faces[i + 2], base + count + faces[i + 1]);
}

export async function buildGiant(detail, pause) {
  const out = { position: [], normal: [], index: [] }, cell = 0.13 + 0.1 * (1 - detail);
  await skin(body, [[-cell, -0.6, -3], [5.3, 13.6, 3.2]], cell, out, pause);
  await skin(head, [[-cell * 0.4, 8.3, -0.9], [1.3, 11.8, 2.1]], cell * 0.4, out, pause);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3)); g.setIndex(out.index);
  return g;
}
