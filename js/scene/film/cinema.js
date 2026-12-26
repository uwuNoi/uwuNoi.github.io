import * as THREE from '../../../vendor/three/three.min.js';
import { drawFull, fullscreen, target } from '../glsl.js';

const v = (value) => ({ value });
const LENS = `varying vec2 vUv; uniform sampler2D tex, depth; uniform mat4 inv; uniform vec2 px, lens; uniform float ratio;
  float away(vec2 u){ vec4 p = inv*vec4(u*2.-1., texture2D(depth,u).r*2.-1., 1.); return -p.z/p.w; }
  float coc(float z){ return clamp(lens.y*(1./lens.x-1./max(z,.05)), -.02, .013); }
  float grain(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }`;
const SHADE = `varying vec2 vUv; uniform sampler2D depth; uniform mat4 inv; uniform vec2 px; uniform float reach, ratio;
  vec3 at(vec2 u){ vec4 p = inv*vec4(u*2.-1., texture2D(depth,u).r*2.-1., 1.); return p.xyz/p.w; }
  float grain(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
  void main(){ vec3 p = at(vUv); if (-p.z > 120.) { gl_FragColor = vec4(1.); return; }
    vec3 l = p-at(vUv-vec2(px.x,0.)), r = at(vUv+vec2(px.x,0.))-p, d = p-at(vUv-vec2(0.,px.y)), u = at(vUv+vec2(0.,px.y))-p; vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u)); if (dot(n,p) > 0.) n = -n;
    float spin = grain(gl_FragCoord.xy)*6.283, sum = 0., all = 0.; for (int i=0;i<TAPS;i++) { float k = (float(i)+.5)/float(TAPS), R = i%2 == 0 ? .45 : 1.9, s = min(.16, R*sqrt(k)*reach/-p.z); vec2 o = vec2(cos(spin+float(i)*2.4), sin(spin+float(i)*2.4))*s; vec3 q = at(vUv+o*vec2(ratio,1.))-p; float e = length(q); sum += max(0., dot(n,q)/max(e,1e-3)-.1)*smoothstep(R*1.3,0.,e); all += 1.; }
    gl_FragColor = vec4(clamp(1.-sum/all*2.6,0.,1.)); }`;

