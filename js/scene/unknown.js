import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, SQ, gauss, seeded, smooth } from './glsl.js';
import { load, loadMap } from './maps.js';
import { createPoints } from './points.js';
import { createDoom } from './doom.js';

const T = { cut: 0.9, dark: 2.3, earth: 1.5, touch: 4, hit: 4.6, still: 5.5, gather: 7, built: 9, pod: 9, land: 9.62 };
export const END = 10.3;
const BIG = 1.32;
const f = (n) => n.toFixed(3);
const BILLBOARD = 'varying vec2 p; void main(){ p = position.xy; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); c.xy += position.xy*length(modelMatrix[0].xyz); gl_Position = projectionMatrix*c; }';
const SPIN = `vec3 spin(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.-c); }`;
const REAL = `uniform sampler2D earthMap, cloudMap, nightMap, planetMap, glowMap, heightMap; uniform float hasMap, time; uniform vec3 light;
  vec2 where(vec3 p){ return vec2(atan(p.z,-p.x)/6.28318+.5, .5-asin(clamp(p.y,-1.,1.))/3.14159); }
  vec4 look(sampler2D m, vec3 p){ vec2 uv = where(p), a = dFdx(uv), b = dFdy(uv); a.x -= floor(a.x+.5); b.x -= floor(b.x+.5); return textureGrad(m, uv, a, b); }
  vec3 paint(sampler2D m, vec3 p){ return pow(look(m,p).rgb, vec3(2.2)); }
  vec3 made(vec3 p){ return mix(vec3(.004,.014,.034), mix(vec3(.03,.06,.02), vec3(.2,.15,.09), smoothstep(.4,.6,fbm(p*5.))), smoothstep(.5,.525,fbm(p*1.9+5.2))); }
  float cloudy(vec3 p){ float a = time*.0035, c = cos(a), s = sin(a); p.xz = mat2(c,-s,s,c)*p.xz; return hasMap > .5 ? look(cloudMap,p).r : smoothstep(.5,.8,fbm(p*vec3(3.4,5.6,3.4)+fbm(p*2.6)*1.7)); }
  vec3 space(vec3 c, vec3 N, vec3 Nb, vec3 V, float sea, float cloud, float shade, vec3 lamp){
    float mu = dot(N,light), nv = max(dot(N,V),0.), day = smoothstep(-.07,.16,mu); vec3 sun = mix(vec3(1.,.42,.16), vec3(1.,.965,.91), smoothstep(-.02,.3,mu))*2.35;
    vec3 H = normalize(light+V); float nh = max(dot(N,H),0.), lit = max(dot(Nb,light),0.)*day;
    vec3 o = c*(sun*lit*(1.-.72*shade) + vec3(.05,.085,.15)*day + vec3(.012,.018,.03)) + sun*sea*day*(pow(nh,50.)*.045 + pow(nh,9.)*.012)*(1.-cloud);
    o += lamp*(1.-.8*cloud); o = mix(o, vec3(.86,.89,.93)*(sun*max(mu+.04,0.)*day*.36 + vec3(.004,.006,.012)), cloud);
    float air = .036/(nv+.09); return o + mix(vec3(.9,.4,.16), vec3(.16,.36,.86), smoothstep(-.05,.3,mu))*smoothstep(-.12,.4,mu)*min(air,.5)*.75; }`;

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const always = (m) => { m.frustumCulled = false; return m; };
const spread = (n, rnd, jitter) => Array.from({ length: n }, (_, i) => new THREE.Vector3().setFromSphericalCoords(1, Math.acos(1 - 2 * (i + 0.5) / n), i * 2.39996).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(jitter)).normalize());

