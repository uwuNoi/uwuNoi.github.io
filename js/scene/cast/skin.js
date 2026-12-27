import * as THREE from '../../../vendor/three/three.min.js';
import { PAINT } from '../glsl.js';
import { WEAR } from '../film/forge.js';

const MOVE = `attribute vec3 hull, tint; attribute vec4 kind; uniform float time, wind; uniform vec4 neck; uniform vec2 turn; uniform vec3 drag; varying vec2 vUv; varying vec3 vN, vT, vP, vW; varying vec4 vK;
  vec3 drift(vec3 p){ float s = kind.z, k = kind.w*6.283; float a = time*1.25 + p.y*5. + k*.35, b = time*.83 + p.y*3.1 + k*.5; return p + drag*s*(.6+.4*sin(time*9.+p.y*7.+k)) + s*wind*vec3(sin(a)*.6+sin(b)*.5, sin(a*1.3)*.12, cos(a*.9+.6)*.7); }
  float held(vec3 p){ vec3 q = (p-neck.xyz)/neck.w; return smoothstep(-.15,.3,q.y)*(1.-smoothstep(1.5,2.4,length(q.xz))); }
  vec3 spun(vec3 q, float w){ float a = turn.x*w, b = turn.y*w, c = cos(b), s = sin(b); q.yz = vec2(q.y*c-q.z*s, q.y*s+q.z*c); c = cos(a); s = sin(a); q.xz = vec2(q.x*c+q.z*s, q.z*c-q.x*s); return q; }
  #ifdef RIG
  attribute vec4 bone, weight; uniform vec4 rig[RIG*3]; uniform vec4 burst;
  vec3 boned(vec4 p){ vec3 r = vec3(0.); for (int i=0;i<4;i++) { int b = int(bone[i]+.5)*3; r += weight[i]*vec3(dot(rig[b],p), dot(rig[b+1],p), dot(rig[b+2],p)); } return r; }
  vec3 thrown(vec3 p){ if (burst.w <= 0.) return p; float a = kind.w*40., b = kind.w*91.; vec3 o = p-burst.xyz, d = normalize(normalize(o+1e-4)+vec3(sin(a),abs(cos(b)),cos(a))*.8); return p+d*burst.w*(1.+fract(kind.w*17.)*2.)-vec3(0.,1.,0.)*burst.w*burst.w*.22; }
  #else
  vec3 boned(vec4 p){ return p.xyz; } vec3 thrown(vec3 p){ return p; }
  #endif
  vec3 posed(vec3 p, float w){ p = drift(p); p.y += .0032*sin(time*1.6)*smoothstep(.62,.95,p.y/neck.y); return thrown(boned(vec4(neck.xyz+spun(p-neck.xyz, w),1.))); } vec3 facing(vec3 n, float w){ return boned(vec4(spun(n, w),0.)); }`;
const MELT = `
  #ifdef RIG
  uniform vec4 burst; void melt(vec2 u){ if (burst.w < 0. && fract(sin(dot(floor(u*150.), vec2(12.9898,78.233)))*43758.5453) < -burst.w) discard; }
  #else
  void melt(vec2 u){}
  #endif
  `;
