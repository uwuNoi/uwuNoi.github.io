import * as THREE from '../../vendor/three/three.min.js';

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