function createTree(count) {
  const rnd = seeded(616), limbs = [];
  const grow = (from, dir, len, level, base, far) => {
    const bend = dir.clone().add(new THREE.Vector3(gauss(rnd) * 0.35, level ? gauss(rnd) * 0.3 : 0.12, gauss(rnd) * 0.35)).normalize();
    const mid = from.clone().addScaledVector(dir, len * 0.5), to = mid.clone().addScaledVector(bend, len * 0.55);
    limbs.push({ from, mid, to, len, level, base, far });
    if (level > 2) return;
    for (let i = 0; i < [5, 3, 3][level]; i++) {
      const s = 0.38 + 0.6 * rnd(), at = along({ from, mid, to }, s), turn = new THREE.Vector3(gauss(rnd), gauss(rnd) * 0.8, gauss(rnd) * 0.7).multiplyScalar(0.62);
      grow(at, bend.clone().add(turn).normalize(), len * (0.42 + 0.2 * rnd()), level + 1, base, far + len * s);
    }
  };
  const along = ({ from, mid, to }, s) => new THREE.Vector3().addScaledVector(from, (1 - s) ** 2).addScaledVector(mid, 2 * s * (1 - s)).addScaledVector(to, s * s);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), heart = V(0, 0, 0);
  for (let i = 0; i < 9; i++) { const a = -1.25 + (2.5 * i) / 8; grow(heart, V(Math.sin(a) * 1.25, Math.cos(a), gauss(rnd) * 0.4).normalize(), 1.35 + 0.3 * rnd(), 0, rnd(), 0); }
  for (let i = 0; i < 6; i++) { const a = -0.95 + (1.9 * i) / 5; grow(V(0, -0.95, 0), V(Math.sin(a) * 1.5, -Math.cos(a) * 0.72, gauss(rnd) * 0.4).normalize(), 1.05, 1, rnd(), 0.6); }
  for (let i = 0; i < 5; i++) limbs.push({ from: V(gauss(rnd) * 0.04, 0, gauss(rnd) * 0.04), mid: V(gauss(rnd) * 0.14, -0.5, 0), to: V(gauss(rnd) * 0.05, -1, 0), len: 1.6, level: 0, base: 0.9, far: 0 });
  const last = [-1, 1].map((s) => ({ from: heart, mid: V(s * 0.8, 0.22 * s, 0.1), to: V(s * 1.75, 0, 0), len: 5, level: 0, base: 9, far: 0 }));
  limbs.push(...last);
  const weight = limbs.map((l) => l.len * [1.5, 1, 0.75, 0.6][l.level]), total = weight.reduce((a, b) => a + b, 0), order = [];
  const when = (l, s, extra = 0) => (l.base > 1 ? 2 : Math.min(1, 0.45 * l.base + 0.55 * (1 - Math.min(1, (l.far + l.len * s) / 3.2)) + extra));
  let i = 0, left = (weight[0] / total) * count;
  const pts = createPoints(count, () => {
    while (left <= 0 && i < limbs.length - 1) left += (weight[++i] / total) * count;
    left--;
    const l = limbs[i], s = rnd(), p = along(l, s), thick = [0.024, 0.012, 0.007, 0.004][l.level] * (1.25 - s), stray = rnd() < 0.12 ? 5 : 1;
    p.add(V(gauss(rnd), gauss(rnd), gauss(rnd)).multiplyScalar(thick * stray));
    order.push(when(l, s, 0.06 * rnd()));
    const tip = l.level === 3 && s > 0.86 ? 2.4 : 1, b = (0.3 + 1.2 * rnd() ** 4 + (rnd() < 0.014 ? 6 : 0)) * tip * (l.base > 1 ? 1.5 : 1) / stray, v = rnd();
    return { pos: p.toArray(), size: 0.01 + 0.018 * rnd() ** 5, tint: (v < 0.72 ? [1, 0.6, 0.2] : v < 0.9 ? [1, 0.86, 0.6] : [0.35, 0.6, 1.2]).map((c) => c * b) };
  }, {
    grow: 1, max: 14, uniforms: { t: { value: 0 }, lean: { value: 0 } }, extraHead: `attribute float order; uniform float t, lean; ${SQ}`,
    extraVert: `
      float cut = (t-${f(T.cut)})/${f(T.dark - T.cut)}*1.12, gone = smoothstep(order, order+.1, cut), spark = exp(-sq((cut-order-.03)*22.));
      if (order > 1.5) { gone = smoothstep(2.6,3.3,t); spark = 0.; float c = cos(lean), n = sin(lean); pos.xy = mat2(c,n,-n,c)*pos.xy; }
      pos.y -= gone*.16; pos *= 1. + .55*pow(max(t-1.5,0.),2.);
      col = mix(col, vec3(1.2,.42,.1), min(1.,gone*1.6+spark))*(1.-gone)*(1.+spark*3.)*(.85+.15*sin(t*5.+order*60.)); s *= 1.+spark;`,
  });
  pts.geometry.setAttribute('order', new THREE.BufferAttribute(new Float32Array(order), 1));

  const pos = [], nor = [], bark = [], idx = [], U = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
  const add = (l, thick, thin, sides, steps, turn) => {
    const at = pos.length / 3; N.set(0.31, 0.2, 0.93);
    for (let i = 0; i <= steps; i++) {
      const s = i / steps, c = along(l, s); D.copy(along(l, Math.min(1, s + 0.02))).sub(along(l, Math.max(0, s - 0.02))).normalize();
      N.addScaledVector(D, -N.dot(D)).normalize(); B.crossVectors(D, N);
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * 6.28318 + s * turn, ka = k % sides, r = (thick + (thin - thick) * s ** 0.8) * (0.82 + 0.34 * Math.abs(Math.sin(ka * 2.4 + l.far * 9 + s * 5)));
        U.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); pos.push(c.x + U.x * r, c.y + U.y * r, c.z + U.z * r); nor.push(U.x, U.y, U.z); bark.push(k / sides, l.far + l.len * s, when(l, s), l.len);
        if (i < steps && k < sides) { const v = at + i * (sides + 1) + k, w = v + sides + 1; idx.push(v, w, v + 1, v + 1, w, w + 1); }
      }
    }
  };
  for (const l of limbs) {
    const [a, b, sides, steps] = l.base > 1 ? [0.03, 0.007, 7, 20] : [[0.052, 0.022, 8, 16], [0.024, 0.01, 6, 11], [0.0115, 0.005, 5, 7], [0.0055, 0.0018, 3, 5]][l.level];
    if (l.len === 1.6) for (let k = 0; k < 3; k++) add({ ...l, from: V(Math.cos(k * 2.1) * 0.03, 0.06, Math.sin(k * 2.1) * 0.03), mid: V(Math.cos(k * 2.1 + 1.2) * 0.035, -0.5, Math.sin(k * 2.1 + 1.2) * 0.035), to: V(Math.cos(k * 2.1 + 2.4) * 0.06, -1.02, Math.sin(k * 2.1 + 2.4) * 0.06), len: 1.05 }, 0.05, 0.058, 9, 22, 1.2); else add(l, a, b, sides, steps, l.level < 2 ? 2 : 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('bark', new THREE.Float32BufferAttribute(bark, 4)); g.setIndex(idx);
  const wood = always(new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { t: pts.material.uniforms.t, lean: pts.material.uniforms.lean, show: pts.material.uniforms.uFade, heart: { value: new THREE.Vector4() } },
    vertexShader: `attribute vec4 bark; varying vec4 vB; varying vec3 vN, vP, vV, vO; varying float vGone; uniform float t, lean;
      void main(){ vec3 q = position, n = normal; float cut = (t-${f(T.cut)})/${f(T.dark - T.cut)}*1.12; vGone = bark.z > 1.5 ? smoothstep(2.6,3.3,t) : smoothstep(bark.z, bark.z+.13, cut);
        if (bark.z > 1.5) { float c = cos(lean), s = sin(lean); mat2 m = mat2(c,s,-s,c); q.xy = m*q.xy; n.xy = m*n.xy; }
        q.y -= vGone*vGone*.12; q *= 1. + .55*pow(max(t-1.5,0.),2.); vB = bark; vO = position; vP = q; vN = mat3(modelMatrix)*n; vec4 w = modelMatrix*vec4(q,1.); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec4 vB; varying vec3 vN, vP, vV, vO; varying float vGone; uniform float t, show; uniform vec4 heart; ${NOISE}
      void main(){ float erode = noise(vO*38.)*.6+noise(vO*90.)*.4; if (vGone > .02 && erode < vGone*1.15-.1) discard;
        vec3 N = normalize(vN), V = normalize(vV); float g = 1.-abs(2.*fbm(vec2(sin(vB.x*6.2832)*2.2+fbm(vO*5.)*2.2, vB.y*3.2+cos(vB.x*6.2832)*1.1))-1.), n = fbm(vO*24.);
        float groove = smoothstep(.8,.985,g); vec3 L = heart.xyz-vP; float d2 = dot(L,L); N = normalize(N + (vec3(noise(vO*52.),noise(vO*52.+9.),noise(vO*52.+31.))-.5)*.9);
        vec3 wood = mix(vec3(.05,.042,.045), vec3(.16,.12,.1), n)*(1.-.75*groove);
        vec3 c = wood*(vec3(.3,.55,1.3)*(max(dot(N,normalize(vec3(-.5,.7,.35))),0.)*2.6+.14) + vec3(.22,.5,1.5)*pow(1.-clamp(dot(N,V),0.,1.),2.5)*2.4 + vec3(1.9,1.,.36)*heart.w*max(dot(N,normalize(L)),0.)*.16/(d2+.03));
        float flow = .55+.45*sin(vB.y*7.-t*5.+vB.x*3.), live = 1.-smoothstep(0.,.25,vGone), burn = exp(-sq((vGone-.16)*7.))*step(.002,vGone);
        c += vec3(1.7,.72,.16)*groove*live*(.25+.75*flow)*(.3+.9/(1.+d2*3.)) + vec3(2.4,.7,.12)*burn*(.25+groove); gl_FragColor = vec4(c*show,1.); }`,
  })));
  return { pts, wood };
}

