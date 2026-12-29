import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, film, gauss, ink, seeded, smooth } from './glsl.js';
import { createPoints } from './points.js';
import { TITANS } from './tour/names.js';

export const RING_END = 10;
export const RING_BURST = 4.1, RING_MENDED = 9.65;
const T = { lock: 1.1, crack: 2.9, burst: RING_BURST };
const K = 0.00414, TURN = Math.PI * 2, LOOP = 20;

const PATH = [
  [0, 0, 10, 8, 0.84], [79, 83, 14, 13, 0.62], [161, 152, 20, 20.5, 0.6], [258, 196, 10, 32, 0.68], [319, 177, -10, 28, 0.7], [339, 108, -30, 21.5, 0.62], [321, 24, -30, 18, 0.48],
  [261, -48, -15, 16.5, 0.38], [175, -75, -5, 14.5, 0.32], [80, -48, -10, 10.5, 0.42], [0, 0, -12, 7, 0.5], [-92, 33, -16, 9, 0.5], [-195, 50, -30, 13.5, 0.3], [-302, 31, -40, 18.5, -0.1],
  [-357, -20, -20, 35, -0.34], [-325, -82, 5, 26, -0.24], [-268, -113, 22, 15, 0.22], [-192, -132, 26, 10.5, 0.36], [-95, -82, 18, 11, 0.55], [-42, -38, 14, 8, 0.6],
];
const CUTS = [
  [2.34, 'chunk'], [2.88, 'fly'], [3.28, 'fly'], [3.7, 'fly'], [4.04, 'fly'], [4.4, 'fly'], [4.76, 'fly'], [5.14, 'fly'], [5.52, 'fly'], [5.88, 'fly'], [6.22, 'fly'], [6.54, 'fly'],
  [6.92, 'still'], [12.42, 'slip'], [12.95, 'arc'], [16.62, 'slip'], [17.05, 'still'], [22.38, ''],
];
const SHARDS = [
  { a: [294, 204, 30], b: [376, 271, 10], wide: 21, ridge: [0.56, 0.6], from: 3.9 },
  { a: [316, 1, 24], b: [401, 34, -6], wide: 11, ridge: [0.66, 0.5], from: 5.6 },
  { a: [262, -43, 34], b: [313, -26, 20], wide: 13, ridge: [0.62, 0.35], from: 6.4 },
  { a: [352, 118, -70], b: [384, 150, -90], wide: 5, ridge: [0.45, 0.3], from: 4.8 },
  { a: [240, 262, -60], b: [262, 291, -80], wide: 4, ridge: [0.5, 0.4], from: 3.3 },
];
const INNER = [0xa2b2b8, 0x9a88b6, 0xa070b8, 0x7f94b8, 0x5aa4b8, 0x4eabba, 0xaebba6, 0xbaa078, 0x8490a8, 0x9aa8a8, 0xaabaa8, 0xb4ba86, 0x829ab8, 0x8c98b8, 0xa084c0, 0xa07ab8, 0xb880ac, 0xb6a07c, 0x92b098, 0x8cb4b2].map((c) => new THREE.Vector3(...film(c)));
const OUTER = [0xa0a8c8, 0x9c86b8, 0xb862ac, 0xb0508a, 0x54849a, 0x6cb2ba, 0xcccaae, 0xd08a8e, 0xa4a6b0, 0xbab488, 0xb4b692, 0x98a894, 0x7088b4, 0xa4a8c0, 0xb0b0d0, 0xc0a0c4, 0xca9cae, 0xbeac74, 0xa6b688, 0x9cc0b0].map((c) => new THREE.Vector3(...film(c)));

function centreline() {
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, y, z]) => new THREE.Vector3(x, y, z * 1.72).multiplyScalar(K)), true, 'centripetal');
  const wrap = (u) => ((u % LOOP) + LOOP) % LOOP, z = new THREE.Vector3(0, 0, 1);
  const blend = (i, u) => { const n = Math.floor(u), f = u - n, [o, p, q, r] = [-1, 0, 1, 2].map((k) => PATH[(n + k + LOOP) % LOOP][i]), s = (q - o) / 2, e = (r - p) / 2; return p + s * f + (3 * (q - p) - 2 * s - e) * f * f + (s + e - 2 * (q - p)) * f ** 3; };
  const N = 1600, all = [], raw = Array.from({ length: N }, (_, i) => curve.getPoint(i / N)), soft = raw.map((_, i) => { const p = new THREE.Vector3(); for (let k = -3; k <= 3; k++) p.addScaledVector(raw[(i + k * 11 + N) % N], [0.22, 0.17, 0.13, 0.09][Math.abs(k)]); return p; });
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * LOOP, v = u < 1 ? u + LOOP : u;
    const p = soft[i % N], t = soft[(i + 2) % N].clone().sub(soft[(i - 2 + N) % N]).normalize(), n = z.clone().cross(t).normalize(), b = t.clone().cross(n).normalize();
    const twist = Math.PI * (smooth(9.1, 10.9, v) + smooth(19.1, 20.9, v)), c = Math.cos(twist), s = Math.sin(twist);
    const out = n.clone().multiplyScalar(c).addScaledVector(b, s), deep = b.clone().multiplyScalar(c).addScaledVector(n, -s), a = blend(3, u) * K * 1.28;
    all.push([p.x, p.y, p.z, out.x, out.y, out.z, deep.x, deep.y, deep.z, a, a * 0.27 + 0.004, blend(4, u)]);
  }
  return (u) => { const x = (wrap(u) / LOOP) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i; return all[i].map((v, k) => v + (all[i + 1][k] - v) * f); };
}

