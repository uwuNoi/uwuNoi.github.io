import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, SQ, seeded, smooth } from './glsl.js';
import { CAR, ENGINE, buildCar, buildEngine } from './train-model.js';

const CARS = 6, N = 48, AHEAD = 0.9, TRAIL = 25, TIME = 3.2, FAR = 80, ORDER = 92;
const FRONT = '\n vec4 front(vec4 mv){ vec4 c = projectionMatrix*mv; c.z = (-1.0201*mv.z - 1.0101)*.04 - .95*c.w; return c; }\n';
const TRACK = `uniform vec3 path[${N}]; uniform vec2 range;
  vec3 along(float a, out vec3 dir){ float x = clamp(a,0.,1.)*${N - 1}.; int i = int(min(floor(x),${N - 2}.)); float t = x-float(i);
    vec3 p0 = path[max(i-1,0)], p1 = path[i], p2 = path[i+1], p3 = path[min(i+2,${N - 1})];
    dir = normalize((p2-p0)*.5*(1.-t)+(p3-p1)*.5*t+vec3(1e-6));
    return .5*((2.*p1)+(p2-p0)*t+(2.*p0-5.*p1+4.*p2-p3)*t*t+(3.*p1-p0-3.*p2+p3)*t*t*t); }`;

function bodyMaterial(shared) {
  return new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...shared, hue: { value: 0 } },
    vertexShader: `attribute float part; varying vec3 vN, vP, vL, vK; varying vec2 vU; varying float vI; ${FRONT}
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vK = normal; vP = mv.xyz; vL = position; vU = uv; vI = part; gl_Position = front(mv); }`,
    fragmentShader: `varying vec3 vN, vP, vL, vK; varying vec2 vU; varying float vI; uniform float time, hue, fade, ring; uniform vec3 tint, aimAt; ${NOISE}
      float lobe(vec3 r, vec3 d, float a, float s){ return smoothstep(a-s, a+s, dot(r, normalize(d))); }
      vec3 env(vec3 r, float s){
        vec3 c = mix(vec3(.012,.010,.030), vec3(.060,.070,.150), smoothstep(-.7,1.,r.y));
        c += vec3(1.,.88,.72)*2.1*lobe(r, vec3(-.40,.80,.46), .90, .03+s*.3);
        c += vec3(1.,.90,.78)*.9*(1.-smoothstep(0.,.06+s*.45,abs(r.y-.46)))*smoothstep(-.3,.7,r.z);
        c += vec3(.95,.88,.84)*.34*lobe(r, vec3(.10,.12,1.), .55, .30+s*.3);
        c += vec3(.30,.48,1.)*1.2*lobe(r, vec3(.94,.24,-.10), .80, .06+s*.4);
        c += vec3(.62,.32,1.)*.7*lobe(r, vec3(-.90,-.10,-.35), .78, .10+s*.4);
        return c + tint*1.5*lobe(r, aimAt, .74, .12+s*.4);
      }
      void main(){
        int id = int(vI+.5); vec3 n = normalize(vN), k = normalize(vK), v = normalize(-vP), c;
        if (id == 4) { float r = length(vU-.5)*2.; float rib = .82+.18*cos(vU.x*64.); c = mix(vec3(1.,.50,.13)*2.2*rib, vec3(1.,.92,.74)*13., exp(-r*r*3.4)); }
        else if (id == 5) { float y = clamp((vL.y-.5)/.34,0.,1.); c = mix(vec3(1.,.80,.52), vec3(1.,.97,.92), y)*(1.5+.5*sin(y*3.14)); }
        else if (id == 6) { float y = clamp((vL.y-.4875)/.165,0.,1.), f = noise(vec2(vL.z*9.+hue*31., hue*7.)); c = mix(vec3(.10,.62,.66), vec3(.52,1.,.95), y)*(1.35+.75*f)*mix(.7, 1., smoothstep(.0,.35,y)); }
        else {
          vec3 f0 = vec3(.10,.115,.150), base = vec3(0.); float s = .42, coat = 0.;
          if (id == 0) { base = vec3(.012,.014,.024); f0 = vec3(.19,.215,.30); s = .14; coat = 1.; }
          else if (id == 1) { f0 = vec3(.86,.55,.22); s = .22; }
          else if (id == 2) { f0 = vec3(.62,.37,.15); s = .46; }
          else if (id == 3) { f0 = vec3(.80,.83,.90); s = .17; }
          else if (id == 8) { f0 = vec3(.95,.66,.32)*(.30+.70*smoothstep(-.5,.7,sin((vU.x*58.+vU.y)*6.2832))); s = .28; }
          if (id == 2) { vec2 q = vL.xy-vec2(0.,.62); float r = length(q), a = atan(q.x,q.y); f0 *= .72+.42*noise(vec2(a*7.,r*34.)); f0 *= 1.-.45*(1.-smoothstep(0.,.03,abs(r-.246)-.004)); }
          else s += .10*noise(vL.zy*vec2(7.,13.));
          float fr = pow(1.-clamp(dot(n,v),0.,1.),5.); vec3 r = reflect(-v,n);
          float open = mix(.30,1.,smoothstep(.02,.55,vL.y))*mix(.55,1.,k.y*.5+.5);
          vec3 F = coat > .5 ? f0*(.27+fr*1.5) : f0+(1.-f0)*fr*.6;
          c = env(r,s)*F*open;
          c += base*(vec3(1.,.92,.8)*max(dot(n,normalize(vec3(-.4,.8,.46))),0.)*2.2+vec3(.2,.3,.6)*.5);
          vec3 fire = mix(vec3(1.,.66,.20), vec3(.86,.30,1.), smoothstep(.1,.9,hue)); float under = exp(-max(vL.y,0.)*3.4);
          c += fire*(.10+f0*.8)*(max(-k.y,0.)*.5*(.4+.6*smoothstep(-.3,.5,sin(vL.z*34.)))+max(-r.y,0.)*.55*(1.-abs(k.y))+.05)*under*step(abs(k.z),.7);
          c += vec3(.35,1.,.95)*f0*.05*step(.5,hue*9.)*(1.-smoothstep(0.,.3,abs(vL.y-.42)));
        }
        if (ring > .5) {
          // 掠過星環時光沿著車身向後掃過，讓金屬和烤漆有不同的高光。
          float arc = vL.z-hue*12.3;
          float pass = .5+.5*cos(arc*1.35-time*3.9+vL.y*1.65);
          float rim = 1.-clamp(dot(n,v),0.,1.);
          if (id == 6) {
            float pane = abs(fract(vL.z/.31+.5)-.5), row = floor(vL.z/.31+.5);
            float bar = 1.-smoothstep(.017,.05,pane);
            float transom = 1.-smoothstep(.003,.011,abs(vL.y-.612));
            float amber = .65+.47*hash2(vec2(row,hue*19.));
            c = mix(vec3(.86,.24,.035),vec3(2.5,1.69,.74),smoothstep(.48,.62,vL.y))*amber;
            c *= 1.-max(bar,transom)*.79;
            c += vec3(.15,.37,.62)*pow(pass,5.)*rim;
          } else if (id == 1 || id == 2) {
            float sun = max(0.,dot(n,normalize(vec3(-.35,.87,.52))));
            c = c*.78 + vec3(.84,.39,.074)*(.18+sun*.52+pass*.14);
            c += vec3(1.,.89,.67)*pow(pass,12.)*(.24+rim*.72);
          } else if (id == 0) {
            c = c*vec3(.46,.52,.68) + vec3(.013,.033,.095)*pass;
            c += vec3(.06,.135,.25)*pow(rim,3.) + vec3(.12,.20,.36)*pow(pass,16.)*max(k.y,0.);
            if (hue > 0. && abs(k.x) > .85) {
              float trim = abs(vL.y-.366), line = 1.-smoothstep(.005,.014,abs(trim-.038));
              c = mix(c,vec3(.23,.011,.008),.87*(1.-smoothstep(.032,.038,trim)));
              c += line*vec3(.89,.51,.17);
              c += vec3(.19,.058,.014)*exp(-sq((vL.y-.575)*8.))*step(.22,hue);
            }
          }
        }
        gl_FragColor = vec4(c, fade);
      }`,
  });
}