function createEarth(side, shared) {
  const u = { ...shared, side: { value: side }, off: { value: 3 }, heat: { value: 0 }, crack: { value: 0 }, turn: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 112, 72), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vP, vN, vV; varying float vD; uniform vec3 axis; uniform float side, off;
      void main(){ vec3 q = position, to = -axis*side; float s = dot(q,to), over = max(s-off,0.); vec3 rim = q-to*s;
        q += -to*over*.94 + normalize(rim+1e-4)*over*.62*smoothstep(0.,.3,length(rim)); vD = max(off-dot(q,to),0.);
        vP = position; vN = normalize(mat3(modelMatrix)*position); vec4 w = modelMatrix*vec4(q,1.); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP, vN, vV; varying float vD; uniform vec3 axis; uniform float side, heat, crack, turn; ${NOISE} ${REAL}
      void main(){ vec3 N = normalize(vN), V = normalize(vV), p = normalize(vP), q = p; float a = turn; q.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;
        vec3 l = light; l.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*l.xz; vec3 c = hasMap > .5 ? paint(earthMap,q) : made(q); float sea = smoothstep(1.1,2.,c.b/max(c.r,.003));
        vec3 r = normalize(q+vec3(.3,.02,.1)*side); float w = cloudy(r), sh = cloudy(normalize(r+l*.012)), mu = dot(N,light);
        vec3 lamp = hasMap > .5 ? vec3(1.,.62,.27)*pow(look(nightMap,q).r,1.4)*1.5*(1.-smoothstep(-.14,.12,mu)) : vec3(0.);
        vec3 lit = space(c, N, N, V, sea, w*.95, sh, lamp);
        float near = max(dot(N,-axis*side),0.);
        vec3 bounce = mix(vec3(.55,.6,1.), vec3(2.2,.52,.09), smoothstep(.55,1.,heat));
        lit += (c+w*.4)*bounce*near*near*heat*.35;
        lit += vec3(1.,.27,.04)*exp(-vD*5.)*heat*(.27+w*.53);
        if (crack > 0. && vD < crack*2.5+.45) {
          float n = fbm(q*11.), g = 1.-abs(2.*fbm(q*4.2+side*7.+n*.35)-1.), fine = 1.-abs(2.*fbm(q*11.+3.)-1.), reach = crack*2.5-vD+n*.35-.1;
          float melt = clamp(heat*1.5-.6,0.,1.)*exp(-vD*(7.-4.4*crack)), open = smoothstep(0.,.3,reach), line = smoothstep(.95-.03*crack,.992,g)*open*mix(.35,1.,melt) + smoothstep(.965,.995,fine)*smoothstep(.25,.8,reach)*melt;
          float front = exp(-sq(reach*7.))*crack; lit = mix(lit, vec3(.03,.022,.018)*(.4+n)+lit*.25, open*.6*smoothstep(.55,.9,g)); lit += vec3(.5,.36,.27)*front*(.3+n)*.5;
          vec3 lava = mix(vec3(.9,.09,.01), vec3(3.6,2.1,1.05), smoothstep(.3,1.05,melt*(.45+1.2*n))); lit = mix(lit, lava*(.12+1.5*melt)*(.35+1.1*smoothstep(.4,.7,fine*.6+n*.5)), smoothstep(.1,.5,melt*(.5+n))) + vec3(3.,.8,.13)*line*1.4; }
        gl_FragColor = vec4(lit,1.); }`,
  }));
  return always(m);
}

function split(detail, count) {
  const rnd = seeded(828), seeds = spread(count, rnd, 0.2);
  const P = new THREE.IcosahedronGeometry(1, detail).attributes.position, v = new THREE.Vector3(), ids = new Map(), verts = [], tri = [], plate = [];
  const bent = (v) => v.clone().add(new THREE.Vector3(Math.sin(v.y * 9 + v.z * 5), Math.sin(v.z * 8 + v.x * 6), Math.sin(v.x * 10 + v.y * 4)).multiplyScalar(0.045)).add(new THREE.Vector3(Math.sin(v.z * 31), Math.sin(v.x * 27), Math.sin(v.y * 29)).multiplyScalar(0.012));
  const measure = (p) => { const q = bent(p); return { p, d: seeds.map((s) => s.distanceTo(q)) }; };
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize();
    const k = `${Math.round(v.x * 4e4)},${Math.round(v.y * 4e4)},${Math.round(v.z * 4e4)}`;
    if (!ids.has(k)) { ids.set(k, verts.length); verts.push(measure(v.clone())); }
    tri.push(ids.get(k));
  }
  const touch = verts.map(() => new Set());
  for (let i = 0; i < tri.length; i += 3) {
    let k = 0, min = Infinity; for (let j = 0; j < count; j++) { const sum = verts[tri[i]].d[j] + verts[tri[i + 1]].d[j] + verts[tri[i + 2]].d[j]; if (sum < min) { min = sum; k = j; } }
    plate.push(k); for (let j = 0; j < 3; j++) touch[tri[i + j]].add(k);
  }
  touch.forEach((set, i) => {
    if (set.size < 2) return;
    for (let n = 0; n < 3; n++) {
      const { p, d } = verts[i], [a, b] = [...set].sort((x, y) => d[x] - d[y]), q = bent(p), slope = q.clone().sub(seeds[a]).normalize().sub(q.clone().sub(seeds[b]).normalize());
      verts[i] = measure(p.clone().addScaledVector(slope, -(d[a] - d[b]) / Math.max(0.2, slope.lengthSq())).normalize());
    }
  });
  const pos = [], nor = [], mid = [], info = [], fate = seeds.map(() => [rnd(), rnd(), rnd(), rnd()]), dice = [], edges = new Map(), N = verts.length;
  const put = (id, r, n, k, inner) => {
    const { p, d } = verts[id]; let own = 9;
    for (let j = 0; j < count; j++) if (j !== k && d[j] - d[k] < own) own = d[j] - d[k];
    pos.push(p.x * r, p.y * r, p.z * r); nor.push(n.x, n.y, n.z); mid.push(...seeds[k]); info.push(own, inner); dice.push(...fate[k]);
  };
  const IN = 0.83, n = new THREE.Vector3(), e = new THREE.Vector3();
  for (let i = 0; i < tri.length; i += 3) {
    const t = tri.slice(i, i + 3), k = plate[i / 3];
    for (const id of t) put(id, 1, verts[id].p, k, 0);
    for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3], key = Math.min(a, b) * N + Math.max(a, b); if (edges.has(key)) edges.get(key).push([a, b, k]); else edges.set(key, [[a, b, k]]); }
  }
  const outer = pos.length / 3;
  for (let i = 0; i < tri.length; i += 3) for (const id of [tri[i], tri[i + 2], tri[i + 1]]) put(id, IN, n.copy(verts[id].p).negate(), plate[i / 3], 1);
  for (const pair of edges.values()) if (pair.length === 2 && pair[0][2] !== pair[1][2]) for (const [a, b, k] of pair) {
    n.crossVectors(e.copy(verts[b].p).sub(verts[a].p), verts[a].p).normalize();
    for (const [id, r] of [[a, 1], [a, IN], [b, 1], [b, 1], [a, IN], [b, IN]]) put(id, r, n, k, 1);
  }
  const g = new THREE.BufferGeometry(), attr = (name, size, a) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), size));
  attr('position', 3, pos); attr('nor', 3, nor); attr('mid', 3, mid); attr('info', 2, info); attr('dice', 4, dice);
  g.userData.outer = outer; return g;
}

function createWorld(geometry, shared) {
  return always(new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 nor, mid; attribute vec2 info; attribute vec4 dice; varying vec3 vP, vN, vV, vB; varying vec2 vI; varying mat3 vM; uniform float t; uniform vec3 axis; ${SQ} ${SPIN}
      void main(){
        float go = max(t-${f(T.hit)},0.), out1 = 1.-exp(-go*1.9), start = ${f(T.gather)} + dice.x*1.05, b = clamp((t-start)/.95,0.,1.); b = b*b*(2.2-1.2*b);
        float away = out1*(1.-b)*(1.+.05*go), side = dot(mid,axis) < 0. ? -1. : 1.;
        vec3 dir = normalize(mid*1.1 + axis*side*.45 + (dice.yzw-.5)*1.1), k = normalize(dice.wyx-.5+vec3(.01,.02,.03)), c = mid*.93;
        float a = away*(1.2+3.4*dice.z) + go*.16*(1.-b)*(dice.y-.5); vec3 q = spin(position-c, k, a) + c + dir*away*(.7+2.5*dice.w);
        vM = mat3(modelMatrix)*mat3(spin(vec3(1.,0.,0.),k,a), spin(vec3(0.,1.,0.),k,a), spin(vec3(0.,0.,1.),k,a))/length(modelMatrix[0].xyz);
        vN = vM*nor; vP = position; vI = info; vB = vec3(b, exp(-go*1.15), exp(-sq((t-start-1.02)*3.2))*step(t,${f(END)}));
        vec4 w = modelMatrix*vec4(q*step(${f(T.hit)}, t),1.); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP, vN, vV, vB; varying vec2 vI; varying mat3 vM; uniform vec3 site; uniform float t, landed; ${NOISE} ${REAL}
      void main(){
        vec3 p = normalize(vP), N = normalize(vN), V = normalize(vV); float hot = vB.y, b = vB.x, green = smoothstep(6.2,7.3,t);
        if (vI.y > .5) {
          float r = length(vP), a = noise(vP*7.), n = a*.6+noise(vP*17.)*.4, m = noise(vP*23.+a*2.)*.55+noise(vP*51.)*.3+noise(vP*104.)*.15, vein = smoothstep(.034,.002,abs(n-.5+(m-.5)*.12)), deep = smoothstep(.99,.86,r);
          vec3 du = dFdx(vV), dv = dFdy(vV); N = normalize(N - (du*dFdx(m)/max(dot(du,du),1e-9) + dv*dFdy(m)/max(dot(dv,dv),1e-9))*-.022); float layer = .72+.28*sin(r*170.+n*11.);
          vec3 rock = mix(vec3(.2,.165,.13), vec3(.05,.042,.04), smoothstep(.99,.95,r))*(.35+1.1*m)*layer, glow = mix(vec3(2.4,.5,.05), vec3(.08,1.5,.5), green);
          gl_FragColor = vec4(rock*(vec3(1.,.96,.9)*max(dot(N,light),0.)*2.1 + vec3(.03,.045,.08)) + glow*(vein*deep*(.2+1.1*hot+.35*b) + deep*(smoothstep(.62,.95,m)*(.9*hot+.1*b) + hot*hot*hot*m*m*.9)), 1.); return; }
        vec3 c, lamp; float sea, wrap = 1., high = 0.; vec3 Nb = N; float mu = dot(N,light), dark = 1.-smoothstep(-.14,.14,mu), grown = b > .999 ? 1. : b < .001 ? 0. : smoothstep(0.,.35, b*1.35-.35*fbm(p*9.));
        if (hasMap > .5) {
          c = pow(look(planetMap,p).rgb, vec3(2.9))*.56; c = mix(vec3(dot(c,vec3(.3,.55,.15))), c, .91); vec3 g = paint(glowMap,p); high = look(heightMap,p).r; sea = 1.-smoothstep(.02,.06,high);
          // 沿原始地形圖的斷層加深陰影，保留不同領地之間的暗色分界。
          float border = 1.-smoothstep(.018,.095,high);
          c *= mix(vec3(1.05),vec3(.41,.53,.61),border);
          if (mu > -.12 && b > .2) { vec3 e = normalize(vec3(-p.z,0.,p.x)+vec3(1e-5)), n = cross(p,e); const float E = .005; float hx = look(heightMap,p+e*E).r-high, hy = look(heightMap,p+n*E).r-high; Nb = normalize(vM*(p - (e*hx+n*hy)*7.)); } float seam = smoothstep(.0,.25,g.g-g.r*1.2); lamp = g*mix(2.6*dark, 2.3*(.8+.2*sin(time*1.6+p.x*8.+p.y*6.)), seam); wrap = 1.-.85*smoothstep(.0,.05,g.g-g.r);
          if (grown < 1.) { vec3 old = paint(earthMap,p); c = mix(old, c, grown); sea = mix(smoothstep(1.1,2.,old.b/max(old.r,.003)), sea, grown); lamp *= grown*grown; Nb = normalize(mix(N,Nb,grown)); }
        } else { c = made(p); sea = smoothstep(1.4,2.4,c.b/max(c.r,.003)); lamp = vec3(.08,1.3,.5)*exp(-max(vI.x,0.)*140.)*b; }
        sea *= b*b; vec3 r = normalize(p.zyx*vec3(-1.,1.,1.)), l = light*vM; float w = cloudy(r), sh = cloudy(normalize(r+l.zyx*vec3(-1.,1.,1.)*.011)); w = smoothstep(.2,1.,w)*wrap*mix(.5,.30,b); sh = smoothstep(.2,1.,sh)*wrap*.45;
        vec3 lit = space(c, N, Nb, V, sea, w, sh, lamp);
        float edge = pow(1.-clamp(dot(N,V),0.,1.),3.);
        lit += b*(vec3(.014,.075,.118)*edge*(.55+.45*dark)
            + vec3(.33,.09,.016)*exp(-sq((mu-.035)*12.))*(w+.4*edge)
            + vec3(.045,.12,.235)*dark*c);
        float rim = vI.x > .07 || b > .999 && vB.z < .01 ? 0. : exp(-max(vI.x,0.)*(70.+90.*noise(p*40.))); 
        vec3 fire = mix(vec3(3.,.7,.08), vec3(.1,1.7,.55), green);
        lit = mix(lit, lit*.25, exp(-max(vI.x,0.)*26.)*(1.-b)*.8) + fire*(rim*rim*hot*1.1*(rim > 0. ? smoothstep(.35,.7,noise(p*23.)) : 0.)*(1.-b) + rim*vB.z*1.3);
        float d = distance(p,site); lit += vec3(2.6,.9,.2)*landed*(exp(-d*d*5200.)*(1.1+.5*sin(time*4.)) + exp(-d*24.)*.12);
        gl_FragColor = vec4(lit,1.); }`,
  })));
}