function ribbon(detail, at) {
  const rnd = seeded(33), around = Math.max(20, Math.round(44 * detail)), along = Math.max(8, Math.round(13 * detail));
  const data = { position: [], normal: [], look: [], shape: [], pivot: [], move: [], spin: [] }, index = [];
  const cuts = CUTS.map(([u, kind], i) => ({ u, kind, slant: i === CUTS.length - 1 ? null : { by: i < 2 || u === 6.92 ? 0.24 : kind === 'fly' ? 0.09 + rnd() * 0.06 : 0.13, to: i < 2 || u === 6.92 ? 0 : kind === 'fly' ? rnd() * TURN : i % 2 ? 0.3 : Math.PI } }));
  cuts.at(-1).slant = cuts[0].slant;
  const cutAt = (c, a) => c.u + c.slant.by * Math.cos(a - c.slant.to);
  let piece;
  const put = (p, n, u, a, th, wall, edge) => {
    data.position.push(...p); data.normal.push(...n); data.look.push(u, Math.cos(a), Math.sin(a), th); data.shape.push(wall, edge);
    data.pivot.push(...piece.pivot, piece.wait); data.move.push(...piece.move, piece.gone); data.spin.push(...piece.axis, piece.turn);
    return data.position.length / 3 - 1;
  };
  const skin = (u, a) => {
    const f = at(u), c = Math.cos(a), s = Math.sin(a), p = [0, 1, 2].map((k) => f[k] + f[3 + k] * c * f[9] + f[6 + k] * s * f[10]);
    const n = [0, 1, 2].map((k) => (f[3 + k] * c) / f[9] + (f[6 + k] * s) / f[10]), l = Math.hypot(...n);
    return { p, n: n.map((x) => x / l), th: f[11] };
  };
  const flat = (a, b, c) => { const p = b.map((x, k) => x - a[k]), q = c.map((x, k) => x - a[k]), n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
  const face = (list, u, deep) => { const n = flat(...list.slice(0, 3)), ids = list.map((p, i) => put(p, n, u, 0, 0, 1, deep[i])); index.push(ids[0], ids[1], ids[2]); if (ids[3] !== undefined) index.push(ids[0], ids[2], ids[3]); };

  function build(from, to, a0, a1, whole) {
    const nu = Math.max(2, Math.round((to.u - from.u) * along)), na = Math.max(3, Math.round((around * (a1 - a0)) / TURN)), ids = [], size = to.u - from.u;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= na; j++) {
      const s = i / nu, a = a0 + ((a1 - a0) * j) / na, u = cutAt(from, a) + (cutAt(to, a) - cutAt(from, a)) * s, { p, n, th } = skin(u, a);
      ids.push(put(p, n, u, a, th, 0, Math.min(Math.min(s, 1 - s) * size, whole ? 9 : Math.min(j, na - j) * ((a1 - a0) / na) * 0.09)));
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) { const p = i * (na + 1) + j, q = p + na + 1; index.push(ids[p], ids[q], ids[p + 1], ids[p + 1], ids[q], ids[q + 1]); }
    if (piece.still) return;
    const core = (c) => at(c.u).slice(0, 3);
    for (const c of [from, to]) for (let j = 0; j < na; j++) { const [p, q] = [j, j + 1].map((k) => { const a = a0 + ((a1 - a0) * k) / na; return skin(cutAt(c, a), a).p; }); face([core(c), p, q], c.u, [0.05, 0, 0]); }
    if (!whole) for (const a of [a0, a1]) for (let i = 0; i < nu; i++) {
      const [s, e] = [i / nu, (i + 1) / nu], mid = (x) => at(from.u + (to.u - from.u) * x).slice(0, 3), rim = (x) => skin(cutAt(from, a) + (cutAt(to, a) - cutAt(from, a)) * x, a).p;
      face([mid(s), rim(s), rim(e), mid(e)], from.u, [0.05, 0, 0, 0.05]);
    }
  }

  const heart = [0.95, 0.24, 0], axis = () => { const v = [gauss(rnd), gauss(rnd), gauss(rnd)], l = Math.hypot(...v); return v.map((x) => x / l); };
  cuts.slice(0, -1).forEach((from, i) => {
    const to = cuts[i + 1], mid = at((from.u + to.u) / 2), out = [mid[0] - heart[0], mid[1] - heart[1]], far = Math.hypot(...out) || 1;
    if (from.kind !== 'fly') {
      const how = { still: [[0, 0, 0], 0], chunk: [[0.042, 0.018, 0.05], 0.1], slip: [[-0.014, Math.sign(mid[1]) * 0.024, 0.03], 0.09], arc: [[-0.05, -0.012, 0], 0.03] }[from.kind];
      piece = { pivot: mid.slice(0, 3), wait: from.kind === 'arc' ? 0.12 : 0, move: how[0], gone: 0, axis: from.kind === 'slip' ? axis() : [0, 0, 1], turn: how[1], still: from.kind === 'still' };
      build(from, to, 0, TURN, true);
      return;
    }
    const start = rnd() * TURN, ways = [0, 2.1 + (rnd() - 0.5) * 1.1, 4.2 + (rnd() - 0.5) * 1.1, TURN];
    for (let k = 0; k < 3; k++) {
      const a = start + (ways[k] + ways[k + 1]) / 2, push = 0.12 + rnd() * 0.36, side = Math.cos(a);
      piece = {
        pivot: [0, 1, 2].map((n) => mid[n] + (mid[3 + n] * Math.cos(a) * mid[9] + mid[6 + n] * Math.sin(a) * mid[10]) * 0.6), wait: rnd() * 0.12 + Math.abs(from.u - 4.7) * 0.07,
        move: [(out[0] / far) * push * 0.9 + (rnd() - 0.6) * 0.3 + mid[3] * side * 0.1, (out[1] / far) * push * 1.5 + (rnd() - 0.5) * 0.34 + mid[4] * side * 0.1, (rnd() - 0.25) * 1.3], gone: 0.55 + rnd() * 1.1,
        axis: axis(), turn: 1.6 + rnd() * 3.6,
      };
      build(from, to, start + ways[k], start + ways[k + 1], false);
    }
  });

  for (const shard of SHARDS) {
    const [p, q] = [shard.a, shard.b].map((v) => v.map((x) => x * K)), along = q.map((x, k) => x - p[k]), length = Math.hypot(along[0], along[1]), side = [-along[1] / length, along[0] / length, 0];
    const on = (f, w, z) => p.map((x, k) => x + along[k] * f + side[k] * w * K + (k === 2 ? z * K : 0)), end = on(0.5, 0, 0), begin = at(shard.from).slice(0, 3);
    piece = { pivot: begin, wait: 0, move: end.map((x, k) => (x - begin[k]) / 1.3), gone: 0, axis: axis(), turn: 3 + rnd() * 3 };
    const [f, g] = shard.ridge, up = on(f, shard.wide, 0), low = on(g, -shard.wide * 0.14, 0), top = on(f - 0.04, shard.wide * 0.42, shard.wide * 0.7), back = on((f + g) / 2, 0, -shard.wide * 0.5), hub = [p, q];
    const local = (v) => v.map((x, k) => x - end[k] + begin[k]);
    const tri = (a, b, c, tone) => { const n = flat(a, b, c), ids = [a, b, c].map((v, k) => put(local(v), n, shard.from + (k ? 0.35 : 0), tone, 0.3, 2, k === 2 ? shard.wide * K * 0.8 : 0)); index.push(...ids); };
    for (const [tip, turned] of [[hub[0], false], [hub[1], true]]) for (const [rim, tone] of [[up, 0], [low, Math.PI]]) for (const ridge of [top, back]) { const flip = turned !== (tone > 0) !== (ridge === back); tri(flip ? rim : tip, flip ? tip : rim, ridge, tone); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(data)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), (list.length * 3) / data.position.length));
  g.setIndex(index);
  return g;
}

