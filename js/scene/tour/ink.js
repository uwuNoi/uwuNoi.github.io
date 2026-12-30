import * as THREE from '../../../vendor/three/three.min.js';

const { PI, cos, sin, hypot, max, min, abs, atan2 } = Math, mix = (a, b, t) => a + (b - a) * t;
export const ROW = 14;
export const arc = (x, y, r, a = 0, b = PI * 2, n = max(8, Math.ceil(abs(b - a) * (5 + r * 7)))) => Array.from({ length: n + 1 }, (_, i) => { const t = mix(a, b, i / n); return [x + cos(t) * r, y + sin(t) * r]; });
export const oval = (x, y, rx, ry, a = 0, b = PI * 2, n = max(10, Math.ceil(abs(b - a) * (5 + rx * 7)))) => Array.from({ length: n + 1 }, (_, i) => { const t = mix(a, b, i / n); return [x + cos(t) * rx, y + sin(t) * ry]; });
export function curve(p, closed = false, step = 0.09) {
  const n = p.length, out = [], at = (i) => (closed ? p[(i + n) % n] : p[max(0, min(n - 1, i))]), last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = max(2, Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / step)), g = (u, v) => max(1e-4, hypot(v[0] - u[0], v[1] - u[1]) ** 0.5), t1 = g(a, b), t2 = t1 + g(b, c), t3 = t2 + g(c, d);
    for (let j = 0; j < k; j++) { const t = mix(t1, t2, j / k), L = (u, v, s, e) => [0, 1].map((q) => (u[q] * (e - t) + v[q] * (t - s)) / (e - s)), A = L(a, b, 0, t1), B = L(b, c, t1, t2), C = L(c, d, t2, t3), D = L(A, B, 0, t2), E = L(B, C, t1, t3); out.push(L(D, E, t1, t2)); }
  }
  out.push([...at(last)]); return out;
}
export const bez = (a, b, c, d, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = 1 - t; return [0, 1].map((k) => s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k]); });

