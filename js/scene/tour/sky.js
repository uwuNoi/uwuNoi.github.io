import * as THREE from '../../../vendor/three/three.min.js';
import { NOISE, PAINT } from '../glsl.js';

const hex = (h) => [16, 8, 0].map((k) => ((h >> k) & 255) / 255);
const BASE = { top: 0x2f6fd8, mid: 0x74b2f4, low: 0xbcdcfb, deep: 0x9cbcec, halo: 0xffd9a0, lit: 0xf0f5ff, dark: 0x8aa4e6, sun: [0.5, 0.75, 0.45], sunny: [1.05, 1.01, 0.95], shadow: 0x6a80bf, bounce: 0x94a9dc, fog: 0.011, mist: 0, cloud: 0.8, puff: 1, stars: 0, aurora: 0, aura: [0.05, 0.95, 0.72], aurb: [0.12, 0.42, 1], under: [0, 0, 0], disc: 0, glow: 1, mote: [2.4, 1.8, 0.9], rise: 0.1, motes: 0.6, size: 1, doll: [1, 1, 1], rim: [0.8, 0.78, 1] };
const COLORS = ['top', 'mid', 'low', 'deep', 'halo', 'lit', 'dark', 'shadow', 'bounce'];
export const airOf = (o) => { const a = { ...BASE, ...o }; for (const k of COLORS) if (!Array.isArray(a[k])) a[k] = hex(a[k]); const l = Math.hypot(...a.sun); a.sun = a.sun.map((v) => v / l); return a; };
const SHARED = ['top', 'mid', 'low', 'deep', 'halo', 'lit', 'dark', 'sun', 'aura', 'aurb', 'under'], ONE = ['fog', 'mist', 'cloud', 'puff', 'stars', 'aurora', 'disc'];
export function createAir() {
  const uniforms = { time: { value: 0 }, ground: { value: 0 } }, now = airOf({});
  for (const k of SHARED) uniforms[k] = { value: new THREE.Vector3(...now[k]) };
  for (const k of ONE) uniforms[k] = { value: now[k] };
  return { uniforms, now, blend(a, b, t) { for (const k in now) now[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t; for (const k of SHARED) uniforms[k].value.set(...now[k]); uniforms.sun.value.normalize(); for (const k of ONE) uniforms[k].value = now[k]; } };
}
export const AIR = `uniform float time, ground, fog, mist, cloud, puff, stars, aurora, disc; uniform vec3 top, mid, low, deep, halo, lit, dark, sun; ${NOISE} ${PAINT}
  vec3 dome(vec3 d){ float u = d.y; vec3 c = mix(low, mid, smoothstep(0.,.2,u)); c = mix(c, top, smoothstep(.12,.7,u)); c = mix(c, deep, smoothstep(.0,-.3,u)); float s = max(dot(d,sun),0.); return c + halo*(pow(s,5.)*.22+pow(s,40.)*.3); }
  vec3 haze(vec3 c, vec3 p, vec3 eye){ vec3 to = p-eye; float l = length(to); vec3 d = to/l; float f = 1.-exp(-pow(l*fog,1.35)); float h = mist*(1.-exp(-l*.05))*smoothstep(ground+7.,ground-3.,p.y+2.*noise(p*.12+vec3(time*.05,0.,0.))); return mix(c, dome(normalize(vec3(d.x,max(d.y,.015),d.z))), clamp(max(f,h),0.,1.)); }`;
export function createDome(air) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({ uniforms: air.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 c = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position = c.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 aura, aurb, under; ${AIR}
      float star(vec3 v, float n){ vec3 q = v*n, i = floor(q), f = fract(q)-.5; float h = hash3(i+7.); vec3 o = vec3(hash3(i+1.),hash3(i+2.),hash3(i+3.))-.5; return step(.86,h)*smoothstep(.16,.0,length(f-o*.6))*(.35+.65*sin(time*(1.+h*2.)+h*90.)*.5+.5); }
      vec2 bank(float a, float up){ vec2 q = vec2(a*(3.1-1.1*puff)+time*.006, up*(6.2-2.9*puff)); float wave = fbm(q*.7+3.), den = fbm(q+vec2(wave*1.1,0.)); return vec2(den, den-fbm(q+vec2(wave*1.1,0.)+vec2(.09,.15))); }
      void main(){ vec3 v = normalize(d), c = dome(v), add = vec3(0.); float up = v.y, a = atan(v.x,-v.z), s = max(dot(v,sun),0.);
        if (stars > .01) { float st = star(v,46.)*1.2+star(v,90.)*.6; add += vec3(.8,.9,1.25)*st*stars*smoothstep(-.05,.3,up); }
        if (aurora > .01) { float w = fbm(vec2(a*1.7+time*.02,time*.015)), r = noise(vec2(a*22.+w*9.,time*.12))*.6+noise(vec2(a*57.+w*14.,time*.2))*.4, base = .08+.34*w, k = smoothstep(base,base+.05,up)*exp(-(up-base)*3.4)*(.35+.9*r)*smoothstep(.34,.62,w+.12*sin(a*2.+1.)); add += mix(aura, aurb, smoothstep(.0,.4,up-base))*k*aurora*1.5; }
        if (cloud > .01) { vec2 q = bank(a, up); if (abs(a) > 2.3) q = mix(q, bank(a-sign(a)*6.28319, up), .5*smoothstep(2.3,3.14159,abs(a))); float den = q.x, li = q.y, k = smoothstep(.62-.24*cloud,.8-.22*cloud,den+.09*smoothstep(.3,.0,up)-.1*smoothstep(.35,.8,up)); vec3 cl = mix(dark, lit, smoothstep(-.09,.13,li+s*.05)); cl += halo*pow(s,6.)*.3+under*smoothstep(.46,.02,up)*smoothstep(.1,-.05,li)*(.35+.65*smoothstep(-.4,.7,dot(v,sun))); c = mix(c, cl, k*min(1.,cloud*1.2)*smoothstep(-.06,.08,up)); add *= 1.-k*.9; }
        if (disc > .01) add += halo*(smoothstep(.9985,.9992,s)*5.+pow(s,900.)*2.)*disc;
        gl_FragColor = vec4(paint(c)+add, 1.); }` }));
  m.frustumCulled = false; m.renderOrder = -20; return m;
}