function railMaterial(shared) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `attribute vec3 at; varying float vA, vS; varying vec2 vD; ${TRACK} ${FRONT}
      void main(){ vec3 d, p = along(at.x, d), up = vec3(0.,1.,0.), side = normalize(cross(d,up)); up = cross(side,d);
        float back = at.x*${(AHEAD + TRAIL).toFixed(1)} - ${AHEAD.toFixed(1)}; float w = .05 + .30*smoothstep(1.,${TRAIL.toFixed(1)},back) + .02*smoothstep(0.,2.,back);
        vec3 q = p + side*at.y*.30; vec3 across = normalize(cross(d, normalize(-q))+vec3(1e-6)); q += across*at.z*w - up*.01;
        vA = back; vS = at.y; vD = vec2(back, at.z); gl_Position = front(modelViewMatrix*vec4(q,1.)); }`,
    fragmentShader: `varying float vA, vS; varying vec2 vD; uniform float time, fade, ring; ${NOISE}
      void main(){ float a = clamp(vA/${TRAIL.toFixed(1)},0.,1.), y = vD.y;
        float n = fbm(vec2(vD.x*1.6+time*9., y*2.+vS*7.)), m = noise(vec2(vD.x*7.+time*16., y*6.-vS*5.));
        float wave = y + (n-.5)*1.5*smoothstep(.06,.7,a); float core = exp(-wave*wave*mix(14.,5.,a)), veil = exp(-y*y*3.)*smoothstep(.35,.9,n)*smoothstep(.02,.4,a);
        float dust = smoothstep(.72,.98,m)*exp(-y*y*2.2)*smoothstep(.1,.5,a);
        vec3 hot = mix(vec3(1.,.80,.26), vec3(1.,.40,.62), smoothstep(.16,.5,a)); hot = mix(hot, vec3(.56,.30,1.), smoothstep(.45,.95,a));
        if (ring > .5) {
          hot = mix(vec3(1.,.73,.19),vec3(.40,.65,1.),smoothstep(.28,.96,a));
          float burn = exp(-sq((abs(y)-.48)*9.));
          float fleck = smoothstep(.38,.92,m) * (1.-smoothstep(.52,1.,abs(y)));
          core += .45*exp(-y*y*68.)+burn*(.16+.15*n);
          dust += fleck*.39*smoothstep(.08,.7,a);
        }
        float gone = smoothstep(${(-AHEAD).toFixed(1)}, -.1, vA)*pow(1.-a,1.35);
        gl_FragColor = vec4(hot*(core*(2.6+1.6*exp(-vA*.5))+veil*.9+dust*2.6)*gone*fade, 1.); }`,
  });
}

