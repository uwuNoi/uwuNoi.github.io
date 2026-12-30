import * as THREE from '../../vendor/three/three.min.js';

export const PART = { black: 0, gold: 1, bronze: 2, silver: 3, lamp: 4, cabin: 5, window: 6, steel: 7, rope: 8 };
const { black, gold, bronze, silver, lamp, cabin, window: pane, steel, rope } = PART;
const V = (...p) => new THREE.Vector3(...p);
const HALF = Math.PI / 2;
let fine = 1;
const seg = (n, least = 6) => Math.max(least, Math.round(n * fine));

function builder() {
  const pos = [], nor = [], uvs = [], ids = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  function push(g, id, mirror) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, t = g.attributes.uv?.array, s = mirror ? -1 : 1;
    for (let i = 0; i < p.length / 3; i += 3) for (const k of mirror ? [0, 2, 1] : [0, 1, 2]) {
      const j = i + k;
      pos.push(p[j * 3] * s, p[j * 3 + 1], p[j * 3 + 2]); nor.push(n[j * 3] * s, n[j * 3 + 1], n[j * 3 + 2]); uvs.push(t ? t[j * 2] : 0, t ? t[j * 2 + 1] : 0); ids.push(id);
    }
  }
  return {
    put(geometry, id, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], flat = false, twin = false } = {}) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      g.applyMatrix4(m.compose(V(...at), q.setFromEuler(e.set(...turn)), V(...size)));
      if (flat) g.computeVertexNormals();
      push(g, id, false); if (twin) push(g, id, true);
    },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('part', new THREE.Float32BufferAttribute(ids, 1));
      return g;
    },
  };
}

const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const rod = (a, b, len, n = 32, open = false) => new THREE.CylinderGeometry(a, b, len, seg(n, 10), 1, open).rotateX(HALF);
const ring = (r, t, n = 44, k = 6) => new THREE.TorusGeometry(r, t, seg(k, 4), seg(n, 14));
const pipe = (points, r, n = 40, k = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p)), closed, 'catmullrom', closed ? 0.05 : 0.5), seg(n, 12), r, seg(k, 4), closed);
const line = (a, b, r) => new THREE.TubeGeometry(new THREE.LineCurve3(V(...a), V(...b)), 1, r, 4);
const turned = (points, n = 48) => new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), seg(n, 14)).rotateX(HALF);
const outline = (points) => new THREE.Shape(points.map((p) => new THREE.Vector2(...p)));
const cut = (shape, depth, bevel = 0, steps = 2) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: steps, curveSegments: seg(12, 5) });
const both = (points) => [...points, ...points.slice().reverse().filter(([x]) => x).map(([x, y]) => [-x, y])];

function hull(w, low, side, top, grow = 0) {
  const s = new THREE.Shape(), x = w / 2 + grow, b = low - grow, t = top + grow;
  s.moveTo(-x + 0.04, b); s.lineTo(x - 0.04, b); s.quadraticCurveTo(x, b, x, b + 0.04); s.lineTo(x, side);
  s.bezierCurveTo(x, side + (t - side) * 0.7, x * 0.66, t, 0, t); s.bezierCurveTo(-x * 0.66, t, -x, side + (t - side) * 0.7, -x, side);
  s.lineTo(-x, b + 0.04); s.quadraticCurveTo(-x, b, -x + 0.04, b);
  return s;
}

function light(b, x, y, z, r, twin) {
  b.put(turned([[r * 0.8, -0.1], [r * 1.24, -0.06], [r * 1.32, 0], [r * 1.24, 0.03], [r * 1.04, 0.022], [r * 1.0, -0.012]], 40), gold, { at: [x, y, z], twin });
  b.put(new THREE.CircleGeometry(r * 1.03, seg(30, 12)), lamp, { at: [x, y, z], twin });
}