const ribbonMaterial = (shared) => new THREE.ShaderMaterial({
  transparent: true, side: THREE.DoubleSide, uniforms: { ...shared, inner: { value: INNER }, outer: { value: OUTER }, small: { value: 0 }, head: { value: -9 }, gleam: { value: 0 } },
  vertexShader: `attribute vec4 look, pivot, move, spin; attribute vec2 shape; uniform float t, idle; varying vec4 vLook; varying vec2 vShape; varying vec3 vP, vN, vV; varying float vHot;
    vec3 turn(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.-c); }
    void main(){
      // 先沿切面飛散，再從斷口的兩端逐片扣回，最後每個頂點回到原座標。
      float age = max(0., t-${T.burst.toFixed(2)}-pivot.w);
      // 每塊晶片以自己的中心決定歸位順序，不拉伸邊緣。
      float order = 1.-smoothstep(.08,.72,length(pivot.xy-vec2(1.4,.50)));
      float back = smoothstep(5.85,${RING_MENDED - 1},t-order);
      float k = age*(1.-back), go = (1.-exp(-age*1.5))*(1.-back), free = step(.15,length(move.xyz)), shard = step(1.5,shape.x);
      float a = spin.w*mix((1.-exp(-age*.9))*(1.-back), exp(-age*.85), shard) + free*min(k,1.)*.12*sin(idle*.42+pivot.x*9.);
      float scale = 1.-smoothstep(.65,3.7,age*move.w)*(1.-back);
      scale *= mix(1.,smoothstep(.0,.26,age)*(1.-back),shard);
      vec3 p = turn((position-pivot.xyz)*scale, spin.xyz, a) + pivot.xyz;
      p += move.xyz*(go + .05*min(k,6.)*free);
      p += vec3(sin(idle*.31+pivot.y*7.)*.5,sin(idle*.5+pivot.y*11.),0.)*min(k,1.)*.018*free;
      float strain = smoothstep(${T.crack.toFixed(2)},${T.burst.toFixed(2)},t)*step(t,${T.burst.toFixed(2)})*free; p += (move.xyz*.02 + vec3(sin(t*71.+pivot.x*50.),cos(t*83.+pivot.y*50.),0.)*.0035)*strain*strain;
      vLook = look; vShape = shape; vP = position; vHot = exp(-age*2.6) + smoothstep(.66,.95,back)*(1.-smoothstep(.95,1.,back)); vN = normalize(mat3(modelMatrix)*turn(normal, spin.xyz, a)); vec4 w = modelMatrix*vec4(p,1.); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec4 vLook; varying vec2 vShape; varying vec3 vP, vN, vV; varying float vHot; uniform float t, time, fade, small, head, gleam; uniform vec3 inner[${LOOP}], outer[${LOOP}]; ${NOISE}
    vec3 tone(float u, float k){ u = mod(u, ${LOOP}.); int i = min(int(u), 19), j = (i+1) % ${LOOP}; float f = smoothstep(0.,1.,fract(u)); return mix(mix(inner[i],inner[j],f), mix(outer[i],outer[j],f), k); }
    float split(vec2 q){ vec2 i = floor(q), f = fract(q); float a = 9., b = 9.; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 g = vec2(float(x),float(y)); float h = hash2(i+g); vec2 d = g+vec2(h,fract(h*57.3))-f; float l = dot(d,d); if (l < a) { b = a; a = l; } else if (l < b) b = l; } return sqrt(b)-sqrt(a); }
    vec3 room(vec3 r){ float a = r.x*1.7+r.y*2.6, b = r.y*2.2-r.x*1.2; return vec3(.75,.88,1.)*exp(-sq((a-.7)*5.))*.7 + vec3(.2,.55,1.)*exp(-sq((b+.9)*3.4))*.25 + vec3(1.,.6,.85)*exp(-sq((a+1.3)*5.))*.25; }
    void main(){
      if (vShape.x > .5 ? (t < ${T.burst.toFixed(2)} || t >= ${RING_MENDED}) : gl_FrontFacing) discard;
      vec3 N = normalize(vN), V = normalize(vV); if (dot(N,V) < 0.) N = -N;
      float nv = clamp(dot(N,V),0.,1.), rim = 1.-nv, u = vLook.x, side = clamp(vLook.y,-1.,1.), line = side-vLook.w, hot = clamp(vHot,0.,1.);
      vec3 sky = room(reflect(-V,N));
      float way = u*.72-time*.035, fold = fbm(vec3(way, side*.95+vLook.z*.5, 2.3)), silk = fbm(vec3(way*1.25+fold*1.5, side*1.5+fold*2.6+vLook.z*.5, 7.1-time*.02));
      vec3 c = tone(u+(fold-.5)*1.7, clamp(.5+.5*side/max(.2,1.+min(vLook.w,0.))+(silk-.5)*2.5,0.,1.));
      float thread = 1.-abs(2.*silk-1.), sheen = smoothstep(.86,1.,thread), shade = smoothstep(.3,.7,fold);
      c = max(vec3(0.),mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.32))*mix(.4,.86,shade)*(.8+.28*nv) + ${ink(0xb8cce4)}*sheen*.18*(1.-.5*shade);
      c += ${ink(0xdfe6f4)}*(exp(-sq((line+.05)*20.))*.13 + exp(-sq((side+1.)*8.))*.07);
      float cloud = fbm(vec3(u*.9, side*1.6, vLook.z*1.4+4.)), star = 0.; vec2 dots = vec2(u*8.,side*3.5+vLook.z*3.), cell = floor(dots); float pick = hash2(cell); if (pick > .8) star = (1.-smoothstep(0.,.13,length(fract(dots)-.3-.4*vec2(fract(pick*91.),fract(pick*57.)))))*fract(pick*23.);
      vec3 deep = mix(${ink(0x0a0734)}, ${ink(0x1e1494)}, smoothstep(.36,.68,cloud)) + ${ink(0x2b20d0)}*smoothstep(.7,1.,rim)*.35 + ${ink(0x3230e8)}*exp(-sq((side-1.)*11.))*.42;
      deep += ${ink(0x58a8ff)}*star*(.5+.3*sin(time*1.7+pick*900.)) + sky*.06;
      float glass = smoothstep(-.035,.035,line); c = mix(c + sky*.07, deep, glass);
      // 沿扭轉的兩面刻出稜線，讓遠端仍能辨識環帶的翻面。
      float seam = exp(-sq(line*36.)), bevel = exp(-sq((abs(side)-.92)*23.));
      vec3 prism = mix(vec3(.17,.72,1.),vec3(1.,.37,.62),.5+.5*sin(way*2.+side));
      c += prism*(seam*.55+bevel*.76+pow(rim,4.)*.42)*(.46+.54*shade);
      c += vec3(.32,.64,1.)*glass*pow(sheen,4.)*.19;
      // 光穿過扭轉的玻璃後，各色折射角略有不同。背面的星盤亮邊以局部座標近似。
      vec3 rayIn = refract(-V, N, .68);
      vec2 farPoint = vP.xy + (rayIn.xy*.48 + N.xy*.08) * (.65 + .35*cloud);
      float arcDist = length(farPoint) - 1.12;
      vec3 spectral = exp(-pow(abs((arcDist+vec3(-.032,0.,.032))*16.),vec3(2.)));
      float reflection = pow(max(0., dot(reflect(-V,N),normalize(vec3(.4,.8,.95)))),18.);
      float gleaming = .5+.5*sin(way*3.5+time*.65+rayIn.y*8.);
      vec3 icy = mix(vec3(.09,.28,1.),vec3(.74,.18,.52),.5+.5*cos(way*1.8+side));
      c = c*(.69 + .23*nv) + icy*glass*(.11+.24*gleaming)*sheen;
      c += spectral*(.21+.26*rim) + vec3(.64,.9,1.)*reflection*.78;
      c += prism*(.14+.68*gleaming)*exp(-sq((abs(side)-.78)*32.));
      // 玻璃內側是流動的星河，外側靠兩道薄金邊描出轉折。顏色跟著曲面走。
      float phase = u*1.256637 + time*.26;
      float vein = side + .27*sin(phase+side*1.5)+.22*(fold-.5);
      float current = exp(-sq(vein*3.4))*(.4+.75*silk);
      float ripple = .5+.5*sin(vein*33.+phase*2.+silk*7.);
      vec3 lapis = mix(vec3(.007,.019,.17),vec3(.10,.018,.29),.5+.5*sin(phase*.5+side));
      vec3 pearl = mix(vec3(.025,.52,.98),vec3(1.08,.19,.47),.5+.5*cos(phase*.5+side*1.4));
      vec3 river = lapis + pearl*(.13+current*(.42+.49*ripple)) + vec3(.3,.62,.94)*pow(sheen,3.)*.35;
      float gilt = abs(abs(side)-.927);
      float stroke = 1.-smoothstep(.01,.026+min(.06,fwidth(side)),gilt);
      vec3 trim = mix(vec3(.65,.31,.095),vec3(2.85,1.67,.6),.5+.5*sin(phase*1.5+side+time*.5));
      c = mix(c, river, .67-.17*glass) + prism*(bevel*.35+seam*.25) + spectral*.29;
      c += trim*stroke*.82 + vec3(.25,.69,1.45)*pow(rim,3.)*.52;
      c += vec3(.9,1.,1.28)*(.4*reflection + star*.95*(.72+.28*sin(5.*phase)));
      float run = exp(-sq((mod(u,10.)-head)*1.5)) + (1.-smoothstep(0.,3.6,head-mod(u,10.)))*step(mod(u,10.),head)*.22; c += (c*1.9 + ${ink(0xa8d8ff)}*.35)*run*gleam;
      float web = exp(-max(vShape.y,0.)*85.), broken = step(${T.burst.toFixed(2)},t)*(1.-smoothstep(8.5,${RING_MENDED},t)), solid = .97;
      if (t < ${T.burst.toFixed(2)} && t > ${T.crack.toFixed(2)} && u > 2.2 && u < 7.2) {
        float grown = (t-${T.crack.toFixed(2)})/${(T.burst - T.crack).toFixed(2)}, here = smoothstep(0.,.5,grown*3.-abs(u-4.75)), edge = split(vec2(u*3.6,side*1.7+vLook.z*1.5)+(silk-.5)*.5);
        float crack = max(exp(-edge*26.), web*.8)*here; c = mix(c, ${ink(0x0a1030)}, crack*.35) + ${ink(0x9feaff)}*crack*(.35+1.3*grown*grown)*(.75+.25*sin(t*31.+u*7.));
      }
      c += ${ink(0x7fe0ff)}*web*web*broken*(.26+1.5*hot);
      if (vShape.x > .5) {
        float skin = vShape.x > 1.5 ? step(side,0.) : smoothstep(.42,.58,silk); vec3 face = vShape.x > 1.5 ? mix(deep*1.1 + ${ink(0x2432b0)}*.35*shade, mix(tone(u,.4),${ink(0x44a8a8)},.7)*.75, skin) : mix(${ink(0x141a7c)}, ${ink(0x2c62b4)}, skin*.5+.35*smoothstep(.0,.05,vShape.y));
        c = face*(vShape.x > 1.5 ? .6+.6*nv : .7) + sky*(vShape.x > 1.5 ? .22 : .06) + ${ink(0x6fe4f4)}*web*(vShape.x > 1.5 ? .3 : .11) + ${ink(0x9fe8ff)}*hot*.06;
      }
      if (vShape.x > .5) {
        c += spectral*.32 + icy*(rim*.21+.08) + vec3(.25,.66,1.24)*web*(.42+hot*.76) + vec3(.34,.63,1.)*reflection*2.;
      }
      float near = dot(vP.xy,vP.xy); c += vec3(.75,1.,.8)*(.0055/(near+.012))*(.4+.6*nv); solid *= mix(1., .55, exp(-near*26.));
      solid *= 1.-.26*(1.-smoothstep(-1.,-.72,side))*(1.-step(.5,vShape.x));
      c = mix(c, c*1.7 + tone(u,.5)*.5, small);
      gl_FragColor = vec4(min(c,vec3(20.)), fade*mix(solid,1.,small)); }`,
});

