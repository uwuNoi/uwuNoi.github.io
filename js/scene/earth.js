import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, smooth } from './glsl.js';
import { loadMap } from './maps.js';
import { createPoints } from './points.js';

const R = 1.7, AU = 36, TILT = [0.3, 0, -0.2], HERE = (120.5 * Math.PI) / 180;
const SUN = new THREE.Vector3(-0.8, 0.32, 0.5).normalize();
const PLANETS = [[0.387, 2.1, [0.8, 0.72, 0.62], 0.05], [0.723, 0.5, [1, 0.93, 0.75], 0.1], [1.524, -0.75, [1, 0.5, 0.3], 0.07]];
const FILES = [['dayMap', 'earth-*'], ['cloudMap', 'clouds-*', true], ['nightMap', 'night', true]];
const WORLD = 'varying vec3 vN, vW; varying vec2 vUv; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix)*position); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';

function createGlobe(shared) {
  return new THREE.Mesh(new THREE.SphereGeometry(1, 160, 96), new THREE.ShaderMaterial({
    uniforms: shared, vertexShader: WORLD.replace('varying vec2 vUv;', 'varying vec2 vUv; varying vec3 vE;').replace('vUv = uv;', 'vUv = vec2(uv.x, 1.-uv.y); vE = normalize(mat3(modelMatrix)*vec3(position.z,0.,-position.x)+1e-5);'),
    fragmentShader: `varying vec3 vN, vW, vE; varying vec2 vUv; uniform vec3 light; uniform float has, drift; uniform sampler2D dayMap, cloudMap, nightMap; ${NOISE}
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition-vW), E = normalize(vE), P = cross(N,E); float mu = dot(N,light), nv = max(dot(N,V),0.);
        vec3 c = mix(vec3(.012,.035,.085), pow(texture2D(dayMap,vUv).rgb, vec3(2.1)), has);
        float sea = mix(1., smoothstep(1.2,2.2,c.b/max(c.r,.002)), has);
        if (vUv.y < .12) { float th = 3.14159*vUv.y, la = 6.28318*vUv.x, ice = has*sea*(1.-smoothstep(.060,.074, vUv.y + .05*(fbm(vec3(sin(th)*cos(la), sin(th)*sin(la), 0.)*9.)-.5))); c = mix(c, vec3(.66,.72,.78), ice); sea *= 1.-ice; }
        vec2 toSun = vec2(dot(light,E), -dot(light,P))*vec2(.5/max(.25,sin(3.14159*vUv.y)),1.)*.0034/max(mu,.25);
        vec2 sky = vec2(vUv.x-drift, vUv.y); float cloud = smoothstep(.10,.92, texture2D(cloudMap,sky).r)*has, shade = smoothstep(.10,.92, texture2D(cloudMap,sky+toSun).r)*has;
        float sun = smoothstep(-.04,.16,mu)*max(mu,0.) + .018*smoothstep(-.18,.1,mu);
        vec3 warm = mix(vec3(1.,.42,.17), vec3(1.,.97,.92), smoothstep(-.02,.30,mu));
        c = mix(c, vec3(dot(c,vec3(.3,.55,.15))), .16*(1.-sea)); vec3 land = c*mix(vec3(1.35), vec3(.80,.86,.92), sea);
        vec3 lit = land*(1.-.55*shade)*sun*2.3*warm;
        vec3 H = normalize(light+V); float glint = pow(max(dot(N,H),0.), 90.);
        lit += vec3(1.,.86,.66)*glint*sea*(1.-cloud)*smoothstep(0.,.2,mu)*.26;
        lit = mix(lit, vec3(.95,.97,1.)*sun*1.32*warm, cloud*.93);
        lit += vec3(1.,.66,.32)*pow(texture2D(nightMap,vUv).r, 1.15)*3.4*(1.-smoothstep(-.14,.06,mu))*(1.-.75*cloud)*has;
        float rim = pow(1.-nv, 2.6), day = smoothstep(-.12,.35,mu);
        lit = mix(lit, vec3(.22,.42,.86)*day*.85, rim*.62) + vec3(.012,.028,.060)*day*(.6+.4*mu);
        gl_FragColor = vec4(lit, 1.);
      }`,
  }));
}

