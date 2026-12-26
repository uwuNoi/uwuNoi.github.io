import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, PAINT, gauss, hue, seeded } from './glsl.js';
import { KIND, createMason } from './mason.js';
import { createPoints } from './points.js';

const TURN = Math.PI * 2, SHORE = -0.55, POOL_R = 2.15;
export const HEART = [0, 16, -40], RING = 10;
export const HUES = [0xb59cff, 0x5fd0e6, 0xffc46a, 0xff6f78].map((c) => new THREE.Color(c).convertSRGBToLinear().multiplyScalar(1.9));
const vec = (a) => `vec3(${a.map((v) => v.toFixed(3))})`;
const SIGNS = [
  [[[-0.62, -0.85], [-0.62, 0.3], [-0.3, 0.78], [0.3, 0.78], [0.62, 0.3], [0.62, -0.85]], [[0, -0.85], [0, 0.12]], [[-0.22, 0.12], [0, 0.36], [0.22, 0.12], [-0.22, 0.12]]],
  [[[0, -0.85], [0, 0.85]], [[-0.8, 0.42], [0, 0.62], [0.8, 0.42]], [[-0.8, 0.42], [-1, -0.2], [-0.58, -0.2], [-0.8, 0.42]], [[0.8, 0.42], [0.58, -0.2], [1, -0.2], [0.8, 0.42]], [[-0.36, -0.85], [0.36, -0.85]]],
  [[[-0.6, 0.85], [0.6, 0.85], [-0.6, -0.85], [0.6, -0.85], [-0.6, 0.85]], [[0, 0], [0, -0.52]]],
  [[[-0.98, -0.65], [-0.34, 0.45], [0, 0.0], [0.42, 0.85], [0.98, -0.65], [-0.98, -0.65]], [[0.18, 0.36], [0.42, 0.18], [0.64, 0.3]]],
  [[[-0.72, 0.6], [-0.5, -0.02], [0, -0.28], [0.5, -0.02], [0.72, 0.6], [-0.72, 0.6]], [[0, -0.28], [0, -0.8]], [[-0.42, -0.85], [0, -0.8], [0.42, -0.85]], [[-0.5, 0.28], [-0.18, 0.12], [0.16, 0.32], [0.52, 0.16]]],
  [[[-1, 0.62], [-0.36, 0.04], [0, 0.36], [0.36, 0.04], [1, 0.62]], [[-0.36, 0.04], [0, -0.3], [0.36, 0.04]], [[0, -0.3], [0, -0.85]], [[-0.78, 0.18], [-0.36, 0.04]], [[0.78, 0.18], [0.36, 0.04]]],
  [[[-0.42, 0.48], [-0.2, 0.86], [0.2, 0.86], [0.42, 0.48], [0.2, 0.1], [-0.2, 0.1], [-0.42, 0.48]], [[-0.62, 0.36], [-0.5, -0.2], [0, -0.1], [0.5, -0.2], [0.62, 0.36]], [[0, -0.1], [0, -0.5], [-0.34, -0.9]], [[0, -0.5], [0.34, -0.9]]],
  [[[0, -0.9], [0, 0.88]], [[0, 0.16], [-0.62, 0.62]], [[0, 0.16], [0.62, 0.62]], [[0, -0.28], [-0.76, 0.06]], [[0, -0.28], [0.76, 0.06]], [[-0.4, -0.9], [0, -0.66], [0.4, -0.9]]],
  [[[0, -0.55], [0, 0.42]], [[0, 0.12], [-0.8, 0.78], [-0.88, 0.02], [0, 0.12]], [[0, 0.12], [0.8, 0.78], [0.88, 0.02], [0, 0.12]], [[0, -0.1], [-0.6, -0.72], [0, -0.4]], [[0, -0.1], [0.6, -0.72], [0, -0.4]]],
  [[[0, -0.95], [0, 0.5]], [[-0.24, 0.42], [0, 0.95], [0.24, 0.42], [-0.24, 0.42]], [[-0.6, 0.02], [0.6, 0.02], [0, -0.62], [-0.6, 0.02]]],
  [[[-0.42, -0.92], [0.3, 0.72]], [[0.3, 0.72], [-0.22, 0.9], [-0.74, 0.5], [-0.92, 0]], [[0.3, 0.72], [-0.32, 0.5], [-0.92, 0]], [[0.3, 0.72], [0.62, 0.62]]],
  [[[0, 0.85], [0.7, 0.4], [0.52, -0.48], [0, -0.88], [-0.52, -0.48], [-0.7, 0.4], [0, 0.85]], [[-0.44, 0.2], [-0.12, 0.06]], [[0.12, 0.06], [0.44, 0.2]], [[-0.2, -0.42], [0.24, -0.32]]],
];
const AIR = `uniform float time, calm; ${NOISE} ${PAINT} const vec3 HEART = ${vec(HEART)};
  float trail(vec2 p, float k, float seed, float speed){ float r = length(p)*k, i = floor(r), f = fract(r)-.5, h = hash2(vec2(i,seed)), n = 1.+floor(hash2(vec2(i,seed+3.))*3.), a = (atan(p.x,p.y)+time*speed*(.5+h))/6.2831853+h*3., s = a*n, t = fract(s), j = mod(floor(s),n), len = .1+.62*hash2(vec2(i*7.+j,seed+5.)), w = .05+.13*hash2(vec2(i,seed+7.)), e = min(fwidth(r),1.);
    return smoothstep(0.,.02,t)*smoothstep(len,len-.015,t)*(.25+.75*t/len)*smoothstep(w+e,w-e*.3,abs(f))*step(.42,hash2(vec2(i,seed+9.)))*(.35+.9*hash2(vec2(i+j*13.,seed+11.)))/(1.+e*2.); }
  vec3 heaven(vec2 p, float full){ float r = length(p); vec3 c = mix(${hue(0x18257a)}, ${hue(0x070a2c)}, smoothstep(4.,46.,r)); float cloud = full > .5 ? fbm(vec3(p*.05,time*.01+3.)) : noise(p*.07+3.); c = mix(c, ${hue(0x2b52c8)}, smoothstep(.45,.8,cloud)*.6); c = mix(c, ${hue(0x4a2c9c)}, smoothstep(.55,.85,1.-cloud)*.4);
    vec3 glow = vec3(0.); float gate = smoothstep(6.6,9.4,r); float t = full > .5 ? trail(p,2.3,1.,.022)*.9 + trail(p,1.3,20.,.016)*.8 + trail(p,4.1,40.,.028)*.55 : noise(vec2(r*.55,3.))*.34; glow += mix(vec3(.35,.62,1.9), vec3(1.5,1.75,2.3), smoothstep(8.,40.,r)*.6+.25)*t*gate*(.5+.8*smoothstep(12.,30.,r))*mix(1.,.34,calm*smoothstep(13.,19.,r));
    float swirl = atan(p.y,p.x)*2.+log(r+.25)*4.6-time*.10; vec2 q = vec2(cos(swirl),sin(swirl)); float arms = fbm(vec3(q*1.25,r*.42)), dust = fbm(vec3(p*.62,time*.02)), fall = smoothstep(8.6,1.2,r); glow += (vec3(.42,.26,1.5)*smoothstep(.36,.74,arms)*1.5 + vec3(.9,.75,1.5)*smoothstep(.52,.8,arms)*1.2 + vec3(1.2,.62,.38)*smoothstep(.5,.75,dust)*smoothstep(.45,.7,arms)*.7)*fall;
    glow += vec3(2.4,2.3,3.)*exp(-r*r*.5)*1.6 + vec3(.6,.7,1.8)*exp(-r*.62)*1.2; if (full > .5) { vec2 g = p*2.3; float s = hash2(floor(g)); glow += vec3(1.3,1.4,1.9)*step(.955,s)*exp(-dot(fract(g)-.5,fract(g)-.5)*mix(70.,420.,fract(s*771.)))*(.62+.38*sin(time*(.6+s*2.)+s*90.))*(1.-smoothstep(9.,34.,r)*.7); }
    return paint(c)*.8+glow; }`;