const PLAIN = 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FACING = 'varying vec2 p; void main(){ p = position.xy; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); c.xy += position.xy*length(modelMatrix[0].xyz); gl_Position = projectionMatrix*c; }';
const COVER = `varying vec2 p, red, pale, warm; void main(){ mat4 m = projectionMatrix*modelViewMatrix; vec4 c = m*vec4(0.,0.,0.,1.), a = m*vec4(1.17,.86,0.,1.), b = m*vec4(1.5,.4,0.,1.), d = m*vec4(1.16,.1,0.,1.); vec2 o = c.xy/c.w, k = c.w/(vec2(projectionMatrix[0][0],projectionMatrix[1][1])*length(modelMatrix[0].xyz));
  p = (position.xy-o)*k; red = (a.xy/a.w-o)*k; pale = (b.xy/b.w-o)*k; warm = (d.xy/d.w-o)*k; gl_Position = vec4(position.xy,0.,1.); }`;
const quad = (size, uniforms, body, vertexShader = PLAIN, extra = {}) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms, vertexShader, fragmentShader: `varying vec2 p; ${body}`, ...extra }));
  m.frustumCulled = false; return m;
};

const SPACE = `varying vec2 red, pale, warm; uniform float time, fade, whole; ${NOISE}
  float disc(vec2 c, vec2 size, float soft){ return 1.-smoothstep(1.-soft,1.,length((p-c)/size)); }
  void main(){
    float r = length(p), mist = noise(p*.9+vec2(time*.012,3.)), high = noise(p*2.3-vec2(time*.02,0.));
    vec3 c = mix(${ink(0x060a1c)}, ${ink(0x0d1732)}, (1.-smoothstep(.5,2.6,r))*(.55+.6*mist)) + ${ink(0x13224a)}*exp(-r*r*.9)*.35*high;
    c += ${ink(0x0f3038)}*exp(-dot(p-vec2(1.62,-.3),(p-vec2(1.62,-.3))*vec2(2.2,9.)))*.6;
    c += (${ink(0x7a2438)}*exp(-dot(p-red,p-red)*26.)*.8 + ${ink(0x3f6a88)}*exp(-dot(p-pale,p-pale)*20.)*.5)*whole + ${ink(0x5a3a2a)}*exp(-dot(p-warm,(p-warm)*vec2(26.,60.)))*.6;
    // 讓一條極淡的星塵帶通過環的缺口，碎片散開之後仍看得出它原本的路徑。
    vec2 drift = vec2(p.x*.85+p.y*.53,p.y*.85-p.x*.53);
    float cloud = noise(drift*vec2(2.6,7.)+mist+time*.01), veil = exp(-sq((drift.y+.1+high*.23)*2.8));
    c += mix(vec3(.01,.025,.078),vec3(.065,.022,.09),mist)*veil*cloud*(.22+high);
    vec2 sky = (p+time*.0008)*18., cell = floor(sky);
    float seed = hash2(cell), spark = pow(seed,8.);
    vec2 at = fract(sky)-.18-.64*vec2(fract(seed*754.),fract(seed*879.));
    float star = exp(-dot(at,at)*144.)*spark*(.38+.23*sin(seed*762.+time*.66));
    c += mix(vec3(.34,.6,1.),vec3(1.,.74,.49),fract(seed*124.))*star*(.36+veil);
    c += ${ink(0xb8c0a4)}*(disc(vec2(-1.372,.65),vec2(.026,.036),.35) + disc(vec2(1.555,-1.475),vec2(.024,.034),.4) + disc(vec2(1.2,1.11),vec2(.016,.01),.5) + disc(vec2(1.445,-.775),vec2(.014,.008),.5));
    c += ${ink(0x7fd8d0)}*disc(vec2(-1.02,-.85),vec2(.021,.012),.5);
    for (int i = 0; i < 5; i++) { float k = float(i), up = fract(.13+k*.217+time*.006)*3.4-1.7; c += ${ink(0x3c3634)}*disc(vec2(.24-.05*k*sin(k*2.1),up),vec2(.036+.01*sin(k*3.)),.3)*.7*(1.-smoothstep(1.3,1.7,abs(up))); }
    gl_FragColor = vec4(c, fade*.94); }`;