export function createRocks(count, shared) {
  const rnd = seeded(5), g = new THREE.IcosahedronGeometry(1, 1), a = [], b = [];
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.78 + 0.3 * Math.sin(x * 3.7 + y * 2.3) * Math.cos(z * 2.9) + 0.14 * Math.sin(z * 7.7 + x * 5); p.setXYZ(i, x * k * 1.25, y * k * 0.7, z * k); }
  g.computeVertexNormals();
  for (let i = 0; i < count; i++) { const ang = rnd() * 6.2832, r = 1.42 + 0.85 * rnd() ** 1.2; a.push(Math.cos(ang) * r, gauss(rnd) * 0.07, Math.sin(ang) * r, 0.004 + 0.036 * rnd() ** 7); b.push(rnd(), rnd(), rnd(), rnd()); }
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', p); geo.setAttribute('normal', g.attributes.normal); geo.instanceCount = count;
  geo.setAttribute('orbit', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); geo.setAttribute('dice', new THREE.InstancedBufferAttribute(new Float32Array(b), 4));
  return always(new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `attribute vec4 orbit, dice; varying vec3 vW, vP; varying float vH; uniform float t, idle; uniform vec3 axis; ${SPIN}
      void main(){ float go = max(t-${f(T.hit)},0.), o = 1.-exp(-go*1.6), s = smoothstep(${f(T.gather)}+dice.x, ${f(T.gather)}+1.4+dice.x*.6, t);
        vec3 far = normalize(dice.xyz-.5+axis*(dice.w-.5)*.6)*o*(1.2+4.2*dice.w), k = normalize(dice.zxy-.5+.01), at = spin(orbit.xyz, vec3(0.,1.,0.), idle*(.05+.03*dice.y)); at.xy = mat2(.955,.296,-.296,.955)*at.xy;
        vec3 q = spin(position, k, go*(dice.y+.2)*mix(1.,.0,s) + idle*(dice.z-.3)); vP = position*1.7+dice.xyz*9.; vH = exp(-go*.8);
        vec4 w = modelMatrix*vec4(mix(far, at, s) + q*vec3(.7+.6*dice.x,.7+.6*dice.y,1.)*orbit.w*step(${f(T.hit)},t), 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW, vP; varying float vH; uniform vec3 light; ${NOISE} void main(){ float m = noise(vP*7.), n = noise(vP)*.55+noise(vP*2.6)*.3+m*.15; vec3 flat_ = cross(dFdx(vW),dFdy(vW)); vec3 N = normalize(flat_/max(length(flat_),1e-12)+(vec3(n,m,1.-n)-.5)*.35); gl_FragColor = vec4(mix(vec3(.07,.06,.055),vec3(.24,.19,.15),n*m*1.6)*(max(dot(N,light),0.)*2.2+.02) + vec3(2.4,.55,.07)*vH*pow(n,2.)*2., 1.); }`,
  })));
}

