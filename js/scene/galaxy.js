import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, packed, drawFull, fullscreen, gauss, seeded, smooth, target } from './glsl.js';
import { createPoints } from './points.js';

export const RADIUS = 11;
const TWIST = 3.1;
export const armAngle = (r) => Math.log(r + 0.02) * TWIST;
const BAR = [Math.cos(armAngle(0.27)), Math.sin(armAngle(0.27))];

function bakeHaze(renderer, size) {
  const rt = target(size, size, { ...packed(renderer), generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const mat = fullscreen(`varying vec2 vUv; ${NOISE}
    float ridge(vec2 q){ return 1. - abs(2.*fbm(q) - 1.); }
    void main(){
      vec2 p = vUv*2.-1.; float r = length(p);
      float sp = log(r+.02)*${TWIST.toFixed(2)};
      vec2 un = mat2(cos(sp),-sin(sp),sin(sp),cos(sp))*p;
      float flow = fbm(un*9.+11.), fine = fbm(un*26.+3.), silk = fbm(un*64.+23.), puff = fbm(p*18.+31.);
      float ph = atan(p.y, p.x) - sp + (flow-.5)*.8 + (puff-.5)*.4;
      float major = pow(.5+.5*cos(2.*ph), 2.2);
      float minor = pow(.5+.5*cos(2.*ph+3.1416), 3.) * .42;
      float arms = (major + minor) * smoothstep(.15,.31,r) * (.08 + .55*flow + 1.9*fine*puff + .9*silk*fine*fine);
      float edge = 1. - smoothstep(.5, 1., r + .18*(flow-.5));

      vec3 c = mix(vec3(1.,.55,.22), vec3(.42,.38,.58), smoothstep(.04,.45,r)) * exp(-r*5.2) * (.35 + .55*flow);
      c += mix(vec3(.84,.74,.70), vec3(.20,.34,.70), smoothstep(.16,.62,r)) * arms * exp(-r*2.3) * .62;
      vec2 kw = p*58. + 2.6*vec2(fbm(p*40.+3.), fbm(p*40.+53.)); float kn = fbm(kw+40.), kf = fbm(kw*3.1+8.);
      float knots = smoothstep(.53,.80, kn)*pow(kf*1.75, 2.2) * smoothstep(.45,.97,major) * smoothstep(.24,.36,r);
      c += vec3(1.,.22,.30) * knots * exp(-r*1.6) * 1.05;
      c += vec3(.42,.62,1.) * pow(smoothstep(.5,.86, fbm(kw*1.2+9.)), 2.) * major * smoothstep(.28,.42,r) * exp(-r*1.9) * 1.6;

      float lane = pow(.5+.5*cos(2.*ph - 1.0), 6.) * smoothstep(.13,.26,r) * smoothstep(.9,.4,r);
      float wisps = smoothstep(.58,.95, ridge(un*15.+5.)) * smoothstep(.06,.22,r), hair = smoothstep(.7,.97, ridge(un*38.+2.));
      float dust = clamp(lane*(.4+.85*ridge(un*11.)) + .55*wisps + .3*hair*major, 0., 1.);
      c *= mix(vec3(1.), vec3(.09,.04,.025), dust*.97);
      c = pow(max(c,0.), vec3(1.42))*1.75;

      float a = log(.29)*${TWIST.toFixed(2)}; vec2 b = mat2(cos(a),-sin(a),sin(a),cos(a))*p;
      c += vec3(1.,.60,.27) * (exp(-pow(b.x*b.x/.040 + b.y*b.y/.0040, 1.1)) * .5 + exp(-r*r/.0009)*2.2 + exp(-r*26.)*.6);
      gl_FragColor = vec4(c*edge, 1.);
    }`);
  drawFull(renderer, mat, rt);
  mat.dispose();
  return rt.texture;
}

export function createSwarm(count, seed) {
  const rnd = seeded(seed);
  return createPoints(count, () => {
    const r = 0.09 * 100 ** rnd(), u = (rnd() * 2 - 1) * 0.6, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u), v = rnd(), b = 0.4 + 2.4 * rnd() ** 4;
    const tint = v < 0.3 ? [1, 0.68, 0.42] : v < 0.75 ? [0.5, 0.68, 1] : [1, 0.97, 0.94];
    return { pos: [Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], size: 0.02 + 0.05 * rnd() ** 5, tint: tint.map((c) => c * b) };
  }, { max: 26, grow: 0.06 });
}

export function createGalaxy(renderer, { count, bake }) {
  const rnd = seeded(20261224);
  const spin = new THREE.Group(), group = new THREE.Group();
  group.add(spin);

  const map = bakeHaze(renderer, bake);
  const haze = [[0, 1], [0.1, 0.24], [-0.1, 0.24], [0.24, 0.09], [-0.24, 0.09]].map(([y, gain], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(RADIUS * 2, RADIUS * 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { map: { value: map }, uFade: { value: 1 }, gain: { value: gain }, blur: { value: i ? 1.5 + i * 0.4 : 0 }, lit: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform sampler2D map; uniform float uFade, gain, blur, lit; void main(){ vec2 c = vUv - .5; gl_FragColor = vec4(texture2D(map, vUv, blur).rgb*(gain*uFade*(1. + lit*exp(-dot(c,c)*90.))), 1.); }',
    }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -4;
    spin.add(m);
    return m;
  });

  const uniforms = { uPull: { value: new THREE.Vector4(0, 0, 0, 0) }, uWave: { value: new THREE.Vector4(0, 0, 0, 9) } };
  const points = createPoints(count, () => {
    const kind = rnd();
    let r, a, y, tint, size = 0.011 + 0.045 * rnd() ** 8;
    if (kind < 0.64) {
      r = Math.min(0.99, 0.2 - Math.log(1 - rnd() * 0.975) * 0.205);
      a = armAngle(r) + Math.PI * Math.floor(rnd() * 2) + (rnd() < 0.22 ? Math.PI / 2 : 0) + gauss(rnd) * (0.19 + 0.14 * r);
      y = gauss(rnd) * 0.011;
      const v = rnd();
      tint = v < 0.05 ? [1, 0.3, 0.38] : v < 0.72 ? [0.45, 0.62, 1] : [0.88, 0.9, 1];
      if (v < 0.05) size *= 1.4;
    } else if (kind < 0.86) {
      r = Math.min(1, -Math.log(1 - rnd() * 0.98) * 0.27); a = rnd() * 6.2832; y = gauss(rnd) * 0.02;
      tint = rnd() < 0.6 ? [1, 0.7, 0.45] : [0.6, 0.74, 1];
    } else {
      r = Math.abs(gauss(rnd)) * 0.075; a = rnd() * 6.2832; y = gauss(rnd) * 0.04 * Math.exp(-r * 6);
      tint = [0.5, 0.27, 0.12]; size *= 0.7;
    }
    const b = 0.25 + 0.6 * rnd() + (rnd() < 0.012 ? 4 : 0);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, long = kind < 0.86 ? 0 : 1.7 * (x * BAR[0] + z * BAR[1]);
    return { pos: [(x + long * BAR[0]) * RADIUS, y * RADIUS, -(z + long * BAR[1]) * RADIUS], size, tint: tint.map((c) => c * b) };
  }, {
    uniforms,
    extraHead: 'uniform vec4 uPull, uWave;',
    extraVert: `
      float seed = fract(sin(dot(position.xz, vec2(12.9898,78.233)))*43758.5453);
      col *= 1. + .45*sin(uTime*(.6+2.2*seed) + seed*40.)*step(.55, seed);
      vec2 d = pos.xz - uPull.xz; float r = length(d) + 1e-3, f = exp(-r*r*.55)*uPull.w;
      pos.xz += (vec2(-d.y,d.x)*.34 - d*.22)*f; pos.y += f*.35*(seed-.3); s *= 1. + f*.7; col *= 1. + f*2.2;
      float q = length(pos.xz - uWave.xy) - uWave.w*6.5, w = exp(-q*q*2.2)*exp(-uWave.w*1.35)*uWave.z;
      pos.y += w*.55; col *= 1. + w*4.; s *= 1. + w*.5;`,
  });
  spin.add(points);

  return {
    group, points,
    update({ depth, px, time, gain, heart, lit }) {
      const outer = smooth(-1, -0.35, depth);
      spin.rotation.y = -time * 0.008;
      for (const m of haze) { m.material.uniforms.uFade.value = (1 - (heart ? smooth(0.04, 0.36, depth) : smooth(0.08, 0.6, depth))) * gain * (0.75 + 0.25 * outer); m.material.uniforms.lit.value = lit; m.visible = depth < 0.6; }
      const u = points.material.uniforms;
      u.uFade.value = (1 - smooth(0.55, 0.95, depth)) * gain * (0.35 + 0.65 * outer);
      u.uPx.value = px; u.uTime.value = time;
      group.visible = depth < 0.95;
    },
    local(x, z) { const s = Math.sin(spin.rotation.y), c = Math.cos(spin.rotation.y); return [c * x - s * z, s * x + c * z]; },
    pull(x, z, strength) { const [a, b] = this.local(x, z); uniforms.uPull.value.set(a, 0, b, strength); },
    wave(x, z, power, age) { if (x !== null) { const [a, b] = this.local(x, z); uniforms.uWave.value.set(a, b, power, age); } else uniforms.uWave.value.w = age; },
  };
}