export function createCinema(renderer, { samples = 4, fine = 1 } = {}) {
  const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType), main = target(4, 4, { depthBuffer: true, samples, depthTexture: depth }), half = target(4, 4), soft = target(4, 4), shade = target(4, 4, { type: THREE.UnsignedByteType }), mixed = target(4, 4), moved = target(4, 4);
  const inv = v(new THREE.Matrix4()), px = v(new THREE.Vector2()), hx = v(new THREE.Vector2()), lens = v(new THREE.Vector2(10, 0)), ratio = v(1), reach = v(1), back = v(new THREE.Matrix4()), shutter = v(0), D = v(depth);
  const occlude = fullscreen(SHADE, { depth: D, inv, px: hx, reach, ratio }, { defines: { TAPS: fine >= 1 ? 16 : 10 } });
  const shrink = fullscreen(`${LENS} void main(){ vec3 c = vec3(0.); float w = 0.; for (int i=0;i<4;i++) { vec3 s = min(texture2D(tex, vUv+(vec2(float(i%2),float(i/2))-.5)*px).rgb, vec3(30.)); float k = 1./(1.+max(s.r,max(s.g,s.b))*.25); c += s*k; w += k; } gl_FragColor = vec4(c/w, coc(away(vUv))); }`, { tex: v(main.texture), depth: D, inv, px, lens, ratio });
  const bokeh = fullscreen(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float ratio; float grain(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
    void main(){ vec4 m = texture2D(tex,vUv); vec3 c = m.rgb; float w = 1., near = 0., spin = grain(gl_FragCoord.xy)*6.283, own = abs(m.a); for (int i=0;i<TAPS;i++) { float r = sqrt((float(i)+.5)/float(TAPS))*.02, a = spin+float(i)*2.39996; vec4 s = texture2D(tex, vUv+vec2(cos(a)*ratio,sin(a))*r); float k = s.a < 0. ? -s.a : min(s.a, own*1.5), in1 = smoothstep(r-.0016, r+.0008, k); c += s.rgb*in1; w += in1; near += s.a < -.001 ? in1 : 0.; }
      gl_FragColor = vec4(c/w, clamp(max(smoothstep(.0008,.0028,own), near/float(TAPS)*3.), 0., 1.)); }`, { tex: v(half.texture), px: hx, ratio }, { defines: { TAPS: fine >= 1 ? 34 : 16 } });
  const compose = fullscreen(`${LENS} uniform sampler2D blur, shade; uniform vec2 hx; uniform float dim; void main(){ vec3 c = texture2D(tex,vUv).rgb; float z = away(vUv), s = 0., w = 0.; for (int y=-1;y<=2;y++) for (int x=-1;x<=2;x++) { vec2 u = vUv+(vec2(float(x),float(y))-.5)*hx; float k = 1./(.02+abs(away(u)-z)/max(z,.5)); s += texture2D(shade,u).r*k; w += k; } s /= w; s = mix(1., s, dim*smoothstep(90.,40.,z)); float lum = max(c.r,max(c.g,c.b)); c *= mix(mix(vec3(.3,.27,.4)*s, vec3(1.), s), vec3(1.), smoothstep(1.1,2.4,lum)); vec4 b = texture2D(blur,vUv); gl_FragColor = vec4(mix(c, b.rgb, b.a), 1.); }`, { tex: v(main.texture), depth: D, inv, px, lens, ratio, blur: v(soft.texture), shade: v(shade.texture), hx, dim: v(1) });
  const drag = fullscreen(`${LENS} uniform mat4 back; uniform float shutter; void main(){ vec4 q = back*vec4(vUv*2.-1., texture2D(depth,vUv).r*2.-1., 1.); vec2 m = (vUv-(q.xy/q.w*.5+.5))*shutter; float l = length(m*vec2(1./ratio,1.)); m *= min(1., .032/max(l,1e-5)); if (l < .0008) { gl_FragColor = texture2D(tex,vUv); return; } float n = grain(gl_FragCoord.xy); vec3 c = vec3(0.); for (int i=0;i<TAPS;i++) c += min(texture2D(tex, vUv+m*((float(i)+n)/float(TAPS)-.5)).rgb, vec3(40.)); gl_FragColor = vec4(c/float(TAPS), 1.); }`, { tex: v(mixed.texture), depth: D, inv, px, lens, ratio, back, shutter }, { defines: { TAPS: fine >= 1 ? 12 : 7 } });
  const was = new THREE.Matrix4(), now = new THREE.Matrix4(); let W = 0, H = 0, fresh = true;
  return {
    main, materials: [occlude, shrink, bokeh, compose, drag], cut() { fresh = true; },
    resize(w, h) { if (w === W && h === H) return; W = w; H = h; const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); main.setSize(w, h); for (const t of [mixed, moved]) t.setSize(w, h); for (const t of [half, soft, shade]) t.setSize(a, b); px.value.set(1 / w, 1 / h); hx.value.set(1 / a, 1 / b); ratio.value = h / w; },
    render(camera, { focus, open = 0.017, dt, dim = 1 }) {
      inv.value.copy(camera.projectionMatrixInverse); now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (fresh) was.copy(now); back.value.copy(now).invert().premultiply(was); was.copy(now); shutter.value = fresh || !dt ? 0 : Math.min(1, 0.42 * (1 / 60 / Math.max(dt, 1 / 240))); fresh = false; lens.value.set(Math.max(0.3, focus), open); reach.value = camera.projectionMatrix.elements[5] * 0.5; compose.uniforms.dim.value = dim;
      drawFull(renderer, occlude, shade); drawFull(renderer, shrink, half); drawFull(renderer, bokeh, soft); drawFull(renderer, compose, mixed); drawFull(renderer, drag, moved); return moved;
    },
    dispose() { for (const t of [main, half, soft, shade, mixed, moved]) t.dispose(); depth.dispose(); for (const m of [occlude, shrink, bokeh, compose, drag]) m.dispose(); },
  };
}
