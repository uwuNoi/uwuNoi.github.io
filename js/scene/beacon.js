import * as THREE from '../../vendor/three/three.min.js';
import { SQ } from './glsl.js';

export function createBeacon(color) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Vector3(...color) }, size: { value: 0.1 }, fade: { value: 1 }, aspect: { value: 1 }, time: { value: 0 } },
    vertexShader: 'varying vec2 p; uniform float size, aspect; void main(){ p = position.xy; vec4 c = projectionMatrix*modelViewMatrix*vec4(0.,0.,0.,1.); c.xy += position.xy*vec2(size/aspect,size)*c.w; gl_Position = c; }',
    fragmentShader: `varying vec2 p; uniform vec3 tint; uniform float fade, time;
      float spike(vec2 q, float w){ return exp(-abs(q.y)*w)*exp(-abs(q.x)*6.5); }
      void main(){ float r = length(p); mat2 m = mat2(.5,.866,-.866,.5); vec2 a = p.yx, b = m*a, c = m*b;
        float s = spike(a,95.) + spike(b,95.) + spike(c,95.) + .4*spike(p,120.);
        float v = exp(-r*r*900.)*9. + exp(-r*22.)*.9 + s*1.15*(.93+.07*sin(time*3.1)); v *= smoothstep(1.,.55,r);
        gl_FragColor = vec4(mix(tint, vec3(1.), exp(-r*r*700.)*.8)*v*fade, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

export function createMeteor(camera) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 1 } },
    vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float t; ${SQ} void main(){ float head = t*1.35, d = head-q.x; float a = step(0.,d)*exp(-d*7.)*exp(-sq((q.y-.5)*9.)) + exp(-(d*d*900.+sq((q.y-.5)*7.)))*2.5; gl_FragColor = vec4(vec3(.75,.86,1.)*a*sin(min(t,1.)*3.1416)*2.2, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.07), mat);
  m.frustumCulled = false; m.visible = false; m.renderOrder = -3;
  camera.add(m);
  let wait = 5, t = 2;
  return (dt, active) => {
    if (t < 1) { t += dt / 1.1; mat.uniforms.t.value = t; m.visible = t < 1; return; }
    m.visible = false;
    if (active && (wait -= dt) < 0) { wait = 6 + Math.random() * 9; t = 0; m.position.set((Math.random() - 0.5) * 14, 2 + Math.random() * 4, -20); m.rotation.z = -0.35 - Math.random() * 0.5 + (Math.random() < 0.5 ? 3.5 : 0); }
  };
}