function sparkMaterial(shared) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `attribute vec4 seed; varying vec3 vC; uniform float px, time; ${TRACK} ${FRONT}
      void main(){ float a = fract(seed.x+time*.10*(.5+seed.w)), back = a*${TRAIL.toFixed(1)}; vec3 d, p = along((back+${AHEAD.toFixed(1)})/${(AHEAD + TRAIL).toFixed(1)}, d), side = normalize(cross(d,vec3(0.,1.,0.))), up = cross(side,d);
        float grow = .10+a*a*2.6+a*.5; p += side*(sign(seed.y)*.30*(1.-a)+seed.y*grow) + up*(seed.z*grow*.55 + sin(time*2.+seed.w*40.)*.05*a);
        vec4 mv = modelViewMatrix*vec4(p,1.); float s = (.012+.035*seed.w*seed.w)*px/max(.2,-mv.z); gl_PointSize = clamp(s*2.4,1.5,26.);
        vC = mix(mix(vec3(1.,.82,.34), vec3(1.,.42,.70), smoothstep(.08,.35,a)), vec3(.52,.42,1.), smoothstep(.35,.9,a))*pow(1.-a,1.6)*smoothstep(0.,.03,a)*min(1.,s*s*.9)*(1.+2.*seed.w); gl_Position = front(mv); }`,
    fragmentShader: 'varying vec3 vC; uniform float fade; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(vC*exp(-d*d*5.)*step(d,1.)*2.2*fade, 1.); }',
  });
}