function createSparks(count, shared) {
  const rnd = seeded(77);
  const orbits = [];
  const pts = createPoints(count, () => {
    const d = new THREE.Vector3(gauss(rnd), gauss(rnd), gauss(rnd)).normalize().multiplyScalar(0.25 + 3.6 * rnd() ** 1.4), b = 0.3 + 1.5 * rnd() ** 3 + (rnd() < 0.02 ? 6 : 0);
    return { pos: d.toArray(), size: 0.012 + 0.03 * rnd() ** 4, tint: [b, b * (0.36 + 0.3 * rnd()), b * 0.12] };
  }, {
    grow: 1, max: 18, uniforms: shared, extraHead: `uniform float t, idle; attribute vec3 orbit; ${SPIN}`,
    extraVert: `float go = max(t-${f(T.hit)},0.), far = length(pos), pull = clamp((t-${f(T.still)}-far*.17)/.85,0.,1.); pull *= pull;
      if (t < 7.6) {
        pos = spin(pos*(1.-exp(-go*2.1)), vec3(.0,.94,.34), pull*4.2+go*.05)*(1.-pull);
        col = mix(col, vec3(.2,1.,.45)*dot(col,vec3(.4)), smoothstep(.1,.8,pull))*step(${f(T.hit)},t)*(1.-smoothstep(.93,1.,pull))*(1.+2.*pull);
      } else {
        float a = orbit.x + idle*(.12-.034*orbit.y);
        pos = vec3(cos(a)*orbit.y, orbit.z, sin(a)*orbit.y);
        pos.xy = mat2(.955,.296,-.296,.955)*pos.xy;
        col = mix(vec3(.25,.52,.67), vec3(.98,.63,.31), smoothstep(1.58,2.,orbit.y))
          *min(col.r,1.7)*smoothstep(7.75,9.3,t)*(.8+.2*cos(a*3.));
        s *= .68;
      }`,
  });
  // 重組後沿用撞擊的粒子，讓細礫和大岩塊同平面繞行，兩道碎屑帶各有不同厚度。
  for (let i = 0; i < count; i++) {
    const inner = rnd() < .65;
    orbits.push(rnd() * Math.PI * 2, (inner ? 1.57 : 1.99) + gauss(rnd) * (inner ? .062 : .14), gauss(rnd) * (inner ? .023 : .047));
  }
  pts.geometry.setAttribute('orbit', new THREE.Float32BufferAttribute(orbits, 3));
  return pts;
}