function wheel(b, z, r, x = 0.345) {
  const opt = (at) => ({ at, twin: true });
  b.put(ring(r, 0.018, 40, 6).rotateY(HALF), steel, opt([x, r + 0.02, z])); b.put(ring(r * 0.86, 0.008, 36, 6).rotateY(HALF), gold, opt([x + 0.012, r + 0.02, z]));
  b.put(rod(r * 0.24, r * 0.24, 0.05, 16).rotateY(HALF), gold, opt([x + 0.01, r + 0.02, z]));
  for (let i = 0; i < 5; i++) b.put(box(0.018, r * 1.72, 0.018), steel, { at: [x, r + 0.02, z], turn: [i * Math.PI / 5, 0, 0], twin: true });
}

function scroll(b, a, dir, z) {
  const pts = [], c = 0.286, tilt = (r, t) => [Math.sin(a + t * dir) * r, Math.cos(a + t * dir) * r + 0.62, z];
  for (let i = 0; i <= 16; i++) { const k = i / 16, w = k * 4.4, r = 0.03 * (1 - k * 0.72); pts.push(tilt(c + Math.cos(w) * r, 0.15 + (0.05 + Math.sin(w) * r) / c)); }
  b.put(pipe([tilt(c + 0.028, -0.03), tilt(c + 0.038, 0.09), ...pts], 0.0062, 30, 5), gold);
}