const DIAL = `uniform float t, time, fade, on, blaze, sweep, stamped;
  uniform sampler2D crests; ${NOISE}
  const float Q = 1.5707963;
  float band(float d, float w){ float e = fwidth(d)+1e-5; return 1.-smoothstep(w-e*.5,w+e*.5,abs(d)); }
  float cut(float d){ float e = fwidth(d)+1e-5; return 1.-smoothstep(-e*.5,e*.5,d); }
  void main(){
    float r = length(p); if (r > 1.72) discard; float a = r < 1e-4 ? 0. : atan(p.x,p.y), round = abs(a)/3.1415927; vec3 c = vec3(0.);
    float cloud = .7+.6*noise(p*2.1+vec2(time*.05,-time*.03)), lit = smoothstep(0.,.22,sweep*1.22-round)*blaze, front = exp(-sq((round-sweep*1.22)*13.))*step(.001,sweep)*step(sweep,.999);
    c += ${ink(0x15284a)}*(1.-smoothstep(.72,.8,r))*.34;
    c += (${ink(0x2036b8)}*.56*smoothstep(.77,.86,r)*(1.-smoothstep(.88,1.09,r))*cloud + ${ink(0x101b56)}*smoothstep(.86,1.,r)*(1.-smoothstep(1.04,1.2,r))*.6)*(1.+.35*lit);
    c += mix(${ink(0x2c6e28)}, ${ink(0x46481c)}, .5+.5*sin(a*2.+.8+time*.05))*exp(-sq((r-.782)*30.))*.46;
    // 金盤與寶石之間的薄琺瑯有深淺，用徑向刻紋標示琺瑯邊界。
    float enamel = smoothstep(.72,.84,r)*(1.-smoothstep(.99,1.17,r));
    float tread = .5+.5*cos(a*72.-time*.11);
    c *= 1.-.38*enamel;
    c += vec3(.015,.075,.17)*enamel*cloud*(.5+tread*.46)*on;
    c += vec3(.15,.33,.66)*on*(band(r-.799,.003)*.56+band(r-.827,.008)*.24);
    float wing = abs(fract(a/Q*3.+.5)-.5)*Q/3.;
    float facet = abs(wing-.087)-.087;
    c += vec3(.42,.54,.84)*on*band(r-.855-facet*.42,.003)*step(wing,.172)*.58;
    float turn = a+time*.05, drawn = step(abs(mod(turn,6.2831853)-3.1415927), 3.15*on);
    c += ${ink(0x9aaee8)}*band(r-.89,.0042)*drawn*(.35+1.5*smoothstep(.45,.75,noise(vec2(a*44.,time*.5)))*smoothstep(.25,.6,noise(vec2(a*5.+time*.2,7.)))+lit*.4);
    float dq = (fract(turn/Q+.5)-.5)*Q; c += ${ink(0x848fbe)}*cut(length(vec2(dq*.89,r-.89))-.0275)*smoothstep(.2,.5,on)*(.75+.6*lit);
    float mark = abs(r-1.07); if (mark < .04) { float k = a/6.2831853*72., id = floor(k+.5), d = (fract(k+.5)-.5)/72.*6.2831853*r, g = hash2(vec2(id,4.)); c += ${ink(0xe4dcc8)}*band(d,.0058)*band(r-1.07,.021)*(.2+.62*g*(.6+.4*sin(time*1.6+g*40.))+lit*.35)*step(abs(id)/36., on*1.05); }
    float aq = abs((fract(a/Q+.5)-.5)*Q), metal = band(r-1.202,.031)*cut((aq-.625*smoothstep(.1,.9,on))*r);
    float tall = mix(.09,.165,step(abs(p.x),abs(p.y)))*smoothstep(.5,1.,on)+.001; metal = max(metal, cut(aq*r-.034*(1.-(r-1.225)/tall))*step(1.222,r)*step(r,1.225+tall)*step(.5,on));
    vec2 e = vec2(abs(p.x)+abs(p.y), abs(abs(p.x)-abs(p.y)))*.70710678; float node = abs(e.x-1.113)+e.y; metal = max(metal*step(.115,node), cut(node-.108)*(1.-cut(node-.06))*smoothstep(.25,.5,on));
    float far = mix(1.19,1.585,smoothstep(.4,1.,on)); metal = max(metal, max(cut(e.y-mix(.045,.0165,smoothstep(1.18,1.27,e.x)))*step(1.18,e.x)*step(e.x,far), cut(length(vec2(e.x-1.655,e.y))-.0245)*smoothstep(.85,1.,on)));
    // 十二等分內圈與菱形座，沿原來的點亮順序顯現。
    float spoke = abs(fract(a/Q*3.+.5)-.5)*Q/3.;
    float jewel = abs(r-.966)+spoke*.73;
    float thin = band(r-1.135,.0055)*on*step(.108,node);
    thin += drawn*(band(r-.968,.0035)*step(.047,jewel)+band(jewel-.043,.005));
    thin += on*band(r-1.215,.004)*step(aq,.615)*step(.115,node);
    c += vec3(.39,.85,1.24)*drawn*(cut(jewel-.021)+.35*exp(-jewel*27.));
    c += vec3(.57,.85,1.6)*on*(cut(node-.036)+.36*exp(-node*16.));
    if (metal+thin > .001) {
      float size = clamp(fwidth(p.x)*150.-.8,0.,1.), grain = mix(noise(p*61.)*.5+noise(p*113.+9.)*.5,.62,size), patchy = smoothstep(.42,.6,noise(p*2.7+vec2(time*.09,-time*.06))), wink = .7+.3*sin(time*3.+grain*60.);
      vec3 gold = ${ink(0xb1874e)}*(.78+.4*noise(p*31.)) + mix(vec3(.68,.43,.12), vec3(1.9,1.35,.5), smoothstep(.55,.76,grain))*mix(smoothstep(mix(.62,.4,patchy),mix(.8,.62,patchy),grain),.05+.3*patchy,size)*wink*(.1+1.05*patchy);
      gold = mix(gold, mix(${ink(0xd2b48c)}, ${ink(0xf2de9c)}, clamp(patchy*.8+.3*grain,0.,1.))*(.72+1.1*smoothstep(.5,.74,grain)), clamp(lit,0.,1.))*(1.+max(0.,lit-1.)) + vec3(3.,2.4,1.3)*front;
      c += gold*(metal + thin*.96);
    }
    // 十二個凹入的琺瑯座與金屬環共用極座標。紋章保持朝向外緣。
    float sector = a*3./Q;
    float delta = (fract(sector+.5)-.5)*Q/3.;
    vec2 local = vec2(r*sin(delta), r*cos(delta)-1.08);
    float radius = length(local);
    float emboss = stamped*smoothstep(.42,.87,on);
    float cell = mod(floor(sector+.5),12.);
    vec2 tile = vec2(mod(cell,4.),floor(cell/4.));
    vec2 uv = (tile + .5 + clamp(local*vec2(6.1,-6.1),vec2(-.49),vec2(.49)))/vec2(4.,3.);
    float symbol = texture2D(crests,uv).a;
    vec3 gold = mix(vec3(.58,.26,.07),vec3(1.86,1.34,.52),.5+.5*cos(a*3.+time*.39));
    float socket = cut(radius-.085);
    vec3 bed = mix(vec3(.007,.014,.048),vec3(.025,.075,.16),.5+.5*sin(a*4.));
    c = mix(c,bed+gold*symbol*(1.55+.8*lit+2.*front),emboss*socket);
    c += gold*emboss*(band(radius-.083,.0045)+.44*band(radius-.092,.0017));
    gl_FragColor = vec4(c*fade,1.); }`;