function createLights(shared) {
  const quad = new THREE.PlaneGeometry(2, 2), u = (more) => ({ ...shared, power: { value: 0 }, ...more });
  const glow = always(new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...additive, depthTest: false, uniforms: u({ tint: { value: new THREE.Vector3() }, rays: { value: 0 } }), vertexShader: BILLBOARD,
    fragmentShader: `varying vec2 p; uniform vec3 tint, axis; uniform float power, rays, time, t; ${NOISE}
      void main(){
        float r = length(p); vec2 d = p/max(r,1e-4); float ray = fbm(vec3(d*3.2, time*.35-r*1.4));
        float v = exp(-r*r*260.)*5. + exp(-r*9.)*1.1 + rays*ray*ray*exp(-r*3.1)*2.2;
        vec3 c = mix(tint,vec3(1.),exp(-r*r*340.)*.8)*v;
        if (t > ${f(T.touch)} && t < 5.7) {
          float dt = t-${f(T.hit)}, contact = smoothstep(-.6,-.1,dt)*(1.-smoothstep(.0,.82,dt));
          float across = abs(dot(p,axis.xy));
          float seam = exp(-across*56.-r*3.)*(.55+ray);
          float wave = r-.07-max(0.,dt)*.9;
          float front = exp(-sq(wave*62.)) + .23*exp(-sq((wave+.057)*115.));
          c *= 1.-.35*contact;
          c += vec3(1.,.45,.13)*contact*(seam*1.5 + front*smoothstep(0.,.15,dt)*(.1+ray*.5));
        }
        gl_FragColor = vec4(c*power*(1.-smoothstep(.6,1.,r)),1.);
      }` })));
  glow.renderOrder = 4;
  const sky = always(new THREE.Mesh(new THREE.SphereGeometry(24, 48, 32), new THREE.ShaderMaterial({ ...additive, side: THREE.BackSide, uniforms: u(), vertexShader: 'varying vec3 p; void main(){ p = position/24.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform float power, time, t; uniform vec3 axis; ${NOISE}
      void main(){
        vec3 q = normalize(p);
        float born = smoothstep(5.6,8.9,t);
        float plane = mix(dot(q,axis),dot(q,vec3(-.33,.94,.068)),born);
        float belt = exp(-sq(plane*mix(3.2,5.2,born)));
        if (belt*power < .012) discard;
        float w = noise(q*2.1+time*.03)*.65+noise(q*4.7-time*.02)*.35;
        float n = fbm(q*vec3(3.,3.4,3.)+w*2.4+vec3(0.,time*.06,0.)), v = smoothstep(.47,.92,n);
        float vein = sq(1.-smoothstep(0.,.055,abs(n-.53)));
        vec3 dust = mix(vec3(.02,.05,.2),vec3(.015,.096,.128),born);
        vec3 plume = mix(vec3(.09,.045,.22),vec3(.08,.29,.18),born);
        vec3 c = dust*(.1+v) + plume*v*v + mix(vec3(.6,.55,1.3),vec3(.16,.7,.6),born)*vein*(.08+v)*.6;
        gl_FragColor = vec4(c*belt*power,1.);
      }` })));
  sky.renderOrder = -4;
  const air = (tint) => always(new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 64), new THREE.ShaderMaterial({ ...additive, side: THREE.BackSide, uniforms: u({ tint: { value: new THREE.Vector3(...tint) } }),
    vertexShader: 'varying vec3 w, o; varying float R; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; o = modelMatrix[3].xyz; R = length(modelMatrix[0].xyz); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w, o; varying float R; uniform vec3 light, tint; uniform float power;
      void main(){ vec3 d = normalize(w-cameraPosition), a = cameraPosition-o; vec3 q = (a-d*dot(a,d))/R; float h = max(length(q)-1.,0.), mu = dot(normalize(q),light), day = smoothstep(-.22,.35,mu);
        gl_FragColor = vec4((mix(vec3(.95,.36,.12), tint, smoothstep(-.08,.28,mu))*exp(-h*75.)*.95 + tint*exp(-h*24.)*.13)*day*power*smoothstep(.088,.05,h),1.); }` })));
  const shell = air([0.4, 0.55, 0.78]), skies = [-1, 1].map(() => air([0.18, 0.44, 1]));
  const tail = always(new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...additive, uniforms: u(), vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform float power, time; ${NOISE} void main(){ float x = 1.-(p.x*.5+.5), n = noise(vec2(x*16.-time*20., p.y*3.)); float a = exp(-x*4.2)*exp(-sq(p.y*(2.2+3.*(1.-x))))*(.6+.7*n) + exp(-(x*x*2600.+p.y*p.y*9.))*3.; gl_FragColor = vec4(mix(vec3(1.5,.42,.08), vec3(1.6,1.3,.9), exp(-x*9.))*a*power*smoothstep(0.,.02,x),1.); }` })));
  tail.renderOrder = 3;
  const sun = always(new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...additive, uniforms: u(), vertexShader: BILLBOARD,
    fragmentShader: `varying vec2 p; uniform float power, time; ${NOISE}
      void main(){ float r = length(p); vec2 d = p/max(r,1e-4); float lick = fbm(vec3(d*2.6, time*.5-r*3.)); gl_FragColor = vec4((vec3(1.,.9,.7)*exp(-r*r*900.)*7. + vec3(1.,.52,.16)*(exp(-r*(26.-13.*lick))*2.2 + exp(-r*6.)*.16))*power*smoothstep(1.,.5,r),1.); }` })));
  sun.renderOrder = 2;
  return { glow, sky, shell, skies, tail, sun };
}

const MAPS = [['earthMap', 'earth-*'], ['cloudMap', 'clouds-*', true], ['nightMap', 'night', true], ['planetMap', 'planet-*'], ['glowMap', 'glow-*'], ['heightMap', 'height', true]];

export async function createUnknown({ shards, rocks, swarm, stars, maps }, renderer, rest) {
  const group = new THREE.Group(), stage = new THREE.Group(), body = new THREE.Group();
  const doom = createDoom();
  stage.scale.setScalar(1.7); group.add(stage, doom.mesh); stage.add(body);
  const axis = new THREE.Vector3(1, 0, 0), light = new THREE.Vector3(-0.72, 0.52, 0.46).normalize(), site = new THREE.Vector3(0.52, 0.24, 0.82).normalize();
  const shared = { t: { value: 0 }, time: { value: 0 }, idle: { value: 0 }, axis: { value: axis }, light: { value: light }, site: { value: site }, landed: { value: 0 }, hasMap: { value: 0 }, ...Object.fromEntries(MAPS.map(([name]) => [name, { value: null }])) };
  const { pts: tree, wood } = createTree(Math.max(1500, Math.round(stars / 4))); await rest();
  const earths = [-1, 1].map((s) => createEarth(s, shared)), pieces = split(shards, 96); await rest();
  const world = createWorld(pieces, shared), stones = createRocks(Math.round(40 + rocks / 12), shared), sparks = createSparks(swarm, shared), { glow, sky, shell, skies, tail, sun } = createLights(shared), first = light.clone();
  const core = always(new THREE.Mesh(new THREE.SphereGeometry(0.82, 48, 32), new THREE.ShaderMaterial({ uniforms: shared, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 p; uniform float time; ${NOISE} void main(){ float n = noise(p*4.+time*.2)*.6+noise(p*11.-time*.1)*.4; gl_FragColor = vec4(vec3(.04,.7,.26)*(.06+1.7*n*n*n*2.),1.); }` })));
  body.add(world, shell); earths.forEach((e, i) => e.add(skies[i])); stage.add(sky, wood, tree, ...earths, core, stones, sparks, glow, tail, sun);
  let asked = false, gone = false, idle = 0;

  return {
    group, doom, planets: [], reach: 1.7, light, sun, stones, shell,
    ready: false,
    wake() {
      if (asked) return;
      asked = true; doom.load(renderer, load);
      const done = () => { this.ready = true; };
      setTimeout(done, 9000);
      Promise.all(MAPS.map(async ([name, file, single]) => {
        const tex = await loadMap(renderer, file.replace('*', maps), single); if (gone) throw new Error('gone');
        return [name, tex];
      })).then((all) => { if (!this.ready) { for (const [name, tex] of all) shared[name].value = tex; shared.hasMap.value = 1; } }).catch(() => {}).then(done);
    },
    dispose() { gone = true; doom.dispose(); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
    sync() {},
    update({ time, dt, px, depth, t, tall }) {
      const lean = tall ? 1.02 : 0.2, show = smooth(0.3, 0.8, depth), done = t >= END;
      if (done) idle += dt;
      shared.t.value = t; shared.time.value = time; shared.idle.value = Math.max(0, t - T.gather) + idle;
      axis.set(Math.cos(lean), Math.sin(lean), 0.12).normalize();
      body.rotation.y = idle * 0.02; stage.scale.setScalar(1.7 + 0.22 * smooth(8.6, END, t));

      tree.visible = wood.visible = t < 3.4; tree.material.uniforms.t.value = t; tree.material.uniforms.lean.value = lean; tree.material.uniforms.uPx.value = px; tree.material.uniforms.uFade.value = show;
      const size = 0.1 + (BIG - 0.1) * smooth(T.earth, 3.5, t), near = smooth(2.7, T.touch, t) ** 1.7, press = smooth(T.touch, T.hit, t);
      const open = 1.75 + 1.35 * smooth(T.earth, 2.9, t), gap = (open + (BIG - open) * near) * (1 - 0.4 * press);
      earths.forEach((e, i) => {
        const s = i ? 1 : -1, u = e.material.uniforms;
        e.visible = t > T.earth && t < T.hit + 0.1; e.position.copy(axis).multiplyScalar(gap * s); e.scale.setScalar(size * (1 + 0.06 * press));
        u.off.value = gap / size; u.heat.value = smooth(2.9, T.touch, t) * 0.62 + 0.75 * press; u.crack.value = press; u.turn.value = (i ? 3.55 : 0.35) + t * 0.05; skies[i].material.uniforms.power.value = 1 - smooth(3.75, T.touch, t);
      });
      const flying = t >= T.hit - 0.02;
      for (const o of [world, stones, sparks]) o.visible = flying;
      pieces.setDrawRange(0, t > 9.4 ? pieces.userData.outer : Infinity);
      sparks.material.uniforms.uPx.value = px;
      const gather = smooth(T.gather - 0.5, T.gather + 0.6, t);
      core.visible = gather > 0 && t < 9.4; core.scale.setScalar(0.12 + 0.88 * smooth(T.gather - 0.5, 8.3, t));
      shell.visible = t > 8.2; shell.material.uniforms.power.value = smooth(8.2, 9.3, t) * (0.6 + 1.5 * Math.exp(-(((t - T.built) * 3) ** 2)));

      const w = idle * 0.055 - 0.5, turn = w - 0.6 * Math.sin(w), risen = smooth(8.3, END, t);
      sun.position.set(Math.sin(turn), 0.62, Math.cos(turn) * 0.8).normalize(); light.lerpVectors(first, sun.position, risen).normalize(); sun.position.copy(light).multiplyScalar(1.5);
      sun.scale.setScalar(0.62); sun.material.uniforms.power.value = show * risen; sun.visible = risen > 0.01;

      const g = glow.material.uniforms, taken = smooth(T.cut - 0.25, 1.9, t), blast = Math.exp(-(((t - T.hit) / (t < T.hit ? 0.22 : 0.5)) ** 2));
      const drawn = smooth(T.still, 6.7, t) * (1 - smooth(7.2, 8.6, t)), early = t < 2.6;
      glow.position.set(0, early ? taken * taken * 0.55 : 0, early ? taken * 1.4 : 0);
      glow.scale.setScalar(early ? 0.8 + taken * 0.45 : blast > drawn ? 2.4 + 2.2 * smooth(T.touch, 5.4, t) : 2.3);
      g.power.value = show * (early ? (1 + 0.9 * Math.exp(-(((t - 1.2) * 3.2) ** 2))) * (1 - smooth(1.7, 2.5, t)) : Math.max(blast * 1.5 + press * (t < T.hit ? 0.9 : 0), drawn)); g.rays.value = early ? 0.12 + 0.3 * taken : 0.65;
      if (early) g.tint.value.set(1, 0.62, 0.22); else if (blast > drawn) g.tint.value.set(1, 0.6, 0.34); else g.tint.value.set(0.2, 1, 0.45);
      glow.visible = g.power.value > 0.002; wood.material.uniforms.heart.value.set(glow.position.x, glow.position.y, glow.position.z, early ? g.power.value : 0);
      sky.material.uniforms.power.value = show * (0.3 * smooth(2.4, 3.8, t) + press * 0.6 - .63 * smooth(T.still - .3, 7.5, t));
      sky.visible = sky.material.uniforms.power.value > .012;

      const fall = (t - T.pod) / (T.land - T.pod);
      tail.visible = fall > 0 && fall < 1.25;
      if (tail.visible) {
        const k = Math.min(1, fall), far = 1 - k * k * (0.4 + 0.6 * k), end = site.x, up = site.y;
        tail.position.set(end + 2.5 * far + 0.5, up + 1.45 * far + 0.29, site.z + 0.12 + 0.2 * far); tail.rotation.z = Math.atan2(1.45, 2.5) + Math.PI; tail.scale.set(0.58, 0.035, 1);
        tail.material.uniforms.power.value = smooth(0, 0.15, fall) * (1 - smooth(1, 1.25, fall)) * 1.6;
      }
      shared.landed.value = t < T.land ? 0 : 1 + 7 * Math.exp(-(t - T.land) * 7) * (done ? 0 : 1);

      const after = Math.max(0, t - T.hit), rumble = press * (t < T.hit ? 1 : Math.exp(-after * 2.6)) + 0.35 * Math.exp(-(((t - T.land) * 9) ** 2));
      return {
        flash: .37 * smooth(T.hit - .18, T.hit, t) * Math.exp(-after * 5),
        shock: after > 0 && after < 1.5 ? [after * 1.15, Math.exp(-after * 1.9)] : [0, 0],
        shake: [Math.sin(t * 71) * rumble, Math.sin(t * 59 + 2) * rumble],
        dim: 1 - 0.55 * (1 - smooth(8.4, 9.6, t)) * show,
      };
    },
  };
}
