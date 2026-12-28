import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, drawFull, fullscreen, gauss, seeded, target } from './glsl.js';
import { createPoints } from './points.js';
import { NEIGHBOURS } from '../neighbours.js';

const MLY = 10, SIZE = 0.0038;
const place = ({ l, b, mly }) => { const a = l * Math.PI / 180, h = b * Math.PI / 180, r = mly / MLY; return [Math.sin(a) * Math.cos(h) * r, Math.sin(h) * r, Math.cos(a) * Math.cos(h) * r]; };

function bakeNeighbours(renderer, size) {
  const rt = target(size, size / 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mat = fullscreen(`varying vec2 vUv; ${NOISE}
    vec3 spiral(vec2 p, float m, float tw, float soft, float bulge, float seed){
      float r = length(p), a = atan(p.y,p.x), w = log(r+.04)*tw, s = sin(w), o = cos(w); vec2 un = mat2(o,-s,s,o)*p;
      float n = fbm(un*7.+seed), f = fbm(p*15.+seed*3.), ph = m*(a-w) + (n-.5)*1.9;
      float arm = pow(.5+.5*cos(ph), soft)*smoothstep(.05,.22,r), lane = pow(.5+.5*cos(ph+1.),5.)*smoothstep(.07,.2,r);
      vec3 c = vec3(1.,.8,.54)*(exp(-r*r*bulge)*1.2 + exp(-r*4.4)*.4);
      c += mix(vec3(.96,.88,.88), vec3(.42,.62,1.), smoothstep(.08,.45,r))*(arm+.1)*(.2+3.2*n*f)*exp(-r*2.)*1.2;
      c += vec3(1.,.26,.4)*arm*smoothstep(.6,.76,fbm(p*24.+seed))*exp(-r*1.5)*1.2;
      return c*(1.-.7*lane*(.35+n));
    }
    void main(){
      vec2 g = vUv*vec2(4.,2.), id = floor(g), p = (fract(g)*2.-1.)*1.06; float k = id.x + id.y*4., r = length(p); vec3 c = vec3(0.);
      if (k < .5) {
        float y = p.y + .10*sin(p.x*3.2) + (fbm(p*7.)-.5)*.13, band = exp(-pow(y/.105,2.))*smoothstep(.72,.3,abs(p.x));
        c = vec3(1.,.82,.6)*(exp(-r*r*7.)*1.05 + exp(-r*3.4)*.35)*(1.-.94*band*(.6+.8*fbm(p*16.))) + vec3(.5,.62,1.)*exp(-pow((y-.1)/.035,2.))*smoothstep(.6,.2,abs(p.x))*smoothstep(.5,.7,fbm(p*20.))*.7;
      } else if (k < 1.5) { c = spiral(p*vec2(1.,3.6), 2., 2.1, 1.3, 38., 9.); c *= .55+1.1*fbm(p*vec2(13.,26.)); }
      else if (k < 2.5) c = spiral(p*1.02+vec2(.05,-.04), 4., 1.55, 2.6, 90., 5.)*vec3(.88,.96,1.12);
      else if (k < 3.5) { vec2 q = p*1.35+vec2(.1,-.16); c = spiral(q, 2., 2.9, 3., 70., 14.)*1.15; float d = length((p-vec2(.10,.74))*vec2(1.,1.15)); c += vec3(1.,.8,.55)*(exp(-d*d*130.)*1.1 + exp(-d*11.)*.5); }
      else if (k < 4.5) {
        float e = length(p*vec2(1.,1.45)), q = length(p*vec2(1.,7.2)), ring = exp(-pow((q-.80)/.075,2.));
        c = vec3(1.,.87,.68)*(exp(-e*e*16.)*1.15 + exp(-e*4.6)*.5) + vec3(.92,.86,.86)*exp(-pow((q-.62)/.26,2.))*.42;
        c *= 1.-.93*ring*(p.y < .0 ? 1. : .28)*(.7+.6*fbm(p*vec2(18.,40.)));
      } else if (k < 5.5) {
        float d = exp(-abs(p.y)*22.)*smoothstep(1.,.15,abs(p.x)), b = exp(-dot(p*vec2(1.,1.5),p*vec2(1.,1.5))*42.), y = p.y+(fbm(p*vec2(9.,20.))-.5)*.05;
        c = (mix(vec3(1.,.82,.6), vec3(.62,.72,1.), smoothstep(.12,.7,abs(p.x)))*d*1.1 + vec3(1.,.8,.54)*b)*(1.-.93*exp(-pow(y/.020,2.))*smoothstep(.95,.5,abs(p.x)));
      } else { vec2 q = p*vec2(1.,1.5); c = spiral(q, 3., 1.9, 1.5, 60., 21.); float o = length(q); c += vec3(1.,.82,.56)*exp(-(pow(dot(q,vec2(.8,.6))/.17,2.)+pow(dot(q,vec2(-.6,.8))/.05,2.)))*.6 + vec3(.9,.85,.9)*exp(-pow((o-.24)/.035,2.))*.16; }
      gl_FragColor = vec4(max(c,0.)*(1.-smoothstep(.6,1.,r)), 1.);
    }`);
  drawFull(renderer, mat, rt);
  mat.dispose();
  return rt.texture;
}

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

  const near8 = NEIGHBOURS.map(place), data = [];
  while (data.length < galaxies) {
    const near = rnd() < 0.3;
    let p;
    if (near) { const r = 1.1 * 40 ** rnd(), u = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u); p = [Math.cos(a) * s * r, u * r, Math.sin(a) * s * r]; } else p = onWeb(1.5);
    const r = Math.hypot(...p);
    if (r < 1 || near8.some((n) => Math.hypot(n[0] - p[0], n[1] - p[1], n[2] - p[2]) < 0.8)) continue;
    const size = (0.1 + 0.42 * rnd() ** 3) * Math.min(1.5, 0.45 + r * 0.045);
    const red = Math.min(1, r / 60) * rnd();
    const b = 0.5 + 1.1 * rnd();
    data.push({ p, size, rot: rnd() * 6.2832, squash: 0.18 + 0.82 * rnd(), cell: rnd() < 0.26 ? Math.floor(rnd() * 4) : 4 + Math.floor(rnd() * 12), tint: [b, b * (1 - red * 0.35), b * (1 - red * 0.62)] });
  }
  const quad = new THREE.PlaneGeometry(2, 2);
  function sprites(data, map, grid) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
    const attr = (n, f) => new THREE.InstancedBufferAttribute(new Float32Array(data.flatMap(f)), n);
    geo.setAttribute('at', attr(3, (d) => d.p));
    geo.setAttribute('shape', attr(4, (d) => [d.size, d.rot, d.squash, d.cell]));
    geo.setAttribute('tint', attr(3, (d) => d.tint));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: map }, grid: { value: new THREE.Vector2(...grid) }, uFade: { value: 1 }, one: { value: -1 }, grow: { value: 0 } },
      vertexShader: `attribute vec3 at, tint; attribute vec4 shape; uniform vec2 grid; uniform float one, grow; varying vec2 vUv; varying vec3 vTint;
        void main(){ vec4 c = modelViewMatrix*vec4(at,1.); float k = length(modelMatrix[0].xyz);
          vec2 q = position.xy*shape.x*(abs(shape.w-one) < .5 ? 1.+grow : 1.-.4*grow)*vec2(1.,shape.z); float s = sin(shape.y), o = cos(shape.y); q = mat2(o,s,-s,o)*q;
          float z = -c.z; c.xy += q*k; vec2 t = uv; if (fract(shape.y*7.) < .5) t.x = 1.-t.x; vUv = (t*.94+.03 + vec2(mod(shape.w,4.), floor(shape.w/4.)))/grid;
          vTint = tint*smoothstep(.6,5.,z)*(1.-smoothstep(.25,.75,shape.x*k/max(z,.1)));
          gl_Position = projectionMatrix*c; if (vTint.r <= 0.) gl_Position = vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'varying vec2 vUv; varying vec3 vTint; uniform sampler2D map; uniform float uFade; void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb*vTint*uFade, 1.); }',
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    return mesh;
  }
  const mesh = sprites(data, bakeAtlas(renderer, atlas), [4, 4]), mat = mesh.material;
  const known = sprites(NEIGHBOURS.map((n, i) => ({ p: near8[i], size: n.kly * SIZE, rot: n.turn, squash: 1, cell: i, tint: [1.5, 1.5, 1.5] })), bakeNeighbours(renderer, atlas), [4, 2]), kin = known.material.uniforms;

  const web = createPoints(dust, () => {
    const p = onWeb(0.8), v = rnd(), b = 0.05 + 0.16 * rnd() ** 3;
    return { pos: p, size: 0.05 + 0.07 * rnd(), tint: (v < 0.5 ? [0.55, 0.62, 1] : v < 0.85 ? [0.9, 0.6, 0.85] : [1, 0.8, 0.55]).map((c) => c * b * 2) };
  }, { max: 10 });
  group.add(web, mesh, known);
  let picked = -1;
  return {
    group,
    pick(id) { picked = NEIGHBOURS.findIndex((n) => n.id === id); if (picked >= 0) { if (kin.one.value !== picked) kin.grow.value = 0; kin.one.value = picked; } },
    spots: (v) => { group.updateMatrixWorld(); return NEIGHBOURS.map((n, i) => [n.id, v.set(...near8[i]).applyMatrix4(group.matrixWorld).toArray(), n.kly * SIZE * (kin.one.value === i ? 1 + kin.grow.value : 1)]); },
    update({ depth, scale, px, time, gain, dt }) {
      group.visible = depth < -0.02;
      const f = gain * (1 - Math.max(0, Math.min(1, (depth + 0.4) / 0.38)));
      kin.uFade.value = f; kin.grow.value += ((picked >= 0 ? 1.1 : 0) - kin.grow.value) * (1 - Math.exp(-dt * 7));
      mat.uniforms.uFade.value = f; web.material.uniforms.uFade.value = f; web.material.uniforms.uPx.value = px;
      group.scale.setScalar(scale);
      group.rotation.y = time * 0.004;
    },
  };
}
