import * as THREE from '../../../vendor/three/three.min.js';
import { AIR } from './sky.js';

export const K = { wall: 0, stone: 1, roof: 2, dome: 3, gold: 4, leaf: 5, rock: 6, ground: 7, blue: 8, cloth: 9, water: 10, night: 11, glow: 12, trim: 13, wood: 14, carpet: 15, bloom: 16, glass: 17, wire: 18, flute: 19, sand: 20, wheat: 21, heart: 22, bark: 23 };
const PALE = { wall: [0xe2d7c8, 0xc6cbdb], stone: [0xbcc1d0, 0xdedad4], roof: [0xc4634a, 0xd98a5e], dome: [0x4d6296, 0x7f97c8], gold: [0x9a6426, 0xffdf94], leaf: [0x3e7f52, 0x9ed071], rock: [0x6f7fa6, 0xb3bdd2], ground: [0xb4b9c8, 0xd6d3ce], blue: [0x32467f, 0x5b74b4], cloth: [0xb63d45, 0xe0776c], water: [0x3f9fd0, 0xc9f6fb], night: [0x1c2350, 0x39457c], glow: [0xffd58a, 0xffffff], trim: [0xd2d1d2, 0xeae5dc], wood: [0x6d4a32, 0xb08558], carpet: [0x2a3a86, 0xd9b36a], bloom: [0xc85a7c, 0xffc4d4], glass: [0x6fb4ff, 0xe6f6ff], wire: [0x4c7dff, 0xa8d0ff], flute: [0xcdd0da, 0xebe6dd], sand: [0xb98a5c, 0xe0b684], wheat: [0xc88a2c, 0xf6cf6a], heart: [0x8a4a12, 0xffd98a], bark: [0x4e3828, 0x8e6c4a] };
const N = Object.keys(K).length, LAMPS = 6, SPAN = 46;
const tone = (h) => new THREE.Vector3(...[16, 8, 0].map((k) => ((h >> k) & 255) / 255));

