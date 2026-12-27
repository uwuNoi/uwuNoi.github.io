import * as THREE from '../../../vendor/three/three.min.js';
import { AIR } from '../tour/sky.js';
import { createFlesh, RIG } from './flesh.js';

const FACE = `uniform float shutEye; float soft(float d){ float w = fwidth(d)*.75; return smoothstep(w,-w,d); } float egg(vec2 p, vec2 r){ float k = length(p/r); return (k-1.)*min(r.x,r.y); }
  vec3 drawn(vec3 c){ vec3 q = vec3(abs(vO.x), vO.yz);
    vec3 F = vec3(.125,.29,.14), Fd = normalize(vec3(.013,-.105,.11)), B = vec3(.112,.17,.05), Bd = normalize(vec3(.01,-.105,.035)), f = q-F, b = q-B; float ft = dot(f,Fd), bt = dot(b,Bd), fr = length(f-Fd*ft), br = length(b-Bd*bt), fa = atan(f.x-Fd.x*ft, f.z+f.y), ba = atan(b.x, b.z);
    float onF = step(fr,.1)*step(.0,ft), onB = step(br,.105)*step(.0,bt)*(1.-onF); vec3 pink = vec3(1.,.78,.78), hoof = vec3(.4,.74,.79), sole = vec3(.55,.85,.88);
    c = mix(c, pink, .85*max(onF*smoothstep(.02,.115,ft), onB*smoothstep(.0,.075,bt))); float hf = ft-.133-.006*sin(fa*3.+1.), hb = bt-.088-.006*sin(ba*3.);
    c = mix(c, mix(hoof, sole, soft(-(hf-.026-.012*sin(fa*2.)))), onF*soft(-hf)); c = mix(c, mix(hoof, sole, soft(-(hb-.024-.01*sin(ba*2.)))), onB*soft(-hb));
    if (vO.z > .02 && vO.y > .52) { float mz = length((vO.xy-vec2(0.,.598))/vec2(.1,.058)); c = mix(c, vec3(1.,.79,.78), .95*smoothstep(1.2,.35,mz)); c = mix(c, vec3(1.,.705,.675), .95*soft(egg(q.xy-vec2(.112,.648), vec2(.0215,.0195))-.001));
      vec2 e = q.xy-vec2(.075,.703), g = vec2(e.x*sign(vO.x), e.y); vec3 jet = vec3(.24,.075,.1); 
      if (shutEye > .5) c = mix(c, jet, soft(max(abs(e.y+.006-e.x*e.x*14.)-.0036, abs(e.x)-.02)));
      else { c = mix(c, jet, soft(egg(e, vec2(.0232,.0302)))); c = mix(c, vec3(1.,.95,.94), soft(egg(e+vec2(0.,.0152), vec2(.0128,.0092)))); c = mix(c, jet, soft(egg(e+vec2(0.,.0062), vec2(.0146,.0108)))); c = mix(c, vec3(1.), soft(egg(g-vec2(-.001,.0118), vec2(.0106,.0124)))); } }
    if (vO.z < -.1) { vec2 x = abs(vO.xy-vec2(0.,.25)); c = mix(c, vec3(.55,.36,.42), soft(max(abs(x.x-x.y)-.0022, max(x.x,x.y)-.016))); }
    return c; }`;
