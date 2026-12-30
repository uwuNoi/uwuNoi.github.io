import * as THREE from '../../vendor/three/three.min.js';
import { fullscreen, smooth } from './glsl.js';
import { loadMap } from './maps.js';

// 從軌道往日出方向看。地面、雲頂和燈光沿用「關於我」的球面座標。
const DAWN = `
varying vec2 vUv;
uniform sampler2D land, clouds, lights;
uniform float width, lift, progress, time, gain;
uniform vec2 tilt;
float gauss(float x) { return exp(-x*x); }
void main() {
  float R = max(1.18*width, .67);
  vec2 xy = vec2((vUv.x-.5)*width, vUv.y-lift+R);
  float d = length(xy)-R;
  // 讓銀河在名字後方漸暗，光線在地平線回復。字本身仍能完全散開。
  float shade = .96 * gauss((vUv.y-lift-.286)*6.9) * gauss((vUv.x-.5)*1.15);
  if ((d>.46 && shade<.002) || vUv.y < lift-.42) discard;
  float px = fwidth(d), edge = 1.-smoothstep(-px*.6,px*.6,d);
  float x = .14*width+.011*tilt.x;
  vec2 sun = xy-vec2(x,sqrt(R*R-x*x)+.006+.008*progress+.004*tilt.y);
  float l = length(sun), span = exp(-abs(sun.x)*4.);
  float heat = gauss(sun.x*6.);
  // 射線與球面交點。先變換地軸，再取樣東亞上空。
  vec3 N = normalize(vec3(xy/R,sqrt(max(.0,1.-dot(xy,xy)/(R*R)))));
  float lat = .75;
  vec3 P = vec3(N.x, N.y*sin(lat)-N.z*cos(lat), N.y*cos(lat)+N.z*sin(lat));
  vec2 uv = vec2(.82+atan(P.x,P.z)/6.2831853+time*.00069, .5-asin(P.y)/3.14159265);
  float cloud = texture2D(clouds,uv+vec2(time*.00025,0.)).r;
  float night = texture2D(lights,uv).r;
  vec3 ground = texture2D(land,uv).rgb;
  vec3 c = vec3(.002,.004,.012)+ground*vec3(.021,.032,.061);
  c += vec3(1.,.45,.09)*night*night*2.1*(1.-cloud*.83);
  c += vec3(.07,.16,.34)*cloud*(.16+exp(-abs(d)*13.));
  c += vec3(.72,.38,.13)*heat*(.05+cloud*.74)*exp(-abs(d)*17.);
  float air = abs(d);
  vec3 halo = mix(vec3(.03,.23,.91),vec3(1.,.36,.1),heat*.86);
  c = c*edge+halo*(exp(-air*104.)*.82+exp(-air*19.)*.094);
  c += mix(vec3(.34,.84,1.6),vec3(1.9,1.25,.44),heat)*gauss(d/(.0015+px*.65))*1.52;
  // 大氣邊緣的陽光只在地平線以上可見，鏡頭眩光則能越過地平線。
  float disk = 1.-smoothstep(.012-px,.012+px,l);
  c += vec3(1.,.62,.25)*(disk*9.*(1.-edge)+exp(-l*61.)*2.8+exp(-l*12.)*.35);
  c += vec3(1.2,.77,.46)*gauss(sun.y/(.001+px))*span*span*.85;
  c += vec3(.17,.26,.62)*gauss((sun.y-.006)*240.)*span*.13;
  float a = max(edge,clamp(max(c.r,max(c.g,c.b))*1.35,0.,1.));
  gl_FragColor = vec4(c + vec3(.001,.003,.011)*shade, max(a,shade))*gain;
}`;

export function createDawn(renderer, tier, root) {
  const u = Object.fromEntries(['land', 'clouds', 'lights', 'width', 'lift', 'time', 'gain', 'progress', 'tilt'].map((k) => [k, { value: null }]));
  u.tilt.value = new THREE.Vector2();
  const mat = fullscreen(DAWN, u, { transparent: true, premultipliedAlpha: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  let ready = false, dead = false;
  Promise.all([loadMap(renderer, 'earth-' + tier.maps), loadMap(renderer, 'clouds-' + tier.maps, true), loadMap(renderer, 'night', true)])
    .then(([land, clouds, lights]) => {
      if (dead) return;
      u.land.value = land; u.clouds.value = clouds; u.lights.value = lights;
      ready = true; root.classList.add('live-dawn');
    }).catch(() => {}); // 貼圖缺少時保留原本的靜態地平線。
  return {
    mesh,
    update({ w, h, y, spare = 0, time, look, reveal, still }) {
      const p = Math.max(0, y/h);
      mesh.visible = ready && reveal > .001 && p < .88;
      if (!mesh.visible) return;
      u.width.value = w / h;
      u.lift.value = (w < h ? .31 : .25) + p * .68 + spare / h;
      u.progress.value = still ? 0 : smooth(0, .65, p);
      u.time.value = still ? 0 : time;
      u.tilt.value.set(look.x, look.y);
      u.gain.value = reveal * (1 - smooth(.13, .87, p));
    },
    dispose() {
      dead = true; root.classList.remove('live-dawn');
      mesh.geometry.dispose(); mat.dispose();
    },
  };
}