function createAir(shared) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, uniforms: shared,
    vertexShader: 'varying vec3 w, o; varying float r; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; o = modelMatrix[3].xyz; r = length(modelMatrix[0].xyz); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w, o; varying float r; uniform vec3 light;
      void main(){ vec3 d = normalize(w-cameraPosition), a = cameraPosition-o, q = (a-d*dot(a,d))/r; float h = max(length(q)-1.,0.), mu = dot(normalize(q),light), day = smoothstep(-.24,.35,mu);
        gl_FragColor = vec4((mix(vec3(1.,.36,.12), vec3(.22,.50,1.), smoothstep(-.08,.26,mu))*exp(-h*95.)*.85 + vec3(.16,.40,1.)*exp(-h*30.)*.10)*day*(1.-smoothstep(.05,.088,h)), 1.); }`,
  }));
  m.frustumCulled = false;
  return m;
}

function createMoon(shared) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.2727 * R, 40, 24), new THREE.ShaderMaterial({
    uniforms: shared, vertexShader: WORLD,
    fragmentShader: `varying vec3 vN, vW; uniform vec3 light; ${NOISE}
      void main(){ vec3 N = normalize(vN); float sea = smoothstep(.46,.60,fbm(N*2.3+4.)), grain = noise(N*17.); gl_FragColor = vec4(vec3(1.,.97,.92)*mix(.50,.24,sea)*(.82+.36*grain)*(smoothstep(-.02,.12,dot(N,light))*sqrt(max(dot(N,light),0.))*2.1+.004), 1.); }`,
  }));
  m.frustumCulled = false;
  return m;
}

function createOrbit(r) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.985, r * 1.015, 360, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { fade: { value: 0 }, r: { value: r } },
    vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 q; uniform float fade, r; void main(){ float l = length(q), f = max(fwidth(l), 1e-5); gl_FragColor = vec4(vec3(.34,.5,1.)*(1.-smoothstep(f*.45, f*1.3, abs(l-r)))*fade, 1.); }',
  }));
  m.frustumCulled = false;
  return m;
}

export function createEarth({ maps }, renderer) {
  const group = new THREE.Group(), globe = new THREE.Group(), lean = new THREE.Group(), system = new THREE.Group();
  const shared = { light: { value: SUN }, has: { value: 0 }, dayMap: { value: null }, cloudMap: { value: null }, nightMap: { value: null }, drift: { value: 0 } };
  const earth = createGlobe(shared), moon = createMoon(shared), sun = SUN.clone().multiplyScalar(AU);
  lean.rotation.set(...TILT); lean.add(earth); globe.scale.setScalar(R); globe.add(lean, createAir(shared));

  const across = SUN.clone().negate(), up = new THREE.Vector3(0, 1, 0).addScaledVector(SUN, -SUN.y).normalize();
  system.position.copy(sun); system.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, new THREE.Vector3().crossVectors(up, across), up));
  const orbits = [...PLANETS.map(([a]) => a), 1].map((a) => createOrbit(a * AU));
  const others = createPoints(PLANETS.length, (i) => { const [a, at, tint, size] = PLANETS[i]; return { pos: [Math.cos(at) * a * AU, Math.sin(at) * a * AU, 0], size: size * 9, tint: tint.map((c) => c * 2.4) }; }, { grow: 0.35, max: 9 });
  system.add(...orbits, others);
  group.add(globe, moon, system);

  let asked = false, ready = false, since = 0, tries = 0;
  return {
    group, sun, planets: [], reach: R,
    wake() {
      if (asked) return;
      asked = true;
      Promise.allSettled(FILES.map(async ([name, file, single]) => { shared[name].value ??= await loadMap(renderer, file.replace('*', maps), single); })).then((all) => {
        const bad = all.find((r) => r.status === 'rejected');
        if (!bad) { ready = true; return; }
        console.warn('地球的圖沒有載入', bad.reason); setTimeout(() => { asked = false; }, Math.min(30000, 2000 * 2 ** tries++));
      });
    },
    sync() {},
    // spin：首頁上轉得比較快，雲又比地面快一點；在這個地方裡面是 1，跟原本一樣
    update({ dt, px, depth, tall, rest, spin = 1 }) {
      since = depth < 0.3 ? 0 : since + (rest ? 0 : dt * spin); if (spin > 1 && !rest) shared.drift.value += dt * (spin - 1) * 0.007 * 0.3 / 6.2832;
      if (ready) shared.has.value = Math.min(1, shared.has.value + dt / 0.7);
      earth.rotation.y = -Math.PI / 2 - HERE - 0.12 + since * 0.007;
      moon.position.set(...(tall ? [-17, -5, -100.6] : [32, -24, -94.3])); moon.scale.setScalar(smooth(0.85, 0.97, depth)); moon.visible = depth > 0.85;
      const seen = smooth(0.32, 0.55, depth) * (1 - smooth(0.6, 0.8, depth));
      system.visible = seen > 0.001;
      orbits.forEach((o, i) => { o.material.uniforms.fade.value = seen * (i === PLANETS.length ? 0.75 : 0.3); });
      others.material.uniforms.uFade.value = seen; others.material.uniforms.uPx.value = px;
    },
  };
}