export function buildEngine(detail = 1) {
  fine = detail;
  const b = builder(), Y = 0.62;

  b.put(rod(0.36, 0.36, 1.2, 48), black, { at: [0, Y, 0.66] });
  b.put(rod(0.36, 0.4, 0.5, 48), black, { at: [0, Y, -0.19] });
  b.put(rod(0.4, 0.4, 0.22, 48), black, { at: [0, Y, -0.55] });
  for (const [z, r, t] of [[1.17, 0.365, 0.016], [0.86, 0.362, 0.009], [0.55, 0.362, 0.009], [0.24, 0.362, 0.009], [0.06, 0.364, 0.014], [-0.44, 0.401, 0.014], [-0.64, 0.403, 0.014]]) b.put(ring(r, t), gold, { at: [0, Y, z] });
  for (const a of [0.62, 1.18]) b.put(box(0.006, 0.006, 1.1), gold, { at: [Math.sin(a) * 0.362, Y + Math.cos(a) * 0.362, 0.62], twin: true });
  b.put(pipe([[0, 0.05, -0.13], [0, 0.05, 0.13], [0, 0, 0.17], [0, -0.05, 0.13], [0, -0.05, -0.13], [0, 0, -0.17]], 0.008, 60, 6, true), gold, { at: [0.362, Y + 0.06, 0.4], twin: true });
  for (let i = 0; i < 7; i++) b.put(box(0.012, 0.26, 0.016), gold, { at: [0.404, Y + 0.02, -0.47 - i * 0.026], twin: true });

  b.put(turned([[0.345, -0.05], [0.41, -0.03], [0.432, 0.01], [0.436, 0.06], [0.425, 0.095]], 64), black, { at: [0, Y, 1.2] });
  b.put(turned([[0.425, 0.092], [0.43, 0.1], [0.422, 0.128], [0.398, 0.142], [0.38, 0.138], [0.372, 0.12]], 64), gold, { at: [0, Y, 1.2] });
  b.put(turned([[0.372, 0.12], [0.36, 0.1], [0.348, 0.085]], 64), bronze, { at: [0, Y, 1.2] });
  b.put(turned([[0.35, 0.084], [0.2, 0.1], [0, 0.106]], 64), bronze, { at: [0, Y, 1.2] });
  b.put(ring(0.246, 0.012, 96, 7), rope, { at: [0, Y, 1.3] });
  b.put(ring(0.342, 0.006, 64, 6), gold, { at: [0, Y, 1.292] });
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) * Math.PI / 3; scroll(b, a, 1, 1.294); scroll(b, a, -1, 1.294); }
  for (let i = 0; i < 6; i++) if (i % 3) b.put(new THREE.OctahedronGeometry(0.018), gold, { at: [Math.sin(i * Math.PI / 3) * 0.295, Y + Math.cos(i * Math.PI / 3) * 0.295, 1.296], size: [0.7, 1.7, 0.6], turn: [0, 0, -i * Math.PI / 3], flat: true });

  const fan = both([[0, -0.2], [0.045, -0.2], [0.062, -0.12], [0.118, 0.05], [0.142, 0.115], [0.132, 0.165], [0.085, 0.2], [0, 0.214]]);
  b.put(cut(outline(fan), 0.045, 0.012, 1), steel, { at: [0, Y + 0.012, 1.302], flat: true });
  b.put(cut(outline(fan), 0.02, 0.008, 1), silver, { at: [0, Y + 0.012, 1.352], size: [0.93, 0.95, 1], flat: true });
  b.put(cut(outline(both([[0, -0.17], [0.018, -0.15], [0.066, 0.095], [0.048, 0.178], [0, 0.186]])), 0.012, 0.008, 1), silver, { at: [0, Y + 0.012, 1.374], flat: true });
  for (const x of [0.062, 0.1]) b.put(line([0.02 + (x - 0.062) * 0.4, Y - 0.14, 1.386 - (x - 0.062) * 0.2], [x + 0.01, Y + 0.12, 1.386 - (x - 0.062) * 0.2], 0.0035), steel, { twin: true });
  b.put(box(0.105, 0.03, 0.06), gold, { at: [0, Y - 0.205, 1.34] }); b.put(box(0.08, 0.026, 0.05), gold, { at: [0, Y - 0.235, 1.33] });

  const spear = both([[0, -0.2], [0.026, -0.075], [0.085, -0.02], [0.17, 0.025], [0.2, 0.1], [0.12, 0.075], [0.07, 0.1], [0, 0.11]]);
  b.put(cut(outline(spear), 0.03, 0.012, 1), gold, { at: [0, 1.0, 1.325], turn: [-0.12, 0, 0], flat: true });
  b.put(line([0, 0.81, 1.385], [0, 1.08, 1.36], 0.007), silver);
  light(b, 0, 1.13, 1.36, 0.105);
  b.put(turned([[0.142, 0], [0.15, -0.12], [0.142, -0.3], [0.112, -0.7], [0.05, -1.06], [0, -1.12]], 40), black, { at: [0, 1.11, 1.32], turn: [-0.17, 0, 0], size: [1.05, 0.92, 1] });
  b.put(ring(0.151, 0.01, 44, 6), gold, { at: [0, 1.087, 1.18], turn: [-0.17, 0, 0], size: [1.05, 0.92, 1] }); b.put(ring(0.137, 0.007, 44, 6), gold, { at: [0, 1.047, 0.95], turn: [-0.17, 0, 0], size: [1.05, 0.92, 1] });
  b.put(cut(outline([[0, 0], [0.24, 0.04], [0.42, 0], [0.42, -0.05], [0.2, -0.03], [0, -0.05]]), 0.018, 0.006, 1).rotateY(HALF), gold, { at: [0.13, 1.03, 1.36], turn: [0, 0.1, -0.5], twin: true, flat: true });

  b.put(new THREE.CylinderGeometry(0.075, 0.09, 0.15, 6), black, { at: [0, 1.045, 0.02], flat: true }); b.put(new THREE.CylinderGeometry(0.094, 0.08, 0.035, 6), steel, { at: [0, 1.13, 0.02], flat: true }); b.put(new THREE.TorusGeometry(0.092, 0.006, 6, 6).rotateX(HALF), gold, { at: [0, 0.985, 0.02], turn: [0, Math.PI / 6, 0] });
  b.put(cut(hull(0.27, 0, 0.05, 0.12), 0.34), black, { at: [0, 0.965, -0.48] }); for (const z of [-0.48, -0.14]) b.put(cut(hull(0.27, 0, 0.05, 0.12, 0.012), 0.02), gold, { at: [0, 0.965, z - 0.01] });

  b.put(box(0.6, 0.15, 2.5), steel, { at: [0, 0.2, 0.0] });
  b.put(box(0.13, 0.024, 1.72), black, { at: [0.42, 0.405, 0.16], twin: true }); b.put(box(0.012, 0.034, 1.72), gold, { at: [0.487, 0.405, 0.16], twin: true });
  for (const z of [0.78, 0.4, 0.02, -0.36]) wheel(b, z, 0.165, 0.36);
  b.put(box(0.018, 0.034, 1.24), silver, { at: [0.392, 0.15, 0.2], twin: true }); b.put(rod(0.055, 0.055, 0.26, 20), silver, { at: [0.41, 0.24, 0.93], twin: true }); b.put(ring(0.057, 0.008, 24, 6), gold, { at: [0.41, 0.24, 1.06], twin: true });

  b.put(pipe([[0.37, 0.9, 1.2], [0.45, 0.76, 1.1], [0.475, 0.56, 0.97], [0.47, 0.455, 0.7], [0.455, 0.46, 0.3], [0.45, 0.52, -0.1], [0.44, 0.56, -0.62]], 0.021, 56, 8), silver, { twin: true });
  b.put(pipe([[0.3, 0.3, 1.32], [0.41, 0.29, 1.2], [0.48, 0.32, 0.95], [0.485, 0.345, 0.5], [0.48, 0.34, 0], [0.46, 0.36, -0.62]], 0.015, 46, 7), silver, { twin: true });
  b.put(pipe([[0.4, 0.98, -0.62], [0.36, 0.94, -0.2], [0.31, 0.845, 0.1], [0.3, 0.83, 0.5], [0.29, 0.84, 1.05]], 0.011, 50, 8), gold, { twin: true });
  for (const [y, z, k] of [[0.6, -0.5, 1], [0.46, -0.42, 0.85]]) b.put(turned([[0.026, 0.24], [0.034, 0.08], [0.05, -0.06], [0.076, -0.14], [0.08, -0.15], [0.066, -0.145], [0.03, -0.05]], 28), silver, { at: [0.485, y, z], turn: [-0.12, -0.3, 0], size: [k, k, k], twin: true });

  b.put(new THREE.SphereGeometry(1, seg(28), seg(16)), black, { at: [0.345, 0.375, 1.09], size: [0.115, 0.11, 0.29], twin: true });
  b.put(new THREE.SphereGeometry(1, seg(24), seg(14)), black, { at: [0.272, 0.2, 1.2], size: [0.085, 0.08, 0.24], twin: true });
  light(b, 0.35, 0.39, 1.395, 0.058, true); light(b, 0.275, 0.205, 1.465, 0.044, true);

  const L = [-0.44, 0.05, 0.98], R = [0.44, 0.05, 0.98], N = [-0.36, 0.19, 1.05], M = [0.36, 0.19, 1.05], T = [0, 0.05, 1.86], K = [0, 0.215, 1.26];
  const prow = new THREE.BufferGeometry(); prow.setAttribute('position', new THREE.Float32BufferAttribute([N, T, K, K, T, M, L, T, N, M, T, R, L, R, T].flat(2), 3)); prow.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(45), 3)); prow.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(30), 2));
  b.put(prow, steel, { flat: true });
  for (const [p, t, r, m] of [[N, T, 0.009, gold], [M, T, 0.009, gold], [K, T, 0.007, gold], [L, T, 0.007, steel], [R, T, 0.007, steel]]) b.put(line(p, t, r), m);
  for (let i = 1; i < 6; i++) { const k = i / 6, on = (p) => p.map((c, j) => c + (T[j] - c) * k); b.put(line(on(N), on(L), 0.006), steel); b.put(line(on(M), on(R), 0.006), steel); }

  b.put(cut(hull(0.82, 0.26, 0.88, 1.12), 0.66), black, { at: [0, 0, -1.32] });
  for (const z of [-1.33, -0.68]) b.put(cut(hull(0.82, 0.26, 0.88, 1.12, 0.018), 0.035), gold, { at: [0, 0, z] });
  for (const z of [-1.343, -0.647]) b.put(cut(hull(0.78, 0.28, 0.87, 1.09), 0.014), black, { at: [0, 0, z] });
  b.put(box(0.02, 0.4, 0.44), silver, { at: [0.411, 0.67, -0.985], twin: true }); b.put(box(0.02, 0.34, 0.38), cabin, { at: [0.415, 0.67, -0.985], twin: true });
  for (const z of [-0.98, -0.88, -1.08]) b.put(box(0.024, 0.34, 0.01), silver, { at: [0.416, 0.67, z], twin: true });
  b.put(box(0.17, 0.12, 0.02), cabin, { at: [0.25, 0.97, -0.64], twin: true, turn: [0, 0, -0.36] });
  b.put(box(0.44, 0.05, 0.5), steel, { at: [0, 1.13, -0.99] }); b.put(box(0.012, 0.016, 0.6), gold, { at: [0.414, 0.4, -0.985], twin: true });
  return b.done();
}