export function createInk() {
  const rows = [], ids = []; let at = { x: 0, y: 0, z: 0, s: 1, sy: 1, r: 0, flip: 1 }, use = { set: 0, when: 0, spot: -1, heat: 1 };
  const put = ([x, y]) => { const c = cos(at.r), s = sin(at.r), px = x * at.s * at.flip, py = y * at.s * at.sy; return [at.x + px * c - py * s, at.y + px * s + py * c]; };
  const vert = (x, y, nx, ny, half, side, kind, tone, along, heat) => { rows.push(x, y, at.z, nx, ny, half, side, kind, tone, along, use.set, use.when, use.spot, heat * use.heat); return rows.length / ROW - 1; };
  const me = {
    in(next, draw) { const old = at, { x = 0, y = 0 } = next, [px, py] = put([x, y]); at = { x: px, y: py, z: next.z ?? old.z, s: old.s * (next.s ?? 1), sy: next.sy ?? old.sy, r: old.r + (next.r ?? 0) * old.flip, flip: old.flip * (next.flip ?? 1) }; draw(me); at = old; return me; },
    as(next, draw) { const old = use; use = { ...old, ...next }; draw(me); use = old; return me; },
    line(raw, w = 0.02, { heat = 1, tip = [1, 1], dash = 0, flow = 0, bend = 0.6, closed = false } = {}) {
      const p = raw.map(put).filter((v, i, a) => !i || hypot(v[0] - a[i - 1][0], v[1] - a[i - 1][1]) > 1e-4); if (closed && p.length > 2 && hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) > 1e-4) p.push([...p[0]]); if (p.length < 2) return me;
      let total = 0; const far = p.map((v, i) => (i ? (total += hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1])) : 0)), dir = p.slice(1).map((v, i) => { const l = far[i + 1] - far[i]; return [(v[0] - p[i][0]) / l, (v[1] - p[i][1]) / l]; }), half = (w * at.s) / 2, kind = dash ? 2 + min(0.9, dash) : flow ? 4 : 0;
      const wide = (t) => { const a = tip[0] < 1 ? mix(tip[0], 1, min(1, (t / 0.42)) ** 0.8) : 1, b = tip[1] < 1 ? mix(tip[1], 1, min(1, ((1 - t) / 0.42)) ** 0.8) : 1; return half * min(a, b); };
      let prev = null;
      for (let i = 0; i < p.length; i++) {
        const h = wide(far[i] / total), a = dir[i - 1] ?? (closed ? dir.at(-1) : dir[i]), b = dir[i] ?? (closed ? dir[0] : dir[i - 1]), dot = a[0] * b[0] + a[1] * b[1], mk = (d, k = 1, n = [-d[1], d[0]]) => [vert(...p[i], n[0] * k, n[1] * k, h, 1, kind, 1, far[i], heat), vert(...p[i], n[0] * k, n[1] * k, h, -1, kind, 1, far[i], heat)];
        if (dot > bend) { const m = [a[0] + b[0], a[1] + b[1]], l = hypot(...m), pair = mk(null, 1 / max(0.45, l / 2), [-m[1] / l, m[0] / l]); if (prev) ids.push(prev[0], prev[1], pair[0], pair[0], prev[1], pair[1]); prev = pair; }
        else { const one = mk(a), two = mk(b); if (prev) ids.push(prev[0], prev[1], one[0], one[0], prev[1], one[1]); if (i && i < p.length - 1) ids.push(one[0], one[1], two[0], two[0], one[1], two[1]); prev = i === p.length - 1 ? one : two; if (i === 0) prev = two; }
      }
      return me;
    },
    fill(raw, tone = 0.5, { heat = 1, axis = null, kind = 1 } = {}) {
      const list = raw.filter((v, i, a) => !i || hypot(v[0] - a[i - 1][0], v[1] - a[i - 1][1]) > 1e-4); if (hypot(list[0][0] - list.at(-1)[0], list[0][1] - list.at(-1)[1]) < 1e-4) list.pop(); if (list.length < 3) return me;
      const g = (v) => { if (!axis) return tone; const [a, b, lo, hi] = axis, dx = b[0] - a[0], dy = b[1] - a[1]; return mix(lo, hi, ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / (dx * dx + dy * dy)); }, base = rows.length / ROW;
      for (const v of list) vert(...put(v), 0, 0, 0, 0, kind, g(v), v[0] * 0.7 + v[1], heat); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(list.map((v) => new THREE.Vector2(...v)), [])) ids.push(base + a, base + b, base + c); return me;
    },
    shape(p, tone, w = 0.018, o = {}) { me.fill(p, tone, o); if (w) me.line(p, w, { closed: true, bend: o.bend, heat: o.edge ?? 1 }); return me; },
    dot(x, y, r, heat = 1) { return me.fill(arc(x, y, r, 0, PI * 2, 14), 1, { heat, kind: 3 }); },
    glow(x, y, r, heat = 1) { const b = rows.length / ROW; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [px, py] = put([x + u * r, y + v * r]); vert(px, py, u, v, 0, 0, 5, 0, 0, heat); } ids.push(b, b + 1, b + 2, b, b + 2, b + 3); return me; },
    star(x, y, r, { heat = 1, slim = 0.13, long = 1, r2 = 0 } = {}) { const p = []; for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + r2, far = i % 2 ? r * long : r, next = (i + 1) % 2 ? r * long : r, A = [x + cos(a) * far, y + sin(a) * far], B = [x + cos(a + PI / 2) * next, y + sin(a + PI / 2) * next], m = a + PI / 4, C = [x + cos(m) * r * slim, y + sin(m) * r * slim]; p.push(...bez(A, C, C, B, 6).slice(0, -1)); } return me.fill(p, 1, { heat, kind: 3 }); },
    ribbon(spine, wide, { tone = 0.6, heat = 1, w = 0.02, skew = 0.5, z } = {}) {
      const p = curve(spine, false, 0.1), n = p.length, prof = (t, k) => (k > 0 ? sin(PI * t ** 1.5) ** 1.25 * skew : sin(PI * t ** 0.85) ** 1.9 * (1 - skew)), side = (k) => p.map((v, i) => { const a = p[max(0, i - 1)], b = p[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, h = wide * max(0, prof(i / (n - 1), k)); return [v[0] - ((b[1] - a[1]) / l) * h * k, v[1] + ((b[0] - a[0]) / l) * h * k]; }), up = side(1), low = side(-1);
      const draw = () => { for (let i = 0; i < n; i++) { const t = i / (n - 1), g = tone * (0.1 + 0.9 * t ** 1.4); vert(...put(up[i]), t, 1, 0, 0, 6, g, t * 3, heat); vert(...put(low[i]), t, -1, 0, 0, 6, g * 0.5, t * 3, heat); if (i) { const q = rows.length / ROW - 4; ids.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } } me.line(up, w, { tip: [0.2, 0.7], heat }); me.line(low, w * 0.75, { tip: [0.2, 0.7], heat: heat * 0.8 }); }; if (z === undefined) draw(); else me.in({ z }, draw); return me;
    },
    geometry() {
      const g = new THREE.BufferGeometry(), buffer = new THREE.InterleavedBuffer(new Float32Array(rows), ROW), part = (name, size, from) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, size, from)); part('position', 3, 0); part('aSide', 4, 3); part('aKind', 3, 7); part('aUse', 4, 10); g.setIndex(new THREE.BufferAttribute(rows.length / ROW > 65535 ? new Uint32Array(ids) : new Uint16Array(ids), 1)); return g;
    },
    get size() { return [rows.length / ROW, ids.length / 3]; },
  };
  return me;
}
export const turn = (p, a, s = 1) => p.map(([x, y]) => [(x * cos(a) - y * sin(a)) * s, (x * sin(a) + y * cos(a)) * s]);
export const flip = (p) => p.map(([x, y]) => [-x, y]).reverse();
export const angle = (a, b) => atan2(b[1] - a[1], b[0] - a[0]);