const SKIN = `varying vec3 vN, vW, vO; varying vec4 vC; varying vec3 vM; varying float vD; ${AIR} uniform vec3 dusk, glimC, rimC; uniform vec4 glim; ${FACE}
  float spark(vec2 p){ vec2 i = floor(p), f = fract(p)-.5; float h = hash3(vec3(i,3.)); return step(.78,h)*smoothstep(.13,.05,length(f-(vec2(fract(h*37.),fract(h*91.))-.5)*.6)); }
  void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition-vW), a = vC.rgb; if (dot(N,V) < 0.) N = -N; float gold = 0.;
    if (vM.z < .5) a = drawn(a);
    else if (vM.z > 1.5 && vM.z < 2.5) { float r = length(vM.xy), t = atan(vM.y,vM.x)/6.2832, k = fract(r*1.9-t+.1), w = fwidth(r)*1.9; a = mix(a, vec3(.24,.62,.7), smoothstep(.075+w,.03,min(k,1.-k))*smoothstep(.98,.86,r)*smoothstep(.06,.16,r)); a = mix(a, vec3(.62,.91,.92), .55*smoothstep(.1,.55,k)*smoothstep(.95,.6,k)); a += spark(vM.xy*4.5+2.)*.4; }
    else if (vM.z > 3.5 && vM.z < 4.5) { gold = 1.; if (vM.x < 1.02) { float d = (1.-vM.x)*(.35+vM.y); a = mix(a, vec3(.52,.31,.1), smoothstep(.05,.02,abs(d-.17))*.75); a = mix(a, vec3(.98,.82,.5), smoothstep(.16,.0,d)*.5); } }
    else if (vM.z > 4.5) { float y = (vM.y-.16)/.76, low = vM.x, half1 = .47*(1.-pow(clamp(y,0.,1.),1.6)), d = max(abs(low-.33)-half1, -y*.6); a = mix(a, mix(vec3(1.,.8,.8), vec3(.99,.68,.7), smoothstep(.1,.7,y)), soft(d*.06)*step(low,1.5)); }
    float nl = dot(N,sun)*.8+N.y*.2, l = smoothstep(-.12,.2,nl), lum = dot(a,vec3(.3,.59,.11)), nv = max(dot(N,V),0.); vec3 c = mix(a*mix(vec3(.72,.62,.82), vec3(.87,.76,.84), lum), a, l); c += (1.-l)*l*vec3(.07,-.01,0.);
    vec3 H = normalize(sun+V); c += smoothstep(.55,.62,pow(max(dot(N,H),0.),mix(60.,16.,gold)))*mix(.0,.4,gold)*vec3(1.,.93,.75); if (gold > .5) c *= .82+.3*smoothstep(-.1,.5,reflect(-V,N).y);
    c += pow(1.-nv,3.)*smoothstep(-.4,.5,dot(N,normalize(vec3(-sun.x,.6,-.3))))*.3*rimC; c *= dusk; vec3 q = glim.xyz-vW; float g = length(q)/glim.w; c += (a*.42+.05)*glimC*smoothstep(-.25,.35,dot(N,normalize(q)))/(1.+g*g*6.); gl_FragColor = vec4(paint(min(haze(c, vW, cameraPosition), vec3(.985))),1.); }`;

export function createPlush(geometry, bones, air, look, { floor, line = 0.0042, rim = [0.9, 0.85, 1] } = {}) {
  const flesh = createFlesh(geometry, bones, 1, air, look, { floor, line: 0, more: { shutEye: { value: 0 }, line: { value: line }, rimC: { value: new THREE.Vector3(...rim) } } }), { uniforms } = flesh; flesh.body.material.dispose();
  flesh.body.material = new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, vertexShader: `${RIG} void main(){ vW = moved(); gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`, fragmentShader: SKIN });
  const ink = new THREE.Mesh(flesh.geometry, new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, vertexShader: `${RIG} uniform float line; void main(){ vec3 p = moved(); float s = length(vN), d = distance(p, cameraPosition); p += normalize(vN)*tint.a*min(line*s*1.6, line*s*.62+d*.0009); vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `varying vec4 vC; varying vec3 vW; ${AIR} uniform vec3 dusk; void main(){ if (vC.a < .5) discard; gl_FragColor = vec4(paint(haze(mix(vec3(.25,.1,.15), vC.rgb*vec3(.34,.24,.32), .5)*dusk, vW, cameraPosition)),1.); }` })); ink.frustumCulled = false; ink.renderOrder = 1; flesh.body.add(ink);
  return flesh;
}
