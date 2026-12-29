import * as THREE from '../../vendor/three/three.min.js';
import { seeded, smooth } from './glsl.js';

// 光速躍遷：星星收向目的地、拉成光線、一道閃光、減速抵達。整組畫在鏡頭座標裡，用法跟列車一樣
const TIME = 1.9, LONG = 90, FLASH = 0.56;

export function createJump({ streaks = 700 } = {}) {
  const group = new THREE.Group(); group.matrixAutoUpdate = false; group.visible = false;
  const rnd = seeded(41), geo = new THREE.InstancedBufferGeometry(), seed = new Float32Array(streaks * 4), hue = new Float32Array(streaks);
  for (let i = 0; i < streaks; i++) { seed.set([rnd() * 6.2832, 0.5 + 15 * rnd() ** 0.7, rnd(), rnd() ** 3], i * 4); hue[i] = rnd(); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); geo.setAttribute('hue', new THREE.InstancedBufferAttribute(hue, 1));
  const u = { axis: { value: new THREE.Vector3(0, 0, -1) }, tint: { value: new THREE.Vector3(1, 1, 1) }, gone: { value: 0 }, reach: { value: 0 }, fade: { value: 0 }, hot: { value: 0 }, wide: { value: 0.002 }, aspect: { value: 1 } };
  const lines = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute vec4 seed; attribute float hue; uniform vec3 axis, tint; uniform float gone, reach, wide, aspect, hot; varying vec3 vC; varying vec2 vP;
      void main(){ vec3 side = normalize(cross(axis, vec3(0.,1.,0.))), up = cross(side, axis), off = (side*cos(seed.x) + up*sin(seed.x))*seed.y;
        float z = mod(seed.z*${LONG.toFixed(1)} - gone, ${LONG.toFixed(1)}), near = max(z, 1.), far = max(z + reach*(.55+.9*seed.w), near + .02);
        vec4 a = projectionMatrix*vec4(axis*near + off, 1.), b = projectionMatrix*vec4(axis*far + off, 1.);
        vec2 d = (a.xy/max(a.w,.05) - b.xy/max(b.w,.05))*vec2(aspect,1.); float run = length(d); d = run > 1e-5 ? d/run : vec2(1.,0.);
        vec4 p = mix(a, b, position.x); float w = wide*(.7+1.9*seed.w)*mix(1., .45, position.x);
        vec2 q = d*(position.x < .5 ? w : -w) + vec2(-d.y,d.x)*position.y*w; p.xy += q/vec2(aspect,1.)*p.w; gl_Position = a.w < .1 ? vec4(2.,2.,2.,1.) : p;
        vec3 cool = mix(vec3(.75,.83,1.), vec3(1.,.97,.92), step(.45,hue));
        vC = mix(cool, tint, .55*hot*step(.3,hue))*(.35+2.2*seed.w)*smoothstep(${LONG.toFixed(1)}, ${(LONG * 0.55).toFixed(1)}, z)*smoothstep(0., 3., z); vP = vec2(position.x, position.y); }`,
    fragmentShader: 'varying vec3 vC; varying vec2 vP; uniform float fade; void main(){ float t = 1.-vP.x; gl_FragColor = vec4(vC*exp(-vP.y*vP.y*3.5)*t*t*(3.-2.*t)*fade, 1.); }',
  }));
  lines.frustumCulled = false; lines.renderOrder = 92; group.add(lines);

  let t = 2, rate = 1, gone = 0;
  const speed = () => smooth(0.08, 0.46, t) * (1 - smooth(0.52, 0.9, t));
  return {
    group,
    get flying() { return t < 1; },
    get push() { return t < 1 ? speed() : 0; },
    // 鏡頭先頓一下再加速，抵達時收得比較快
    get tempo() { return t < 1 ? 1.5 - 0.95 * smooth(0.16, 0.6, t) : 1; },
    get flash() { return t < 1 ? Math.exp(-(((t - FLASH) / (t < FLASH ? 0.075 : 0.13)) ** 2)) : 0; },
    launch() { t = 0; rate = 1; },
    hurry() { if (t < 1) rate = 3; },
    stop() { t = 2; group.visible = false; },
    update({ dt, target, tint, aspect, tall, dim }) {
      if (t >= 1) { group.visible = false; return; }
      t = Math.min(1, t + (dt * rate) / TIME);
      const v = speed(); gone += dt * (2 + 130 * v * v);
      group.visible = group.matrixWorldNeedsUpdate = true;
      u.axis.value.copy(target).normalize(); u.tint.value.set(...tint); u.aspect.value = aspect; u.wide.value = tall ? 0.0019 : 0.0024;
      u.gone.value = gone; u.reach.value = 0.05 + 34 * v * v; u.hot.value = smooth(0.3, FLASH, t);
      u.fade.value = smooth(0, 0.14, t) * (1 - smooth(0.6, 0.96, t)) * dim;
    },
  };
}