const glowMaterial = (shared, extra, fragmentShader) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, ...extra },
  vertexShader: `varying vec2 p; uniform vec2 size; uniform float aspect; ${FRONT} void main(){ p = position.xy; vec4 c = front(modelViewMatrix*vec4(0.,0.,0.,1.)); c.xy += p*vec2(size.x/aspect,size.y)*c.w; c.z -= .0012*c.w; gl_Position = c; }`,
  fragmentShader,
});

export function createTrain({ sparks = 700, detail = 1 } = {}) {
  const group = new THREE.Group(); group.matrixAutoUpdate = false; group.visible = false;
  const shared = {
    ring: { value: 0 },
    time: { value: 0 }, fade: { value: 1 }, tint: { value: new THREE.Vector3(1, 0.8, 0.5) }, aimAt: { value: new THREE.Vector3(0, 0, -1) }, px: { value: 1 }, aspect: { value: 1 },
    path: { value: Array.from({ length: N }, () => new THREE.Vector3()) },
  };
  const add = (geometry, material, order, parent = group) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; parent.add(m); return m; };
  const engine = add(buildEngine(detail), bodyMaterial(shared), ORDER + 1), plain = buildCar(false, false, detail), lit = buildCar(true, false, detail), tail = buildCar(true, true, detail);
  const cars = Array.from({ length: CARS }, (_, i) => { const m = add(i === CARS - 1 ? tail : i ? lit : plain, bodyMaterial(shared), ORDER + 1); m.material.uniforms.hue.value = (i + 1) / CARS; return m; });
  const units = [engine, ...cars], gaps = [0, ...cars.map((_, i) => ENGINE + CAR / 2 + 0.05 + i * CAR)];

  const strip = new THREE.BufferGeometry(), at = [], index = [], S = 150;
  for (const side of [-1, 1]) for (let i = 0; i <= S; i++) { const o = at.length / 3; at.push(i / S, side, -1, i / S, side, 1); if (i < S) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  strip.setAttribute('at', new THREE.Float32BufferAttribute(at, 3)); strip.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(at.length), 3)); strip.setIndex(index);
  add(strip, railMaterial(shared), ORDER);
  const cloud = new THREE.BufferGeometry(), rnd = seeded(77), seed = new Float32Array(sparks * 4);
  for (let i = 0; i < sparks; i++) seed.set([rnd(), (rnd() + rnd() - 1) * 1.2, rnd() + rnd() - 0.8, rnd()], i * 4);
  cloud.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); cloud.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparks * 3), 3));
  const dust = new THREE.Points(cloud, sparkMaterial(shared)); dust.frustumCulled = false; dust.renderOrder = ORDER; group.add(dust);

  const beam = add(new THREE.CylinderGeometry(0.95, 0.08, 8, 96, 1, true).rotateX(Math.PI / 2).translate(0, 0, 4), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `varying vec3 vN, vP; varying float vZ; ${FRONT} void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vP = mv.xyz; vZ = position.z/8.; gl_Position = front(mv); }`,
    fragmentShader: 'varying vec3 vN, vP; varying float vZ; uniform float fade; void main(){ float e = abs(dot(normalize(vN), normalize(-vP))), far = clamp(1.-vZ,0.,1.); gl_FragColor = vec4(mix(vec3(.75,.86,1.), vec3(.16,.34,1.), smoothstep(0.,.5,vZ))*e*e*sqrt(e)*far*far*far*.27*fade, 1.); }',
  }), ORDER + 2, engine); beam.position.set(0, 1.13, 1.4); beam.rotation.x = 0.03;
  const flare = add(new THREE.PlaneGeometry(2, 2), glowMaterial(shared, { size: { value: new THREE.Vector2(0.9, 0.3) }, power: { value: 1 } }, `varying vec2 p; uniform float power, fade;
    void main(){ float r = length(p*vec2(3.,1.)); float v = exp(-r*r*60.)*2.4+exp(-r*9.)*.55+exp(-abs(p.y)*70.)*exp(-abs(p.x)*4.5)*.9; v *= (1.-smoothstep(.5,1.,max(abs(p.x),abs(p.y)))); gl_FragColor = vec4(mix(vec3(1.,.80,.50), vec3(.62,.80,1.), smoothstep(.05,.6,abs(p.x)))*v*power*fade, 1.); }`), ORDER + 3, engine);
  flare.position.set(0, 1.13, 1.4);
  const spark = add(new THREE.PlaneGeometry(2, 2), glowMaterial({ aspect: shared.aspect }, { size: { value: new THREE.Vector2(0.4, 0.4) }, power: { value: 0 }, tint: shared.tint }, `varying vec2 p; uniform float power; uniform vec3 tint; ${SQ}
    void main(){ float r = length(p), ring = exp(-sq((r-(1.-power)*.85)*16.))*.6; vec2 q = abs(p); float star = exp(-q.y*60.)*exp(-q.x*5.)+exp(-q.x*60.)*exp(-q.y*5.); gl_FragColor = vec4(mix(tint, vec3(.75,.95,1.), .55)*(exp(-r*r*120.)*5.+star*1.5+ring)*power*(1.-smoothstep(.6,1.,r)), 1.); }`), ORDER + 3);

  const P = [0, 1, 2, 3].map(() => new THREE.Vector3()), eye = new THREE.Vector3(), out = new THREE.Vector3(), dir = new THREE.Vector3(), M = 160, us = new Float32Array(M + 1), run = new Float32Array(M + 1);
  const bez = (u, o) => { const a = 1 - u, A = a * a * a, B = 3 * a * a * u, C = 3 * a * u * u, D = u * u * u; return o.set(A * P[0].x + B * P[1].x + C * P[2].x + D * P[3].x, A * P[0].y + B * P[1].y + C * P[2].y + D * P[3].y, A * P[0].z + B * P[1].z + C * P[2].z + D * P[3].z); };
  const slope = (u, o) => { const a = 1 - u, A = 3 * a * a, B = 6 * a * u, C = 3 * u * u; return o.set(A * (P[1].x - P[0].x) + B * (P[2].x - P[1].x) + C * (P[3].x - P[2].x), A * (P[1].y - P[0].y) + B * (P[2].y - P[1].y) + C * (P[3].y - P[2].y), A * (P[1].z - P[0].z) + B * (P[2].z - P[1].z) + C * (P[3].z - P[2].z)).normalize(); };
  function measure(end) { let far = 0; bez(0, eye); us[0] = run[0] = 0; for (let i = 1; i <= M; i++) { const u = (i / M) * end; bez(u, out); far += out.distanceTo(eye); eye.copy(out); us[i] = u; run[i] = far; } return far; }
  function along(s, o, d) {
    if (s <= 0) { slope(0, d); bez(0, o).addScaledVector(d, s); return; }
    if (s >= run[M]) { slope(us[M], d); bez(us[M], o).addScaledVector(d, s - run[M]); return; }
    let a = 0, b = M; while (b - a > 1) { const m = (a + b) >> 1; if (run[m] <= s) a = m; else b = m; }
    const u = us[a] + (us[b] - us[a]) * ((s - run[a]) / Math.max(1e-6, run[b] - run[a])); bez(u, o); slope(u, d);
  }

  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), basis = new THREE.Matrix4(), ahead = new THREE.Vector3(), behind = new THREE.Vector3();
  let t = 2, side = 1, rate = 1, burst = 0;
  function set(head, bank, place = along) {
    for (const [i, m] of units.entries()) {
      place(head - gaps[i] + 1.2, out, ahead); place(head - gaps[i] - 1.2, out, behind); place(head - gaps[i], out, Z);
      Z.copy(ahead).add(behind).normalize();
      Y.set(0, 1, 0).addScaledVector(X.copy(ahead).sub(behind), bank).normalize();
      X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
      m.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z)); m.position.copy(out);
    }
    for (let i = 0; i < N; i++) place(head + AHEAD - (i / (N - 1)) * (AHEAD + TRAIL), shared.path.value[i], dir);
  }


  return {
    group,
    ride({ head, place, time, px, aspect, fade }) { shared.time.value = time; shared.px.value = px; shared.aspect.value = aspect; shared.fade.value = fade; shared.aimAt.value.set(0.2, 0.5, -0.8).normalize(); set(head, 0.5, place); spark.visible = false; flare.material.uniforms.power.value = 0.9; },
    get flying() { return t < 1; }, get close() { return t < 1 ? smooth(0.1, 0.26, t) : 0; },
    launch(x, pace = 1) { side = x < 0 ? -1 : 1; t = 0; rate = pace; burst = 0; },
    hurry() { if (t < 1) rate = Math.max(rate, 2.6); },
    stop() { t = 2; group.visible = false; },
    update({ dt, time, target, tint, ring = false, tall, aspect, px, quiet }) {
      if (t >= 1 && burst <= 0) { group.visible = false; return; }
      group.visible = group.matrixWorldNeedsUpdate = true; shared.time.value = time; shared.px.value = px; shared.aspect.value = aspect;
      if (t < 1) { t = Math.min(1, t + (dt * rate) / TIME); if (t === 1) burst = quiet ? 0 : 1; } else burst = Math.max(0, burst - dt / 0.7);
      shared.ring.value = ring ? 1 : 0; shared.tint.value.set(...tint); shared.aimAt.value.copy(target).normalize();
      if (ring) {
        // 從側面繞進去，車頭先低於環心，最後才向光源收束。
        P[0].set(-side * (tall ? 7 : 16), tall ? 2.4 : 4.4, tall ? -29 : -19);
        P[1].set(side * (tall ? 0.8 : 8.1), -3.4, tall ? 3.7 : 4.7);
        P[2].set(side * (tall ? 6.8 : 9.4), tall ? -9.5 : -6.8, -20);
      } else if (tall) { P[0].set(-side * 10.2, -0.2, -36.2); P[1].set(side * 1.4, -2.5, 8.1); P[2].set(side * 10.8, -11.2, -17.9); } else { P[0].set(-side * 14.2, 4.1, -14.5); P[1].set(side * 10.3, -5.2, 7.6); P[2].set(side * 7.4, -5.5, -15.7); }
      P[3].copy(target).normalize().multiplyScalar(FAR); 
      set(measure(0.02 + 0.98 * (0.86 * t + 0.14 * t * t)), tall ? 0.3 : 0.55);
      shared.fade.value = t < 1 ? smooth(0, 0.05, t) * (1 - smooth(0.93, 1, t)) : 0;
      Z.set(0, 0, 1).applyQuaternion(engine.quaternion); flare.material.uniforms.power.value = 0.25 + 1.5 * smooth(-0.1, 0.9, Z.dot(X.copy(engine.position).negate().normalize()));
      for (const m of units) m.visible = t < 1;
      spark.position.copy(target); spark.material.uniforms.power.value = burst; spark.visible = burst > 0;
    },
  };
}
