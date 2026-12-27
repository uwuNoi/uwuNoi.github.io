import * as THREE from '../../vendor/three/three.min.js';
import { SQ, drawFull, fullscreen, target } from './glsl.js';

const LEVELS = 6;
const SOUND = 'float sound(vec3 c){ return any(equal(floatBitsToUint(c) & uvec3(0x7f800000u), uvec3(0x7f800000u))) ? 0. : 1.; }';

export function createPost(renderer, { samples }) {
  const main = target(4, 4, { depthBuffer: true, samples });
  const lens = target(4, 4, { depthBuffer: true });
  const down = Array.from({ length: LEVELS }, () => target(4, 4));
  const up = Array.from({ length: LEVELS - 1 }, () => target(4, 4));

  const downMat = fullscreen(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float first; ${SOUND}
    vec3 s(vec2 o){ vec3 c = texture2D(tex, vUv+o*px).rgb; return sound(c) > .5 ? min(c, vec3(24.)) : vec3(0.); }
    float w(vec3 c){ return mix(1., 1./(1.+max(c.r,max(c.g,c.b))), first); }
    void main(){ vec3 a=s(vec2(0)), b=s(vec2(-1,-1)), c=s(vec2(1,-1)), d=s(vec2(-1,1)), e=s(vec2(1,1));
      float wa=4.*w(a), wb=w(b), wc=w(c), wd=w(d), we=w(e);
      gl_FragColor = vec4((a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we), 1.); }`, { tex: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const upMat = fullscreen(`varying vec2 vUv; uniform sampler2D tex, base; uniform vec2 px; uniform float spread;
    vec3 s(float x, float y){ return texture2D(tex, vUv+vec2(x,y)*px).rgb; }
    void main(){ vec3 c = s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.) + 2.*(s(-1.,1.)+s(1.,1.)+s(-1.,-1.)+s(1.,-1.));
      gl_FragColor = vec4(texture2D(base, vUv).rgb + c/12.*spread, 1.); }`, { tex: { value: null }, base: { value: null }, px: { value: new THREE.Vector2() }, spread: { value: 0.9 } });
  const final = fullscreen(`varying vec2 vUv;
    uniform sampler2D tex, bloom, wide; uniform vec2 center, res; uniform float warp, time, glow, veil, aspect, iris, flash, mono, bars, film; uniform vec3 rim; uniform vec2 shock; ${SQ} ${SOUND}
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 aces(vec3 x){ x *= .66; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
    void main(){
      vec2 d = vUv - center; float r = length(d*vec2(aspect,1.)); vec3 c = vec3(0.);
      float edge = iris - r; if (edge > 0.) d *= 1. - .75*exp(-edge*11.);
      float ring = shock.y > 0. ? exp(-sq((r-shock.x)*13.))*shock.y : 0.; d *= 1. - ring*.16;
      vec2 at = center + d;
      float n = h(gl_FragCoord.xy + fract(time)*61.);
      if (warp > .004) { float kept = 0.;
        for (int i=0;i<12;i++){ float s = 1. - warp*(float(i)+n)/12.; vec2 a = center + d*s;
          vec3 one = vec3(texture2D(tex, center+d*s*(1.+warp*.018)).r, texture2D(tex, a).g, texture2D(tex, center+d*s*(1.-warp*.018)).b); if (sound(one) > .5) { c += one; kept += 1.; } }
        c /= max(kept, 1.);
      } else { float k = r*r*.0011; c = vec3(texture2D(tex, at+d*k).r, texture2D(tex, at).g, texture2D(tex, at-d*k).b); if (sound(c) < .5) c = vec3(0.); }
      vec3 b = texture2D(bloom, at).rgb;
      vec3 st = vec3(0.); for (int i=-4;i<=4;i++) st += texture2D(wide, vUv+vec2(float(i)*.035,0.)).rgb*(1.-abs(float(i))*.18);
      c = c + b*glow + st*vec3(.35,.55,1.)*glow*.045;
      c = c*(1.+ring*.5) + vec3(1.,.62,.34)*ring*.1 + vec3(1.,.88,.78)*flash*flash*3.4*mix(exp(-r*r*7.), 1., clamp(flash*1.1-.5,0.,1.));
      c *= 1. - smoothstep(.35, 1.25, r)*.42;
      if (iris < 4.) c = c*smoothstep(0., .006, edge) + rim*(exp(-edge*edge*90000.)*7. + exp(-abs(edge)*(edge > 0. ? 46. : mix(44., 17., smoothstep(.02, .3, iris))))*.8)*smoothstep(1.5, .7, iris);
      if (film > 0.) { c += b*vec3(.03,.012,.006)*film; c *= (1.-smoothstep(.4,1.1,r)*.38)*mix(1., .74, film); }
      c = pow(aces(c * (1.-veil)), vec3(1./2.2)); if (film > 0.) { float y = dot(c, vec3(.3,.59,.11)); float hi = max(c.r,max(c.g,c.b)), sat = (hi-min(c.r,min(c.g,c.b)))/max(hi,.001); vec3 g = mix(vec3(y), c, .98-.34*sat*sat); g = max(vec3(0.), g-.018)*1.018; g = mix(g, g*g*(3.-2.*g), .55); g += (vec3(-.012,.004,.02)*(1.-smoothstep(0.,.5,y))+vec3(.022,.008,-.02)*smoothstep(.45,1.,y)); g += (n-.5)*.012*(1.-.6*y); c = mix(c, g, film); }
      if (mono != 0.) { float l = smoothstep(.3,.42,dot(c,vec3(.35,.5,.15))); c = mix(c, vec3(mono > 0. ? l : 1.-l), abs(mono)); }
      c += (n-.5)*(.018*(1.-dot(c,vec3(.33))) + 1./255.);
      gl_FragColor = vec4(c*step(bars, min(vUv.y, 1.-vUv.y)), 1.);
    }`, { tex: { value: null }, bloom: { value: null }, wide: { value: null }, center: { value: new THREE.Vector2(0.5, 0.5) }, res: { value: new THREE.Vector2() }, warp: { value: 0 }, time: { value: 0 }, glow: { value: 0.2 }, veil: { value: 0 }, aspect: { value: 1 }, iris: { value: 9 }, rim: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, mono: { value: 0 }, bars: { value: 0 }, film: { value: 0 }, shock: { value: new THREE.Vector2() } });

  return {
    main, lens, uniforms: final.uniforms, materials: [downMat, upMat, final],
    resize(w, h) {
      main.setSize(w, h); lens.setSize(w, h);
      final.uniforms.aspect.value = w / h;
      down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      up.forEach((t, i) => t.setSize(down[i].width, down[i].height));
    },
    render(source, output = null) {
      let src = source;
      down.forEach((t, i) => {
        downMat.uniforms.tex.value = src.texture;
        downMat.uniforms.px.value.set(0.75 / src.width, 0.75 / src.height).multiplyScalar(i ? 1.3 : 1);
        downMat.uniforms.first.value = i ? 0 : 1;
        drawFull(renderer, downMat, t);
        src = t;
      });
      for (let i = LEVELS - 2; i >= 0; i--) {
        const from = i === LEVELS - 2 ? down[LEVELS - 1] : up[i + 1];
        upMat.uniforms.tex.value = from.texture;
        upMat.uniforms.base.value = down[i].texture;
        upMat.uniforms.px.value.set(0.5 / from.width, 0.5 / from.height);
        drawFull(renderer, upMat, up[i]);
      }
      final.uniforms.tex.value = source.texture;
      final.uniforms.bloom.value = up[0].texture;
      final.uniforms.wide.value = up[3].texture;
      drawFull(renderer, final, output);
    },
  };
}
