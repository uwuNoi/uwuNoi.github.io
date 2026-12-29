import * as THREE from '../../../vendor/three/three.min.js';
import { drawFull, fullscreen, NOISE, seeded, smooth, target } from '../glsl.js';
import { CITIES } from './chart-city.js';
import { CALLS, drawChart, SPOTS } from './chart-art.js';

const { PI, sin, cos, tan, min, max, exp, hypot, abs } = Math, mix = (a, b, t) => a + (b - a) * t, LENS = 26, RAD = PI / 180, HOTS = SPOTS.length + 3, HOURS = [[0, 0], [1, 0], [0, 1]];
const MOOD = `uniform float sweep; uniform vec2 was, now, seat; float front(vec2 p){ return distance(p,seat)-sweep; } vec2 mood(vec2 p){ return mix(was,now,1.-smoothstep(-.5,.5,front(p))); }`;
// aUse.z 是城市序號，-1 代表背景，-2 以下是花瓣的相位，同一片花瓣一起移動。
// 緞帶（kind 6）沿曲線長度和橫向距離繪製內部摺痕，放大時也不需要額外紋理。
const LINE = {
  v: `attribute vec4 aSide, aUse; attribute vec3 aKind; uniform float px, time; varying vec4 vE; varying vec3 vK; varying vec4 vU; varying vec3 vW;
  void main(){ vec3 p = position;
    if (aUse.z < -1.5) {
      float phase = time * (.4 + .18 * fract(aUse.z)) + aUse.z * 39.;
      p += vec3(.19 * sin(phase), .25 * cos(phase), .36 * sin(phase * .7));
    }
    vec4 m = modelViewMatrix*vec4(p,1.); float one = px*-m.z, half1 = max(aSide.z,.55*one), wide = half1+one; vE = vec4(aSide.xy,0.,1.); if (aSide.z > 0.) { p.xy += aSide.xy*aSide.w*wide; vE = vec4(aSide.w*wide, half1, one, min(1.,aSide.z/(.55*one))); m = modelViewMatrix*vec4(p,1.); } vK = aKind; vU = aUse; vW = p; gl_Position = projectionMatrix*m; }`,
  f: `varying vec4 vE; varying vec3 vK; varying vec4 vU; varying vec3 vW; uniform float time, born, look; uniform float hot[${HOTS}]; ${NOISE} ${MOOD}
  void main(){
    vec2 mo = mood(vW.xy); float n = mo.x, e = mo.y, a = 1., kind = vK.x, far = length(vW.xy*vec2(1.,1.15)-vec2(0.,1.2)); vec2 q = vW.xy; if (vU.y > .5) a *= vU.y < 1.5 ? 1.-n-e : vU.y < 2.5 ? n : e; else if (vU.x > .5 && vU.x < 1.5) a *= 1.-e; a = max(a,0.);
    float edge = front(q), rim = exp(-abs(edge)*2.2)*step(.001,distance(now,was)); a *= 1.-smoothstep(born-1.1,born,far); float lit = exp(-abs(far-born+.5)*1.6)*step(born,11.9);
    if (a < .003) discard; float h = 0.; for (int i=0;i<${HOTS};i++) if (abs(vU.z-float(i)) < .5) h = hot[i];
    float set0 = step(vU.x,.5), sunny = step(1.5,vU.x)*step(vU.x,2.5), moony = step(2.5,vU.x)*step(vU.x,3.5), looped = step(3.5,vU.x), leaf = noise(q*2.7+vU.z)*.62+noise(q*9.)*.38, patch1 = smoothstep(.36,.66,leaf), fleck = smoothstep(.8,.95,noise(q*23.));
    vec3 lo = mix(vec3(.38,.215,.082), vec3(.08,.18,.40), n), hi = mix(vec3(1.22,.83,.38), vec3(.42,.81,1.23), n); lo = mix(lo, mix(vec3(.115,.09,.06),vec3(.17,.10,.055),n), set0); hi = mix(hi, mix(vec3(.72,.52,.27),vec3(.84,.55,.27),max(n,e)), set0);
    lo = mix(lo, vec3(.22,.15,.075), sunny+moony); hi = mix(hi, mix(vec3(1.1,.8,.42),vec3(.5,.42,.32),n), sunny); hi = mix(hi, mix(vec3(.42,.38,.32),vec3(.85,.95,1.2),n), moony);
    vec2 w1 = vec2(e*step(.5,vU.x)*step(vU.x,1.5), looped); lo = mix(lo, vec3(.17,.075,.27), max(w1.x,w1.y*e)); hi = mix(hi, vec3(1.2,.65,1.13), max(w1.x,w1.y*e)); lo = mix(lo, vec3(.2,.14,.1), looped*(1.-e)); hi = mix(hi, vec3(.56,.44,.32), looped*(1.-e)); hi = mix(hi, vec3(.46,.38,.28), e*max(sunny,moony)); vec3 c; float glint = pow(.5+.5*sin(q.x*.62+q.y*.4-time*.32+look*5.), 26.);
    if (kind > .5 && kind < 1.5) { float g = clamp(vK.y,0.,1.); vec3 deep = mix(vec3(.0035,.0042,.0085), vec3(.0028,.004,.0105), n), up = mix(vec3(.26,.105,.037), vec3(.036,.095,.28), n); up = mix(up, vec3(.19,.065,.26), w1.x); up = mix(up, mix(vec3(.052,.043,.038),vec3(.068,.043,.03),max(n,e)), min(1.,set0+sunny+moony+looped)); c = mix(deep, up, g*g*(.72+.5*noise(q*1.3)))*(.86+.28*noise(q*vec2(7.,19.))); c *= 1.+h*.9+rim*.8; a *= mix(1.,.94,g); }
    else if (kind > 5.5) {
      float u = vE.x, v = vE.y, arch = 4.*u*(1.-u);
      float spine = v + .25*sin(u*5.+vW.z);
      float vein = exp(-abs(spine)*48.) + .44*exp(-abs(abs(v)-.85)*45.);
      float sheen = pow(.5+.5*cos(spine*4.+u*3.+look*4.+time*.18),4.);
      vec3 dye = mix(vec3(.25,.066,.012), vec3(.018,.078,.28), n);
      dye = mix(dye, mix(vec3(.11,.036,.32),vec3(.52,.086,.24),u),e);
      c = vec3(.004,.006,.017) + dye*(.1+.34*arch+.52*sheen)*(.35+.7*vK.y)*(.74+leaf*.56);
      c += hi * (vein*.2 + .023*sheen) * arch * (.6+e*.7);
      c += vec3(.16,.49,.68)*pow(max(0.,v),5.)*arch*(.38*e+.15*n);
      c *= .58+h+rim+lit;
      a *= .94;
    }
    else if (kind > 4.5) { float r2 = dot(vE.xy,vE.xy), g = max(0.,exp(-r2*3.6)-.027); c = mix(mix(vec3(.62,.27,.09),vec3(.13,.24,.62),n), mix(vec3(.6,.42,.2),vec3(.02),n), sunny); c = mix(c, mix(vec3(.02),vec3(.32,.42,.62),n), moony); c = mix(c, vec3(.02), sunny*e); c = mix(c, vec3(.42,.2,.66), w1.x); c = mix(c, mix(vec3(.02),vec3(.46,.24,.7),e), looped); c *= mix(1.,.6,set0); c *= g*vU.w*(1.+h*1.2+.1*sin(time*.9))*a; gl_FragColor = vec4(c*.5,0.); return; }
    else if (kind > 2.95 && kind < 3.5) { float s = noise(vec2(q.x*2.2+q.y*4.6, q.y*2.6-q.x*7.)); c = mix(lo*1.6, hi, .3+.7*smoothstep(.2,.75,s*.65+leaf*.35)); c *= vU.w*(.62+glint*.9+fleck*.5+h*.7+rim*1.4); }
    else { a *= clamp((vE.y-abs(vE.x))/vE.z+.5,0.,1.)*vE.w; if (kind > 1.5 && kind < 2.95) { float t = fract(vK.z/.17+vU.z*.3); a *= smoothstep(0.,.05,t)*(1.-smoothstep(kind-2.05,kind-2.,t)); } c = mix(lo, hi, patch1*.85+.1)*vU.w*(.78+glint*1.5+fleck*1.1+h*1.1+rim*2.2+lit*2.2); if (kind > 3.5) { float t = fract(vK.z*.9+time*.55); c = hi*vU.w*(.55+1.5*t*t*t); } }
    if (a < .003) discard;
    if (vU.z < -1.5) c *= mix(vec3(1.6,.45,.83),vec3(.55,1.35,1.74),fract(vU.z));
    gl_FragColor = vec4(c*a,a); }`,
};
const BACK = `varying vec2 vUv; uniform float ratio, time, born; uniform vec2 lean; ${NOISE} ${MOOD} uniform vec4 view; uniform vec2 hub;
  void main(){ vec2 p = view.xy+(vUv-.5)*view.zw, s = p+lean*2.2; vec2 mo = mood(p); float n = mo.x, e = mo.y, cloud = fbm(s*.16+vec2(3.,7.)), veil = fbm(s*.42-cloud*1.6+time*.006); vec3 c = mix(vec3(.0028,.006,.016), vec3(.0017,.0038,.017), n)*(.55+1.5*cloud); c += mix(vec3(.009,.033,.065), vec3(.008,.028,.085), n)*pow(veil,3.)*2.4; c += e*vec3(.05,.019,.078)*pow(veil,2.4)*1.8*smoothstep(1.5,6.,length(p*vec2(.8,1.2)));
  vec2 h = p-hub; c += mix(vec3(.05,.02,.009), vec3(.008,.017,.05), n)*exp(-dot(h,h)*.13)*smoothstep(0.,4.,born)*(1.-e*.8);
  float arcLight = exp(-abs(length(h)-1.38)*3.5);
  c += mix(vec3(.18,.064,.009), vec3(.009,.045,.14), n)*arcLight*(1.-e)*smoothstep(1.,4.,born);
  for (int i=0;i<3;i++) { float k = 2.6+float(i)*2.3; vec2 g = (p+lean*(3.4+float(i)))*k, id = floor(g), f = fract(g)-.5; float r = hash2(id+float(i)*31.7); if (r > .86) { vec2 o = (vec2(hash2(id+3.1),hash2(id+8.7))-.5)*.7; float d = length(f-o); c += mix(vec3(1.,.8,.6),vec3(.7,.82,1.),hash2(id+1.3))*exp(-d*d*(500.+900.*r))*(.12+.6*pow(fract(r*57.),6.))*(.75+.25*sin(time*(.6+r)+r*40.)); } }
  gl_FragColor = vec4(c,1.); }`;

