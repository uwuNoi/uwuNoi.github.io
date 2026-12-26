import * as THREE from '../../../vendor/three/three.min.js';
import { AIR } from '../tour/sky.js';

const v = (value) => ({ value });
export const RIG = `attribute vec4 bone, weight, tint; attribute vec3 more; attribute float slot; uniform highp sampler2D rig; varying vec3 vN, vW, vO; varying vec4 vC; varying vec3 vM; varying float vD;
  mat4 joint(float b){ int x = int(b+.5)*3, y = int(slot+.5); vec4 p = texelFetch(rig,ivec2(x,y),0), q = texelFetch(rig,ivec2(x+1,y),0), r = texelFetch(rig,ivec2(x+2,y),0); return transpose(mat4(p,q,r,vec4(0.,0.,0.,1.))); }
  mat4 posed(){ mat4 m = joint(bone.x)*weight.x; if (weight.y > 0.) m += joint(bone.y)*weight.y; if (weight.z > 0.) m += joint(bone.z)*weight.z; if (weight.w > 0.) m += joint(bone.w)*weight.w; return m; }
  vec3 moved(){ mat4 m = posed(); vN = mat3(m)*normal; vO = position; vC = tint; vM = more; int w = textureSize(rig,0).x-1; vD = texelFetch(rig,ivec2(w,int(slot+.5)),0).x; return (m*vec4(position,1.)).xyz; }`;
export const FLESH = `varying vec3 vN, vW, vO; varying vec4 vC; varying vec3 vM; varying float vD; ${AIR} uniform vec4 glim; uniform vec3 glimC, dusk, shade3, vein; uniform sampler2D shadeMap; uniform mat4 cover; uniform float texel, crack, glowing, lift;
  float lit1(vec3 p, vec3 n){ vec3 q = (cover*vec4(p+n*.09,1.)).xyz*.5+.5; if (any(lessThan(q,vec3(.002))) || any(greaterThan(q,vec3(.998)))) return 1.; float s = 0.; for (int i=0;i<4;i++) s += step(q.z-.0012, texture2D(shadeMap, q.xy+(vec2(float(i%2),float(i/2))-.5)*texel*1.6).r); return s*.25; }
  vec3 bump(vec3 n, vec3 p, float a){ float e = .02, h = noise(p); return normalize(n-a*(vec3(noise(p+vec3(e,0.,0.)),noise(p+vec3(0.,e,0.)),noise(p+vec3(0.,0.,e)))-h)/e); }
  vec3 flesh(vec4 base, vec3 more){ vec3 N = normalize(vN), V = normalize(cameraPosition-vW); if (dot(N,V) < 0.) N = -N; float metal = smoothstep(.5,.75,more.y), near = 1.-smoothstep(6.,16.,length(cameraPosition-vW)); if (near > .01) N = bump(bump(N, vO*11., .035*near), vO*47., .02*near*(1.-metal*.4));
    vec3 a = base.rgb; float wear = noise(vO*8.)*.6+noise(vO*23.)*.4; a *= .74+.5*wear; a = mix(a, a*vec3(.36,.3,.34), smoothstep(.75,.3,more.x)*.7); float d = dot(N,sun), sh = lit1(vW,N), l = smoothstep(-.12,.34,d)*sh, nv = max(dot(N,V),0.); vec3 R = reflect(-V,N), H = normalize(sun+V);
    vec3 amb = mix(shade3*.7, mix(shade3, low, .3), N.y*.5+.5)*more.x, c = a*(amb+dusk*l*mix(.75,1.,more.x)*1.08); float rough = mix(.62,.26,more.y)+wear*.12, p = 2./(rough*rough*rough*rough)-2., s = pow(max(dot(N,H),0.), p)*(p+2.)*.05*l; vec3 f0 = mix(vec3(.045), a, metal), F = f0+(1.-f0)*pow(1.-nv,5.);
    c = mix(c, c*.35, metal); vec3 env = mix(shade3*.8, mix(low, mid, clamp(R.y,0.,1.)), smoothstep(-.25,.4,R.y))*more.x; c += env*F*mix(.35,1.25,metal)+dusk*s*(f0*6.+.12); c += dusk*pow(1.-nv,3.5)*smoothstep(-.3,.6,dot(N,normalize(vec3(-sun.x,.6,-sun.z))))*.3*more.x;
    c += a*(shade3+dusk*.35)*lift*(.35+.65*pow(1.-nv,2.));
    vec3 q = glim.xyz-vW; float g = length(q)/glim.w; c += (a+.05)*glimC*(max(0.,dot(N,normalize(q)))*.75+.25)/(1.+g*g*5.);
    if (crack > 0.) { float w = abs(noise(vO*5.5+noise(vO*13.)*.7)-.5), k = smoothstep(.016,.0,w)*smoothstep(.55,.72,noise(vO*2.6+3.))*(1.-metal); c = mix(c, vein*(1.2+.5*sin(time*3.+vO.y*6.)), k*crack); }
    return mix(c, base.rgb*glowing*(1.+.18*sin(time*4.+vO.y*3.)), min(1.,base.a)); }`;