const WORLD = 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }';

function buildFloor(detail) {
  const rnd = seeded(12), m = createMason(rnd, detail), { place, lathe, box, column, sweep, cliff, n1 } = m, wide = { sides: n1(76) + 20 };
  place(0, 0, 0); lathe(0, 0, [[5.6, -1.4], [5.6, -0.24], [5.5, -0.2], [5.05, -0.2], [5.05, -0.1], [4.7, -0.1], [4.7, 0]], KIND.stone, wide); lathe(0, 0, [[4.7, 0], [POOL_R + 0.5, 0]], KIND.ground, wide);
  lathe(0, 0, [[POOL_R + 0.5, 0], [POOL_R + 0.5, 0.1], [POOL_R + 0.36, 0.1], [POOL_R + 0.36, 0.2], [POOL_R + 0.1, 0.2], [POOL_R + 0.02, 0.1], [POOL_R, -0.1]], KIND.stone, wide); lathe(0, 0, [[POOL_R + 0.3, 0.202], [POOL_R + 0.22, 0.202]], KIND.gold, wide);
  lathe(0, 0, [[0.26, 0], [0.18, 0.16], [0.4, 0.3], [0.84, 0.44], [1.02, 0.6], [1.06, 0.66], [0.98, 0.66]], KIND.blue, { sides: n1(34) + 14 }); lathe(0, 0, [[1.07, 0.6], [1.1, 0.64], [1.07, 0.68], [0.98, 0.665]], KIND.gold, { sides: n1(34) + 14 });
  for (const s of [1, -1]) { sweep([[s * 0.7, 0.42, 0], [s * 1.12, 0.62, 0], [s * 1.3, 1.0, 0], [s * 1.18, 1.34, 0], [s * 1.36, 1.56, 0]], (t) => 0.1 - 0.075 * t, KIND.blue, 7); sweep([[s * 0.74, 0.5, 0.05], [s * 1.08, 0.7, 0.06], [s * 1.2, 1.0, 0.06], [s * 1.1, 1.3, 0.04]], 0.022, KIND.gold, 5); }
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TURN; if (Math.cos(a) > 0.72) continue; const x = Math.sin(a) * 4.85, z = Math.cos(a) * 4.85, tall = i % 5 === 2 ? 0.7 : i % 7 === 3 ? 1.15 : 2.1; place(x, -0.1, z, a); if (tall > 2) { column(0, 0, 0, tall, 0.13, KIND.stone, n1(10) + 4); } else lathe(0, 0, [[0.2, 0], [0.2, 0.12], [0.14, 0.18], [0.125, tall], [0.02, tall + 0.09]], KIND.stone, { sides: 9 }); }
  for (const [from, to] of [[1.98, 2.75], [3.53, 4.3]]) { place(0, 1.98, 0); lathe(0, 0, [[4.68, 0], [5.02, 0], [5.04, 0.2], [4.66, 0.2], [4.68, 0]], KIND.stone, { sides: n1(16) + 5, from: from + Math.PI / 2 + 0.35, to: to + Math.PI / 2 + 0.35 }); }
  for (const a of [0.86, -0.86, 2.36, -2.36]) { place(Math.sin(a) * 3.85, 0, Math.cos(a) * 3.85, a); lathe(0, 0, [[0.3, 0], [0.28, 0.09], [0.12, 0.14], [0.09, 0.5], [0.3, 0.66], [0.34, 0.74], [0.28, 0.74], [0.1, 0.66]], KIND.night, { sides: n1(12) + 6 }); lathe(0, 0, [[0.345, 0.7], [0.36, 0.73], [0.345, 0.76]], KIND.gold, { sides: n1(12) + 6 }); }
  for (let i = 0; i < n1(20) + 8; i++) { const s = rnd() < 0.5 ? 1 : -1, x = s * (8 + rnd() * 26), z = -6 - rnd() * 26, r = 0.16 + rnd() * 0.5; cliff(x, z, SHORE + 0.4 + rnd() ** 2 * 4.6, SHORE - 1, (a) => r * (1 + 0.2 * Math.sin(a * 3 + i)), { flare: 3 + rnd() * 5, bump: 0.42, sides: n1(12) + 9, rows: n1(5) + 4, cap: KIND.rock }); }
  return m.build();
}

