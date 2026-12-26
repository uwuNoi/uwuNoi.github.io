import * as THREE from '../../vendor/three/three.min.js';

export const SQ = 'float sq(float x){ return x*x; }';
export const NOISE = `${SQ}
float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; mat2 m=mat2(.8,.6,-.6,.8); for(int i=0;i<6;i++){ v+=a*noise(p); p=m*p*2.03+7.1; a*=.5; } return v; }
float hash3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x), mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x), mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p.zxy*2.03+11.3; a*=.5; } return v; }`;

export function fullscreen(fragmentShader, uniforms = {}, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra,
  });
}

const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const mesh = new THREE.Mesh(tri), scene = new THREE.Scene(), camera = new THREE.Camera();
mesh.frustumCulled = false;
scene.add(mesh);
export function compileFull(renderer, materials) {
  const all = new THREE.Scene();
  for (const m of materials) all.add(new THREE.Mesh(mesh.geometry, m));
  return renderer.compileAsync(all, camera);
}
export function drawFull(renderer, material, target) {
  mesh.material = material;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
}

export const packed = (renderer) => (renderer.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : {});
export const target = (w, h, opts = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...opts });

export function seeded(seed) {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let v = Math.imul(s ^ (s >>> 15), 1 | s); v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v; return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
}
export const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd());
export const smooth = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };

export const film = (hex) => [16, 8, 0].map((shift) => { const y = (((hex >> shift) & 255) / 255) ** 2.2, a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y; return (Math.sqrt(b * b + 0.56 * a * y) - b) / (2 * a) / 0.66; });
export const ink = (hex) => `vec3(${film(hex).map((v) => v.toFixed(5))})`;
export const PAINT = 'vec3 paint(vec3 s){ vec3 y = pow(clamp(s,0.,.965), vec3(2.2)), a = 2.51-2.43*y, b = .03-.59*y; return (sqrt(b*b+.56*a*y)-b)/(2.*a)/.66; }';
export const hue = (hex) => `vec3(${[16, 8, 0].map((k) => (((hex >> k) & 255) / 255).toFixed(4))})`;