const VERT = 'attribute vec4 info; varying vec4 vI; varying vec3 vP, vN; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vN = normal; vI = info; gl_Position = projectionMatrix*viewMatrix*w; }';
const FRAG = `varying vec4 vI; varying vec3 vP, vN; ${AIR} uniform sampler2D shade; uniform mat4 cover; uniform vec3 pa[${N}], pb[${N}], key, sunny, shadow, bounce; uniform vec4 lamp[${LAMPS}]; uniform vec3 tint[${LAMPS}]; uniform float texel, glare, moss, wet;
  float shaded(vec3 p, vec3 n){ vec3 q = (cover*vec4(p+n*.07,1.)).xyz*.5+.5; if (any(lessThan(q,vec3(.002))) || any(greaterThan(q,vec3(.998)))) return 1.; float s = 0.; for (int i=0;i<9;i++) s += step(q.z-.0008, texture2D(shade, q.xy+vec2(float(i%3)-1.,float(i/3)-1.)*texel).r); return s/9.; }
  float seam(vec2 q, vec2 s, float w){ vec2 a = q/s; a.x += .5*mod(floor(a.y),2.); vec2 f = (.5-abs(fract(a)-.5))*s, e = fwidth(q)*1.1; float k = 1.-min(smoothstep(w*.4,w+e.x,f.x), smoothstep(w*.4,w+e.y,f.y)); return k*smoothstep(s.y*.8,s.y*.2,max(e.x,e.y)); }
  float cell(vec2 q, vec2 s){ vec2 a = q/s; a.x += .5*mod(floor(a.y),2.); return hash2(floor(a)); }
  void main(){ int kind = int(vI.x+.5); vec3 to = vP-cameraPosition, v = -normalize(to), n = normalize(vN), g = normalize(cross(dFdx(vP),dFdy(vP))); if (dot(g,v) < 0.) g = -g; if (kind == ${K.rock}) n = normalize(mix(n,g,.8)); if (dot(n,g) < 0.) n = -n;
    vec3 A = pa[kind], B = pb[kind], c = B, glow = vec3(0.); float s = vI.w, grain = noise(vP*2.3), fine = noise(vP*9.), gloss = 0., mirror = 0.; bool flat1 = abs(n.y) > .75; vec2 at = flat1 ? vP.xz : vI.yz;
    if (kind == ${K.rock}) { n = normalize(n+(vec3(noise(vP*.9),noise(vP*.9+5.),noise(vP*.9+9.))-.5)*.8); float band = noise(vec3(vP.xz*.35,vP.y*.16)+noise(vP*.5)); c = mix(A, B, smoothstep(.25,.8,band+fine*.25)); c *= 1.-.3*smoothstep(.55,.9,noise(vP*vec3(1.4,.4,1.4))); float m = smoothstep(.35,.7,n.y+.5*(fbm(vP*.5)-.5)+moss-.4)*step(.01,moss); c = mix(c, mix(pa[${K.leaf}], pb[${K.leaf}], noise(vP*1.6)), m*.92); }
    else if (kind == ${K.ground}) { c = mix(A, B, .35+.3*cell(at,vec2(2.2,2.2))+.3*grain); c *= 1.-.2*seam(at,vec2(2.2,2.2),.022); mirror = wet; float m = smoothstep(.6,.72,fbm(vP*.5)+moss*.12)*step(.01,moss); c = mix(c, mix(pa[${K.leaf}], pb[${K.leaf}], fine), m*.8*min(1.,moss*2.)); }
    else if (kind == ${K.stone}) { c = mix(A, B, .3+.35*cell(at,vec2(2.7,1.25))+.3*grain); c *= 1.-.13*seam(at,vec2(2.7,1.25),.022); c *= .94+.08*fine; float m = smoothstep(.55,.7,fbm(vP*.45+3.)+(n.y*.12))*moss; c = mix(c, mix(pa[${K.leaf}], pb[${K.leaf}], fine)*.8, min(1.,m)*.75); }
    else if (kind == ${K.trim}) { c = mix(A, B, .5*grain+.5*fract(s*5.1))*(.96+.05*fine); }
    else if (kind == ${K.flute}) { float w = fract(vI.y/.19)-.5, soft = smoothstep(.1,.03,fwidth(vI.y)); vec3 t = normalize(cross(vec3(0.,1.,0.),n)+1e-4); n = normalize(n-t*w*1.5*soft); c = mix(A, B, .5*grain+.5*fract(s*5.1)); c *= 1.-.3*smoothstep(.36,.5,abs(w))*soft; }
    else if (kind == ${K.wall}) { c = mix(A, B, step(.62,fract(s*5.3)))*(.95+.07*grain); vec2 q = vI.yz/vec2(.17,.21), f = fract(q)-.5; float e = max(fwidth(q.x),fwidth(q.y)), keep = smoothstep(.9,.3,e), sash = 1.-smoothstep(.2,.24,max(abs(f.x)*1.5,abs(f.y+.02))), rim = 1.-smoothstep(.27,.31,max(abs(f.x)*1.4,abs(f.y+.02))); c = mix(c, pb[${K.trim}], rim*keep*.8); c = mix(c, pa[${K.night}]*1.3, sash*keep); glow = pa[${K.glow}]*sash*keep*step(.72,hash2(floor(q)+s*40.))*glare; }
    else if (kind == ${K.roof}) { c = mix(A, B, fract(s*11.3)*.6+grain*.35); float row = abs(fract(vI.y*2.4)-.5)*2., tile = abs(fract(vI.z*1.9)-.5)*2., k = smoothstep(.7,.2,fwidth(vI.y*2.4)); c *= mix(1.,.78+.3*row,k)*mix(1.,.92+.12*tile,k); }
    else if (kind == ${K.dome}) { c = mix(A, B, smoothstep(0.,1.,n.y+grain*.25)); float r = abs(fract(vI.y*.5)-.5)*2.; c *= mix(1.,.8+.24*smoothstep(0.,.2,r),smoothstep(.5,.1,fwidth(vI.y*.5))); mirror = .16; }
    else if (kind == ${K.gold}) { vec3 r = reflect(-v,n); float e = r.y*.5+.5+r.x*.12+(grain-.5)*.12; c = mix(A*.62, A, smoothstep(.2,.45,e)); c = mix(c, B, smoothstep(.45,.75,e)); c = mix(c, B*1.12, smoothstep(.8,.9,e)); gloss = 1.1; }
    else if (kind == ${K.leaf} || kind == ${K.bloom} || kind == ${K.wheat}) { float up = vI.y; c = mix(A, B, clamp(.45+.45*up+(fine-.5)*1.1+(fract(s*7.)-.5)*.35+(vI.z-.5)*.3,0.,1.)); n = normalize(n+(vec3(noise(vP*5.),noise(vP*5.+5.),noise(vP*5.+9.))-.5)*1.3); }
    else if (kind == ${K.blue} || kind == ${K.night}) { c = mix(A, B, grain*.6+fract(s*3.1)*.3); gloss = .25; }
    else if (kind == ${K.cloth}) { float f = .5+.5*sin(vI.y*26.+sin(vI.z*3.)*1.5); c = mix(A, B, f*.7+.2*grain); float e = min(fract(vI.z),1.-fract(vI.z)); c = mix(c, pb[${K.gold}], smoothstep(.075,.05,e)*.9); }
    else if (kind == ${K.water}) { vec2 q = vP.xz*.7; float e = .12, h = fbm(vec3(q,time*.35)); n = normalize(vec3(h-fbm(vec3(q+vec2(e,0.),time*.35)), .16, h-fbm(vec3(q+vec2(0.,e),time*.35)))); float r = smoothstep(.52,.66,noise(vec3(vP.xz*1.7,time*.6))+.1*h); c = mix(A, B, r*.55+.2*h); mirror = .5; gloss = .8; }
    else if (kind == ${K.wood}) { float b = floor(vI.z/.34), w = fract(vI.z/.34); c = mix(A, B, .25+.5*hash2(vec2(b,floor(s*9.)))+.3*noise(vec3(vI.y*.9,vI.z*9.,s*9.))); c *= 1.-.45*smoothstep(.07,.0,min(w,1.-w))*smoothstep(.2,.05,fwidth(vI.z)); }
    else if (kind == ${K.bark}) { float r = noise(vec3(vI.y*9.,vI.z*.7,s*9.))*.6+noise(vec3(vI.y*23.,vI.z*1.9,s*5.))*.4; c = mix(A, B, smoothstep(.25,.75,r+.15*n.y))*(.72+.5*r); n = normalize(n+(vec3(noise(vP*vec3(2.6,.8,2.6)),noise(vP*2.),noise(vP*vec3(2.6,.8,2.6)+9.))-.5)*.9); float m = smoothstep(.45,.75,n.y+.5*(fbm(vP*.6)-.5)+moss*.35-.2)*step(.01,moss); c = mix(c, mix(pa[${K.leaf}], pb[${K.leaf}], fine), m*.7); }
    else if (kind == ${K.carpet}) { vec2 q = vI.yz; float e = min(q.x,1.-q.x), k = smoothstep(.012+fwidth(e),.0,abs(e-.09))+smoothstep(.012+fwidth(e),.0,abs(e-.15))*.8; vec2 d = vec2((q.x-.5)*4., fract(q.y/5.)*5.-2.5); float r = abs(d.x)+abs(d.y); k += smoothstep(.05+fwidth(r),.02,abs(r-1.25))*step(.17,e)+smoothstep(.05+fwidth(r),.02,abs(length(d)-.55))*.9; c = mix(mix(A*.8,A*1.15,fine*.5+grain*.5), B, min(1.,k)*.85); }
    else if (kind == ${K.sand}) { c = mix(A, B, fbm(vP*.6)*.8+.2*fine); }
    else if (kind == ${K.glow}) { float f = max(0.,dot(n,v)); glow = mix(A, B, f*f*.8)*(1.3+vI.z*0.)*(1.5+1.2*f); c = B; }
    else if (kind == ${K.heart}) { vec2 q = vI.yz*vec2(1.,6.); float f = fbm(vec3(q.x+time*.02,q.y,s*9.)), l2 = smoothstep(.04,.0,abs(fract(q.y+f*.5)-.5)); glow = mix(A, B, smoothstep(.3,.75,f))*(1.1+.9*f)+B*l2*1.3; c = A; }
    else if (kind == ${K.glass}) { float f = pow(1.-abs(dot(n,v)),2.); c = mix(A*.55, B, f*.7+.2*grain); glow = mix(A,B,f)*(.16+.9*f); mirror = .3; gloss = 1.; }
    else if (kind == ${K.wire}) { vec2 q = abs(fract(vI.yz*1.1)-.5), w = fwidth(vI.yz*1.1); float l = max(smoothstep(.04+w.x,.01,.5-q.x), smoothstep(.04+w.y,.01,.5-q.y)), f = pow(1.-abs(dot(n,v)),2.); c = A*.35; glow = A*(.12+.5*f)+mix(A,B,.6)*l*1.4; }
    float k = dot(n,key), sh = shaded(vP,g), l = smoothstep(-.02,.45,k)*sh, sky = .5+.5*n.y; vec3 light = mix(mix(shadow, bounce, sky), sunny, l);
    for (int i=0;i<${LAMPS};i++) { if (lamp[i].w < .01) continue; vec3 q = lamp[i].xyz-vP; float d = length(q)/lamp[i].w; if (d > 1.) continue; float a = (1.-d)*(1.-d); light += tint[i]*a*(.35+.65*max(0.,dot(n,normalize(q))))*(kind == ${K.gold} ? .6 : 1.); }
    c *= light; vec3 r = reflect(-v,n);
    if (mirror > 0.) { float f = mirror*(.25+.75*pow(1.-max(0.,dot(n,v)),3.)); c = mix(c, dome(normalize(vec3(r.x,abs(r.y),r.z)))*(kind == ${K.water} ? 1. : .8), f); }
    c += sunny*gloss*pow(max(0.,dot(r,key)),22.)*l*.55 + bounce*pow(1.-max(0.,dot(n,v)),4.)*.12;
    gl_FragColor = vec4(paint(haze(c, vP, cameraPosition))+glow*glow*mix(1.,.35,smoothstep(20.,120.,length(to))), 1.); }`;

