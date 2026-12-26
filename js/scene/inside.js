import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, film, gauss, seeded, smooth } from './glsl.js';
import { createPoints } from './points.js';
import { DEVICE, buildGiant } from './giant.js';
import { KIND, POOL, POOL_R, TIERS, buildCity } from './city.js';

const TURN = Math.PI * 2, FOV = 45, FAR = -9.5, RING = 5.1;
const SUN = [DEVICE[0], DEVICE[1] - 1.2, FAR + DEVICE[2]], HALO = [0, SUN[1], FAR + 2.9];
const ink = (hex) => { const c = [16, 8, 0].map((k) => (hex >> k) & 255); return vec(Math.max(...c) > 192 ? c.map((v) => (v / 255) ** 2.2 * 1.25) : film(hex)); };
const vec = (a) => `vec3(${a.map((v) => v.toFixed(3))})`;
const HUES = [0xb59cff, 0x5fd0e6, 0xffc46a, 0xff6f78].map((c) => new THREE.Color(c).convertSRGBToLinear().multiplyScalar(1.9));
const VIEWS = {
  inside: { look: [0, 6.4, 0], from: [0, 1.3, 28], fit: [6.3, 10.9] },
  okhema: { look: [0, 2.9, 0], from: [3.6, 1.5, 9.6], fit: [4.6, 3.1] },
  titans: { look: [0, SUN[1] - 0.1, HALO[2]], from: [0, -2.6, 14.5], fit: [6.2, 6.1] },
  journey: { look: [0, 0.35, POOL[2] - 0.2], from: [0.6, 3.9, 6.2], fit: [3.1, 2.1] },
};

const AIR = `uniform float time, clear; const vec3 SUN = ${vec(SUN)}; ${NOISE}
  vec3 air(vec3 d){ float up = d.y, near = max(0., dot(normalize(vec3(d.x,0.,d.z)), vec3(0.,0.,-1.)));
    vec3 c = mix(${ink(0x10182f)}, ${ink(0x050713)}, smoothstep(-.02,.45,up)); c += ${ink(0x2c2350)}*exp(-max(up,0.)*8.)*.5;
    c += ${ink(0xb0763a)}*exp(-max(up,0.)*5.)*pow(near,16.)*.42; return c; }
  vec3 fog(vec3 c, vec3 to){ float l = length(to); return mix(c, air(to/max(l,1e-4)), 1.-exp(-max(l-clear,0.)*.0165)); }
  float tideAt(float a){ return smoothstep(.1,.42,abs(a)); }`;
const WORLD = 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }';
const BILL = 'varying vec2 p; uniform float size; void main(){ p = position.xy; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); c.xy += position.xy*size; gl_Position = projectionMatrix*c; }';

