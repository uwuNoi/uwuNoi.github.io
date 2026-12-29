import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, seeded } from './glsl.js';
import { createPoints } from './points.js';

const RING = { in: 1.46, out: 2.2 };
const toLinear = (hex) => new THREE.Color().setStyle(hex, THREE.SRGBColorSpace);
const palette = (colors) => Array.from({ length: 5 }, (_, i) => toLinear(colors[i % colors.length]));

function surface({ colors, style }, light, seed, ringed, ringN) {
  return new THREE.ShaderMaterial({
    uniforms: { pal: { value: palette(colors) }, n: { value: colors.length }, light, seed: { value: seed }, time: { value: 0 }, bands: { value: style === 'bands' ? 1 : 0 }, ringed: { value: ringed ? 1 : 0 }, ringN, center: { value: new THREE.Vector3() }, size: { value: 1 } },
    vertexShader: `varying vec3 vP, vW; varying mat3 vM; void main(){ vP = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; float k = length(modelMatrix[0].xyz); vM = mat3(modelMatrix)/k; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      varying vec3 vP, vW; varying mat3 vM; uniform vec3 pal[5], light, ringN, center; uniform float n, seed, time, bands, ringed, size; ${NOISE}
      vec3 ramp(float x){ x = clamp(x,0.,1.)*(n-1.); vec3 c = pal[0]; for(int i=1;i<5;i++) if(float(i) < n) c = mix(c, pal[i], smoothstep(float(i)-.72, float(i)-.28, x)); return c; }
      float swirl(vec3 p, out float lat){
        float w = fbm(vec3(p.x*1.8, p.y*7., p.z*1.8) + seed + time*.012) - .5;
        vec3 q = p + vec3(w*.9, w*.05, -w*.7);
        float e = fbm(vec3(q.x*4., q.y*24., q.z*4.) + seed*1.7 - time*.02) - .5, f = fbm(vec3(q.x*13., q.y*60., q.z*13.) + seed) - .5;
        lat = p.y*.56 + .5 + w*.075 + e*.045;
        return e*.75 + f*.38 + .16*sin(lat*88. + w*9.);
      }
      float land(vec3 p){ vec3 q = p*2.1 + seed; return fbm(q + 1.1*fbm(q*1.6)) + .12*fbm(q*11.); }
      void main(){
        vec3 p = normalize(vP), c, bump; float h, lat;
        vec3 t = normalize(cross(p, vec3(0.,1.,.013))), b = cross(p, t); const float E = .006;
        if (bands > .5) {
          h = swirl(p, lat); c = ramp(1.-lat)*(.92 + h*.95); float l2;
          bump = t*(swirl(normalize(p+t*E),l2)-h) + b*(swirl(normalize(p+b*E),l2)-h); bump *= 3.2*smoothstep(-.05,.3,dot(normalize(vM*p),normalize(light)));
        } else {
          h = land(p); c = ramp(smoothstep(.36,.78,h))*(.7+.55*fbm(p*17.+seed));
          bump = t*(land(normalize(p+t*E))-h) + b*(land(normalize(p+b*E))-h); bump *= 26.;
        }
        vec3 N0 = normalize(vM*p), N = normalize(vM*normalize(p - bump)), L = normalize(light), V = normalize(cameraPosition - vW);
        float d0 = dot(N0,L), d = max(dot(N,L),0.)*smoothstep(-.12,.25,d0);
        if (ringed > .5) {
          float k = dot(L, ringN); float s = -dot(vW-center, ringN)/k; if (s > 0.) { float r = length(vW-center + L*s)/size; float m = smoothstep(${RING.in},${RING.in + 0.04},r)*(1.-smoothstep(${RING.out - 0.04},${RING.out},r)); d *= 1.-.82*m; }
        }
        float fres = pow(1.-clamp(dot(N0,V),0.,1.), 3.); vec3 air = mix(ramp(.45), vec3(.35,.6,1.), .55);
        vec3 H = normalize(L+V); float spec = pow(max(dot(N,H),0.), 38.)*.22*(1.-bands);
        vec3 lit = c*d*1.75 + spec*d + c*.012;
        lit += vec3(1.,.42,.2)*c*smoothstep(.2,0.,abs(d0-.02))*.1;
        lit = mix(lit, air*.95, fres*smoothstep(-.25,.7,d0)*.62);
        gl_FragColor = vec4(lit, 1.);
      }`,
  });
}