let blank = null;
export function stoneMaterial(air, own, { pal = {}, moss = 0, glare = 0, wet = 0.12 } = {}) {
  const of = (i) => Object.keys(K).map((k) => tone((pal[k] ?? PALE[k])[i])), v = (value) => ({ value });
  blank ??= new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...air.uniforms, shade: v(blank), cover: v(new THREE.Matrix4()), texel: v(0), pa: v(of(0)), pb: v(of(1)), key: v(new THREE.Vector3(...own.sun)), sunny: v(new THREE.Vector3(...own.sunny)), shadow: v(new THREE.Vector3(...own.shadow)), bounce: v(new THREE.Vector3(...own.bounce)), lamp: v(Array.from({ length: LAMPS }, () => new THREE.Vector4())), tint: v(Array.from({ length: LAMPS }, () => new THREE.Vector3())), glare: v(glare), moss: v(moss), wet: v(wet) } });
}
export function createShade(renderer, size) {
  const from = new THREE.OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, 1, 260), stage = new THREE.Scene(), plain = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' });
  return {
    target: () => new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    bake(into, meshes, sun, center, material) {
      from.position.set(...sun).multiplyScalar(130).add(center); from.up.set(0, 1, 0); if (Math.abs(sun[1]) > 0.97) from.up.set(0, 0, 1); from.lookAt(center); from.updateMatrixWorld(); stage.clear();
      for (const o of meshes) { const c = new THREE.Mesh(o.geometry, plain); c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); c.frustumCulled = false; stage.add(c); }
      const was = renderer.getRenderTarget(); renderer.setRenderTarget(into); renderer.clear(); renderer.render(stage, from); renderer.setRenderTarget(was); stage.clear();
      const u = material.uniforms; u.shade.value = into.depthTexture; u.cover.value.copy(from.projectionMatrix).multiply(from.matrixWorldInverse); u.texel.value = 1.2 / size;
    },
    dispose() { plain.dispose(); },
  };
}