export function createChart(renderer, tier) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(LENS, 1, 0.5, 90), arts = {}, hot = new Float32Array(HOTS), aims = new Float32Array(HOTS), dims = new THREE.Vector2(), shared = { was: { value: new THREE.Vector2() }, now: { value: new THREE.Vector2() }, sweep: { value: 99 }, seat: { value: new THREE.Vector2() }, time: { value: 0 }, born: { value: 0 } };
  const ink = new THREE.ShaderMaterial({ vertexShader: LINE.v, fragmentShader: LINE.f, uniforms: { ...shared, px: { value: 0.001 }, look: { value: 0 }, hot: { value: hot } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
  const back = fullscreen(BACK, { ...shared, hub: { value: new THREE.Vector2() }, ratio: { value: 1 }, lean: { value: new THREE.Vector2() }, view: { value: new THREE.Vector4() } }), count = Math.round(90 + 190 * tier.ring), rnd = seeded(5), dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, () => rnd()), 3)); dots.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: count }, () => rnd()), 1));
  const dust = new THREE.Points(dots, new THREE.ShaderMaterial({ uniforms: { ...shared, box: { value: new THREE.Vector3(8, 5, 4) }, dot1: { value: 1 } }, vertexShader: `attribute float seed; uniform vec3 box; uniform float time, dot1, born; varying float vS; varying vec2 vP; ${MOOD} void main(){ vec3 p = fract(position+vec3(.008*sin(seed*40.),.006+.012*seed,.002)*time)-.5; p.xy += .012*vec2(sin(time*.4+seed*50.),cos(time*.33+seed*70.)); p *= box*2.; vP = p.xy; vS = (.4+.6*sin(time*(.7+seed)+seed*90.)*sin(time*.31+seed*20.))*(1.-smoothstep(.4,.5,abs(p.y/box.y)*.5))*smoothstep(4.,9.,born); vec4 m = modelViewMatrix*vec4(p,1.); gl_PointSize = dot1*(.7+1.8*seed*seed)/-m.z; gl_Position = projectionMatrix*m; }`, fragmentShader: `varying float vS; varying vec2 vP; ${MOOD} void main(){ vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); if (d > 1. || vS <= 0.) discard; vec2 mo = mood(vP); vec3 c = mix(mix(vec3(1.1,.62,.27),vec3(.42,.62,1.2),mo.x),vec3(1.,.55,1.2),mo.y); gl_FragColor = vec4(c*vS*(exp(-d*5.)*.5+exp(-d*40.)),0.); }`, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); dust.renderOrder = 2; dust.frustumCulled = false; scene.add(dust);
  const sheet = target(4, 4, { samples: tier.msaa }), v = new THREE.Vector3(), eye = { x: 0, y: 0, zoom: 0, yaw: 0, pitch: 0 }, goal = { x: 0, y: 0 }, pan = { x: 0, y: 0 }; let tall = null, art = null, mesh = null, hour = 0, dive = null, plunge = 0, frame1 = { w: 1, h: 1, back: 20, wide: 1, lift: 0 }, held = null;
  const layout = (next) => { if (next === tall) return; tall = next; art = arts[tall] ??= drawChart(tall, CITIES); if (!mesh) { mesh = new THREE.Mesh(art.geometry, ink); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh); } mesh.geometry = art.geometry; back.uniforms.hub.value.set(...art.lay.hub); dust.material.uniforms.box.value.set(art.lay.half[0] * 1.2, art.lay.half[1] * 1.15, 3.2); };
  const spotAt = (name) => (name === 'sun' ? [...art.lay.sun, art.lay.disk] : name === 'moon' ? [...art.lay.moon, art.lay.disk] : name === 'loop' ? [...art.lay.loop, 0.6] : art.lay.spots[name]), me = {
    get hour() { return hour; }, get zoom() { return eye.zoom; }, get size() { return art?.size; }, texture: sheet,
    turn(next, quick) { if (next === hour) return; shared.was.value.set(...HOURS[quick ? next : hour]); hour = next; shared.now.value.set(...HOURS[next]); if (art) shared.seat.value.set(...art.lay[['sun', 'moon', 'loop'][next]]); shared.sweep.value = quick ? 99 : 0; }, shown: (name) => { const i = SPOTS.indexOf(name); return i > 10 ? hour === 2 : i > 7 || hour < 2; },
    warm(name) { aims.fill(0); const j = ['sun', 'moon', 'loop'].indexOf(name), i = j >= 0 ? SPOTS.length + j : SPOTS.indexOf(name); if (i >= 0) aims[i] = 1; },
    zoomBy(d, at) { if (d < 0 && eye.zoom <= 0.001) return false; if (d > 0 && eye.zoom >= 0.999) return false; if (at && d > 0 && (!held || eye.zoom <= 0.001 || hypot(held[0] - at[0], held[1] - at[1]) > 12)) { const [px, py, w, h] = held = at, s = (2 * tan((LENS * RAD) / 2) * frame1.back * (1 - 0.46 / frame1.wide)) / h; goal.x = eye.x + (px - w / 2) * s; goal.y = eye.y - (py - h / 2) * s - frame1.lift * 0.46; } eye.zoom = max(0, min(1, eye.zoom + d * 0.9)); return true; },
    dive(name) { dive = name; }, get deep() { return plunge; }, surface(k = 1) { plunge = k; dive = null; eye.yaw = eye.pitch = 0; }, born(k) { shared.born.value = k; },
    place(name, w, h) { const [x, y, s = 1] = spotAt(name); v.set(x, y, 0.6).project(camera); return { x: (v.x * 0.5 + 0.5) * w, y: (0.5 - v.y * 0.5) * h, r: (s * 0.62 * h) / (2 * tan(LENS * RAD / 2) * frame1.back) }; },
    labels(w, h) { if (!art) return null; const out = { tall, free: plunge < 0.02 && !dive && shared.born.value > 7, spots: {} }, at = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h]; }; for (const n of [...SPOTS, 'sun', 'moon', 'loop']) { if (!me.shown(n) && SPOTS.includes(n)) continue; const p = me.place(n, w, h), [x, y, s = 1] = spotAt(n), call = !tall && CALLS.find((c) => c[0] === n), [a, b] = call ? at(call[1] + call[3] + (call[5] + 0.1) * call[6], call[2] + call[4], 1.1) : at(x, y - s * (n === 'sun' || n === 'moon' ? 1.02 : n === 'loop' ? 0.62 : n === 'eternal' ? 1.5 : 0.74), 0.6); out.spots[n] = { ...p, lx: a - p.x, ly: b - p.y, side: call ? call[6] : 0 }; } return out; },
    under(x, y, w, h) { let best = null, far = 1e9; for (const n of SPOTS) { if (!me.shown(n)) continue; const p = me.place(n, w, h), d = hypot(p.x - x, p.y - y) / p.r; if (d < far) { far = d; best = n; } } return [best, far]; },
    draw({ dt, w, h, clock, yaw, pitch, still, foot = 0 }) {
      layout(w / h < 0.82); const inset = tall ? [61, max(104, foot + 10)] : h < 520 ? [46, 40] : [58, 60], [W, H] = renderer.getSize(dims).toArray(); const { half } = art.lay, soft = 1 - exp(-dt * 6), t = tan((LENS * RAD) / 2), room = [w * (tall ? 0.985 : 0.955), h - inset[0] - inset[1]], fit = max((half[1] * h) / room[1], (half[0] * h) / room[0]) / t; shared.time.value = clock; shared.born.value = min(12, shared.born.value + dt * (still ? 99 : 5.4)); shared.sweep.value = min(99, shared.sweep.value + dt * (still ? 999 : 4 + shared.sweep.value * 1.4)); if (shared.sweep.value > 20) shared.was.value.copy(shared.now.value);
      for (let i = 0; i < HOTS; i++) hot[i] = mix(hot[i], max(aims[i], i === SPOTS.length + hour ? 0.35 : 0), 1 - exp(-dt * 7)); plunge = max(0, min(1, plunge + (dive ? dt / (still ? 0.01 : 1.15) : -dt / (still ? 0.01 : 1.3)))); const k = plunge * plunge * (3 - 2 * plunge), into = dive ?? me.last; if (dive) me.last = dive;
      eye.yaw = mix(eye.yaw, yaw, soft); eye.pitch = mix(eye.pitch, pitch, soft); const z = eye.zoom * eye.zoom * (3 - 2 * eye.zoom), wide = mix(1, 0.46, z), lift = ((inset[0] - inset[1]) / 2 / h) * 2 * t * fit, max1 = [half[0] * (1 - wide) * 1.05, half[1] * (1 - wide) * 1.05]; pan.x = mix(pan.x, goal.x - yaw * 5 * eye.zoom, soft); pan.y = mix(pan.y, goal.y - pitch * 4 * eye.zoom, soft); let x = max(-max1[0], min(max1[0], pan.x)) * z, y = max(-max1[1], min(max1[1], pan.y)) * z + lift * wide, back1 = fit * wide; if (into && k > 0) { const [a, b] = spotAt(into); x = mix(x, a, min(1, k * 1.25)); y = mix(y, b, min(1, k * 1.25)); back1 = back1 * (1.6 / back1) ** (k * 0.93); }
      eye.x = x; eye.y = y; frame1 = { w, h, back: back1, wide, lift }; const a = eye.yaw * 0.42 * (1 - k) * (1 - 0.7 * z), b = eye.pitch * 0.42 * (1 - k) * (1 - 0.7 * z); camera.aspect = w / h; camera.position.set(x + sin(a) * back1 * cos(b), y + sin(b) * back1, cos(a) * cos(b) * back1); camera.lookAt(x, y, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      sheet.setSize(W, H); ink.uniforms.px.value = (2 * t) / H; ink.uniforms.look.value = a + b * 0.6; dust.material.uniforms.dot1.value = (0.05 * H) / (2 * t); back.uniforms.lean.value.set(a, b); back.uniforms.view.value.set(x, y, 2 * t * back1 * (w / h), 2 * t * back1);
      const auto = renderer.autoClear; renderer.autoClear = false; drawFull(renderer, back, sheet); renderer.render(scene, camera); renderer.autoClear = auto; return sheet;
    },
    grade(u, clock) { u.film.value = 0.55; u.glow.value = 0.05 + 0.05 * plunge; u.warp.value = u.veil.value = 0; u.center.value.set(0.5, 0.5); u.shock.value.set(0, 0); u.iris.value = 9; u.time.value = clock; },
    warmUp() { layout(false); return renderer.compileAsync(scene, camera); },
    dispose() { for (const a of Object.values(arts)) a.geometry.dispose(); ink.dispose(); back.dispose(); dots.dispose(); dust.material.dispose(); sheet.dispose(); },
  };
  me.last = null; return me;
}
