import * as THREE from '../../vendor/three/three.min.js';
import { NOISE, smooth } from './glsl.js';

export function createDoom() {
  const u = { map: { value: null }, has: { value: 0 }, face: { value: 0 }, eyes: { value: 0 }, time: { value: 0 }, box: { value: new THREE.Vector4(0, 0, 1, 1) }, res: { value: new THREE.Vector2(1, 1) }, key: { value: new THREE.Vector2() } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(p, 0., 1.); }',
    fragmentShader: `varying vec2 p; uniform sampler2D map; uniform float has, face, eyes, time; uniform vec4 box; uniform vec2 res, key; ${NOISE}
      float tile(vec2 uv, vec2 at){ return texture2D(map, (clamp(uv, .002, .998)+at)/vec2(3.,2.)).r; }
      float soft(vec2 r, vec2 c, vec2 s, float e){ vec2 d = abs(r-c)-s; return smoothstep(e, -e, max(d.x,d.y)); }
      void main(){
        vec2 q = (p-box.xy)/box.zw, uv = vec2(q.x, -q.y)*.5+.5; vec3 c = vec3(0.);
        vec2 e = vec2(abs(q.x)-.194, (q.y-.143)*1.25); float far = length(e*vec2(1.,1.5)), slit = smoothstep(.012, -.012, max(abs(e.x*.98-e.y*.17)-.088, abs(e.y*.98+e.x*.17)-.024));
        if (has > .5 && abs(q.x) < 1. && abs(q.y) < 1.) {
          float ao = tile(uv, vec2(2.,0.));
          if (ao > .004) {
            vec2 n = vec2(tile(uv, vec2(0.)), tile(uv, vec2(1.,0.)))*2.-1.; float umb = tile(uv, vec2(0.,1.)), tone = tile(uv, vec2(1.,1.)), kind = tile(uv, vec2(2.,1.));
            vec3 N = vec3(n, sqrt(max(1.-dot(n,n), .003))); vec2 r = 2.*N.z*N.xy; float rim = pow(max(1.-N.z,0.), 4.);
            float cloth = smoothstep(.12,.24,kind)*smoothstep(.56,.44,kind), gold = smoothstep(.78,.9,kind), metal = 1.-cloth-gold, on = smoothstep(.3,1.,face), edge = smoothstep(0.,.55,face);
            vec3 key3 = normalize(vec3(-.50+key.x*.55, .62+key.y*.35, .62)), warm = vec3(1.,.95,.87), jade = vec3(.13,1.,.42), cold = vec3(.25,.45,.9);
            vec3 env = warm*(.12+.88*umb)*(soft(r, vec2(-.50+key.x*.42,.62+key.y*.3), vec2(.22,.20), .14)*2.4 + smoothstep(.1,1.,r.y)*.1)*on
              + jade*(soft(r, vec2(.86,.05-key.y*.2), vec2(.10,.60), .16)*2.6 + smoothstep(.3,1.,r.x)*.12 + smoothstep(-.2,-1.,r.y)*.12)*edge + cold*soft(r, vec2(-.93,-.2), vec2(.07,.5), .14)*.8*edge;
            c = env*(metal*(.16+.62*tone+rim*.5)*vec3(.80,.85,.88) + gold*vec3(.36,.22,.08));
            for (int i = 0; i < 3; i++) {
              vec3 l = i == 0 ? key3 : i == 1 ? vec3(.994,.101,-.05) : vec3(-.97,-.243,-.02), k = i == 0 ? warm*1.25*umb*on : i == 1 ? jade*1.4*edge : cold*.4*edge;
              float d = max(dot(N,l),0.), s = max(dot(N,normalize(l+vec3(0.,0.,1.))),0.);
              c += k*d*(metal*(.16*(.3+tone)+.9*(.2+tone)*pow(s,22.)) + gold*(vec3(.55,.34,.11)*(.3+.6*tone)+vec3(.8,.54,.24)*pow(s,24.)) + cloth*(vec3(.010,.034,.017)*(.3+1.5*tone)+vec3(.015,.035,.02)*pow(s,7.)));
            }
            // 用原圖的法線和材質分開處理斗篷的絨面、面甲反光和金扣。
            float grazing = sq(1.-N.z), grain = noise(q*170.);
            vec3 bounce = mix(cold,jade,smoothstep(-.38,.32,q.x));
            c += bounce * edge * cloth * (.035+.09*tone+.5*grazing) * (.72+.55*grain);
            c += edge * metal * (bounce*(.014+.17*grazing) + cold*.055*tone*umb);
            c += on * gold * vec3(.46,.24,.06) * (.21+grazing);
            c *= pow(ao,1.7)*smoothstep(-1., -.3, q.y)*smoothstep(1., .62, abs(q.x))*.64; c = c*mix(vec3(1.), c/(c+.35)*1.7, .5);
          }
          slit = mix(slit, tile(uv, vec2(0.,1.))*1.6, step(ao, .06)*step(far, .2)); if (ao > .06) slit = 0.;
        }
        c += vec3(.06,1.,.36)*eyes*(slit*3.6 + exp(-far*far*420.)*.10 + exp(-far*11.)*.045);
        if (face > 0.) {
          vec2 a = p*vec2(res.x/res.y,1.);
          float m = fbm(vec3(a*1.3+vec2(0.,-time*.03), time*.05));
          c += vec3(.012,.075,.036)*face*m*m*exp(-dot(a,a)*.9)*(1.-smoothstep(-.6,1.2,p.y));
          float fog = exp(-sq((length(q*vec2(1.,.72))-.78)*3.5));
          float wisp = noise(vec2(a.x*13.+m*5.,a.y*2.8-time*.13));
          c += mix(vec3(.01,.031,.07),vec3(.007,.11,.048),smoothstep(-.4,.38,q.x))
            * face * fog * (.17+1.2*m*wisp) * (.35+.65*smoothstep(-.7,.42,q.y));
        }
        gl_FragColor = vec4(c, 1.); }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 91; mesh.visible = false;
  let ready = false, tex = null;
  return {
    mesh, get ready() { return ready; },
    load(renderer, load) {
      const done = () => { ready = true; };
      setTimeout(done, 5000);
      load('images/unknown/doom.webp').then((t) => { tex = Object.assign(t, { format: THREE.RedFormat, flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true }); renderer.initTexture(tex); if (!ready) { u.map.value = tex; u.has.value = 1; } }).catch(() => {}).then(done);
    },
    update({ dark, out, time, w, h, look }) {
      const eyes = smooth(1, 1.5, dark) * (1 - 0.75 * Math.exp(-(((dark - 1.42) * 14) ** 2))), face = smooth(1.7, 3.6, dark) * (1 - smooth(0, 0.6, out));
      mesh.visible = dark > 1 && out < 1; if (!mesh.visible) return;
      const flat = w > h && h < 460, high = (flat ? h * 1.04 : Math.min(h * 0.94, w * 1.3)) * (1 + 0.006 * Math.sin(time * 0.9)), x = flat ? 0.27 : 0.5, y = (flat ? 0 : h * (w < h ? 0.05 : 0.01)) + high / 2;
      u.box.value.set(x * 2 - 1, 1 - (2 * y) / h, (high * 0.8) / w, high / h); u.res.value.set(w, h); u.time.value = time; u.face.value = face; u.eyes.value = eyes * (1 - smooth(0.35, 1, out)) * (0.94 + 0.06 * Math.sin(time * 2.3));
      u.key.value.set(look.x * 0.9 + 0.22 * Math.sin(time * 0.35), -look.y * 0.7 + 0.12 * Math.sin(time * 0.27 + 1));
    },
    dispose() { tex?.dispose(); },
  };
}