export async function createVault(detail, pause) {
  const group = new THREE.Group(), time = { value: 0 }, near = { value: 0 }, calm = near, value = (v) => ({ value: v }), rnd = seeded(909);
  const add = (geometry, uniforms, vertexShader, fragmentShader, order = 0, extra = {}) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: { time, near, calm, ...uniforms }, vertexShader, fragmentShader, ...extra })); m.renderOrder = order; m.frustumCulled = false; group.add(m); return m; };
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  add(new THREE.PlaneGeometry(420, 260), {}, WORLD, `varying vec3 vP, vN; ${AIR} void main(){ vec2 p = vP.xy-HEART.xy; vec3 c = heaven(p, 1.), d = normalize(vP-cameraPosition); float el = asin(d.y), az = atan(d.x,-d.z), spike = pow(noise(vec2(az*17.,2.)),3.)*.3+pow(noise(vec2(az*41.,5.)),2.)*.07, roof = el-(.74+.04*sin(az*3.+1.)-spike*.8-.34*smoothstep(.35,1.05,abs(az))); vec3 rock = vec3(.006,.008,.03)*(1.+2.*noise(vec2(az*30.,el*18.)));
      gl_FragColor = vec4(mix(c, rock, smoothstep(-.006,.006,roof)) , 1.); }`, -20, { depthWrite: false, depthTest: false }).position.set(HEART[0], HEART[1], HEART[2] - 0.3);

  await pause();
  const line = new THREE.BufferGeometry(), lp = [], ls = [], lh = [], li = [], seats = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TURN; return [HEART[0] + Math.sin(a) * RING, HEART[1] + Math.cos(a) * RING, HEART[2]]; });
  SIGNS.forEach((sign, i) => { const [cx, cy, cz] = seats[i], S = 1.12, tint = HUES[Math.floor(i / 3)].toArray(); let run = 0; const total = sign.reduce((t, l) => t + l.slice(1).reduce((u, p, k) => u + Math.hypot(p[0] - l[k][0], p[1] - l[k][1]), 0), 0), dots = new Set();
    for (const l of sign) { for (let k = 0; k < l.length - 1; k++) { const [a, b] = [l[k], l[k + 1]].map((p) => [p[0] * S, p[1] * S]), d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, o = lp.length / 3, W = 0.2; for (const [p, s, u] of [[a, -1, run], [b, -1, run + d / S], [b, 1, run + d / S], [a, 1, run]]) { lp.push(cx + p[0] + nx * s * W, cy + p[1] + ny * s * W, cz); ls.push(s, u / total, i, 0); lh.push(...tint); } li.push(o, o + 1, o + 2, o, o + 2, o + 3); run += d / S; }
      for (const p of l) { const key = p.join(); if (dots.has(key)) continue; dots.add(key); const o = lp.length / 3, W = 0.34; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { lp.push(cx + p[0] * S + x * W, cy + p[1] * S + y * W, cz + 0.02); ls.push(x, y, i, 1); lh.push(...tint); } li.push(o, o + 1, o + 2, o, o + 2, o + 3); } } });
  line.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); line.setAttribute('part', new THREE.Float32BufferAttribute(ls, 4)); line.setAttribute('tint', new THREE.Float32BufferAttribute(lh, 3)); line.setIndex(li);
  const lit = value(new Float32Array(12)), born = value(1);
  add(line, { lit, born }, 'attribute vec4 part; attribute vec3 tint; varying vec4 vS; varying vec3 vT; varying float vL; uniform float lit[12]; void main(){ vS = part; vT = tint; vL = lit[int(part.z+.5)]; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec4 vS; varying vec3 vT; varying float vL; uniform float near, born; ${AIR}
    void main(){ float beat = .82+.18*sin(time*1.4+vS.z*2.3), here = smoothstep(vS.z/12.*.6,vS.z/12.*.6+.4,born); vec3 c; if (vS.w < .5) { float x = abs(vS.x), e = fwidth(vS.x), core = smoothstep(.16+e,.16-e*.4,x), draw = smoothstep(vS.y,vS.y+.05,here*1.06); c = (mix(vec3(.5,.7,1.5),vT*1.5+vec3(.5),vL)*core*(.6+.35*near+1.3*vL) + vT*exp(-x*x*9.)*(.1+.65*vL))*draw; float spark = exp(-sq((fract(time*.22+vS.z*.13)-vS.y)*16.)); c += vec3(1.6,1.5,1.2)*core*spark*(.4+1.6*vL); }
      else { float r = length(vS.xy), star = exp(-r*r*70.)*3.6+exp(-abs(vS.x)*16.)*exp(-abs(vS.y)*5.)*.9+exp(-abs(vS.y)*16.)*exp(-abs(vS.x)*5.)*.9; c = mix(vec3(1.1,1.2,1.7),vT*1.2+vec3(.6),.35+.65*vL)*star*(.55+.3*near+1.2*vL)*smoothstep(1.,.6,r)*here; } gl_FragColor = vec4(c*beat, 1.); }`, -9, light);

  add(new THREE.CircleGeometry(170, 64).rotateX(-Math.PI / 2), {}, WORLD, `varying vec3 vP, vN; ${AIR}
    float wave(vec2 q){ return noise(vec3(q*1.1,time*.22))*.6+noise(vec3(q*2.9+time*.12,time*.4))*.28+noise(vec3(q*7.,time*.7))*.12; }
    void main(){ if (vP.z < HEART.z) discard; vec3 to = vP-cameraPosition, v = normalize(to); float dist = length(to), e = .05+dist*.01, h = wave(vP.xz), k = .13/(1.+dist*.03); vec3 n = normalize(vec3((h-wave(vP.xz+vec2(e,0.)))/e*k, 1., (h-wave(vP.xz+vec2(0.,e)))/e*k*2.2)), r = reflect(v,n); r.y = abs(r.y)+.002; r.z = min(r.z,-.02);
      vec3 hit = vP+r*((HEART.z-vP.z)/r.z); float fres = .12+.88*pow(1.-max(0.,dot(-v,n)),3.); vec3 c = min(heaven(hit.xy-HEART.xy, 0.), vec3(2.2))*fres*.55; c += paint(${hue(0x0b1448)})*.6; float rim = length(vP.xz)-5.6; c += vec3(.5,.8,1.5)*exp(-sq((rim-.12-.06*sin(time+vP.x*2.))*9.))*.4*step(0.,rim); gl_FragColor = vec4(c*smoothstep(120.,60.,dist), 1.); }`, -1).position.y = SHORE;
  await pause();

  const floor = buildFloor(detail); await pause();
  add(floor, {}, `attribute vec4 info; varying vec4 vI; ${WORLD.replace('vP = w.xyz;', 'vP = w.xyz; vI = info;')}`, `varying vec4 vI; varying vec3 vP, vN; ${AIR}
    void main(){ int kind = int(vI.x+.5); vec3 to = vP-cameraPosition, v = -normalize(to), n = normalize(vN), g = normalize(cross(dFdx(vP),dFdy(vP))); if (dot(g,v) < 0.) g = -g; if (kind == ${KIND.rock}) n = g; else if (dot(n,g) < 0.) n = -n; float r = length(vP.xz), a = atan(vP.x,vP.z), grain = .9+.2*noise(vP*6.); vec3 c = ${hue(0x8f9fd2)}, glow = vec3(0.); float gloss = .15;
      if (kind == ${KIND.stone}) c = mix(${hue(0x8c9cd0)}, ${hue(0xaab6de)}, fract(vI.w*5.3)*.4+.3); else if (kind == ${KIND.blue}) { c = ${hue(0x4e63ad)}; gloss = .6; } else if (kind == ${KIND.night}) c = ${hue(0x3a4378)}; else if (kind == ${KIND.rock}) c = ${hue(0x1c244f)};
      else if (kind == ${KIND.gold}) { c = ${hue(0xe0b25a)}; gloss = 1.2; glow = vec3(.5,.3,.08)*.5; }
      else if (kind == ${KIND.ground}) { float e = fwidth(r), ring = 0.; for (int i=0;i<4;i++) ring = max(ring, smoothstep(.018+e,.018-e*.3,abs(r-(2.95+.52*float(i))))); float seg = a/6.2832*24., s = abs(fract(seg)-.5)/24.*6.2832*r, slab = smoothstep(.016+e,.008,s)*.5, ray = step(3.52,r)*step(r,3.94)*smoothstep(.013+e,.004,abs(length(vec2((fract(seg*.5)-.5)*6.2832*r/12.,r-3.73))-.13)); c = mix(${hue(0x6f80bd)}, ${hue(0x8b9ad0)}, hash2(vec2(floor(seg),floor((r-2.95)/.52)))); c *= 1.-slab*.4; c = mix(c, ${hue(0xe2bd72)}, max(ring,ray)*.85); glow = vec3(.9,.6,.2)*max(ring,ray)*(.14+.12*sin(time*.8-r*3.)); gloss = .4; }
      vec3 heart = normalize(HEART-vP), refl = reflect(-heart,n); float moon = max(0.,dot(n,heart)), pool = exp(-max(r-2.,0.)*1.25)*smoothstep(2.6,.2,vP.y); vec3 l = ${hue(0x3d4c9c)}*(.5+.35*n.y)*1.2 + vec3(.62,.72,1.15)*moon*.85 + vec3(.3,.62,1.1)*pool*(.35+.4*max(0.,dot(n,normalize(vec3(-vP.x,.6,-vP.z)))));
      for (int i=0;i<4;i++) { float b = i == 0 ? .86 : i == 1 ? -.86 : i == 2 ? 2.36 : -2.36; vec3 f = vec3(sin(b)*3.85,.95,cos(b)*3.85)-vP; float d = length(f); l += vec3(1.5,.72,.26)*(.35+.65*max(0.,dot(n,f/d)))/(1.+d*d*2.6)*(1.+.12*sin(time*7.+float(i)*4.)); }
      c = c*grain*l; float rim = pow(1.-max(0.,dot(n,v)),3.); c += vec3(.35,.45,.95)*rim*.3*(.3+moon) + vec3(.8,.9,1.4)*gloss*pow(max(0.,dot(refl,v)),24.); float mist = 1.-exp(-max(length(to)-14.,0.)*.02); c = mix(c, ${hue(0x141d5c)}, mist*.8); gl_FragColor = vec4(paint(c)+glow, 1.); }`, 0, { side: THREE.DoubleSide });

  add(new THREE.CircleGeometry(POOL_R + 0.04, 72).rotateX(-Math.PI / 2), {}, 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec2 p; ${AIR}
    void main(){ float r = length(p)/${POOL_R.toFixed(2)}, a = atan(p.y,p.x), swirl = a*2.+log(r+.05)*4.2+time*.5; vec2 q = vec2(cos(swirl),sin(swirl)); float arms = fbm(vec3(q*1.3,r*4.2-time*.1)), fine = fbm(vec3(q*3.2,r*9.+time*.18)); vec3 c = mix(vec3(.02,.05,.26), vec3(.10,.42,1.25), smoothstep(.34,.68,arms)); c += vec3(.5,.95,1.5)*smoothstep(.54,.8,fine)*smoothstep(1.,.3,r); c = mix(c, vec3(1.5,1.,.42), smoothstep(.56,.76,arms*.6+fine*.5)*.7); c += vec3(1.2,1.4,2.)*exp(-r*r*9.)*.8; c *= .5+.6*smoothstep(1.,.8,r); gl_FragColor = vec4(c, 1.); }`, 1).position.y = 0.07;
  add(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), {}, 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec2 p; ${AIR} void main(){ float r = length(p), a = atan(p.y,p.x)*3.+r*7.-time*1.1, w = fbm(vec3(cos(a),sin(a),r*3.-time*.3)); gl_FragColor = vec4(mix(vec3(.5,.62,1.7), vec3(2.2,1.95,1.9), smoothstep(.35,.75,w)*smoothstep(1.,.1,r)+exp(-r*r*7.)), 1.); }`, 1).position.y = 0.61;
  add(new THREE.PlaneGeometry(2.6, 9).translate(0, 4.5, 0), {}, 'varying vec2 p; void main(){ p = vec2(position.x/1.3,position.y/9.); vec4 c = modelViewMatrix*vec4(0.,position.y,0.,1.); c.x += position.x; gl_Position = projectionMatrix*c; }', `varying vec2 p; ${AIR} void main(){ float w = exp(-p.x*p.x*(6.+p.y*14.)), run = noise(vec2(p.x*6.,p.y*7.-time*.7)); gl_FragColor = vec4(mix(vec3(1.5,1.25,.9),vec3(.35,.6,1.6),p.y)*w*(.35+.6*run)*pow(1.-p.y,1.8)*smoothstep(1.,.6,abs(p.x))*.62, 1.); }`, 4, { ...light, side: THREE.DoubleSide }).position.y = 0.6;

  const flame = new THREE.BufferGeometry(), at = [], seat = [], tint = [], idx = [];
  for (let i = 0; i < 16; i++) { const fire = i > 11, a = fire ? [0.86, -0.86, 2.36, -2.36][i - 12] : (i / 12) * TURN; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(x, y, 0); seat.push(a, i, fire ? 3.85 : 1.62, fire ? 0 : 1); tint.push(...(fire ? [2.2, 0.72, 0.16] : HUES[Math.floor(i / 3)].toArray())); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  flame.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); flame.setAttribute('seat', new THREE.Float32BufferAttribute(seat, 4)); flame.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); flame.setIndex(idx);
  add(flame, {}, 'attribute vec4 seat; attribute vec3 tint; varying vec2 p; varying vec3 vH; varying float vS; uniform float time; void main(){ p = position.xy; vH = tint; vS = seat.y; float a = seat.x+time*.16*seat.w; vec3 c = vec3(sin(a)*seat.z,mix(1.02,.95+.12*sin(time*.9+seat.y*1.7),seat.w),cos(a)*seat.z); vec4 mv = modelViewMatrix*vec4(c,1.); mv.xy += position.xy*mix(vec2(.34,.46),vec2(.44,.62),seat.w); gl_Position = projectionMatrix*mv; }',
    `varying vec2 p; varying vec3 vH; varying float vS; ${AIR} void main(){ vec2 q = p; q.y += .35; float lick = noise(vec2(q.x*2.+vS*7.,q.y*2.2-time*1.5))-.5; q.x += lick*.34*smoothstep(-.1,.9,q.y); float w = .33*sqrt(max(0.,1.-q.y*.92))*smoothstep(-.42,.05,q.y)+.001, body = smoothstep(1.15,.15,abs(q.x)/w)*smoothstep(-.4,-.15,q.y)*smoothstep(1.12,.5,q.y);
      float core = smoothstep(.75,.0,abs(q.x)/w)*smoothstep(.75,-.1,q.y)*body, r = length(p*vec2(.72,1.)+vec2(0.,.2)); gl_FragColor = vec4((vH*body*.95+vec3(1.6,1.45,1.15)*core*1.25+vH*exp(-r*r*7.)*.22)*smoothstep(1.,.75,max(abs(p.x),abs(p.y))), 1.); }`, 5, light);
  const dust = createPoints(Math.round(80 + 320 * detail), () => ({ pos: [gauss(rnd) * 6, rnd() * 11, gauss(rnd) * 6], size: 0.025 + 0.035 * rnd() ** 3, tint: (rnd() < 0.6 ? [0.5, 0.75, 1.9] : [1.7, 1.2, 0.6]).map((c) => c * (0.3 + rnd() * 0.8)) }), { grow: 1, max: 11, extraVert: 'pos.y = mod(position.y+uTime*(.05+.06*fract(position.x*5.)),11.); pos.x += sin(uTime*.2+position.z*3.)*.5; col *= smoothstep(0.,1.,pos.y)*smoothstep(11.,8.,pos.y)*(.6+.4*sin(uTime*1.5+position.z*20.));' });
  dust.renderOrder = 6; group.add(dust);

  return { group, seats, update(clock, px, close, shown, glow) { time.value = clock; near.value = close; born.value = shown; lit.value.set(glow); dust.material.uniforms.uPx.value = px; dust.material.uniforms.uTime.value = clock; } };
}