// 透視下保留圓盤的厚度。每塊黃銅刻面都有自己的法線，鏡頭轉動時沿邊反光。
// 座標採用與 DIAL 相同的極軸，十二顆菱形寶石會隨它一起對位。
function astrolabe(uniforms) {
  const pos = [], kind = [], polar = (a, r, z) => [Math.sin(a) * r, Math.cos(a) * r, z];
  const tri = (id, a, b, c) => { pos.push(...a, ...b, ...c); kind.push(id, id, id); };
  const facet = (id, a, b, c, d) => { tri(id, a, b, c); tri(id, a, c, d); };
  const crest = (id, a, r, w, h, z, high) => {
    const peak = polar(a, r, z + high), body = [polar(a, r - h, z), polar(a + w / r, r, z), polar(a, r + h, z), polar(a - w / r, r, z)];
    for (let i = 0; i < 4; i++) tri(id, body[i], body[(i + 1) % 4], peak);
  };
  const track = (a, b, profile, count) => {
    for (let i = 0; i < count; i++) {
      const t = a + (b - a) * i / count, u = a + (b - a) * (i + 1) / count;
      for (let j = 1; j < profile.length; j++) {
        const [r, z] = profile[j - 1], [s, h, id] = profile[j];
        facet(id, polar(t, r, z), polar(u, r, z), polar(u, s, h), polar(t, s, h));
      }
    }
  };
  for (let i = 0; i < 12; i++) {
    const a = i * TURN / 12, b = a + TURN / 24;
    crest(1, a, .966, .048, .070, .024, .042);
    crest(2, a, .966, .032, .051, .049, .039);
    track(a + .05, a + TURN / 12 - .05, [[.95, .02], [.96, .034, 1], [.968, .03, 0]], 18);
    crest(1, b, .962, .014, .031, .034, .016);
    if (i % 3 === 1) {
      crest(1, b, 1.113, .121, .132, .016, .06);
      crest(2, b, 1.113, .062, .078, .065, .066);
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = i * TURN / 4;
    track(a - .62, a + .62, [[1.17, 0], [1.176, .033, 0], [1.19, .049, 1], [1.212, .049, 0], [1.229, .038, 1], [1.237, 0, 0]], 42);
    for (const sign of [-1, 1]) {
      const edge = a + .617 * sign;
      crest(1, edge, 1.20, .025, .056, .04, .031);
      for (let j = 1; j <= 8; j++) {
        const t = a + sign * j * .069;
        crest(1, t, 1.201, j % 3 ? .009 : .021, .012, .05, .014);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('metal', new THREE.Float32BufferAttribute(kind, 1));
  g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: `attribute float metal; varying vec3 n, v, point; varying float id;
      void main(){
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        point = position; n = normalMatrix * normal; v = -eye.xyz; id = metal;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `varying vec3 n, v, point; varying float id; uniform float on, fade, time, blaze, sweep;
      void main(){
        vec3 N = normalize(n), V = normalize(v);
        if (dot(N,V) < 0.) N = -N;
        float a = atan(point.x,point.y), k = abs(a)/3.1415927;
        float arrive = smoothstep(k*.24+.54,k*.24+.76,on);
        float chase = exp(-abs(k-sweep*1.22)*15.) * (1.-step(.999,sweep));
        vec3 L = normalize(vec3(-.52+.35*sin(time*.41),.76,.43));
        float sun = max(0.,dot(N,L)), rim = 1.-clamp(dot(N,V),0.,1.);
        float gloss = pow(max(0.,dot(reflect(-V,N),L)),18.);
        float gleam = pow(.5+.5*cos(3.*a-time*.72),14.);
        float reflection = pow(.5+.5*cos(a*8.+time*.51+4.*N.x),5.);
        vec3 alloy = mix(vec3(.072,.021,.007),vec3(.92,.46,.12),.11+.67*sun+reflection*.39);
        vec3 c = alloy*(id > .5 ? 1.2 : .46) + vec3(1.,.85,.51)*(gloss*2.2+rim*rim*.8+gleam*.67+reflection*.18);
        if (id > 1.5) c = mix(vec3(.007,.024,.13),vec3(.21,.69,1.25),sun)+vec3(.38,.9,1.2)*(gloss+gleam*.76);
        c += vec3(1.,.76,.42)*(blaze*(id > 1.5 ? .035 : .21)+chase*1.9);
        gl_FragColor = vec4(c,fade*arrive);
      }`,
  });
  return new THREE.Mesh(g, m);
}

const FLECKS = [[-0.28, 0.5, 0.075, 0.1, 0], [0.19, 0.52, 0.055, 0.2, 0], [-0.72, 0.35, 0.05, 0.5, 0.2], [1.95, 0.4, 0.06, 0.6, 0.1], [1.75, 0.41, 0.05, 0.9, 0], [1.4, 0.68, 0.13, 0.2, 0.9], [-1.98, 0.44, 0.12, 0.05, 0.8], [-2.36, 0.76, 0.1, 0.1, 0.5], [2.55, 0.5, 0.075, 0.15, 0.9], [-1.3, 0.62, 0.1, 0.7, 0.1], [0.62, 0.36, 0.045, 0.4, 0.2], [-0.95, 0.62, 0.045, 0.8, 0]];
const STAR = `uniform float t, time, fade, power, wisp, fly; uniform vec4 flecks[${FLECKS.length}]; uniform float warm[${FLECKS.length}]; ${NOISE}
  vec3 ray(float x, float y, float len, float w){ float k = 1.-y/len; if (k <= 0.) return vec3(0.); float s = abs(x)/(w*k+.0012), out1 = exp(-s*s*1.1)*smoothstep(0.,.45,k), in1 = exp(-s*s*2.7)*smoothstep(.1,.62,k); return ${ink(0xb0dc78)}*out1*.42 + ${ink(0xf4ffd2)}*in1*1.9; }
  float sheet(float x, float y, float from, float to, float mid, float thick, float seed){ float k = clamp((x-from)/(to-from),0.,1.); if (k <= 0. || k >= 1.) return 0.; float bow = 2.6*sqrt(k)*(1.-k)*(1.-.35*k), c = mid+(noise(vec2(x*1.3-time*.16+seed,seed))-.5)*.13*bow, h = thick*bow*(.55+.7*noise(vec2(x*1.9+time*.11,seed+5.)))+.002, d = (y-c)/h; return (1.-smoothstep(.7,1.,abs(d)))*(.35+.65*smoothstep(-1.,1.,d)*smoothstep(.2,.9,noise(vec2(x*3.-time*.2,d*1.5+seed)+3.)) + .22*smoothstep(.6,.95,d))*sqrt(bow); }
  void main(){
    vec2 v = abs(p); float r = length(p), beat = .96+.04*sin(time*2.1), big = .9+.1*power; if (r > 1.95) discard;
    float d = sqrt(max(v.x/big,1e-6))+sqrt(max(v.y*.6/big,1e-6));
    vec3 c = vec3(1.,1.,.97)*(1.-smoothstep(.41,.52,d))*4.2 + vec3(.95,1.,.92)*(exp(-r*r*(88./big))*1.5 + exp(-r*r*19.)*.07) + ${ink(0x7fc886)}*(1.-smoothstep(.5,.66,d))*.16;
    c += ${ink(0x4a8a92)}*exp(-r*5.8)*.42 + ${ink(0x2a5070)}*exp(-r*r*5.)*.05;
    float pulse = min(1.,max(0.,power-1.)*.86), angle = r < .001 ? 0. : atan(p.y,p.x);
    float rays = pow(.5+.5*cos(angle*8.+.55),9.)*.55 + pow(.5+.5*cos(angle*14.-.33),24.)*.4;
    c += vec3(.38,.71,.93)*rays*exp(-r*6.8)*(.3+power*.55);
    c += vec3(.37,.65,1.)*exp(-sq((r-.37-.24*pulse)*38.))*pulse*.37;
    float grow = .82+.18*power; c += ray(p.x,p.y,.68*grow,.031)*step(0.,p.y) + ray(p.x,-p.y,.63*grow,.029)*step(p.y,0.)*.9 + ray(p.y,v.x,.49*grow,.027)*.95;
    if (r < 1.) for (int i = 0; i < ${FLECKS.length}; i++) { vec4 f = flecks[i]; float k = float(i), ang = f.x+.05*sin(time*.23+k*2.), at = f.y*(.25+.75*fly)+.012*sin(time*.4+k); vec2 dir = vec2(sin(ang),cos(ang)), q = p-dir*at; float l = dot(q,dir)/(f.z*1.25*(.6+.4*fly)), s = dot(q,vec2(dir.y,-dir.x)); if (abs(l) > 1.) continue; float w = .0115*(1.-l*l)+.0008, m = exp(-sq(s/w)*1.4)*(1.-smoothstep(.55,1.,abs(l))), h = clamp(.5+s/w*.45+l*.25,0.,1.);
      vec3 cool = mix(${ink(0x62cc62)}, ${ink(0x46b4d0)}, f.w), hue = mix(cool, mix(${ink(0xd88a3c)}, ${ink(0x7fe08a)}, h), warm[i]); c += hue*m*(.75+.4*sin(time*.9+k*1.9))*fly*(.8+.5*power); }
    if (v.y < .3) { float reach = 1.93*wisp, s = p.x > 0. ? 0. : 7.; vec3 blue = ${ink(0x2f62c8)}*(sheet(v.x,p.y,.12,reach,.05,.11,s+1.)*.8 + sheet(v.x,p.y,.3,reach*.85,-.025,.085,s+3.)*.75 + sheet(v.x,p.y,.05,reach*.6,.01,.06,s+6.)*.5); c += blue + ${ink(0x4c8cf0)}*exp(-sq(p.y*150.))*(1.-smoothstep(.1,reach,v.x))*.3; }
    gl_FragColor = vec4(min(c*fade*beat*(.55+.45*power),vec3(24.)),1.); }`;

function dust(count, at) {
  // 較小的碎屑沿原本的曲線懸浮，保留斷環的弧度；其餘粒子照原本的方向飛散。
  const rnd = seeded(71), v = new Float32Array(count * 4), tones = [[0.35, 1.05, 1.4], [0.9, 1.3, 1.5], [1.2, 0.6, 1], [1.3, 1.05, 0.65], [0.3, 0.4, 1.5]];
  const points = createPoints(count, (i) => {
    const u = 2.6 + rnd() * 4.3, f = at(u), a = rnd() * TURN, out = [f[0] - 0.95, f[1] - 0.24], l = Math.hypot(...out), push = 0.1 + 0.75 * rnd() ** 2;
    v.set([(out[0] / l) * push + gauss(rnd) * 0.17, (out[1] / l) * push + gauss(rnd) * 0.17, gauss(rnd) * 0.4, rnd()], i * 4);
    const b = 0.5 + 1.5 * rnd() ** 3;
    if (i % 4 === 0) {
      v[i * 4] *= .1; v[i * 4 + 1] *= .1; v[i * 4 + 2] *= .25;
      v[i * 4 + 3] *= .12;
    }
    return { pos: [0, 1, 2].map((k) => f[k] + f[3 + k] * Math.cos(a) * f[9] + f[6 + k] * Math.sin(a) * f[10]), size: 0.008 + 0.02 * rnd() ** 4, tint: tones[Math.floor(rnd() * 5)].map((c) => c * b) };
  }, { max: 14, grow: 1, uniforms: { t: { value: 0 } }, extraHead: 'attribute vec4 v; uniform float t;', extraVert: `float k = max(0., t-${T.burst.toFixed(2)}-v.w*.1); pos += v.xyz*(1.-exp(-k*1.3)) + vec3(sin(uTime*.4+v.w*40.),cos(uTime*.33+v.w*70.),0.)*.02*min(k,1.); s *= (1.-smoothstep(7.9,${RING_MENDED},t))*step(1e-4,k)*(v.w < .14 ? .75+.25*sin(uTime*2.+v.w*190.) : 1.-smoothstep(1.2,2.6+v.w*2.,k)); col *= 1.+3.*exp(-k*2.4);` });
  points.geometry.setAttribute('v', new THREE.BufferAttribute(v, 4));
  return points;
}

function motes(count) {
  const rnd = seeded(9), seat = new Float32Array(count * 3), tones = [[0.35, 0.75, 1.5], [1.1, 1.2, 1.5], [0.6, 0.65, 1.4], [0.35, 1.2, 1.1]];
  const points = createPoints(count, (i) => {
    const near = rnd() < 0.8; seat.set([rnd() * TURN, near ? 0.55 + rnd() * 0.55 : 1.2 + rnd() * 0.6, rnd()], i * 3);
    return { pos: [0, 0, 0], size: 0.018 + 0.022 * rnd() ** 2, tint: tones[Math.floor(rnd() * 4)].map((c) => c * (0.6 + rnd() * 0.9)) };
  }, { max: 16, grow: 1, extraHead: 'attribute vec3 seat;', extraVert: 'float a0 = seat.x+uTime*(.018+.03*seat.z); pos = vec3(sin(a0)*seat.y, cos(a0)*seat.y+.03*sin(uTime*.5+seat.z*50.), .04+.1*seat.z); col *= .6+.4*sin(uTime*(.7+seat.z)+seat.x*9.);' });
  points.geometry.setAttribute('seat', new THREE.BufferAttribute(seat, 3));
  return points;
}

function sparks(count) {
  const rnd = seeded(5), seat = new Float32Array(count * 4), tones = [[1.5, 1.32, 0.95], [1.4, 1.15, 0.7], [1.5, 1.5, 1.4]];
  const points = createPoints(count, (i) => {
    const a = rnd() * TURN, q = Math.abs(((a / (TURN / 4) + 0.5) % 1) - 0.5) * (TURN / 4), rod = q > 0.64; seat.set([a, rod ? 1.1 + rnd() * 0.5 : 1.2 + (rnd() - 0.5) * 0.06, 0.05 + 0.42 * rnd() ** 2, rnd()], i * 4);
    return { pos: [0, 0, 0], size: 0.009 + 0.02 * rnd() ** 4, tint: tones[Math.floor(rnd() * 3)].map((c) => c * (0.6 + rnd())) };
  }, { max: 14, grow: 1, uniforms: { t: { value: 0 } }, extraHead: 'attribute vec4 seat; uniform float t;', extraVert: `float way = min(seat.x, 6.2831853-seat.x)/3.1415927, k = max(0., t-${T.lock.toFixed(2)}-way*.55-seat.w*.25), life = 1.-smoothstep(.5+seat.w*.6,1.1+seat.w*1.3,k), far = seat.y+seat.z*(1.-exp(-k*2.6)), a0 = seat.x+(seat.w-.5)*.12*k; pos = vec3(sin(a0)*far, cos(a0)*far-.05*k*k, .02+seat.w*.12); s *= (1.-smoothstep(7.9,${RING_MENDED},t))*step(1e-4,k)*life; col *= (1.2+2.4*exp(-k*5.))*(.7+.3*sin(uTime*14.+seat.w*90.));` });
  points.geometry.setAttribute('seat', new THREE.BufferAttribute(seat, 4));
  return points;
}

function stream(count) {
  const rnd = seeded(12), seat = new Float32Array(count * 4), at = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) seat.set([rnd(), gauss(rnd), rnd(), rnd()], i * 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('seat', new THREE.BufferAttribute(seat, 4));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1 }, uTime: { value: 0 }, uFade: { value: 1 }, rush: { value: 0 } },
    vertexShader: `attribute vec4 seat; uniform float uPx, uTime, uFade, rush; varying float vLight, vTilt, vThin; ${NOISE}
      void main(){ float s = fract(seat.x+uTime*.011+rush*.05), x = s*2.-1.; vec2 along = normalize(vec2(1.,.72+.36*cos(x*2.4))); float wide = .1+.2*noise(vec2(s*5.,1.)), clump = noise(vec2(s*7.-uTime*.09,4.));
        vec3 pos = vec3(x*2.5-.2, x*2.12+.3*sin(x*3.1+.6)+.05, .05+seat.z*.12); pos.xy += vec2(-along.y,along.x)*(seat.y*wide+.02*sin(uTime*.6+seat.w*40.));
        vec4 mv = modelViewMatrix*vec4(pos,1.); float size = (.017+.022*seat.z*seat.z*seat.z)*uPx*length(modelMatrix[0].xyz)/max(.05,-mv.z); gl_PointSize = clamp(size,2.,18.); vThin = clamp(size/3.4,.35,1.);
        vTilt = atan(along.y,along.x)+(seat.w-.5)*.7; vLight = uFade*vThin*smoothstep(.36,.68,clump)*smoothstep(0.,.08,s)*(1.-smoothstep(.92,1.,s))*(1.-smoothstep(1.5,2.05,pos.x))*(.35+.65*sin(uTime*(1.4+seat.w*2.)+seat.w*70.))*(.35+seat.w*seat.w); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vLight, vTilt, vThin; void main(){ vec2 q = gl_PointCoord-.5; q.y = -q.y; float c = cos(vTilt), s = sin(vTilt); q = vec2(q.x*c+q.y*s, q.y*c-q.x*s); float a = exp(-q.x*q.x*26.-q.y*q.y*mix(60.,420.,clamp(vThin,0.,1.)))-.004; if (a <= 0. || vLight <= 0.) discard; gl_FragColor = vec4(vec3(1.6,1.46,1.14)*a*vLight*1.6,1.); }`,
  }));
  points.frustumCulled = false;
  points.geometry.setAttribute('seat', new THREE.BufferAttribute(seat, 4));
  return points;
}

// 同一組站內泰坦印記也用於地圖與書頁。只在靠近時載入，一次畫到一張紋理。
function crestTexture(paths) {
  const canvas = document.createElement('canvas');
  const tile = 128;
  canvas.width = 4 * tile; canvas.height = 3 * tile;
  const ctx = canvas.getContext('2d');
  if (!ctx || !window.Path2D) return null;
  ctx.fillStyle = '#fff';
  TITANS.forEach((titan, i) => {
    ctx.setTransform(.52, 0, 0, .52, (i % 4 + .5) * tile - 52, (Math.floor(i / 4) + .5) * tile - 52);
    ctx.fill(new Path2D(paths[titan]));
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  return texture;
}

const spring = (x) => (x <= 0 ? 0 : 1 - Math.exp(-6 * x) * Math.cos(10 * x));

export function createAmphoreus({ ring }) {
  const group = new THREE.Group(), shared = { t: { value: 0 }, idle: { value: 0 }, time: { value: 0 }, fade: { value: 1 } }, near = { value: 0 }, value = (v) => ({ value: v }), line = centreline();
  const band = new THREE.Mesh(ribbon(ring, line), ribbonMaterial(shared));
  const space = quad(1, { time: shared.time, fade: near, whole: value(1) }, SPACE, COVER, { blending: THREE.NormalBlending, depthTest: false });
  const dial = quad(1.74, { t: shared.t, time: shared.time, fade: near, on: value(0), blaze: value(0), sweep: value(0), crests: value(null), stamped: value(0) }, DIAL);
  const crown = astrolabe(dial.material.uniforms);
  const star = quad(1.95, { t: shared.t, time: shared.time, fade: near, power: value(1), wisp: value(1), fly: value(1), flecks: value(FLECKS.map((f) => new THREE.Vector4(...f.slice(0, 4)))), warm: value(FLECKS.map((f) => f[4])) }, STAR, FACING, { depthTest: false });
  const bits = dust(Math.round(115 + 620 * ring), line), gold = stream(Math.round(300 + 4200 * ring)), float = motes(Math.round(12 + 12 * ring)), spray = sparks(Math.round(60 + 640 * ring));
  dial.position.z = -0.16; band.frustumCulled = false;
  [space, dial, crown, float, gold, band, star, spray, bits].forEach((o, i) => { o.renderOrder = i - 1; group.add(o); });
  const facing = new THREE.Quaternion(), far = [space, dial, crown, star, gold, float], points = [bits, gold, float, spray];
  let clock = 0, idle = 0, lit = 0, asked = false, disposed = false;
  const marks = dial.material.uniforms;
  function stamp() {
    asked = true;
    import('../emblems.js').then(({ EMBLEMS }) => {
      if (disposed) return;
      marks.crests.value = crestTexture(EMBLEMS);
      marks.stamped.value = marks.crests.value ? 1 : 0;
    }).catch(() => {}); // 載不到印記時仍有原來的刻度。
  }
  return {
    group, planets: [], reach: 1.7,
    get clock() { return clock; },
    sync() {},
    dispose() { disposed = true; marks.crests.value?.dispose(); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
    place(fade, small, camera) {
      shared.fade.value = fade; band.visible = fade > 0.01;
      band.material.uniforms.small.value = small;
      group.quaternion.identity().slerp(facing.copy(camera.quaternion), small);
    },
    // at：飛過來和飛回去的路上由 js/scene/flight.js 指定動畫播到哪一秒；平常不給
    update({ time, dt, px, depth, rest, tall, touch, at, silhouette = false }) {
      if (!asked && depth > .35 && !silhouette) stamp();
      if (rest) { clock = RING_END; idle = 0; } else if (depth < 0.35) { clock = 0; idle = 0; } else if (depth > 0.94) { if (clock < RING_END) clock = Math.min(RING_END, clock + dt); idle += dt; }
      if (at !== undefined) { clock = at; if (!at) idle = 0; }
      const t = clock, after = Math.max(0, t - T.burst), hit = t > T.burst && !rest, on = near.value > 0.002, locked = spring(t - T.lock), calm = smooth(0.4, 2.6, after);
      shared.t.value = t; shared.idle.value = idle; shared.time.value = time; near.value = smooth(0.3, 0.8, depth);
      lit += ((touch ? 1 : 0) - lit) * (1 - Math.exp(-dt * (touch ? 9 : 1.4)));
      const wide = smooth(0.4, 1, depth), leave = 1 - 0.6 * smooth(1.05, 1.5, depth), breath = 0.5 + 0.5 * Math.sin(idle * 0.7 - 2.4);
      const d = dial.material.uniforms, s = star.material.uniforms, b = band.material.uniforms;
      d.on.value = rest ? 1 : wide * (0.38 + 0.62 * smooth(0, T.lock + 0.2, t)); d.sweep.value = rest ? 1 : smooth(T.lock - 0.1, T.lock + 0.8, t);
      d.blaze.value = rest ? 0.1 + 1.05 * lit : 1.15 * (1 - calm) + 0.9 * (hit ? Math.exp(-after * 3.5) : 0) + calm * Math.max(0.42 * breath * breath, 1.15 * lit);
      dial.rotation.z = rest ? 0 : (1 - smooth(-0.2, T.lock, t)) * -0.5 + 0.1 * (1 - locked); dial.scale.setScalar(0.95 + 0.05 * Math.max(rest ? 0 : locked * (1 - calm), lit));
      crown.position.copy(dial.position); crown.scale.copy(dial.scale); crown.rotation.z = dial.rotation.z;
      const flare = t < T.lock || rest ? 0 : Math.exp(-(t - T.lock) * 2.2) * smooth(T.lock, T.lock + 0.12, t);
      s.power.value = (rest ? 1 : 0.35 + 0.65 * smooth(0, T.lock, t) + 0.9 * flare + 0.35 * smooth(T.crack, T.burst, t) * (hit ? 0 : 1) + (hit ? 1.7 * Math.exp(-after * 3) : 0) + 0.22 * lit * calm) * leave;
      s.fly.value = rest ? 1 : spring((t - T.lock) * 0.55); s.wisp.value = (tall ? 0.86 : 1) * (rest ? 1 : 0.2 + 0.8 * smooth(T.lock - 0.2, T.lock + 1.5, t));
      const lap = t > T.lock && t < T.crack ? (t - T.lock) / (T.crack - T.lock) : -1, stroll = hit && t >= RING_END ? ((idle % 9) / 4) : -1;
      b.head.value = lap >= 0 ? -1.5 + 13 * lap : stroll >= 0 && stroll < 1 ? -1.5 + 13 * stroll : -20; b.gleam.value = lap >= 0 ? 1 : 0.4;
      space.material.uniforms.whole.value = rest ? 1 : 1 - smooth(0, 0.8, after) + smooth(8.1, RING_MENDED, t); gold.material.uniforms.rush.value = rest ? 0 : smooth(0, T.lock + 1.4, t) * 3 + (1 - Math.exp(-after * 1.4)) * 2;
      for (const o of far) o.visible = on; bits.visible = on && t > T.burst && t < RING_MENDED; spray.visible = on && !rest && t > T.lock && t < T.lock + 4;
      for (const o of points) { const u = o.material.uniforms; u.uPx.value = px; u.uTime.value = time; u.uFade.value = near.value; if (u.t) u.t.value = t; }
      const strain = hit || rest ? 0 : smooth(T.crack, T.burst, t) ** 2 * 0.12;
      return { flash: hit ? 0.32 * Math.exp(-after * 7) : 0.07 * flare, shock: hit && after < 1.4 ? [after * 0.95, 0.6 * Math.exp(-after * 2.4)] : flare > 0.02 && t < T.crack ? [(t - T.lock) * 0.62, 0.22 * flare] : [0, 0], shake: hit ? [Math.sin(t * 67) * 0.4 * Math.exp(-after * 4), Math.sin(t * 53 + 1) * 0.4 * Math.exp(-after * 4)] : [Math.sin(t * 91) * strain, Math.cos(t * 79) * strain], dim: 1 - 0.6 * wide, glow: 0.2 - 0.155 * wide };
    },
  };
}
