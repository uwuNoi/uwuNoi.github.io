import * as THREE from '../../vendor/three/three.min.js';

export function pointsMaterial({ extraVert = '', extraHead = '', uniforms = {}, max = 40, grow = 0.5 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: 1 }, uFade: { value: 1 }, uGrow: { value: grow }, uMax: { value: max }, uTime: { value: 0 }, ...uniforms },
    vertexShader: `
      attribute float size; attribute vec3 tint; varying vec3 vTint; varying float vDim;
      uniform float uPx, uGrow, uMax, uTime; ${extraHead}
      void main(){
        vec3 pos = position, col = tint; float s = size; ${extraVert}
        vec4 mv = modelViewMatrix * vec4(pos, 1.);
        s *= uPx * pow(length(modelMatrix[0].xyz), uGrow) / max(.05, -mv.z);
        vDim = min(1., s*s/2.6) * smoothstep(.1, 1.6, -mv.z);
        gl_PointSize = clamp(s, 1.6, uMax); vTint = col;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vTint; varying float vDim; uniform float uFade;
      void main(){
        float d = length(gl_PointCoord - .5) * 2.;
        float a = exp(-d*d*5.5) - .0041;
        if (a <= 0.) discard;
        gl_FragColor = vec4(vTint * (a * vDim * uFade), 1.);
      }`,
  });
}

export function pointsGeometry(count, fill) {
  const pos = new Float32Array(count * 3), size = new Float32Array(count), tint = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const s = fill(i);
    pos.set(s.pos, i * 3); size[i] = s.size; tint.set(s.tint, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  return g;
}

export function createPoints(count, fill, opts) {
  const p = new THREE.Points(pointsGeometry(count, fill), pointsMaterial(opts));
  p.frustumCulled = false;
  return p;
}
