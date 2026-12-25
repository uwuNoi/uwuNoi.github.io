import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, packed, drawFull, fullscreen, seeded, target } from './glsl.js';
import { createPoints } from './points.js';

export function createSky(renderer, { size, count }) {
  const map = target(size, size / 2, { ...packed(renderer), generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping });
  const bake = fullscreen(`varying vec2 vUv; ${NOISE}
    float ridge(vec3 p){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*(1.-abs(2.*noise(p)-1.)); p=p.zxy*2.07+4.7; a*=.5; } return v; }
    void main(){
      float lon = (vUv.x-.5)*6.28318, lat = (vUv.y-.5)*3.14159;
      vec3 d = vec3(cos(lat)*sin(lon), sin(lat), -cos(lat)*cos(lon));
      vec3 axis = normalize(vec3(.34,.86,-.38)); float band = dot(d, axis);
      vec3 w = d + .35*(vec3(fbm(d*2.1+3.), fbm(d*2.1+17.), fbm(d*2.1+31.))-.5);
      float cloud = fbm(w*3.2); float detail = fbm(w*9.+5.), fine = fbm(w*27.+2.), dark = ridge(w*3.4+2.), thread = ridge(w*8.+9.);
      float milky = exp(-pow(band*3.6 + (cloud-.5)*1.1, 2.));
      vec3 c = mix(vec3(.05,.09,.26), vec3(.55,.36,.27), smoothstep(.35,1.,milky)) * milky * milky * (.1+1.5*detail*detail*(.5+fine)) * .13;
      c *= 1. - .95*smoothstep(.56,.84,dark)*smoothstep(.1,.6,milky);
      c *= 1. - .6*smoothstep(.62,.9,thread);
      float rose = smoothstep(.52,.80,fbm(w*1.9+40.)), teal = smoothstep(.55,.84,fbm(w*1.7+71.));
      float gas = pow(thread, 3.)*(.3+1.4*fine)*detail*2.;
      c += vec3(.60,.05,.17)*rose*gas*.20 + vec3(.03,.20,.42)*teal*gas*.22 + vec3(.005,.009,.024)*cloud;
      gl_FragColor = vec4(c, 1.);
    }`);
  drawFull(renderer, bake, map);
  bake.dispose();

  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { map: { value: map.texture }, gain: { value: 1 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform sampler2D map; uniform float gain;
      void main(){ vec3 n = normalize(d); vec2 uv = vec2(atan(n.x,-n.z)/6.28318+.5, asin(clamp(n.y,-1.,1.))/3.14159+.5);
        vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x = fract(dx.x+.5)-.5; dy.x = fract(dy.x+.5)-.5;
        gl_FragColor = vec4(textureGrad(map, uv, dx, dy).rgb*gain, 1.); }`,
  }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;

  const rnd = seeded(7);
  const stars = createPoints(count, () => {
    const u = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u), v = rnd(), big = rnd() ** 14, b = 0.25 + 0.9 * rnd() ** 3 + big * 5;
    const tint = v < 0.22 ? [1, 0.72, 0.46] : v < 0.6 ? [0.62, 0.77, 1] : [1, 0.98, 0.95];
    return { pos: [s * Math.cos(a) * 400, u * 400, s * Math.sin(a) * 400], size: 0.8 + 1.6 * big, tint: tint.map((c) => c * b) };
  }, { max: 14 });
  stars.renderOrder = -9;
  const group = new THREE.Group();
  group.add(dome, stars);
  return { group, texture: map.texture, set(gain, starGain, px) { dome.material.uniforms.gain.value = gain; stars.material.uniforms.uFade.value = starGain; stars.material.uniforms.uPx.value = px; } };
}
