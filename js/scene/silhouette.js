// 首頁最後那兩個地方的剪影。形狀和動作來自原本的物件（用它自己的頂點程式和同一組參數），只換掉表面：
// 近乎全黑，朝著光的那一側有一點點邊。實體直接畫進場景，所以會照實擋住後面的銀河。
import * as THREE from '../../vendor/three/three.min.js';
import { NOISE } from './glsl.js';

const EDGE = 'vec3 edge(vec3 N, vec3 V, float k, float up){ return tint*pow(1.-clamp(dot(N,V),0.,1.), k)*smoothstep(-.05,.85,dot(N,sun))*up; }';
const looks = (tint) => ({ tint: { value: new THREE.Vector3(...tint) }, sun: { value: new THREE.Vector3(-0.72, 0.6, 0.12).normalize() }, lift: { value: 1 } });

// 環：頂點程式照原本的，碎片怎麼飄，剪影就怎麼飄。burst 是原本那段動畫裡環碎開的時間
export function darkRing(band, burst) {
  const own = looks([0.6, 0.72, 0.95]);
  return Object.assign(new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...band.material.uniforms, ...own }, vertexShader: band.material.vertexShader,
    fragmentShader: `varying vec2 vShape; varying vec3 vN, vV; uniform float t, lift; uniform vec3 tint, sun; ${EDGE}
      void main(){ if (vShape.x > .5 ? t < ${burst.toFixed(2)} : gl_FrontFacing) discard; vec3 N = normalize(vN), V = normalize(vV); if (dot(N,V) < 0.) N = -N;
        gl_FragColor = vec4(vec3(.0004,.0005,.0007) + edge(N, V, 2.4, .13*lift), 1.); }`,
  }), { own });
}

// 剪影被點亮：跟原本的環是同一個物件、同一支表面程式，只多一道從正中央往外走的光。光還沒走到的地方是上面那個剪影，
// 走過的地方就是原本的樣子；front 到 1.4 時整個就是原本的，可以直接換回去
export function litRing(band, skin) {
  const own = { ...skin.own, front: { value: 0 } }, m = band.material;
  return Object.assign(new THREE.ShaderMaterial({
    transparent: true, side: m.side, uniforms: { ...m.uniforms, ...own }, vertexShader: m.vertexShader,
    fragmentShader: `uniform float front, lift; uniform vec3 tint, sun; ${EDGE}\n${m.fragmentShader.replace('void main()', 'void whole()')}
      void main(){ whole(); vec3 N = normalize(vN), V = normalize(vV); if (dot(N,V) < 0.) N = -N;
        float d = length(vP.xy)/1.75, on = 1.-smoothstep(front-.3, front, d), lip = 4.*on*(1.-on)*(1.-smoothstep(1., 1.4, front));
        vec3 dark = vec3(.0004,.0005,.0007) + edge(N, V, 2.4, .13*lift);
        gl_FragColor = vec4(mix(dark, gl_FragColor.rgb*(1.+.7*lip) + vec3(.9,.8,.62)*lip*.12, on*on*(3.-2.*on)), mix(1., gl_FragColor.a, on)); }`,
  }), { own });
}

// 還沒載入前的行星：一顆暗的球，只有一側有光，靠近光的地方看得出地面，所以像行星而不像黑洞
export function darkPlanet() {
  const own = { ...looks([1, 0.9, 0.76]), veil: { value: 1 } };              // veil 小於 1：飛過去時底下那顆真的慢慢透出來
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    uniforms: own,
    vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vN = normalize(mat3(modelMatrix)*position); vec4 w = modelMatrix*vec4(position,1.); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vP, vN, vV; uniform float lift, veil; uniform vec3 tint, sun; ${NOISE} ${EDGE}
      void main(){ vec3 N = normalize(vN), V = normalize(vV), c = vec3(.0004,.0004,.0005); float day = smoothstep(.3,.95,dot(N,sun));
        if (day > 0.) { float land = fbm(vP*3.4); c += tint*day*pow(1.-clamp(dot(N,V),0.,1.), 1.8)*(.002+.05*land*land*land)*lift; }
        gl_FragColor = vec4(c + edge(N, V, 7., .2*lift), veil); }`,
  }));
  return Object.assign(m, { own });
}

// 真的那顆載入以後，繞著它的石頭也變成剪影；石頭的軌道是原本的
export function darkRocks(stones) {
  const own = { ...looks([1, 0.9, 0.76]), t: { value: 99 }, idle: { value: 0 } };
  return Object.assign(new THREE.Mesh(stones.geometry, new THREE.ShaderMaterial({
    uniforms: { ...stones.material.uniforms, ...own }, vertexShader: stones.material.vertexShader,
    fragmentShader: 'varying vec3 vW; uniform vec3 tint, sun; uniform float lift; void main(){ vec3 n = cross(dFdx(vW),dFdy(vW)); n /= max(length(n), 1e-12); gl_FragColor = vec4(vec3(.0004,.0004,.0005) + tint*max(dot(n,sun),0.)*.007*lift, 1.); }',
  })), { own, frustumCulled: false });
}
