import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, PAINT, hue, seeded } from './glsl.js';
import { ORB, ORB_R, PALM, buildCrown, buildGiant, buildShell } from './giant.js';
import { KIND } from './mason.js';
import { FALLS, HOLE, SEA, SHRINE, buildOkhema } from './okhema.js';
import { createPoints } from './points.js';

const TURN = Math.PI * 2, BIG = 2.5, SEAT = [0, -3.4, -40], LAMP = [0.52, 0.8, 0.3];
const vec = (a) => `vec3(${a.map((v) => v.toFixed(3))})`, set = (p) => p.map((v, i) => v * BIG + SEAT[i]);
export const SUN = set(ORB);
const WORLD = 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }';
const LOCAL = WORLD.replace('vP, vN;', 'vP, vN, vL;').replace('vP = w.xyz;', 'vP = w.xyz; vL = position;');
const BILL = 'varying vec2 p; uniform float size; void main(){ p = position.xy; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); c.xy += position.xy*size; gl_Position = projectionMatrix*c; }';

const AIR = `uniform float time, clear; ${NOISE} ${PAINT}
  const vec3 LAMP = normalize(${vec(LAMP)}), DEV = normalize(vec3(0.,.30,-1.));
  vec3 blue(float up){ vec3 c = mix(${hue(0xd3e8fd)}, ${hue(0x8cc2f7)}, smoothstep(0.,.16,up)); return mix(c, ${hue(0x3f7fe0)}, smoothstep(.1,.62,up)); }
  float gloom(vec3 d){ return smoothstep(.56,.98,acos(clamp(dot(normalize(d),DEV),-1.,1.))); }
  vec3 dusk(vec3 c, float n){ c = mix(c, c*${hue(0xc2b0f2)}, smoothstep(0.,.35,n)); c = mix(c, ${hue(0x4b3f97)}, smoothstep(.2,.62,n)*.92); return mix(c, ${hue(0x0c0e2b)}, smoothstep(.5,1.,n)); }
  vec3 air(vec3 d){ return dusk(blue(max(d.y,0.)), gloom(d)); }
  float side(vec3 d){ return smoothstep(.40,.78,abs(atan(d.x,-d.z))); }
  vec3 tide(vec3 c, vec3 dark, float k){ c = mix(c, ${hue(0x5a3fa8)}, smoothstep(0.,.5,k)*.9); return mix(c, dark, smoothstep(.3,.95,k)); }
  float far(vec2 q){ return smoothstep(17.,42.,length((q-vec2(0.,-9.))*vec2(1.1,.78))); }
  float puff(vec3 q){ float v = 0., a = .55; for (int i=0;i<4;i++){ float n = noise(q)*2.-1.; v += a*(sqrt(n*n+.03)*1.04-.1); q = q.zxy*2.1+3.7; a *= .5; } return v; }
  vec3 foam(vec3 p){ return dusk(mix(${hue(0xa3b8ea)}, ${hue(0xe8f0ff)}, smoothstep(.2,.75,noise(p*.7+vec3(time*.03,0.,0.)))), far(p.xz)); }
  vec3 veil(vec3 c, vec3 p, vec3 to, float sea){ float l = length(to); vec3 d = to/l; c = mix(c, air(normalize(vec3(d.x,max(d.y,.03),d.z))), (1.-exp(-max(l-clear,0.)*.0135))*.92); return mix(c, foam(p), sea*smoothstep(${(SEA + 1.0).toFixed(2)}+.9*noise(p*.9+vec3(0.,time*.06,0.)), ${(SEA - 0.5).toFixed(2)}, p.y)); }`;