function atmosphere(colors, light) {
  const c = palette(colors)[1].clone().lerp(new THREE.Color(0.3, 0.55, 1), 0.62);
  return new THREE.Mesh(new THREE.SphereGeometry(1.055, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: c }, light },
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 w = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec3 vN, vV; uniform vec3 tint, light; void main(){ float e = max(-dot(normalize(vN),normalize(vV)),0.); float a = pow(smoothstep(0.,.32,e), 2.6); float d = smoothstep(-.35,.75,dot(normalize(vN),normalize(light))); gl_FragColor = vec4(tint*a*(d*.95+.01), 1.); }',
  }));
}

const films = new Map();
function film(src, use) {
  if (!films.has(src)) films.set(src, new Promise((r) => new THREE.TextureLoader().load(src, (tex) => { tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 8; r(tex); })));
  films.get(src).then(use);
}

function ring(p, light) {
  const { in: inner, out: outer } = RING;
  const u = { pal: { value: palette(p.planet.colors) }, n: { value: p.planet.colors.length }, light, film: { value: p.planet.ring === 'film' ? 1 : 0 }, map: { value: null }, hasMap: { value: 0 } };
  if (p.planet.film) film(p.planet.film, (tex) => { u.map.value = tex; u.hasMap.value = 1; });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 220, 1), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vW, vV; varying vec2 vR; void main(){ vR = position.xy; vec4 w = modelMatrix*vec4(position,1.); vW = mat3(modelMatrix)*position/length(modelMatrix[0].xyz); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
      varying vec3 vW, vV; varying vec2 vR; uniform vec3 pal[5], light; uniform float n, film, hasMap; uniform sampler2D map; ${NOISE}
      float box(vec2 p, vec2 a, vec2 b, vec2 s){ vec2 lo = smoothstep(a-s,a+s,p), hi = 1.-smoothstep(b-s,b+s,p); return lo.x*lo.y*hi.x*hi.y; }
      void main(){
        float r = length(vR), v = (r-${inner})/${(outer - inner).toFixed(2)}, u = atan(vR.y,vR.x)/6.28318+.5;
        vec3 L = normalize(light); float along = dot(vW, L), shade = along < 0. ? smoothstep(.92, 1.06, length(vW - L*along)) : 1.;
        vec3 c; float a = smoothstep(0.,.015,v)*(1.-smoothstep(.985,1.,v));
        float f = u*24., fx = max(length(vec2(dFdx(vR.x),dFdy(vR.x)))+length(vec2(dFdx(vR.y),dFdy(vR.y))), 1e-4), su = min(fx*24./(6.28318*r)*.7,.06), sv = fx/${(outer - inner).toFixed(2)}*.6;
        if (film > .5) {
          float id = floor(f); vec2 cell = vec2(fract(f), v);
          float pic = box(cell, vec2(.045,.17), vec2(.955,.83), vec2(su,sv));
          vec2 q = vec2(1.-(cell.x-.045)/.91, (cell.y-.17)/.66);
          vec3 img = hasMap > .5 ? pow(textureLod(map, vec2((mod(id,6.)+clamp(q.x,.01,.99))/6., clamp(q.y,.01,.99)), clamp(log2(fx*900.),0.,5.)).rgb, vec3(2.2)) : pal[int(mod(id,n))];
          img = mix(dot(img, vec3(.3,.59,.11))*vec3(1.06,.96,.82), img, .25)*.62; c = mix(vec3(.032,.022,.016), img, pic);
          float hx = fract(f*5.), hs = min(su*5.,.2);
          float hole = box(vec2(hx,v), vec2(.27,.045), vec2(.73,.115), vec2(hs,sv)) + box(vec2(hx,v), vec2(.27,.885), vec2(.73,.955), vec2(hs,sv));
          a *= .985*(1.-hole);
          vec3 N = cross(dFdx(vW), dFdy(vW)); N /= max(length(N), 1e-12); if (dot(N,vV) < 0.) N = -N;
          float edge = 1. - smoothstep(.005, max(.024,sv), min(v, 1.-v));
          c += vec3(1.,.65,.29)*edge*.64;
          c += vec3(1.,.93,.82)*pow(max(dot(N, normalize(L+vV)),0.), 60.)*.31*shade;
        } else {
          float b = noise(vec2(v*26.,1.))*.6 + noise(vec2(v*90.,4.))*.4; c = mix(pal[0], pal[1], b)*1.4; a *= smoothstep(.25,.75,b)*.8;
        }
        gl_FragColor = vec4(c*(.11 + 1.05*shade), a);
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function createPlanet(p, index) {
  const light = { value: new THREE.Vector3(-1, 0.4, 0.6) }, ringN = { value: new THREE.Vector3(0, 1, 0) };
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const rnd = seeded(index * 97 + 13);

  if (p.status === 'building') {
    const cols = palette(p.planet.colors).map((c) => [c.r, c.g, c.b]);
    const shell = createPoints(7000, () => {
      const y = 1 - 2 * rnd(), a = rnd() * 6.2832, s = Math.sqrt(1 - y * y);
      const gap = Math.sin(a + y * 5) * 0.5 + Math.sin(y * 9 - Math.cos(a) * 3) * 0.5;
      const out = gap > 0.3, loose = out ? 1 + 0.7 * rnd() ** 2 : 0.99 + rnd() * 0.03;
      const b = out ? 0.7 : 1.1 + (rnd() < 0.03 ? 5 : 0);
      return { pos: [Math.cos(a) * s * loose, y * loose, Math.sin(a) * s * loose], size: 0.018 + 0.016 * rnd(), tint: cols[out ? 2 : 1].map((v) => v * b) };
    }, { grow: 1, max: 12 });
    const disc = createPoints(9000, () => {
      const r = 1.3 + 1.9 * rnd() ** 1.5, a = rnd() * 6.2832, lane = 0.55 + 0.45 * Math.sin(r * 17), c = rnd() < 0.35 ? [1, 0.55, 0.24] : cols[1], b = (0.25 + 1.1 * rnd() ** 3) * lane + (rnd() < 0.01 ? 4 : 0);
      return { pos: [Math.cos(a) * r, (rnd() + rnd() - 1) * 0.045 * r, Math.sin(a) * r], size: 0.012 + 0.03 * rnd() ** 5, tint: c.map((v) => v * b) };
    }, { grow: 1, max: 14 });
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.975, 96, 64), surface({ colors: ['#06121a', '#0c2836', p.planet.colors[1]], style: 'rock' }, light, index * 3.1 + 2, false, ringN));
    body.add(heart, shell);
    group.add(disc, atmosphere(p.planet.colors, light));
    group.rotation.set(0.3, 0, -0.3);
    return { group, light, ringN, mats: [heart.material], update(time, px) { body.rotation.y = -time * 0.06; disc.rotation.y = -time * 0.05; heart.material.uniforms.time.value = time; for (const c of [shell, disc]) c.material.uniforms.uPx.value = px; } };
  }

  const mat = surface(p.planet, light, index * 4.7 + 1.3, !!p.planet.ring, ringN);
  body.add(new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), mat));
  group.add(atmosphere(p.planet.colors, light));
  const holder = new THREE.Group();
  if (p.planet.ring) holder.add(ring(p, light));
  group.add(holder);
  group.rotation.set(0.3, 0, -0.36);
  return { group, light, ringN, mats: [mat], update(time) { body.rotation.y = -time * 0.045; holder.rotation.y = -time * 0.022; mat.uniforms.time.value = time; } };
}
