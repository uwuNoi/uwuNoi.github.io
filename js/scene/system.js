import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, gauss, seeded, smooth } from './glsl.js';
import { orbitRadius, planetPosition } from './zoom.js';
import { createPlanet } from './planet.js';
import { createPoints } from './points.js';

const BILLBOARD = 'varying vec2 p; void main(){ p = position.xy; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); c.xy += position.xy*length(modelMatrix[0].xyz); gl_Position = projectionMatrix*c; }';

function createSun(tint) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Vector3(...tint) }, time: { value: 0 }, power: { value: 1 } }, vertexShader: BILLBOARD,
    fragmentShader: `
      varying vec2 p; uniform vec3 tint; uniform float time, power; ${NOISE}
      void main(){
        float r = length(p); vec2 d = p/max(r,1e-4); vec3 c = vec3(0.);
        if (r < 1.01) {
          float mu = sqrt(max(0.,1.-r*r)); vec3 s = vec3(p, mu); float turn = time*.02; s.xz = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*s.xz;
          vec3 w = s*3.2 + .9*fbm(s*3.+time*.04); float g = fbm(w*2.6 - time*.03), cell = pow(1.-abs(2.*noise(w*7.+time*.06)-1.), 2.);
          float heat = clamp(.18 + .62*mu + (g-.5)*1.5 + cell*.16, 0., 1.4);
          c = mix(tint*tint*vec3(.9,.22,.05), tint*vec3(1.7,1.15,.66), smoothstep(.1,.75,heat)); float cool = 1.-smoothstep(.5,.75,tint.g); c = mix(c, vec3(2.6,2.3,1.9)*mix(vec3(1.), tint, cool), smoothstep(.72,1.3,heat)); c *= 1.-.4*cool;
          c *= 1.-smoothstep(.985,1.008,r);
        }
        float o = max(r-1.,0.), ray = fbm(vec3(d*2.4, r*.55-time*.06)), hair = fbm(vec3(d*9., r*1.2-time*.1));
        float corona = exp(-o*2.1)*(.12+.95*ray*ray+.5*hair*ray)*.75 + exp(-o*9.)*1.3; corona *= (1.-smoothstep(2.,4.4,r))*smoothstep(.96,1.01,r);
        gl_FragColor = vec4((c + tint*mix(vec3(1.),tint*vec3(1.,.7,.5),.55)*corona)*power, 1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), mat);
  m.frustumCulled = false;
  return m;
}

function orbit(r) {
  return new THREE.Mesh(new THREE.RingGeometry(r - 0.14, r + 0.14, 256, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { at: { value: 0 }, fade: { value: 1 }, R: { value: r } },
    vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float at, fade, R; void main(){ float a = fract((atan(-q.y,q.x)-at)/6.28318); float w = length(q)-R, f = max(fwidth(length(q)), 1e-5);
      float l = 1.-smoothstep(0., f*1.15, abs(w)); gl_FragColor = vec4(mix(vec3(.21,.47,.87),vec3(1.,.72,.34),pow(a,4.))*l*(.15 + .95*pow(a, 5.))*fade, 1.); }`,
  }));
}

const release = (group) => group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });

export function createSystem(section, projects, { rocks, tint }) {
  const group = new THREE.Group(), many = projects.length > 0, size = projects.length === 1 ? 0.325 : many ? 0.55 : 1.7;
  const sun = createSun(tint);
  sun.scale.setScalar(size);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.985, 64), new THREE.ShaderMaterial({ colorWrite: false, vertexShader: BILLBOARD.replace('c.xy +=', 'c.z -= .02; c.xy +='), fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' }));
  core.scale.setScalar(size); core.frustumCulled = false; core.renderOrder = -1;
  group.add(sun, core);

  const orbits = [], lanes = new Map(), planets = [], makePlanet = (p, i) => Object.assign(createPlanet(p, i), { radius: projects.length === 1 ? 0.56 : 0.31 + 0.06 * ((i * 7) % 3) / 2 });
  projects.forEach((p, i) => {
    const r = orbitRadius(i, projects.length), lane = r.toFixed(3);
    if (!lanes.has(lane)) {
      const line = orbit(r);
      line.rotation.x = -Math.PI / 2;
      lanes.set(lane, { line, first: i });
      group.add(line);
    }
    const planet = makePlanet(p, i);
    orbits.push(lanes.get(lane)); planets.push(planet);
    group.add(planet.group);
  });
  const outer = many ? orbitRadius(projects.length - 1, projects.length) : size;

  let belt = null;
  if (many) {
    const rnd = seeded(99);
    belt = createPoints(rocks, () => {
      const r = outer + 1.25 + gauss(rnd) * 0.2 + 0.12 * Math.sin(rnd() * 40), a = rnd() * 6.2832, b = 0.12 + 0.5 * rnd() ** 3 + (rnd() < 0.006 ? 2.5 : 0);
      return { pos: [Math.cos(a) * r, gauss(rnd) * 0.05, Math.sin(a) * r], size: 0.012 + 0.03 * rnd() ** 6, tint: (rnd() < 0.7 ? [1, 0.7, 0.48] : [0.6, 0.72, 1]).map((c) => c * b) };
    }, { grow: 1, max: 9 });
    group.add(belt);
  }

  const dir = new THREE.Vector3(), key = new THREE.Vector3();
  return {
    group, planets, reach: many ? outer + 0.5 : size,
    replace(i, p) {
      const old = planets[i];
      planets[i] = makePlanet(p, i); planets[i].pos = old.pos; planets[i].group.visible = old.group.visible;
      group.add(planets[i].group); old.group.removeFromParent();
      return () => release(old.group);
    },
    dispose() { release(group); },
    update({ time, px, depth, boost, hovered, showcase = 0 }) {
      const u = sun.material.uniforms, near = smooth(1, 2, depth);
      u.time.value = time; u.power.value = (1 - near * 0.5) * smooth(0.25, 0.7, depth);
      if (belt) { belt.rotation.y = -time * 0.01; belt.material.uniforms.uPx.value = px; belt.material.uniforms.uFade.value = 1 - near; belt.visible = near < 1; }
      planets.forEach((p, i) => {
        p.pos = planetPosition(i, projects.length, time * 0.012);
        p.group.position.set(...p.pos);
        // 行星獨照時讓膠捲向鏡頭展開，飛行過程與首頁、近景連續。
        if (projects.length === 1 && projects[i].status !== 'building') p.group.rotation.set(0.3 - 0.98 * showcase, 0, -0.36 + 0.08 * showcase);
        const active = hovered === 'projects/' + projects[i].id && depth <= 1.01;
        p.group.scale.setScalar(p.radius * boost * (active ? 1.08 : 1));
        key.set(Math.max(-0.9, Math.min(0.9, -p.pos[0])), 0.42, 0.5).normalize();
        p.light.value.copy(dir.set(...p.pos).normalize().negate().lerp(key, (projects.length === 1 ? 0.73 : 0.25) * (1 - near) + near)).normalize();
        p.update(time, px);
        const { line, first } = orbits[i];
        if (active || first === i) {
          line.material.uniforms.at.value = Math.atan2(p.pos[2], p.pos[0]);
          line.material.uniforms.fade.value = (active ? 1 : projects.length === 1 ? 0.18 : 0.54) * (1 - near);
        }
      });
    },
    sync() {
      for (const p of planets) {
        if (!p.group.visible) continue;
        p.group.updateWorldMatrix(true, false);
        const e = p.group.matrixWorld.elements, k = Math.hypot(e[4], e[5], e[6]);
        p.ringN.value.set(e[4] / k, e[5] / k, e[6] / k);
        for (const m of p.mats) { m.uniforms.center.value.set(e[12], e[13], e[14]); m.uniforms.size.value = k; }
      }
    },
  };
}