export async function createInside(tier, pause) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400), detail = tier.ring;
  const time = { value: 0 }, power = { value: 1 }, clear = { value: 9 }, value = (v) => ({ value: v });
  const add = (geometry, uniforms, vertexShader, fragmentShader, order, extra = {}) => {
    const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: { time, power, clear, ...uniforms }, vertexShader, fragmentShader, ...extra }));
    m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m;
  };
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  add(new THREE.SphereGeometry(180, 32, 20), {}, 'varying vec3 d; void main(){ d = position; vec4 c = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = c.xyww; }', `varying vec3 d; ${AIR}
    void main(){ vec3 v = normalize(d); float up = v.y, a = atan(v.x,-v.z); vec3 c = air(v);
      vec3 q = v*2.1; float flow = fbm(q+vec3(0.,time*.006,2.)), veil = fbm(q*1.7+flow*1.6+vec3(time*.008,0.,5.));
      c += (${ink(0x40397c)}*smoothstep(.44,.8,veil)*.36 + ${ink(0x1f4f74)}*smoothstep(.45,.85,flow)*.36)*smoothstep(-.02,.32,up);
      float band = v.y*.82+v.x*.5-.36; c += ${ink(0x55588c)}*exp(-sq(band*4.4))*smoothstep(.36,.75,fbm(v*4.6+3.))*.4;
      float tide = up-.045-.11*fbm(vec3(a*3.2+time*.012,up*3.-time*.02,1.))*smoothstep(.12,.75,abs(a)) + .012*noise(vec2(a*40.+time*.2,time*.3)), in1 = smoothstep(.016,-.016,tide);
      c = mix(c, ${ink(0x05050e)}, in1*.92*tideAt(a)); c += ${ink(0x6a2348)}*exp(-sq(tide*80.))*smoothstep(.25,.7,abs(a))*(.25+.5*noise(vec2(a*9.-time*.1,3.)));
      gl_FragColor = vec4(c, 1.); }`, -20, { side: THREE.BackSide, depthWrite: false, depthTest: false });

  const rnd = seeded(404);
  const stars = createPoints(Math.round(500 + 1500 * detail), () => { const a = rnd() * TURN, y = 0.04 + 0.96 * rnd(), r = Math.sqrt(1 - y * y), b = 0.16 + 1.5 * rnd() ** 7; return { pos: [Math.cos(a) * r * 170, y * 170, Math.sin(a) * r * 170], size: 0.34 + 0.75 * rnd() ** 5, tint: (rnd() < 0.7 ? [0.75, 0.86, 1.15] : [1.2, 0.95, 0.7]).map((c) => c * b) }; },
    { grow: 1, max: 9, extraVert: 'col *= .7+.3*sin(uTime*(.6+fract(position.x)*1.6)+position.z);' });
  stars.renderOrder = -19; stars.material.depthTest = false; scene.add(stars);

  add(new THREE.PlaneGeometry(2, 2), { size: value(15) }, BILL, `varying vec2 p; uniform float power; ${AIR}
    void main(){ float r = length(p); if (r > 1.) discard; float a = atan(p.x,p.y), rays = pow(noise(vec2(a*5.+time*.015,1.))*.6+noise(vec2(a*13.-time*.02,4.))*.4, 1.6);
      vec3 c = ${ink(0xffb765)}*(exp(-r*7.5)*1.1 + exp(-r*3.1)*.75*rays) + ${ink(0x8a5a6e)}*exp(-r*3.4)*.2; gl_FragColor = vec4(c*power*smoothstep(1.,.55,r), 1.); }`, -18, { ...light, depthTest: false }).position.set(...SUN);

  const chosen = value(-1), hover = value(-1), near = value(0);
  const halo = add(new THREE.PlaneGeometry(RING * 2.5, RING * 2.5), { near }, 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec2 p; uniform float near, power; ${AIR}
    float line(float d, float w){ float e = fwidth(d); return 1.-smoothstep(w, w+e*1.4, abs(d)); }
    void main(){ float r = length(p)/${RING.toFixed(2)}, a = atan(p.x,p.y); if (r > 1.22 || r < .7) discard; float slot = abs(fract(a/6.2831853*12.+.5)-.5)*6.2831853/12.*r, gap = smoothstep(.055,.1,slot);
      float grain = .45+.75*smoothstep(.3,.7,noise(vec2(a*9.+time*.12,r*30.))), c = line(r-1.,.0022)*gap + line(r-1.105,.0012)*.5 + line(r-.9,.0009)*.35;
      float k = a/6.2831853*96.; c += line((fract(k+.5)-.5)/96.*6.2831853*r,.0016)*step(abs(r-1.122),mod(floor(k+.5),8.) == 4. ? .034 : .014)*.6;
      gl_FragColor = vec4(${ink(0xe8c792)}*c*grain*mix(.42,1.05,near)*power, 1.); }`, -10, { ...light, side: THREE.DoubleSide });
  halo.position.set(...HALO);
  const titans = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TURN; return [HALO[0] + Math.sin(a) * RING, HALO[1] + Math.cos(a) * RING, HALO[2] + 0.05]; });
  const sparks = titans.map((at, i) => {
    const m = add(new THREE.PlaneGeometry(2, 2), { size: value(1), tint: value(HUES[Math.floor(i / 3)]), lit: value(0), seat: value(i), near }, BILL, `varying vec2 p; uniform vec3 tint; uniform float lit, near, power, seat; ${AIR}
      void main(){ vec2 q = abs(p); float r = length(p), beat = .86+.14*sin(time*1.3+seat*2.3); if (r > 1.) discard; float reach = 5.6-2.6*lit;
        float star = exp(-q.x*(46.-14.*lit))*exp(-q.y*reach)+exp(-q.y*(46.-14.*lit))*exp(-q.x*(reach+1.2)); vec3 c = vec3(1.,.98,.95)*exp(-r*r*620.)*5. + tint*(exp(-r*r*46.)*1.5 + star*2. + exp(-r*6.)*(.2+.45*lit));
        float ring = exp(-sq((r-.36)*46.))*lit*.8; gl_FragColor = vec4((c+tint*ring)*beat*(.62+.3*near+.75*lit)*power*smoothstep(1.,.7,r), 1.); }`, -9, light);
    m.position.set(...at); return m;
  });
  await pause();

  const giant = add(await buildGiant(detail, pause), {}, WORLD.replace('varying vec3 vP, vN;', 'varying vec3 vP, vN, vL;').replace('vP = w.xyz;', 'vP = w.xyz; vL = position;'), `varying vec3 vP, vN, vL; uniform float power; ${AIR}
    void main(){ vec3 n = normalize(vN), to = vP-cameraPosition, v = -normalize(to), l = SUN-vP; float d = length(l); l /= d;
      float rough = fbm(vL*2.3), fine = noise(vL*15.); n = normalize(n+(vec3(noise(vL*7.),noise(vL*7.+9.),noise(vL*7.+17.))-.5)*.34);
      vec3 stone = mix(${ink(0x474b62)}, ${ink(0x9a97a6)}, smoothstep(.3,.72,rough))*(.82+.3*fine);
      float key = max(0.,dot(n,l)), wrap = max(0.,dot(n,l)*.5+.5), fall = 1./(1.+d*d*.055), rim = pow(1.-max(0.,dot(n,v)),3.);
      vec3 c = stone*(${ink(0x3a4a86)}*(.45+.55*n.y)*1.1 + ${ink(0xffb870)}*(key*5.2+wrap*wrap*.6)*fall*power + ${ink(0xffa65c)}*max(0.,-n.y*.5+.6)*exp(-max(vL.y,0.)*.34)*.3);
      c += ${ink(0xffbd78)}*rim*(.1+.9*smoothstep(-.2,.7,l.y*n.y+n.x*l.x))*fall*4.*power + ${ink(0x5a70b0)}*rim*.12;
      float vein = abs(noise(vL*1.15+fbm(vL*2.1)*1.5)-.5), low = noise(vL*.6+4.)-.6*smoothstep(8.9,9.6,vL.y)*(1.-smoothstep(1.,1.5,abs(vL.x))); float crack = smoothstep(.021,.0,vein)*smoothstep(.42,.62,low); c = mix(c, c*.35, smoothstep(.05,.0,vein)*smoothstep(.42,.62,low)*.6);
      c += ${ink(0xffb04a)}*crack*(.55+.35*sin(time*.7+vL.y*1.6))*2.2; c *= mix(.35,1.,smoothstep(-.5,3.2,vP.y));
      gl_FragColor = vec4(fog(c, to), 1.); }`, 0);
  giant.position.set(0, -1.2, FAR);

  const engine = new THREE.Group(); engine.position.set(...SUN); scene.add(engine);
  const metal = `varying vec3 vP, vN; uniform float power; ${AIR} void main(){ vec3 n = normalize(vN), to = vP-cameraPosition, v = -normalize(to), l = normalize(SUN-vP); float face = max(0.,dot(n,l)), rim = pow(1.-abs(dot(n,v)),2.5);
    vec3 c = ${ink(0x8a6432)}*.28 + ${ink(0xffd08a)}*(face*3.4+rim*1.2+pow(max(0.,dot(reflect(-l,n),v)),12.)*2.)*power; gl_FragColor = vec4(fog(c, to), 1.); }`;
  const rings = [[1.62, 0.075, 0.3], [1.9, 0.05, 1.2], [2.16, 0.085, -0.4]].map(([r, w, tip], i) => { const m = add(new THREE.TorusGeometry(r, w, 8, Math.round(40 + 60 * detail)), {}, WORLD, metal, 1); m.rotation.set(tip, i * 0.9, 0); engine.add(m); return m; });
  const orb = add(new THREE.PlaneGeometry(2, 2), { size: value(3.3) }, BILL, `varying vec2 p; uniform float power; ${AIR}
    void main(){ float r = length(p)*3.3; if (r > 3.3) discard; float a = atan(p.x,p.y), edge = smoothstep(1.06,.98,r), boil = fbm(vec3(p*5.,time*.12)); vec3 c = mix(${ink(0xffc46a)}*4.5, vec3(9.,7.6,5.4), smoothstep(1.05,.2,r+boil*.5-.2))*edge;
      float o = max(r-1.,0.), ray = noise(vec2(a*4.+time*.05,r*.7-time*.12)); c += ${ink(0xffb25a)}*(exp(-o*2.7)*(1.+.9*ray)+exp(-o*9.)*3.)*smoothstep(.94,1.02,r); gl_FragColor = vec4(c*power*smoothstep(3.3,2.2,r), 1.); }`, 3, light);
  orb.position.set(...SUN);
  await pause();

  add(buildCity(detail), { view: value(0) }, `attribute vec4 info; varying vec4 vI; ${WORLD.replace('vP = w.xyz;', 'vP = w.xyz; vI = info;')}`, `varying vec4 vI; varying vec3 vP, vN; uniform float power; ${AIR}
    void main(){ vec3 n = normalize(vN), to = vP-cameraPosition, v = -normalize(to), at = vP; if (dot(n,v) < 0.) n = -n; int kind = int(vI.x+.5); float s = vI.w, r = length(at.xz), grain = .9+.2*noise(at*14.);
      vec3 lamp = normalize(vec3(-9.,13.,8.)-at), back = normalize(SUN-at); float key = max(0.,dot(n,lamp)), rim = pow(1.-max(0.,dot(n,v)),4.);
      vec3 base = ${ink(0xbcb3a6)}*mix(.72,1.05,fract(s*7.3)), glow = vec3(0.); float low = 1.;
      if (kind == ${KIND.house}) { base = mix(base, ${ink(0xb0906f)}, step(.6,fract(s*31.))*.6)*mix(.5,1.,smoothstep(0.,.16,vI.z)); vec2 q = vI.yz/vec2(.075,.12), c = floor(q), f = fract(q)-.5; float on = step(.42,hash2(c+floor(s*91.))), hole = smoothstep(.3,.24,abs(f.x))*smoothstep(.34,.28,abs(f.y+.02)); hole *= smoothstep(.55,.2,fwidth(q.x)+fwidth(q.y))*.999+.001;
        float far = smoothstep(.2,.55,fwidth(q.x)+fwidth(q.y)); base *= 1.-.55*hole; glow = ${ink(0xffb55a)}*(hole*on*3.2+far*.3)*(.75+.25*sin(time*.6+s*40.+c.x)); }
      else if (kind == ${KIND.roof}) { base = mix(${ink(0xa35a3c)}, ${ink(0xb98848)}, step(.55,fract(s*17.)))*(.82+.25*smoothstep(.3,.7,abs(fract(vI.y*26.)-.5)*2.)); }
      else if (kind == ${KIND.dome}) { base = mix(${ink(0xc99a4a)}, ${ink(0x5f9a94)}, step(.62,fract(s*13.))); glow = ${ink(0xffcf8a)}*pow(max(0.,dot(reflect(-lamp,n),v)),24.)*1.6; }
      else if (kind == ${KIND.tree}) base = ${ink(0x2f4a36)};
      else if (kind == ${KIND.rock}) { base = mix(${ink(0x26242e)}, ${ink(0x5c5352)}, smoothstep(.3,.7,fbm(at*3.4))); low = smoothstep(-.4,.4,at.y); }
      else if (kind == ${KIND.arcade}) { vec2 q = vec2(vI.y/.27, 0.); float x = fract(q.x)-.5, tall = fract((vI.z-.2)/.72); float arch = smoothstep(.31,.27,abs(x))*smoothstep(.06,.1,tall)*(1.-smoothstep(.56,.6,tall+x*x*1.6)); base *= mix(.55,.95,smoothstep(.0,.5,tall))*(1.-.5*arch); glow = ${ink(0xffa850)}*arch*(.5+1.7*step(.35,hash2(vec2(floor(q.x),floor(vI.z*1.4)))))*(.5+.6*(1.-tall)); }
      else if (kind == ${KIND.floor}) { base = ${ink(0x8f8474)}*(.86+.14*step(.08,fract(at.x*9.))*step(.08,fract(at.z*9.))); glow = ${ink(0xffa24a)}*.05; }
      else if (kind == ${KIND.ruin}) { base = ${ink(0x34344a)}; low = smoothstep(-.1,.8,at.y); }
      bool dark = kind == ${KIND.ruin} || kind == ${KIND.rock}; float lit = dark ? .32 : 1.;
      vec3 c = base*grain*(${ink(0x34407a)}*(.5+.5*n.y)*.9 + ${ink(0xffd3a0)}*(key*1.45+.02)*lit*power + ${ink(0xffb166)}*max(0.,dot(n,back))*1.3*power + ${ink(0xffa24a)}*max(0.,-n.y*.4+.5)*.16*lit);
      c += ${ink(0xffc68a)}*rim*max(0.,.3+back.y*n.y)*.45*power + glow;
      float pool = length(at.xz-vec2(${POOL[0].toFixed(1)},${POOL[2].toFixed(1)})); c += base*${ink(0x6fc4ff)}*exp(-max(pool-1.8,0.)*2.2)*.8; c *= mix(.25,1.,low);
      gl_FragColor = vec4(fog(c, to), 1.); }`, 0, { side: THREE.DoubleSide });
  await pause();

  add(new THREE.CircleGeometry(170, 72).rotateX(-Math.PI / 2), {}, WORLD, `varying vec3 vP, vN; uniform float power; ${AIR}
    float swell(vec2 q){ return fbm(vec3(q*.42,time*.09))*1.2+noise(vec3(q*1.9+time*.1,time*.25))*.3+noise(vec3(q*5.2-time*.16,time*.4))*.09; }
    void main(){ vec3 to = vP-cameraPosition, v = normalize(to); vec2 q = vP.xz; float dist = length(to), e = .04+dist*.004, h = swell(q), k = 1./(1.+dist*.035);
      vec3 n = normalize(vec3(-(swell(q+vec2(e,0.))-h)/e*.4*k, 1., -(swell(q+vec2(0.,e))-h)/e*.4*k)), r = reflect(v,n); r.y = abs(r.y); float fres = .03+.97*pow(1.-max(0.,dot(-v,n)),5.);
      vec3 c = ${ink(0x04050c)} + air(r)*fres*.85; float city = length(q);
      vec3 l = normalize(SUN-vP); float path = pow(max(0.,dot(r,l)),130.)*2.4+pow(max(0.,dot(r,l)),9.)*.05, block = smoothstep(1.,3.4,abs(q.x)+max(0.,-q.y-3.)*.4); c += ${ink(0xffb566)}*path*1.6*power*mix(.3,1.,block);
      c += ${ink(0xffa04c)}*exp(-max(city-4.6,0.)*.55)*(.035+1.7*pow(max(0.,1.-abs(n.x*5.)),3.)*fres+.1*max(0.,n.z))*power;
      vec2 w = q*.2+vec2(fbm(vec3(q*.11,time*.03)),fbm(vec3(q*.11+7.,time*.03)))*2.4; float vein = 1.-abs(2.*fbm(vec3(w,time*.04))-1.), ward = smoothstep(7.,13.,city), creep = smoothstep(.8,.97,vein)*ward;
      c = mix(c, ${ink(0x020206)}, ward*.62*smoothstep(.35,.6,noise(w))); c += (${ink(0x521a3c)}*creep*.3 + ${ink(0xc04a70)}*smoothstep(.965,.998,vein)*ward*.34)*(.45+.55*sin(time*.5+w.x*3.))*exp(-dist*.02);
      float shore = city-4.3*1.1-.16*sin(atan(q.y,q.x)*5.+1.)-.1*noise(q*3.+time*.2), foam = exp(-sq((shore-.12-.07*sin(time*.6))*8.)); c += ${ink(0xd8c6a4)}*foam*(.25+.6*noise(q*9.+time*.3))*.5*power;
      c = mix(c, ${ink(0x05050e)}, tideAt(atan(v.x,-v.z))*smoothstep(26.,95.,dist)*.92); gl_FragColor = vec4(mix(fog(c, to), c, tideAt(atan(v.x,-v.z))*.9), 1.); }`, 0);

  add(new THREE.CircleGeometry(POOL_R + 0.04, 72).rotateX(-Math.PI / 2), { near: value(0) }, 'varying vec2 p; varying vec3 vP; void main(){ p = position.xz; vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', `varying vec2 p; varying vec3 vP; ${AIR}
    void main(){ float r = length(p)/${POOL_R.toFixed(2)}, a = atan(p.y,p.x), swirl = a*2.+log(r+.05)*4.2+time*.55; vec2 q = vec2(cos(swirl),sin(swirl)); float arms = fbm(vec3(q*1.3,r*4.2-time*.1)), fine = fbm(vec3(vec2(cos(swirl*1.),sin(swirl*1.))*3.2,r*9.+time*.18));
      vec3 c = mix(${ink(0x07143c)}, ${ink(0x1e6fc0)}, smoothstep(.34,.68,arms)); c += ${ink(0x8fe0ff)}*smoothstep(.56,.8,fine)*smoothstep(1.,.3,r)*.7 ; c = mix(c, ${ink(0xffb648)}*1.3, smoothstep(.55,.74,arms*.6+fine*.5)*.8);
      c += vec3(1.,.95,.82)*(exp(-r*r*46.)*3.2+exp(-r*6.)*.4); c += ${ink(0xffd48c)}*exp(-sq((r-.8)*30.))*.35*(.6+.5*sin(a*12.-time)); c *= .55+.55*smoothstep(1.,.8,r);
      gl_FragColor = vec4(c, 1.); }`, 1).position.set(POOL[0], 0.03, POOL[2]);
  add(new THREE.PlaneGeometry(1.7, 5.4).translate(0, 2.7, 0), {}, 'varying vec2 p; void main(){ p = vec2(position.x/.85,position.y/5.4); vec4 c = modelViewMatrix*vec4(0.,position.y,0.,1.); c.x += position.x; gl_Position = projectionMatrix*c; }', `varying vec2 p; uniform float power; ${AIR}
    void main(){ float w = exp(-p.x*p.x*(9.+p.y*10.)), run = noise(vec2(p.x*5.,p.y*5.-time*.5)); gl_FragColor = vec4(mix(${ink(0xffdfa0)},${ink(0x6fb8ff)},p.y)*w*(.3+.5*run)*pow(1.-p.y,2.2)*smoothstep(1.,.6,abs(p.x))*.3*power, 1.); }`, 4, { ...light, side: THREE.DoubleSide }).position.set(POOL[0], 0.05, POOL[2]);

  const flame = new THREE.BufferGeometry(), at = [], seat = [], hue = [], idx = [];
  for (let i = 0; i < 12; i++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(x, y, 0); seat.push((i / 12) * TURN, i); hue.push(...HUES[Math.floor(i / 3)].toArray()); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  flame.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); flame.setAttribute('seat', new THREE.Float32BufferAttribute(seat, 2)); flame.setAttribute('hue', new THREE.Float32BufferAttribute(hue, 3)); flame.setIndex(idx);
  add(flame, {}, `attribute vec2 seat; attribute vec3 hue; varying vec2 p; varying vec3 vH; varying float vS; uniform float time; void main(){ p = position.xy; vH = hue; vS = seat.y; float a = seat.x+time*.16; vec3 c = vec3(sin(a)*1.52,.62+.1*sin(time*.9+seat.y*1.7),cos(a)*1.52); vec4 mv = modelViewMatrix*vec4(c,1.); mv.xy += position.xy*vec2(.36,.5); gl_Position = projectionMatrix*mv; }`,
    `varying vec2 p; varying vec3 vH; varying float vS; uniform float power; ${AIR} void main(){ vec2 q = p; q.y += .35; float lick = noise(vec2(q.x*2.+vS*7.,q.y*2.2-time*1.5))-.5; q.x += lick*.34*smoothstep(-.1,.9,q.y); float w = .33*sqrt(max(0.,1.-q.y*.92))*smoothstep(-.42,.05,q.y)+.001, body = smoothstep(1.15,.15,abs(q.x)/w)*smoothstep(-.4,-.15,q.y)*smoothstep(1.12,.5,q.y);
      float core = smoothstep(.75,.0,abs(q.x)/w)*smoothstep(.75,-.1,q.y)*body, r = length(p*vec2(.72,1.)+vec2(0.,.2)); gl_FragColor = vec4((vH*body*.95+vec3(1.6,1.45,1.15)*core*1.25+vH*exp(-r*r*7.)*.2)*smoothstep(1.,.75,max(abs(p.x),abs(p.y))), 1.); }`, 5, { ...light }).position.set(...POOL);

  const embers = createPoints(Math.round(60 + 340 * detail), () => { const a = rnd() * TURN, r = 0.6 + 4.6 * Math.sqrt(rnd()), y = 0.2 + rnd() * 5; return { pos: [Math.cos(a) * r, y, Math.sin(a) * r], size: 0.02 + 0.035 * rnd() ** 3, tint: [1.5, 1.05, 0.55].map((c) => c * (0.35 + rnd() * 0.9)) }; },
    { grow: 1, max: 12, extraVert: 'float k = fract(uTime*(.012+.02*fract(position.x*7.))+fract(position.z*3.)); pos.y = position.y*.35+k*6.; pos.x += sin(uTime*.35+position.z*9.)*.25; pos.z += cos(uTime*.3+position.x*9.)*.25; col *= smoothstep(0.,.12,k)*smoothstep(1.,.5,k)*(.6+.4*sin(uTime*1.7+position.y*20.));' });
  const ash = createPoints(Math.round(50 + 260 * detail), () => ({ pos: [gauss(rnd) * 9, rnd() * 11, gauss(rnd) * 8 + 4], size: 0.02 + 0.03 * rnd() ** 3, tint: (rnd() < 0.5 ? [0.55, 0.5, 1] : [1, 0.45, 0.6]).map((c) => c * (0.25 + rnd() * 0.5)) }),
    { grow: 1, max: 10, extraVert: 'pos += vec3(sin(uTime*.13+position.y*3.),sin(uTime*.1+position.x*2.),cos(uTime*.12+position.z*3.))*.7;' });
  for (const o of [embers, ash]) { o.renderOrder = 6; scene.add(o); }

  const look = new THREE.Vector3(), eye = new THREE.Vector3(), from = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), axis = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const pose = (view, frame, outLook, outFrom) => {
    const { look: l, from: f, fit } = VIEWS[view], half = Math.tan((FOV / 2) * Math.PI / 180), base = Math.hypot(...f), need = Math.max(base, fit[1] / (half * frame.high), fit[0] / (half * frame.wide));
    outLook.set(...l); outFrom.set(...f).multiplyScalar(need / base);
  };
  const warm = { place: '', since: 0 }, glow = new Float32Array(12);
  return {
    scene, camera, titans,
    places: { okhema: [0, TIERS.at(-1)[1] + 1.1, 0], titans: [HALO[0], HALO[1] + RING * 0.98, HALO[2]], journey: [POOL[0], 0.5, POOL[2]] },
    update({ clock, dt, px, depth, place, yaw, pitch, frame, wide, hovered, picked, w, h, offset }) {
      const close = place ? smooth(2, 3, depth) : 0, enter = 1 - smooth(1.5, 2, depth), leave = place ? smooth(3, 3.5, depth) : 0;
      time.value = clock; near.value = place === 'titans' ? close : 0; if (place !== warm.place) { warm.place = place; warm.since = 0; }
      pose('inside', wide, look, from); if (place) { pose(place, frame, a, b); look.lerp(a, close); from.lerp(b, close); }
      from.applyAxisAngle(up, yaw * (1 - 0.45 * near.value)); axis.crossVectors(up, from).normalize(); from.applyAxisAngle(axis, -pitch);
      from.multiplyScalar(1 + enter * 0.9 - leave * 0.86); eye.copy(look).add(from); eye.y = Math.max(eye.y, 0.5) + enter * 5; look.y += enter * 3;
      camera.aspect = w / h; if (offset[0] || offset[1]) camera.setViewOffset(w, h, offset[0], offset[1], w, h); else { camera.clearViewOffset(); camera.updateProjectionMatrix(); }
      camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look); camera.updateMatrixWorld();
      rings.forEach((m, i) => { m.rotation.x += dt * 0.05 * (i % 2 ? -1 : 1); m.rotation.y += dt * 0.07; }); chosen.value = picked; hover.value = hovered;
      sparks.forEach((m, i) => { const goal = picked === i ? 1 : hovered === i ? 0.6 : 0; glow[i] += (goal - glow[i]) * (1 - Math.exp(-dt * 8)); m.material.uniforms.lit.value = glow[i]; m.material.uniforms.size.value = 1.45 + 0.75 * glow[i]; });
      clear.value = Math.max(9, from.length() - 17); power.value = 1 + 0.03 * Math.sin(clock * 0.8);
      for (const o of [stars, embers, ash]) { o.material.uniforms.uPx.value = px; o.material.uniforms.uTime.value = clock; }
    },
    dispose() { scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
}