export function skinOf(map, { blink, over, overAt, bones = 0 } = {}) {
  const uniforms = { map: { value: map }, time: { value: 0 }, wind: { value: 0.012 }, blink: { value: 0 }, sun: { value: new THREE.Vector3(0.45, 0.7, 0.75).normalize() }, sky: { value: new THREE.Vector3(0.8, 0.78, 1) }, dusk: { value: new THREE.Vector3(1, 1, 1) }, lids: { value: new THREE.Vector4(...(blink ?? [0, 0, 0, 0])) }, center: { value: new THREE.Vector3(0, 1.47, 0) }, band: { value: new THREE.Vector4(...(over ?? [0, 0, 1, 1])) }, line: { value: 0.0016 }, neck: { value: new THREE.Vector4(0, 1.36, 0, 0.226) }, turn: { value: new THREE.Vector2() }, far: { value: new THREE.Vector4(0, 0, 0, 0) }, drag: { value: new THREE.Vector3() }, eye: { value: new THREE.Vector3(0, 1.5, 4) }, glim: { value: new THREE.Vector4(0, -99, 0, 1) }, glimC: { value: new THREE.Vector3() }, heat: { value: new THREE.Vector4(0, 0, 0, 0) } }, defines = bones ? { RIG: bones } : {}; if (bones) Object.assign(uniforms, { rig: { value: Array.from({ length: bones * 3 }, (_, i) => new THREE.Vector4(...[0, 1, 2, 3].map((k) => (k === i % 3 ? 1 : 0)))) }, burst: { value: new THREE.Vector4(0, 0, 0, 0) }, blaze: { value: 0 } });
  const body = new THREE.ShaderMaterial({ defines, uniforms, vertexShader: `${MOVE} varying float vH; void main(){ vH = 0.;
      #ifdef RIG
      vH = step(19.5, bone.x)*step(bone.x, 20.5);
      #endif
      float w0 = held(position); vec3 p = posed(position, w0); vUv = uv; vT = tint; vK = kind; vN = normalize(mat3(modelMatrix)*facing(normal, w0)); vec4 w = modelMatrix*vec4(p,1.); vW = w.xyz; vP = position; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; varying vec2 vUv; varying vec3 vN, vT, vP, vW; varying vec4 vK; uniform sampler2D map; uniform vec3 sun, sky, dusk, center, eye, glimC; uniform vec4 far, glim, heat; varying float vH;
    #ifdef RIG
    uniform float blaze;
    #endif
    ${PAINT} uniform float blink; uniform vec4 lids;
    ${WEAR} float h1(float x){ return fract(sin(x*127.1)*43758.5); } float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(h1(i), h1(i+1.), f); }
    ${MELT} void main(){ melt(vUv); if (vK.x > 5.5) discard; vec4 t = texture2D(map, vUv); if (vK.x > 4.5 && blink > .5) t = texture2D(map, vUv + lids.xy); if (t.a < .5) discard; vec3 alb = t.rgb*vT; float lure = 0.;
    #ifdef RIG
    if (vK.x > 4.5 && blaze < 0.) { lure = smoothstep(.03,.17,alb.b-alb.r)*min(1.,-blaze); float hi = smoothstep(.32,.92,max(alb.g,alb.b)); vec3 au = mix(vec3(.5,.22,.02), vec3(1.,.84,.34), hi), dim3 = mix(vec3(.3,.24,.26), vec3(.86,.78,.74), hi); alb = lure < .5 ? mix(alb, dim3, lure*2.) : mix(dim3, au, lure*2.-1.); }
    #endif
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW), H = normalize(sun+V); if (!gl_FrontFacing) N = -N; float hid = vK.x > 3.5 ? 0. : clamp((vK.x-floor(vK.x+.5))*2.5,0.,1.);
      float raw = dot(N, sun), nl = raw-1.5*smoothstep(.3,.95,hid), nv = max(dot(N, V), 0.), rim = pow(1.-nv, 3.5)*smoothstep(-.35,.5, dot(N, normalize(vec3(-sun.x, .5, -.2)))); vec3 c;
      float lum = dot(alb, vec3(.3,.59,.11)); vec3 cool = alb*mix(vec3(.62,.57,.74), vec3(.78,.755,.875), smoothstep(.1,.85,lum))*mix(vec3(1.), alb/max(max(alb.r,max(alb.g,alb.b)),.05), .3);
      if (vK.x > 4.5) { float s = smoothstep(-.75,-.5, nl); c = mix(alb*vec3(.93,.8,.82), alb, s); }
      else if (vK.x > 3.5) { float f = pow(1.-nv, 1.5); c = alb*(1.05+.35*pow(max(dot(N,H),0.),12.)) + f*vec3(.25,.12,.3) + step(.93, dot(N,H))*.4*vK.y; }
      else if (vK.x > 2.5) { vec3 M = rough3(N, vP, 7.); float old = grime(vP, 7.); vec3 R = reflect(-V, M); float e = R.y*.5+.5+R.x*.12+(wn(vP*vec3(17.,6.,17.))-.5)*.34-hid*.2; float b = smoothstep(.26,.4,e)*.5 + smoothstep(.5,.57,e)*.5 - smoothstep(.62,.7,e)*.22; c = mix(alb*vec3(.5,.39,.39), alb*1.04, b); c = mix(c, alb*.45+vec3(.55,.52,.46), smoothstep(.72,.79,e)*.78*(.5+.5*old)); c *= 1.-.3*smoothstep(.3,.9,hid); c *= .8+.22*old; c += pow(max(dot(M,H),0.), mix(18.,46.,old))*vec3(1.,.95,.85)*mix(.12,.38,old); }
      else if (vK.x > 1.5) { float s = smoothstep(-.12,.16, nl); c = mix(mix(cool, alb, .62), alb, s)*(1.-.16*smoothstep(.35,.9,hid)); vec3 q = normalize(vP-center), e = normalize(eye-center); float side = atan(q.x, q.z), jag = n1(side*26.)*.55 + n1(side*61.+3.)*.45, face = dot(normalize(q.xz), normalize(e.xz)), up = q.y - e.y*.35 - .1*(1.-face);
        float ring = smoothstep(.168,.182, up + jag*.13)*(1.-smoothstep(.212,.226, up - jag*.035))*smoothstep(.25,.75,face); c = mix(c, c+(1.-c)*mix(vec3(.16,.14,.14), vec3(.62), smoothstep(.12,.7,lum)), ring*vK.y*(.4+.6*s)*(.2+.8*smoothstep(.12,.34,n1(side*9.+1.7)))); }
      else if (vK.x > .5) { float s = smoothstep(-.1,.1, nl), g = smoothstep(-.35,-.08, nl); vec3 sh = alb*vec3(.93,.81,.82); c = mix(mix(sh*vec3(.93,.88,.95), sh, g), alb, s); c += (1.-s)*s*4.*vec3(.03,-.008,-.012); }
      else { float o = wn(vP*vec3(6.,8.,6.)); vec3 q = vP*vec3(15.,3.4,15.); q.xz += (o-.5)*2.6; float w = wn(q), crease = smoothstep(mix(1.02,.84,smoothstep(.35,.8,o)), 1.03, 1.-abs(w*2.-1.)*.9+.03)*(1.-.75*min(1.,vK.y)), s = smoothstep(-.03,.05, nl-crease*.34), g = smoothstep(-.5,-.1, nl), ink = 1.-smoothstep(.06,.3,lum); c = mix(mix(cool*.84, cool, g), alb, s); c = mix(c, c*vec3(.86,.83,.88), ink); c += s*ink*vec3(.085,.078,.1)*smoothstep(.45,.98,dot(N,H)+(w-.5)*.35); float sp = pow(max(dot(N,H),0.), 48.); c += smoothstep(.35,.6,sp)*vK.y*.45; }
      if (vK.x < 4.5) c *= mix(vK.x > 3.5 ? 1. : vK.x > .5 && vK.x < 1.5 ? .92 : vK.x > 1.5 && vK.x < 2.5 ? .95 : .8, 1., smoothstep(-.35,.8,raw))*mix(vK.x > .5 && vK.x < 1.5 ? .93 : vK.x > 1.5 && vK.x < 2.5 ? .95 : .84, 1., smoothstep(.02,.5,nv)); else c = mix(c, c*c*(1.35-.35*c), .6*smoothstep(.6,.25,lum)); c += rim*(vK.x > 4.5 ? .0 : .26)*sky*(.18+.82*lum)*(1.-hid); c *= dusk; vec3 gl = glim.xyz-vW; float gd = length(gl)/glim.w; c += (alb*.75+.12)*glimC*smoothstep(-.25,.35,dot(N,normalize(gl)))/(1.+gd*gd*6.); float top = max(c.r,max(c.g,c.b)), flesh = vK.x > 4.5 || vK.x > .5 && vK.x < 1.5 ? 1. : 0., lock = vK.x > 1.5 && vK.x < 2.5 ? 1. : 0., knee = mix(mix(.7,.87,lock),.88,flesh), roof = mix(mix(.19,.1,lock),.09,flesh); if (top > knee && (vK.x < 3.5 || vK.x > 4.5)) c *= (knee+roof*(1.-exp((knee-top)/roof)))/top; c += heat.rgb*heat.a*(vK.x > 4.5 ? .02 : pow(max(0.,1.-nv),2.4)*1.3+.03); c += alb*lure*.5; c = paint(mix(c, far.rgb, far.a));
      #ifdef RIG
      c = mix(c, vec3(1.9,.62,.09)*(.32+.5*pow(nv,2.))+vec3(3.4,1.7,.45)*pow(1.-nv,1.6), vH*max(blaze,0.));
      #endif
      gl_FragColor = vec4(c,1.); }` });
  const outline = new THREE.ShaderMaterial({ defines, uniforms, side: THREE.BackSide, vertexShader: `${MOVE} uniform float line; void main(){ vUv = uv; vT = tint; vK = kind; float w0 = held(position); vec3 p = posed(position, w0); vec4 m = modelViewMatrix*vec4(p,1.); vec3 n = normalize(normalMatrix*facing(hull, w0)); float d = clamp(-m.z, .3, 6.); m.xy += n.xy*line*(.35+.42*d)*(kind.x > 3.5 && kind.x < 4.5 ? .6 : kind.x > 1.5 && kind.x < 2.5 ? .85 : kind.x < .5 || kind.x > 2.5 ? .74 : 1.)*(kind.x > 4.5 ? 1.3 : 1.)*clamp(length(hull), .05, 1.); m.z += kind.x > 1.5 && kind.x < 2.5 ? min(1.3, length(hull))*.0025 : -.0012; gl_Position = projectionMatrix*m; }`,
    fragmentShader: `precision highp float; varying vec2 vUv; varying vec3 vT; varying vec4 vK; uniform sampler2D map; uniform vec3 dusk; uniform vec4 far; ${PAINT} ${MELT} void main(){ melt(vUv); if (vK.x > 5.5) discard; vec4 t = texture2D(map, vUv); if (t.a < .5) discard; vec3 a = t.rgb*vT; float l = dot(a, vec3(.3,.59,.11)); vec3 c = vK.x > .5 && vK.x < 1.5 || vK.x > 4.5 ? a*vec3(.38,.2,.2) : vK.x > 1.5 && vK.x < 2.5 ? pow(a, vec3(mix(2.,2.8,smoothstep(.2,.7,l))))*mix(vec3(.5,.48,.66), vec3(.7,.6,.66), smoothstep(.04,.3,(max(a.r,max(a.g,a.b))-min(a.r,min(a.g,a.b)))/max(.05,max(a.r,max(a.g,a.b))))) + vec3(.03,.02,.035) : a*vec3(.2,.155,.215)+vec3(.035,.028,.045); c *= dusk; c = paint(mix(c, far.rgb, far.a)); gl_FragColor = vec4(c,1.); }` });
  const veil = new THREE.ShaderMaterial({ defines, uniforms, transparent: true, depthWrite: false, vertexShader: `${MOVE} varying float vF; void main(){ vUv = uv; vK = kind; float w0 = held(position); vec4 m = modelViewMatrix*vec4(posed(position, w0),1.); vF = smoothstep(.12,.42, dot(normalize(normalMatrix*facing(normal, w0)), normalize(-m.xyz))); m.xyz *= 1. - .04/length(m.xyz); gl_Position = projectionMatrix*m; }`,
    fragmentShader: `precision highp float; varying vec2 vUv; varying float vF; varying vec4 vK; uniform sampler2D map; uniform vec4 band, lids; uniform vec3 dusk; uniform vec4 far; ${PAINT} uniform float blink; ${MELT} void main(){ melt(vUv); if (vK.x < 4.5 || blink > .5) discard; vec2 f = vec2(vUv.x/lids.z, (vUv.y - lids.w)/lids.z); vec2 q = vec2(f.x, (f.y - band.x)/band.y); if (q.y < .01 || q.y > .99 || q.x < .01 || q.x > .99) discard; vec4 t = texture2D(map, OVER.xy + q*OVER.zw); vec3 c = t.rgb*dusk; c = paint(mix(c, far.rgb, far.a)); gl_FragColor = vec4(c, t.a*.4*vF*(1. - smoothstep(.225, .27, abs(q.x - .5)))); }` });
  const ghost = bones ? new THREE.ShaderMaterial({ defines, uniforms: { ...uniforms, power: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `${MOVE} varying float vD; void main(){ vUv = uv; vT = tint; vK = kind; vP = position; vec4 w = modelMatrix*vec4(posed(position, 0.),1.); vN = normalize(mat3(modelMatrix)*facing(normal, 0.)); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, fragmentShader: `precision highp float; varying vec3 vN, vT, vP, vW; varying vec4 vK; varying vec2 vUv; uniform float time, power; ${MELT} void main(){ melt(vUv); if (vK.x < 5.5) discard; float f = pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))),2.); gl_FragColor = vec4(vT*(.55+f*1.2+.35*sin(vP.y*3.+vP.x*2.-time*5.)*vK.y)*power, 1.); }` }) : null;
  veil.fragmentShader = veil.fragmentShader.replaceAll('OVER', `vec4(${(overAt ?? [0, 0, 0, 0]).slice(0, 4).map((x) => x.toFixed(6)).join(',')})`);
  const shadow = bones ? new THREE.ShaderMaterial({ defines, uniforms: { ...uniforms, floor: { value: new THREE.Vector4(0, 0, 0, 10) } }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: `${MOVE} uniform vec3 sun; uniform vec4 floor; void main(){ vec3 w = (modelMatrix*vec4(posed(position, held(position)),1.)).xyz; float up = max(0., w.y-floor.y); w -= sun*(up/max(.35,sun.y)); gl_Position = vec4((w.x-floor.x)/floor.w, (w.z-floor.z)/floor.w, 0., 1.); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' }) : null;
  return { body, outline, veil, shadow, ghost, uniforms };
}
