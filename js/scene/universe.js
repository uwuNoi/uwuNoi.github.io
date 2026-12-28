import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, drawFull, fullscreen, gauss, seeded, target } from './glsl.js';
import { createPoints } from './points.js';

function bakeAtlas(renderer, size) {
  const rt = target(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mat = fullscreen(`varying vec2 vUv; ${NOISE}
    void main(){
      vec2 g = vUv*4., id = floor(g), p = (fract(g)*2.-1.)*1.08; float k = id.x + id.y*4., s = hash2(id+3.1), s2 = hash2(id+9.7);
      float r = length(p), a = atan(p.y,p.x); vec3 c;
      if (k < 4.) {
        float e = length(p*vec2(1.,1.+s*.7)); c = vec3(1.,.74,.47)*(exp(-e*5.)*.8 + .9*exp(-e*e*70.));
      } else {
        float arms = k < 12. ? 2. : 3., tw = 1.8+2.6*s, ph = a - log(r+.03)*tw;
        vec2 un = mat2(cos(log(r+.03)*tw),-sin(log(r+.03)*tw),sin(log(r+.03)*tw),cos(log(r+.03)*tw))*p;
        float n = fbm(un*6.+k*7.), f = fbm(p*13.+k*3.);
        float arm = pow(.5+.5*cos(arms*ph + (n-.5)*2.2), 1.8)*smoothstep(.05,.22,r);
        c = mix(vec3(1.,.72,.45), vec3(.75,.78,1.), smoothstep(.0,.4,r))*exp(-r*5.2)*.7 + mix(vec3(.9,.85,.95), vec3(.38,.56,1.), smoothstep(.1,.6,r))*arm*(.2+1.5*n*f*2.)*exp(-r*2.6)*.9;
        c += vec3(1.,.3,.45)*arm*smoothstep(.6,.8,fbm(p*18.+k))*exp(-r*2.)*.8 + vec3(1.,.78,.5)*exp(-r*r*90.);
        c *= 1. - .6*pow(.5+.5*cos(arms*ph-1.1), 6.)*smoothstep(.08,.2,r)*n*1.6;
      }
      gl_FragColor = vec4(max(c,0.)*(1.-smoothstep(.55,1.,r)), 1.);
    }`);
  drawFull(renderer, mat, rt);
  mat.dispose();
  return rt.texture;
}

export function createUniverse(renderer, { atlas, galaxies, dust }) {
  const rnd = seeded(42), group = new THREE.Group();

  const nodes = Array.from({ length: 46 }, () => { const r = 6 + 64 * rnd(), u = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u); return [Math.cos(a) * s * r, u * r * 0.7, Math.sin(a) * s * r]; });
  nodes.push([0, 0, 0]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const links = nodes.flatMap((n) => [...nodes].sort((a, b) => dist(a, n) - dist(b, n)).slice(1, 4).map((m) => [n, m]));
  const onWeb = (spread) => {
    const [a, b] = links[Math.floor(rnd() * links.length)], t = rnd(), sag = Math.sin(t * 3.14) * dist(a, b) * 0.08;
    const w = spread * (0.5 + 2.2 * (2 * t - 1) ** 4);
    return a.map((c, i) => c + (b[i] - c) * t + gauss(rnd) * w + (i === 1 ? sag : 0));
  };

  const data = [];
  while (data.length < galaxies) {
    const near = rnd() < 0.3;
    let p;
    if (near) { const r = 1.1 * 40 ** rnd(), u = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u); p = [Math.cos(a) * s * r, u * r, Math.sin(a) * s * r]; } else p = onWeb(1.5);
    const r = Math.hypot(...p);
    if (r < 1) continue;
    const size = (0.1 + 0.42 * rnd() ** 3) * Math.min(1.5, 0.45 + r * 0.045);
    const red = Math.min(1, r / 60) * rnd();
    const b = 0.5 + 1.1 * rnd();
    data.push({ p, size, rot: rnd() * 6.2832, squash: 0.18 + 0.82 * rnd(), cell: rnd() < 0.26 ? Math.floor(rnd() * 4) : 4 + Math.floor(rnd() * 12), tint: [b, b * (1 - red * 0.35), b * (1 - red * 0.62)] });
  }
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
  const attr = (n, f) => new THREE.InstancedBufferAttribute(new Float32Array(data.flatMap(f)), n);
  geo.setAttribute('at', attr(3, (d) => d.p));
  geo.setAttribute('shape', attr(4, (d) => [d.size, d.rot, d.squash, d.cell]));
  geo.setAttribute('tint', attr(3, (d) => d.tint));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: bakeAtlas(renderer, atlas) }, uFade: { value: 1 } },
    vertexShader: `attribute vec3 at, tint; attribute vec4 shape; varying vec2 vUv; varying vec3 vTint;
      void main(){ vec4 c = modelViewMatrix*vec4(at,1.); float k = length(modelMatrix[0].xyz);
        vec2 q = position.xy*shape.x*vec2(1.,shape.z); float s = sin(shape.y), o = cos(shape.y); q = mat2(o,s,-s,o)*q;
        float z = -c.z; c.xy += q*k; vec2 t = uv; if (fract(shape.y*7.) < .5) t.x = 1.-t.x; vUv = (t*.94+.03 + vec2(mod(shape.w,4.), floor(shape.w/4.)))/4.;
        vTint = tint*smoothstep(.6,5.,z)*(1.-smoothstep(.25,.75,shape.x*k/max(z,.1)));
        gl_Position = projectionMatrix*c; if (vTint.r <= 0.) gl_Position = vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec2 vUv; varying vec3 vTint; uniform sampler2D map; uniform float uFade; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb*vTint*uFade, 1.); }',
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  const web = createPoints(dust, () => {
    const p = onWeb(0.8), v = rnd(), b = 0.05 + 0.16 * rnd() ** 3;
    return { pos: p, size: 0.05 + 0.07 * rnd(), tint: (v < 0.5 ? [0.55, 0.62, 1] : v < 0.85 ? [0.9, 0.6, 0.85] : [1, 0.8, 0.55]).map((c) => c * b * 2) };
  }, { max: 10 });
  group.add(web, mesh);
  return {
    group,
    update({ depth, scale, px, time, gain }) {
      group.visible = depth < -0.02;
      const f = gain * (1 - Math.max(0, Math.min(1, (depth + 0.4) / 0.38)));
      mat.uniforms.uFade.value = f; web.material.uniforms.uFade.value = f; web.material.uniforms.uPx.value = px;
      group.scale.setScalar(scale);
      group.rotation.y = time * 0.004;
    },
  };
}
