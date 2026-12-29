import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, packed, drawFull, fullscreen, gauss, seeded, target } from './glsl.js';
import { createPoints } from './points.js';

export function createSky(renderer, { size, count }) {
  const map = target(size, size / 2, { ...packed(renderer), generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping });
  const bake = fullscreen(`varying vec2 vUv; ${NOISE}
    float ridge(vec3 p){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*(1.-abs(2.*noise(p)-1.)); p=p.zxy*2.07+4.7; a*=.5; } return v; }
    void main(){
      float lon = (vUv.x-.5)*6.28318, lat = (vUv.y-.5)*3.14159;
      vec3 d = vec3(cos(lat)*sin(lon), sin(lat), -cos(lat)*cos(lon));
      vec3 axis = normalize(vec3(.52,.80,-.30)), heart = normalize(vec3(-.62,.10,-.78)); heart = normalize(heart - axis*dot(heart,axis));
      vec3 w = d + .24*(vec3(fbm(d*2.6+3.), fbm(d*2.6+17.), fbm(d*2.6+31.))-.5) + .05*(vec3(fbm(d*11.+3.), fbm(d*11.+17.), fbm(d*11.+31.))-.5);
      float y = dot(w, axis), mid = smoothstep(.1,1.,dot(d,heart)); vec3 z = w + axis*y*1.3;
      float cloud = fbm(w*3.1+6.), fine = fbm(w*12.+2.), grain = fbm(mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*w*52.+8.), specks = pow(noise(mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*d*230.)*.5 + noise(mat3(.60,-.64,.48,.80,.48,-.36,0.,.60,.80)*d*317.+9.)*.5, 5.)*1.7;
      float band = exp(-sq(y*(8.4-3.6*mid))), wide = exp(-sq(y*(3.4-1.*mid)));
      float lit = (.004 + wide*.034 + band*(.15+.42*mid*mid))*(.20+1.9*cloud*cloud)*(.10+.95*fine*fine*2.+.9*grain*grain+1.5*specks*band);
      float lane = smoothstep(.55,.86, ridge(z*2.5+2.)+.16*(fine-.5))*exp(-sq(y*5.6)), thread = smoothstep(.60,.93, ridge(z*7.2+9.)+.2*(grain-.5))*exp(-sq(y*3.4));
      vec3 c = mix(vec3(.64,.70,.86), vec3(1.,.84,.66), smoothstep(.05,.9,mid*band+.25*band))*lit;
      c = c*mix(vec3(1.), vec3(.12,.085,.07), 1.-exp(-(lane*3.+thread*1.3)));
      c += vec3(.85,.16,.22)*smoothstep(.70,.88,fbm(w*8.5+40.))*band*(.4+fine)*.055 + vec3(.0016,.0022,.0040);
      c *= .34;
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

  const rnd = seeded(7), tip = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.52, 0.8, -0.3).normalize());
  const stars = createPoints(count, () => {
    const u = rnd() < 0.5 ? rnd() * 2 - 1 : Math.max(-1, Math.min(1, gauss(rnd) * 0.17)), a = rnd() * 6.2832, s = Math.sqrt(1 - u * u), v = rnd(), big = rnd() ** 14, b = 0.18 + 0.6 * rnd() ** 3 + big * 1.6;
    const tint = v < 0.3 ? [1, 0.76, 0.52] : v < 0.52 ? [0.7, 0.82, 1] : [1, 0.97, 0.93];
    return { pos: new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a)).applyQuaternion(tip).multiplyScalar(400).toArray(), size: 0.8 + 1.6 * big, tint: tint.map((c) => c * b) };
  }, { max: 14 });
  stars.renderOrder = -9;
  const group = new THREE.Group();
  group.add(dome, stars);
  return { group, dome, set(gain, starGain, px) { dome.material.uniforms.gain.value = gain; stars.material.uniforms.uFade.value = starGain; stars.material.uniforms.uPx.value = px; } };
}