const REST = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
let blank = null; export const lookOf = () => { blank ??= new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true; return { shadeMap: v(blank), cover: v(new THREE.Matrix4().makeScale(0, 0, 0)), texel: v(0) }; };

export function createFlesh(geometry, bones, count, air, look, { crack = 0, vein = [2.4, 0.3, 1.5], glowing = 2.4, floor, skin, move = RIG, more = {}, lift = 0.12 } = {}) {
  const wide = bones * 3 + 1, data = new Float32Array(wide * count * 4), rig = new THREE.DataTexture(data, wide, count, THREE.RGBAFormat, THREE.FloatType); for (let n = 0; n < count; n++) for (let b = 0; b < bones; b++) data.set(REST, (n * wide + b * 3) * 4); rig.needsUpdate = true;
  const g = new THREE.InstancedBufferGeometry(); for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]); g.setIndex(geometry.index); g.setAttribute('slot', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1)); g.instanceCount = count;
  const uniforms = { ...air.uniforms, ...look, rig: v(rig), crack: v(crack), vein: v(new THREE.Vector3(...vein)), glowing: v(glowing), floor: floor ?? v(new THREE.Vector4(0, 0, 0, 1)), now: v(0), lift: v(lift), ...more };
  const body = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, vertexShader: `${move} void main(){ vW = moved(); gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`, fragmentShader: `${FLESH} ${skin ?? 'vec4 base(){ return vC; }'} void main(){ float hole = noise(vO*7.)*.6+noise(vO*17.)*.4; if (vD > 0. && hole < vD*1.15) discard; vec3 c = flesh(base(), vM); c += vein*2.*smoothstep(.12,.0,hole-vD*1.15)*step(.001,vD); gl_FragColor = vec4(paint(haze(c, vW, cameraPosition)), 1.); }` }));
  const dark = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: `${move} uniform vec3 sun; uniform vec4 floor; void main(){ vec3 w = moved(); float up = max(0.,w.y-floor.y); w -= sun*(up/max(.35,sun.y)); gl_Position = vec4((w.x-floor.x)/floor.w,(w.z-floor.z)/floor.w,0.,1.); }`, fragmentShader: 'varying float vD; void main(){ if (vD > .5) discard; gl_FragColor = vec4(1.); }' }));
  for (const o of [body, dark]) o.frustumCulled = false; body.renderOrder = 1;
  return { body, dark, uniforms, data, wide, bones, geometry: g, send(n) { g.instanceCount = n; rig.needsUpdate = true; }, gone(n, x) { data[(n * wide + bones * 3) * 4] = x; }, free() { rig.dispose(); } };
}

const M = new Float64Array(12 * 40);
export function solve(data, at, root, joints, up, turn, slide) {
  for (let b = 0; b < joints.length; b++) {
    const [x, y, z] = turn[b] ?? [0, 0, 0], a = Math.cos(x), s = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z), j = joints[b], m = slide?.[b], R = [c * e, -c * f, d, a * f + s * e * d, a * e - s * f * d, -s * c, s * f - a * e * d, s * e + a * f * d, a * c], T = [0, 1, 2].map((i) => j[i] + (m?.[i] ?? 0) - (R[i * 3] * j[0] + R[i * 3 + 1] * j[1] + R[i * 3 + 2] * j[2])), P = up[b] < 0 ? null : up[b] * 12, o = b * 12;
    for (let r = 0; r < 3; r++) { const p0 = P === null ? root[r * 4] : M[P + r * 4], p1 = P === null ? root[r * 4 + 1] : M[P + r * 4 + 1], p2 = P === null ? root[r * 4 + 2] : M[P + r * 4 + 2], p3 = P === null ? root[r * 4 + 3] : M[P + r * 4 + 3]; for (let k = 0; k < 3; k++) M[o + r * 4 + k] = p0 * R[k] + p1 * R[k + 3] + p2 * R[k + 6]; M[o + r * 4 + 3] = p0 * T[0] + p1 * T[1] + p2 * T[2] + p3; }
  }
  for (let i = 0; i < joints.length * 12; i++) data[at + i] = M[i];
}
export const rootOf = (p, yaw, s = 1, spin) => { const c = Math.cos(yaw) * s, d = Math.sin(yaw) * s, m = [c, 0, d, p[0], 0, s, 0, p[1], -d, 0, c, p[2]]; if (!spin) return m; const [k, a, h] = spin, C = Math.cos(a), S = Math.sin(a), t = 1 - C, R = [t * k[0] * k[0] + C, t * k[0] * k[1] - S * k[2], t * k[0] * k[2] + S * k[1], t * k[0] * k[1] + S * k[2], t * k[1] * k[1] + C, t * k[1] * k[2] - S * k[0], t * k[0] * k[2] - S * k[1], t * k[1] * k[2] + S * k[0], t * k[2] * k[2] + C], o = new Array(12); for (let r = 0; r < 3; r++) { for (let i = 0; i < 3; i++) o[r * 4 + i] = R[r * 3] * m[i] + R[r * 3 + 1] * m[4 + i] + R[r * 3 + 2] * m[8 + i]; o[r * 4 + 3] = p[r] + (r === 1 ? h : 0) - R[r * 3 + 1] * h; } return o; };
