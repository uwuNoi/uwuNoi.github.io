import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, fullscreen } from './glsl.js';

export function createBlackHole({ steps, sky }) {
  const mat = fullscreen(`
    varying vec2 vUv; uniform sampler2D scene, sky; uniform mat4 invProj, camWorld, viewProj; uniform mat3 tilt; uniform vec3 hole, eye;
    uniform float rs, time, power, skyGain, skyTurn; ${NOISE}
    const float R = 15., IN = 2.35, OUT = 9.6;

    vec3 behind(vec3 d){
      vec4 q = viewProj*vec4(eye + d*300., 1.); vec2 uv = q.xy/q.w*.5+.5;
      float s = sin(skyTurn), o = cos(skyTurn); vec3 e = vec3(o*d.x - s*d.z, d.y, s*d.x + o*d.z);
      vec3 far = textureLod(sky, vec2(atan(e.x,-e.z)/6.28318+.5, asin(clamp(e.y,-1.,1.))/3.14159+.5), 0.).rgb*skyGain;
      if (q.w <= 0.) return far;
      vec2 m = min(uv, 1.-uv); return mix(far, textureLod(scene, clamp(uv,0.,1.), 0.).rgb, smoothstep(0.,.06,min(m.x,m.y)));
    }

    vec4 disc(vec3 p, vec3 ray){
      float r = length(p.xz); if (r < IN || r > OUT) return vec4(0.);
      float a = atan(p.z,p.x), w = 2.3*pow(r,-1.5);
      float T = 9., n = 0.;
      for (int i=0;i<2;i++){ float t = fract(time/T + float(i)*.5), b = 1.-abs(2.*t-1.), g = a - (t-.5)*T*w - log(r)*1.6;
        vec3 q = vec3(cos(g)*2.3, sin(g)*2.3, r*2.7 + float(i)*13.);
        n += b*(.62*fbm(q*vec3(1.,1.,1.15)) + .38*fbm(vec3(q.xy*2.4, r*9.+float(i)*5.))); }
      float band = .72 + .28*sin(r*7.+n*5.);
      float dens = smoothstep(IN,IN+.35,r)*pow(smoothstep(OUT,3.2,r),1.25)*smoothstep(.22,.74,n)*band;
      float heat = pow(IN/r, 1.15);
      vec3 c = mix(vec3(1.,.20,.035), vec3(1.,.52,.17), smoothstep(.12,.42,heat)); c = mix(c, vec3(1.,.86,.66), smoothstep(.42,.95,heat));
      vec3 v = vec3(-p.z,0.,p.x)/r*sqrt(.5/(r-1.)); float g = sqrt(1.-1.45/r)/(1.+dot(v,ray)); 
      c *= mix(vec3(1.,.8,.62), vec3(.86,.95,1.18), smoothstep(.55,1.35,g));
      return vec4(c*dens*heat*pow(g,3.2)*7.5, clamp(dens*1.5,0.,.96));
    }

    void main(){
      vec4 far = invProj*vec4(vUv*2.-1., 1., 1.); vec3 ray = normalize(mat3(camWorld)*(far.xyz/far.w));
      vec3 straight = texture2D(scene, vUv).rgb;
      vec3 p = transpose(tilt)*((eye-hole)/rs), v = transpose(tilt)*ray;
      float b = dot(p,v), c2 = dot(p,p)-R*R, q = b*b-c2;
      if (c2 > 0.) { if (q < 0. || b > 0.) { gl_FragColor = vec4(straight,1.); return; } p += v*(-b-sqrt(q)); }
      float edge = c2 > 0. ? smoothstep(0., R*R*.45, q) : 1.;
      vec3 h = cross(p,v); float h2 = dot(h,h); vec3 col = vec3(0.); float pass = 1.; bool gone = false;
      float jit = hash2(gl_FragCoord.xy+fract(time)*17.);
      for (int i=0;i<${steps};i++){
        float r = length(p);
        if (r < 1.02) { gone = true; break; }
        if (r > R*1.01 && dot(p,v) > 0.) break;
        float dt = clamp(.19*(r-.62), .07, 2.2); if (i==0) dt *= .4+.6*jit;
        vec3 m = p + v*dt*.5; float m2 = dot(m,m); v -= 1.5*h2*m/(m2*m2*sqrt(m2))*dt; vec3 n = m + v*dt*.5;
        if (p.y*n.y < 0.) { vec3 x = mix(p, n, p.y/(p.y-n.y)); vec4 d = disc(x, normalize(v)); col += pass*d.rgb; pass *= 1.-d.a; if (pass < .02) break; }
        col += pass*vec3(1.,.42,.14)*exp(-abs(n.y)*5.)*smoothstep(8.5,2.6,r)*smoothstep(1.3,2.6,r)*dt*.028;
        p = n;
      }
      if (dot(p,p) < 9.) gone = true;
      vec3 bg = gone ? vec3(0.) : behind(normalize(tilt*v));
      gl_FragColor = vec4(mix(straight, col*power + bg*pass, edge*min(1.,power*1.2)), 1.);
    }`, {
    scene: { value: null }, sky: { value: sky }, invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, viewProj: { value: new THREE.Matrix4() },
    tilt: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.02, 0, -0.2))) }, hole: { value: new THREE.Vector3() }, eye: { value: new THREE.Vector3() },
    rs: { value: 1 }, time: { value: 0 }, power: { value: 1 }, skyGain: { value: 1 }, skyTurn: { value: 0 },
  });
  return mat;
}