export const ENGINE = 1.34, CAR = 2.05;
export function buildCar(windows, last = false, detail = 1) {
  fine = detail;
  const b = builder(), len = 1.93, z0 = -len / 2;
  b.put(cut(hull(0.74, 0.2, 0.76, 1.02), len), black, { at: [0, 0, z0] });
  for (const z of [z0 - 0.012, z0 + 0.62, z0 + 1.28, -z0 - 0.02]) b.put(cut(hull(0.74, 0.2, 0.76, 1.02, z > z0 && z < -z0 - 0.1 ? 0.008 : 0.016), 0.03), z > z0 && z < -z0 - 0.1 ? steel : gold, { at: [0, 0, z] });
  for (const [y, t] of [[0.3, 0.012], [0.8, 0.009]]) b.put(box(0.012, t, len), gold, { at: [0.372, y, 0], twin: true });
  b.put(cut(hull(0.3, 0, 0.03, 0.075), len * 0.86), steel, { at: [0, 0.995, -len * 0.43] }); b.put(box(0.05, 0.012, len * 0.86), gold, { at: [0.17, 1.0, 0], twin: true });
  for (const z of [-0.5, 0.42]) b.put(box(0.16, 0.05, 0.24), steel, { at: [0, 1.085, z] });
  if (windows) {
    for (const z of [-0.62, -0.31, 0, 0.31, 0.62]) { b.put(box(0.014, 0.21, 0.235), steel, { at: [0.369, 0.57, z], twin: true }); b.put(box(0.014, 0.165, 0.19), pane, { at: [0.372, 0.57, z], twin: true }); }
    for (const z of [-0.84, 0.84]) b.put(box(0.014, 0.165, 0.055), pane, { at: [0.372, 0.57, z], twin: true });
  } else for (const z of [-0.62, 0, 0.62]) { b.put(box(0.014, 0.3, 0.42), steel, { at: [0.369, 0.55, z], twin: true }); b.put(pipe([[0, 0.1, -0.13], [0, 0.1, 0.13], [0, 0, 0.17], [0, -0.1, 0.13], [0, -0.1, -0.13], [0, 0, -0.17]], 0.006, 48, 5, true), gold, { at: [0.378, 0.55, z], twin: true }); }
  // 小窗上緣的拱頂和鉚釘。左右兩面共用同一個幾何批次。
  if (windows) {
    for (const z of [-.62, -.31, 0, .31, .62]) {
      b.put(box(.018, .016, .235), gold, { at: [.374, .467, z], twin: true });
      b.put(box(.018, .016, .235), gold, { at: [.374, .672, z], twin: true });
      const windowTop = outline([[-.105, 0], [-.078, .026], [0, .04], [.078, .026], [.105, 0]]);
      b.put(cut(windowTop, .014).rotateY(HALF), bronze, { at: [.365, .672, z], twin: true });
      b.put(new THREE.OctahedronGeometry(.027), gold, { at: [.385, .713, z], size: [.6, 1.4, .7], twin: true });
    }
  } else {
    // 機車後第一節的嵌板，與領航車頭的銅飾相呼應。
    for (const z of [-.62, 0, .62]) {
      b.put(new THREE.OctahedronGeometry(.055), gold, { at: [.38, .55, z], size: [.32, 1.15, .78], twin: true });
      b.put(new THREE.OctahedronGeometry(.026), silver, { at: [.396, .55, z], size: [.27, 1.34, .67], twin: true });
      for (const sign of [-1, 1]) b.put(line([.381, .55, z+sign*.04], [.381, .57, z+sign*.12], .006), gold, { twin: true });
    }
  }
  for (const z of [-.917, .917]) {
    b.put(box(.025, .49, .024), bronze, { at: [.374, .55, z], twin: true });
    b.put(new THREE.OctahedronGeometry(.046), gold, { at: [.384, .37, z], size: [.44, 1.34, .74], twin: true });
  }
  for (const z of [z0 - 0.022, -z0 + 0.01]) b.put(cut(hull(0.7, 0.22, 0.75, 0.99), 0.012), black, { at: [0, 0, z] });
  if (last) {
    const z = z0 - 0.03, arch = (w, low, high) => { const s = new THREE.Shape(); s.moveTo(-w, low); s.lineTo(w, low); s.lineTo(w, high - w); s.absarc(0, high - w, w, 0, Math.PI, false); s.lineTo(-w, low); return s; };
    b.put(cut(arch(0.15, 0.26, 0.86), 0.02), gold, { at: [0, 0, z - 0.012] }); b.put(cut(arch(0.132, 0.275, 0.842), 0.02), steel, { at: [0, 0, z - 0.02] }); b.put(cut(arch(0.095, 0.52, 0.8), 0.012), cabin, { at: [0, 0, z - 0.026] });
    b.put(box(0.008, 0.28, 0.012), gold, { at: [0, 0.655, z - 0.03] }); b.put(box(0.19, 0.008, 0.012), gold, { at: [0, 0.66, z - 0.03] }); b.put(ring(0.05, 0.007, 30, 6), gold, { at: [0, 0.4, z - 0.024] });
    b.put(cut(arch(0.052, 0.46, 0.74), 0.012), pane, { at: [0.255, 0, z - 0.012], twin: true });
    b.put(ring(0.036, 0.011, 28, 8), gold, { at: [0.275, 0.345, z - 0.022], twin: true }); b.put(new THREE.CircleGeometry(0.034, 24).rotateY(Math.PI), lamp, { at: [0.275, 0.345, z - 0.024], twin: true });
    b.put(new THREE.OctahedronGeometry(0.045), gold, { at: [0, 0.925, z - 0.02], size: [0.8, 1.2, 0.4], flat: true }); b.put(box(0.66, 0.02, 0.14), steel, { at: [0, 0.235, z - 0.07] }); b.put(box(0.66, 0.012, 0.012), gold, { at: [0, 0.248, z - 0.14] });
    for (let i = -3; i <= 3; i++) if (i) b.put(line([i * 0.105, 0.24, z - 0.135], [i * 0.105, 0.42, z - 0.135], 0.006), gold); for (const x of [-1, 1]) b.put(line([x * 0.105, 0.42, z - 0.135], [x * 0.315, 0.42, z - 0.135], 0.008), gold);
  } else b.put(box(0.52, 0.62, 0.16), steel, { at: [0, 0.5, z0 - 0.06] }); if (!last) for (let i = 0; i < 3; i++) b.put(box(0.56, 0.66, 0.016), black, { at: [0, 0.5, z0 - 0.03 - i * 0.035] });
  b.put(box(0.56, 0.1, 1.7), steel, { at: [0, 0.16, 0] });
  for (const z of [-0.72, -0.44, 0.44, 0.72]) wheel(b, z, 0.095, 0.31);
  return b.done();
}