export async function createDay(renderer, detail, pause) {
  const group = new THREE.Group(), time = { value: 0 }, clear = { value: 26 }, value = (v) => ({ value: v }), rnd = seeded(77);
  const add = (geometry, uniforms, vertexShader, fragmentShader, order = 0, extra = {}) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: { time, clear, ...uniforms }, vertexShader, fragmentShader, ...extra })); m.renderOrder = order; m.frustumCulled = false; group.add(m); return m; };
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, soft = { transparent: true, depthWrite: false };

  add(new THREE.SphereGeometry(180, 32, 20), {}, 'varying vec3 d; void main(){ d = position; vec4 c = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = c.xyww; }', `varying vec3 d; ${AIR}
    void main(){ vec3 v = normalize(d); float up = v.y, a = atan(v.x,-v.z), n = gloom(v+(fbm(v*3.+time*.004)-.5)*.34); vec3 c = blue(max(up,0.));
      vec2 q = vec2(a*3.1+time*.006, up*6.4); float wave = fbm(q*.7+3.), den = fbm(q+vec2(wave*1.5,0.)), lit = den-fbm(q+vec2(wave*1.5,0.)+vec2(.09,.13)), cover = smoothstep(.53,.68,den+.07*smoothstep(.3,.0,up)-.12*smoothstep(.3,.6,up));
      vec3 cloud = mix(${hue(0x9fb3ea)}, ${hue(0xf4f8ff)}, smoothstep(-.08,.12,lit)); c = mix(c, cloud, cover*.8); float wisp = smoothstep(.55,.85,fbm(vec2(a*1.6-up*2.,up*15.)+9.)); c = mix(c, vec3(1.), wisp*.3*smoothstep(.12,.4,up)); c = mix(c, blue(0.), smoothstep(.09,.0,up)); c = dusk(c, mix(n, gloom(normalize(vec3(v.x,.02,v.z))), smoothstep(.09,.0,up)));
      float by = side(v), crest = .05+.30*by*fbm(vec2(a*3.4+time*.012,2.+time*.01))+.05*by*(1.-abs(2.*noise(vec2(a*11.-time*.05,7.))-1.)), wall = up-crest, curl = fbm(vec2(a*7.+up*9.,up*16.-time*.05)); c = tide(c, mix(${hue(0x06060f)}, ${hue(0x1d1238)}, smoothstep(.45,.8,curl)*smoothstep(.0,.05,up)), smoothstep(.012,-.03,wall)*by); vec3 hot = ${hue(0xe0508c)}*(exp(-sq(wall*70.))*.8+smoothstep(0.,-.03,wall)*smoothstep(.62,.8,curl)*.35)*by;
      gl_FragColor = vec4(paint(c+hot*.7), 1.); }`, -20, { side: THREE.BackSide, depthWrite: false, depthTest: false });
  const DEV = new THREE.Vector3(0, 0.3, -1).normalize(), dir = new THREE.Vector3();
  const stars = createPoints(Math.round(500 + 1300 * detail), () => { let dark = 0; do { const a = rnd() * TURN, y = 0.05 + 0.95 * rnd(), r = Math.sqrt(1 - y * y); dir.set(Math.cos(a) * r, y, Math.sin(a) * r); dark = Math.min(1, Math.max(0, (dir.angleTo(DEV) - 0.7) / 0.3)); } while (rnd() > dark); const b = (0.3 + 2.2 * rnd() ** 6) * dark; return { pos: dir.toArray().map((v) => v * 170), size: 0.36 + 0.8 * rnd() ** 5, tint: (rnd() < 0.7 ? [0.75, 0.86, 1.15] : [1.2, 0.95, 0.7]).map((c) => c * b) }; }, { grow: 1, max: 9, extraVert: 'col *= .7+.3*sin(uTime*(.6+fract(position.x)*1.6)+position.z);' });
  stars.renderOrder = -19; stars.material.depthTest = false; group.add(stars);

  add(new THREE.PlaneGeometry(2, 2), { size: value(34) }, BILL, `varying vec2 p; ${AIR} void main(){ float r = length(p); if (r > 1.) discard; float a = atan(p.x,p.y), ray = pow(noise(vec2(a*5.+time*.02,1.))*.6+noise(vec2(a*13.-time*.03,4.))*.4, 1.7); gl_FragColor = vec4(vec3(1.,.78,.42)*(exp(-r*4.4)*.9+exp(-r*2.4)*1.1*ray)*smoothstep(1.,.5,r), 1.); }`, -15, light).position.set(...SUN);
  await pause();

  const giant = add(await buildGiant(detail, pause), {}, `attribute float open; varying float vO; ${LOCAL.replace('vL = position;', 'vL = position; vO = open;')}`, `varying float vO; varying vec3 vP, vN, vL; ${AIR}
    float seg(vec2 p, vec2 a, vec2 b, float u, float w){ vec2 e = b-a; float h = clamp(dot(p-a,e)/dot(e,e),0.,1.); return length(p-a-e*h)-mix(u,w,h); }
    void main(){ vec3 n = normalize(vN), to = vP-cameraPosition, v = -normalize(to); float grit = fbm(vL*1.7), chip = noise(vL*vec3(3.1,2.3,3.1)); n = normalize(n+(vec3(noise(vL*2.6),noise(vL*2.6+9.),noise(vL*2.6+17.))-.5)*.5); n = normalize(mix(n, floor(n*2.6+.5)/2.6+1e-3, .5));
      float key = dot(n,LAMP), l = smoothstep(-.15,.75,key)*mix(.35,1.,vO), rim = pow(1.-max(0.,dot(n,v)),2.6); vec3 back = normalize(${vec(SUN)}-vP); float hot = max(0.,dot(n,back)*.6+.4)*rim;
      vec3 c = mix(${hue(0x26397c)}, ${hue(0x4568bd)}, smoothstep(.15,.6,l+grit*.3)); c = mix(c, ${hue(0xa9c8fb)}, smoothstep(.55,1.05,l+(chip-.5)*.3)*.85); c *= mix(.62,1.05,vO)*(.9+.2*grit);
      vec2 m = vec2(abs(vL.x)/(.66-.42*smoothstep(10.6,9.2,vL.y)), (vL.y-10.42)/1.12); float mask = length(m), front = step(.5,vL.z)*step(8.8,vL.y); c = mix(c, mix(${hue(0x1a2560)}, ${hue(0x3d56a4)}, smoothstep(9.4,11.4,vL.y)*(.5+.5*l)), smoothstep(1.02,.9,mask)*front);
      vec2 q = vec2(abs(vL.x),vL.y)+(vec2(noise(vL*3.6),noise(vL*3.6+7.))-.5)*.2+(floor(vec2(noise(vL*1.7+3.),noise(vL*1.7+11.))*5.)/5.-.5)*.1; float d = seg(q,vec2(.05,7.95),vec2(1.35,8.35),.0,.055); d = min(d,seg(q,vec2(1.35,8.35),vec2(2.7,7.9),.055,-.02)); d = min(d,seg(q,vec2(0.,8.4),vec2(0.,6.75),.075,.02));
      d = min(d,seg(q,vec2(.05,6.8),vec2(1.0,6.42),.0,.085)); d = min(d,seg(q,vec2(1.0,6.42),vec2(2.1,7.0),.085,-.02)); d = min(d,seg(q,vec2(0.,6.75),vec2(.34,5.6),.02,.045)); d = min(d,seg(q,vec2(.34,5.6),vec2(.0,4.4),.045,-.01)); d = min(d,seg(q,vec2(1.0,5.6),vec2(1.45,4.5),-.02,.06)); d = min(d,seg(q,vec2(1.45,4.5),vec2(1.1,3.2),.06,-.01)); d = min(d,seg(q,vec2(.5,3.4),vec2(1.7,.8),.0,.08)); d = min(d,seg(q,vec2(3.1,8.9),vec2(3.9,7.5),-.02,.03)); d += step(vL.z,.1)*9.;
      float vein = abs(noise(vL*.85+fbm(vL*1.6)*1.3)-.5), spot = smoothstep(.55,.7,noise(vL*.5+4.)); float crack = max(max(smoothstep(.03,-.015,d), smoothstep(.07,.02,abs(mask-1.02))*front*.9), smoothstep(.016,.0,vein)*spot*.8);
      c += ${hue(0xffd9a0)}*hot*.55; c = veil(c, vP, to, 1.); gl_FragColor = vec4(paint(c)*(1.-crack*.8) + vec3(3.4,2.,.66)*crack*(.8+.25*sin(time*.8+vL.y)), 1.); }`);
  const crown = add(buildCrown(detail), {}, `attribute vec4 info; varying vec4 vI; ${LOCAL.replace('vL = position;', 'vL = position; vI = info;')}`, `varying vec4 vI; varying vec3 vP, vN, vL; ${AIR}
    void main(){ vec3 n = normalize(vN), to = vP-cameraPosition, v = -normalize(to); if (dot(n,v) < 0.) n = -n; float l = smoothstep(-.3,.9,dot(n,LAMP)), t = vI.z, mid = smoothstep(.08,.0,abs(vI.y-.5)); vec3 c = mix(${hue(0xa85c12)}, ${hue(0xffb93e)}, l*.65+t*.35); c = mix(c, ${hue(0xffe59a)}, mid*.6); gl_FragColor = vec4(paint(mix(c, veil(c, vP, to, 0.), .45))*(1.15+.8*t), 1.); }`, 0, { side: THREE.DoubleSide });
  for (const o of [giant, crown]) { o.scale.setScalar(BIG); o.position.set(...SEAT); }
  const HOLES = `float hole(vec3 q, out float turn){ vec3 o = normalize(vec3(.6,.36,.72)), u = normalize(cross(vec3(0.,1.,0.),o)), w = cross(o,u); turn = atan(dot(q,w),dot(q,u)); float a = acos(clamp(dot(q,o),-1.,1.)), jag = floor(noise(vec2(cos(turn),sin(turn))*3.1+5.)*5.)/5.; float d = a-.72-.36*(jag-.4)-.07*noise(vec2(cos(turn),sin(turn))*11.);
    vec3 s = normalize(vec3(-.62,.7,.36)); d = min(d, acos(clamp(dot(q,s),-1.,1.))-.17-.16*floor(noise(q*5.)*4.)/4.); return d; }`;
  const shell = add(buildShell(detail), {}, LOCAL, `varying vec3 vP, vN, vL; ${AIR} ${HOLES}
    void main(){ vec3 q = normalize(vL), n = normalize(vN), to = vP-cameraPosition; float turn, d = hole(q, turn); if (d < 0.) discard; vec3 c;
      if (gl_FrontFacing) { float l = smoothstep(-.35,.85,dot(n,LAMP)), lat = q.y*5.+sin(q.x*2.+q.z)*.7, band = abs(fract(lat)-.5), lon = abs(fract(atan(q.x,q.z)/6.2832*14.+floor(lat)*.37)-.5); float line = smoothstep(.03,.0,min(band,lon*.7)), plate = hash2(vec2(floor(lat),floor(atan(q.x,q.z)/6.2832*14.+floor(lat)*.37+.5))); c = mix(${hue(0x6a74a6)}, ${hue(0xe3e6f4)}, l)*(.88+.16*plate)*(1.-.32*line)*(.92+.16*fbm(q*5.)); c = veil(c, vP, to, 0.); gl_FragColor = vec4(paint(c) + vec3(3.4,2.,.7)*exp(-d*22.)*1.1, 1.); }
      else { float r = length(q-normalize(vec3(-.3,-.1,-1.))), star = pow(hash3(floor(q*46.)),90.)*4.; float ring = 0.; for (int i=0;i<4;i++) { float s = .32+.3*float(i); ring += smoothstep(.012,.004,abs(r-s)); } vec3 o = normalize(vec3(-.55,.5,-.7)); ring += smoothstep(.014,.004,abs(length(q-o)-.2))*1.6+smoothstep(.01,.003,abs(length(q-o)-.27)); float glow = .55+.6*fbm(q*3.+time*.03); gl_FragColor = vec4(mix(vec3(.55,.26,.06), vec3(2.1,1.25,.38), glow*exp(-r*.7)) + vec3(2.6,1.9,.9)*(ring*.55+star), 1.); } }`, 0, { side: THREE.DoubleSide });
  shell.scale.setScalar(BIG); shell.position.set(...SUN);
  const orb = add(new THREE.PlaneGeometry(2, 2), { size: value(ORB_R * BIG * 0.92) }, BILL, `varying vec2 p; ${AIR} void main(){ float r = length(p); if (r > 1.) discard; float a = atan(p.x,p.y), core = smoothstep(.3,.2,r), ray = noise(vec2(a*6.+time*.05,r*3.-time*.2)); gl_FragColor = vec4(vec3(1.,.8,.45)*(exp(-r*4.2)*2.6*(.75+.5*ray)) + vec3(6.,5.,3.4)*core*smoothstep(1.,.2,r), 1.)*smoothstep(1.,.6,r); }`, 3, light); orb.position.set(SUN[0] + 1.6, SUN[1] + 0.8, SUN[2] + 2);
  await pause();

  const city = await buildOkhema(detail, pause); await pause();
  const size = detail > 0.8 ? 2048 : 1024, depth = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), from = new THREE.OrthographicCamera(-8.2, 8.2, 8.2, -8.2, 1, 60);
  from.position.set(...LAMP).normalize().multiplyScalar(30); from.lookAt(0, 0.6, 0); from.updateMatrixWorld();
  const cast = new THREE.Mesh(city, new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', side: THREE.DoubleSide })), stage = new THREE.Scene(); cast.frustumCulled = false; stage.add(cast);
  const was = renderer.getRenderTarget(); renderer.setRenderTarget(depth); renderer.clear(); renderer.render(stage, from); renderer.setRenderTarget(was); cast.material.dispose();
  const shade = value(depth.depthTexture), cover = value(from.projectionMatrix.clone().multiply(from.matrixWorldInverse));
  const SHADE = `uniform sampler2D shade; uniform mat4 cover; float sun(vec3 p, vec3 n){ vec3 q = (cover*vec4(p+n*.035,1.)).xyz*.5+.5; if (any(lessThan(q,vec3(.002))) || any(greaterThan(q,vec3(.998)))) return 1.; float s = 0.; for (int i=0;i<9;i++) s += step(q.z-.0009, texture2D(shade, q.xy+vec2(float(i%3)-1.,float(i/3)-1.)*${(1.15 / size).toFixed(6)}).r); return s/9.; }`;
  add(city, { shade, cover }, `attribute vec4 info; varying vec4 vI; ${WORLD.replace('vP = w.xyz;', 'vP = w.xyz; vI = info;')}`, `varying vec4 vI; varying vec3 vP, vN; ${AIR} ${SHADE}
    float grid(vec2 q, vec2 s, float w){ vec2 a = q/s; a.x += .5*mod(floor(a.y),2.); vec2 f = abs(fract(a)-.5)*s, e = fwidth(q)*1.2; float k = max(smoothstep(s.x*.5-w-e.x,s.x*.5-w*.3,f.x),smoothstep(s.y*.5-w-e.y,s.y*.5-w*.3,f.y)); return k*smoothstep(s.y*.7,s.y*.2,max(e.x,e.y)); }
    void main(){ int kind = int(vI.x+.5); vec3 to = vP-cameraPosition, v = -normalize(to), n = normalize(vN), g = normalize(cross(dFdx(vP),dFdy(vP))); if (dot(g,v) < 0.) g = -g; if (kind == ${KIND.rock}) n = g; else if (dot(n,g) < 0.) n = -n;
      float s = vI.w, grain = noise(vP*7.), wide = fwidth(vI.y)+fwidth(vI.z), key = dot(n,LAMP), gloss = 0.; vec3 c = ${hue(0xe6e3e0)}, glow = vec3(0.);
      if (kind == ${KIND.rock}) { n = normalize(n+(vec3(noise(vP*3.),noise(vP*3.+5.),noise(vP*3.+9.))-.5)*.5); key = dot(n,LAMP); float band = noise(vec3(vP.xz*1.4,vP.y*.5)+noise(vP*2.)); c = mix(${hue(0x6f7fa6)}, ${hue(0xb3bdd2)}, smoothstep(.25,.8,band+grain*.25)); c *= 1.-.25*smoothstep(.55,.9,noise(vP*vec3(5.,1.2,5.))); float moss = smoothstep(.3,.62,n.y+.45*(fbm(vP*1.8)-.5)+.12*smoothstep(-4.,0.,vP.y)); c = mix(c, mix(${hue(0x5d9150)}, ${hue(0xa4cc6a)}, noise(vP*5.)), moss*.9); }
      else if (kind == ${KIND.ground}) { float turf = smoothstep(.42,.6,noise(vP*1.3+3.)*.8+vI.z*.34); c = mix(${hue(0xd5d3d2)}*(1.-.16*grid(vP.xz,vec2(.3,.3),.014)), mix(${hue(0x74a852)}, ${hue(0xa9d06c)}, grain), turf); }
      else if (kind == ${KIND.stone}) { c = mix(${hue(0xd9dbe3)}, ${hue(0xefeae1)}, fract(s*7.7))*(.95+.08*grain); c *= 1.-.07*grid(vI.yz,vec2(.17,.085),.004); }
      else if (kind == ${KIND.wall}) { c = mix(${hue(0xf1e7d8)}, ${hue(0xd8dbe6)}, step(.62,fract(s*5.3)))*(.96+.06*grain); vec2 q = vI.yz/vec2(.17,.21), f = fract(q)-.5; float sash = 1.-smoothstep(.2,.24,max(abs(f.x)*1.5,abs(f.y+.02))), rim = 1.-smoothstep(.27,.31,max(abs(f.x)*1.4,abs(f.y+.02))); float keep = smoothstep(.9,.35,wide/.1); c = mix(c, ${hue(0xfbf6ec)}, rim*keep*.8); c = mix(c, mix(${hue(0x3b4d80)}, ${hue(0x7e9ad0)}, f.y+.5), sash*keep); }
      else if (kind == ${KIND.roof}) { c = mix(${hue(0xc4634a)}, ${hue(0xd98a5e)}, fract(s*11.3)*.6+grain*.35); float row = abs(fract(vI.y*15.)-.5)*2., tile = abs(fract(vI.z*12.)-.5)*2., k = smoothstep(.7,.2,fwidth(vI.y*15.)); c *= mix(1.,.8+.28*row,k)*mix(1.,.93+.1*tile,k); }
      else if (kind == ${KIND.dome}) { c = mix(${hue(0x4d6296)}, ${hue(0x7f97c8)}, smoothstep(0.,1.,n.y+grain*.2)); gloss = .35; }
      else if (kind == ${KIND.gold}) { c = mix(${hue(0xb97a2c)}, ${hue(0xffdf94)}, smoothstep(-.2,.9,key)); gloss = .9; }
      else if (kind == ${KIND.leaf}) { float tone = vI.z; vec3 a = mix(${hue(0x3e7f52)}, ${hue(0x5f9c48)}, tone), b = mix(${hue(0x9ed071)}, ${hue(0xc4dc7a)}, tone); if (tone > .9) { a = ${hue(0x9a78c4)}; b = ${hue(0xe6c4f0)}; } c = mix(a, b, smoothstep(-.3,.8,key+(noise(vP*16.)-.5)*.9)); }
      else if (kind == ${KIND.blue}) { c = mix(${hue(0x41588f)}, ${hue(0x6d86bd)}, grain*.5+fract(s*3.1)*.3); }
      else if (kind == ${KIND.cloth}) { if (vI.y < -.5) { float e = min(vI.z,1.-vI.z); c = mix(${hue(0xb63d45)}, ${hue(0xd8655f)}, .5+.5*sin(vI.y*30.)*.5); c = mix(c, ${hue(0xf0c878)}, smoothstep(.1,.06,e)); } else { c = fract(s*9.) < .4 ? ${hue(0x3fa3b8)} : fract(s*9.) < .75 ? ${hue(0x5a6fc0)} : ${hue(0xd98a5e)}; c = mix(c, vec3(.96), step(.5,fract(vI.y*7.))*.75); } }
      else if (kind == ${KIND.water}) { float r = noise(vec3(vP.xz*9.,time*.9)+vP.y*4.); c = mix(${hue(0x5fc4dc)}, ${hue(0xc9f6fb)}, smoothstep(.45,.8,r)); glow = vec3(.5,.9,1.)*smoothstep(.72,.9,r)*.6; }
      else { c = mix(${hue(0x4b5f96)}, ${hue(0x7f95c6)}, smoothstep(0.,2.4,vI.z)); }
      float l = smoothstep(-.02,.42,key)*sun(vP, g), sky = .5+.5*n.y; vec3 shadow = mix(${hue(0x7f92cc)}, ${hue(0xa3b6e6)}, sky), sunny = vec3(1.05,1.01,.95);
      c *= mix(shadow, sunny, l); c += vec3(1.,.9,.7)*gloss*pow(max(0.,dot(reflect(-LAMP,n),v)),18.)*l*.6 + vec3(.6,.75,1.)*pow(1.-max(0.,dot(n,v)),4.)*.1; gl_FragColor = vec4(paint(veil(c, vP, to, 1.))+glow, 1.); }`, 0, { side: THREE.DoubleSide });
  await pause();

  const deck = new THREE.BufferGeometry(), ring = Math.round(70 * detail) + 26, spoke = Math.round(110 * detail) + 40, pos = [0, 0, 0], idx = [];
  for (let j = 1; j <= ring; j++) for (let i = 0; i < spoke; i++) { const r = 0.9 * (Math.exp((j / ring) * 5.25) - 1), a = (i / spoke) * TURN; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let j = 0; j < ring; j++) for (let i = 0; i < spoke; i++) { const k = (i + 1) % spoke, a = j ? 1 + (j - 1) * spoke + i : 0, b = j ? 1 + (j - 1) * spoke + k : 0, c = 1 + j * spoke + i, d = 1 + j * spoke + k; idx.push(a, d, c); if (j) idx.push(a, b, d); }
  deck.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); deck.setIndex(idx);
  const BILLOW = `const vec2 HOLE = vec2(${HOLE[0].toFixed(2)},${HOLE[2].toFixed(2)}); float billow(vec2 q){ float r = length(q-HOLE); return puff(vec3(q*.24+vec2(time*.012,0.),time*.02))*1.9-smoothstep(4.6,.4,r)*3.4+exp(-sq((r-4.6)*.7))*.5; }`;
  add(deck, {}, `varying vec3 vP; ${AIR} ${BILLOW} void main(){ vec4 w = modelMatrix*vec4(position,1.); w.y += (billow(w.xz)-.5)*smoothstep(150.,40.,length(w.xz)); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, `varying vec3 vP; ${AIR} ${BILLOW}
    void main(){ vec3 to = vP-cameraPosition; float l = length(to), e = .1+l*.006, h = billow(vP.xz); vec3 n = normalize(vec3(h-billow(vP.xz+vec2(e,0.)), e*1.3, h-billow(vP.xz+vec2(0.,e)))); float lit = smoothstep(-.1,.95,dot(n,LAMP)), deep = smoothstep(.1,1.5,h);
      vec3 c = mix(${hue(0x7f97d8)}, ${hue(0xeef4ff)}, smoothstep(.12,1.02,lit*.66+deep*.4)); c = mix(c, ${hue(0xffe2bd)}, .32*lit*smoothstep(.4,1.,deep)); vec3 d = to/l; float n1 = far(vP.xz)*smoothstep(.16,.55,abs(atan(d.x,-d.z))+smoothstep(-4.,22.,vP.z)*.25); c = dusk(c, n1);
      vec2 o = vP.xz-HOLE; float r = length(o), a = atan(o.y,o.x)+log(r+.3)*2.6+time*.12, in1 = smoothstep(3.1,1.3,r+(noise(o*1.4)-.5)*1.1); vec3 pit = mix(${hue(0x1a2a86)}, ${hue(0x070a30)}, smoothstep(2.6,.6,r)); float arm = fbm(vec3(cos(a*2.)*1.3,sin(a*2.)*1.3,r*1.1-time*.1));
      vec3 star = vec3(.45,.6,1.6)*smoothstep(.52,.78,arm)*.9 + vec3(1.6,1.5,2.2)*exp(-r*r*2.2) + vec3(1.4)*step(.985,hash2(floor(o*14.)))*.8; c = mix(c, ${hue(0x7f8fe0)}, smoothstep(4.4,2.6,r)*.55);
      c = mix(c, air(normalize(vec3(d.x,.02,d.z))), (1.-exp(-max(l-clear,0.)*.024))*.97); c = tide(c, ${hue(0x06060f)}, side(d)*smoothstep(24.,80.,l)); gl_FragColor = vec4(mix(paint(c), paint(pit)+star, in1), 1.); }`).position.y = SEA;

  const puffs = [], cloud = new THREE.BufferGeometry(), cp = [], ci = [], cx = [];
  for (let i = 0; i < Math.round(26 * detail) + 14; i++) { const a = rnd() * TURN, r = 6.2 + rnd() * 5; const x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.85 - 0.6; if (Math.hypot(x - HOLE[0], z - HOLE[2]) < 4.6) continue; puffs.push([x, SEA + 0.1 + rnd() * 0.7, z, 1.5 + rnd() * 1.5, rnd(), 0.8]); }
  for (let i = 0; i < 12; i++) puffs.push([SHRINE[0] + (rnd() - 0.5) * 40, -0.4 + rnd() * 3.2, SHRINE[1] + 6 + rnd() * 7, 5 + rnd() * 5, rnd(), 0.75]);
  for (let i = 0; i < 9; i++) puffs.push([(rnd() - 0.5) * 60, 8 + rnd() * 22, -30 - rnd() * 6, 4 + rnd() * 7, rnd(), 0.32]);
  puffs.sort((a, b) => a[2] - b[2]).forEach((p, i) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { cp.push(p[0], p[1], p[2]); cx.push(x, y, p[3], p[4], p[5]); } ci.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const mix2 = (k, n) => new THREE.Float32BufferAttribute(cx.filter((_, i) => i % 5 >= k && i % 5 < k + n), n); cloud.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cloud.setAttribute('corner', mix2(0, 2)); cloud.setAttribute('kind', mix2(2, 3)); cloud.setIndex(ci);
  add(cloud, {}, 'attribute vec2 corner; attribute vec3 kind; varying vec2 p; varying vec3 vK, vP; varying float vD; uniform float time; void main(){ p = corner; vK = kind; vec3 w = position+vec3(sin(time*.05+kind.y*40.)*.5*kind.x*.3,0.,0.); vP = w; vec4 mv = modelViewMatrix*vec4(w,1.); vD = -mv.z; mv.xy += corner*vec2(kind.x*1.45,kind.x*.72); gl_Position = projectionMatrix*mv; }', `varying vec2 p; varying vec3 vK, vP; varying float vD; ${AIR}
    void main(){ vec3 q = vec3(p*vec2(1.5,1.)+vK.y*37.,time*.03+vK.y*9.); float body = puff(q*.95), r = length(p*vec2(1.,1.12)+vec2(0.,.1)), a = smoothstep(.02,.5,(1.-r)*1.25+(body-.42)*.8-.12)*smoothstep(1.,.72,r); vec3 c = mix(${hue(0x9db2ea)}, ${hue(0xf3f7ff)}, smoothstep(-.7,.6,p.y+(body-.4)*1.2)); c = dusk(c, far(vP.xz*step(vP.z,-20.)*.0+vP.xz*step(-20.,vP.z))); float h = 1.-exp(-max(vD-clear,0.)*.0135); c = mix(c, ${hue(0xc6defa)}, h*.6);
      gl_FragColor = vec4(paint(c), a*vK.z*smoothstep(1.,5.,vD)); }`, 4, soft);

  const fall = new THREE.BufferGeometry(), fp = [], fu = [], fi = [];
  for (const { at: [x, y, z], h, w, turn = 0 } of FALLS) { const o = fp.length / 3, c = Math.cos(turn), s = Math.sin(turn); for (let j = 0; j <= 8; j++) for (const k of [-1, 1]) { const t = j / 8, out = 0.1 + 0.3 * Math.sqrt(t) * Math.min(1, h * 0.4), sx = (k * w * (1 + 0.25 * t)) / 2; fp.push(x + sx * c + out * s, y - t * t * h * 0.35 - t * h * 0.65, z - sx * s + out * c); fu.push(k, t * h, h); } for (let j = 0; j < 8; j++) { const q = o + j * 2; fi.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  fall.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fall.setAttribute('flow', new THREE.Float32BufferAttribute(fu, 3)); fall.setIndex(fi);
  add(fall, {}, 'attribute vec3 flow; varying vec3 vF, vP; void main(){ vF = flow; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec3 vF, vP; ${AIR} void main(){ float x = vF.x, y = vF.y, s = noise(vec2(x*5.+vF.z*9.,y*1.6-time*1.5))*.6+noise(vec2(x*13.,y*3.4-time*2.5))*.4, edge = smoothstep(1.,.62,abs(x)+(s-.5)*.5), end = smoothstep(vF.z,vF.z-.55,y); vec3 c = mix(${hue(0x74bfe4)}, ${hue(0xffffff)}, smoothstep(.32,.62,s)+.35*smoothstep(vF.z-.9,vF.z,y)); vec3 to = vP-cameraPosition; gl_FragColor = vec4(paint(veil(c,vP,to,1.))*1.04, edge*end*(.62+.38*s)); }`, 3, { ...soft, side: THREE.DoubleSide });

  const rain = new THREE.BufferGeometry(), rp = [], ru = [], ri = [], N = 60;
  for (let i = 0; i <= N; i++) { const a = Math.PI * (1.04 - 1.0 * (i / N)); for (const r of [4.3, 5.1]) { rp.push(12.6 + Math.cos(a) * r, SEA + 0.4 + Math.sin(a) * r, 1.6 - i / N * 2.4); ru.push(i / N, r > 5 ? 1 : 0); } if (i < N) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  rain.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rain.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); rain.setIndex(ri);
  add(rain, {}, 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec2 q; ${AIR} void main(){ vec3 c = .62+.38*cos(6.2832*(q.y*.82+vec3(0.,.33,.67)+.02)); float a = smoothstep(0.,.18,q.y)*smoothstep(1.,.82,q.y)*smoothstep(0.,.12,q.x)*smoothstep(1.,.7,q.x)*(.5+.3*sin(q.x*40.-time*1.2)*.4); gl_FragColor = vec4(paint(mix(c,vec3(1.),.12))*1.1, a*.6); }`, 5, { ...soft, side: THREE.DoubleSide });

  const beam = new THREE.BufferGeometry(), bp = [], bu = [], bi = [], strand = (x, y, z, w, h, k) => { const o = bp.length / 3; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { bp.push(x, y - b * h, z); bu.push(a, b, w, k); } bi.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const p = set([s * (PALM[0] + 0.1 + i * 0.27), PALM[1], PALM[2] - 0.3 + i * 0.16]); strand(...p, 0.24 + 0.22 * (i % 2), 11.5 - (i % 3) * 2.2, i * 3.1 + s); } strand(SHRINE[0], 13, SHRINE[1] + 5, 0.2, 9.5, -9);
  beam.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); beam.setAttribute('strand', new THREE.Float32BufferAttribute(bu, 4)); beam.setIndex(bi);
  add(beam, {}, 'attribute vec4 strand; varying vec4 vS; void main(){ vS = strand; vec4 mv = modelViewMatrix*vec4(position,1.); mv.x += strand.x*strand.z; gl_Position = projectionMatrix*mv; }', `varying vec4 vS; ${AIR} void main(){ float x = vS.x, y = vS.y, run = noise(vec2(vS.w*7.,y*7.-time*1.1))*.6+noise(vec2(vS.w*3.,y*19.-time*2.2))*.4, a = exp(-x*x*5.)*smoothstep(1.,.35,y)*(.35+.9*run); if (vS.w < -8.) a = exp(-x*x*9.)*smoothstep(0.,.3,y)*1.2; gl_FragColor = vec4(mix(vec3(3.,1.9,.62), vec3(4.,3.4,2.4), exp(-x*x*16.)*run), min(a,1.)*smoothstep(1.,.7,abs(x))); }`, 5, { ...soft, side: THREE.DoubleSide });

  const bird = new THREE.BufferGeometry(), dp = [], dk = [], flock = Math.round(20 * detail) + 10;
  for (let i = 0; i < flock; i++) { const seat = [rnd(), rnd(), rnd(), i % 3]; for (const s of [-1, 1]) for (const p of [[0, 0, 0.35], [0, 0, -0.3], [s, 0, -0.1]]) { dp.push(...p); dk.push(...seat); } }
  bird.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); bird.setAttribute('seat', new THREE.Float32BufferAttribute(dk, 4));
  add(bird, {}, `attribute vec4 seat; varying float vL; uniform float time; void main(){ float t = time*(.10+.05*seat.x)*(seat.w == 1. ? -1. : 1.)+seat.w*2.1+seat.y*1.1, r = (seat.w == 2. ? 15. : 7.6)+seat.z*3.4; vec3 c = vec3(cos(t)*r, 2.4+seat.x*3.6+seat.w*1.6+sin(time*.5+seat.y*20.)*.3, sin(t)*r*.8+1.), f = normalize(vec3(-sin(t),0.,cos(t)*.8))*(seat.w == 1. ? -1. : 1.), s = cross(vec3(0.,1.,0.),f); float flap = sin(time*(7.+seat.x*3.)+seat.y*30.)*.7*smoothstep(-.4,.5,sin(time*.8+seat.z*20.)); vec3 q = (s*position.x*cos(flap)+vec3(0.,abs(position.x)*sin(flap),0.)+f*position.z)*.16; vL = .8+.2*flap; gl_Position = projectionMatrix*modelViewMatrix*vec4(c+q,1.); }`, `varying float vL; ${AIR} void main(){ gl_FragColor = vec4(paint(vec3(.97,.98,1.)*vL), 1.); }`, 2, { side: THREE.DoubleSide });
  const motes = createPoints(Math.round(60 + 260 * detail), () => ({ pos: [(rnd() - 0.5) * 16, -1 + rnd() * 8, (rnd() - 0.5) * 12 + 2], size: 0.03 + 0.04 * rnd() ** 3, tint: (rnd() < 0.7 ? [2.4, 1.8, 0.9] : [1.4, 1.8, 2.6]).map((c) => c * (0.3 + rnd() * 0.8)) }), { grow: 1, max: 11, extraVert: 'pos += vec3(sin(uTime*.23+position.y*3.),sin(uTime*.17+position.x*2.)*.6,cos(uTime*.2+position.z*3.))*.8; col *= .5+.5*sin(uTime*1.3+position.y*20.);' });
  motes.renderOrder = 6; group.add(motes);

  return { group, update(clock, px, near) { time.value = clock; clear.value = near; for (const o of [stars, motes]) { o.material.uniforms.uPx.value = px; o.material.uniforms.uTime.value = clock; } }, dispose() { depth.dispose(); depth.depthTexture.dispose(); } };
}
