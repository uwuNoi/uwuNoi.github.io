export const COATS = {
  rosy: { fur: [0.84, 0.27, 0.4], cream: [0.93, 0.66, 0.64], iris: [0.78, 0.2, 0.62], ruff: [0.93, 0.78, 0.66], paw: [0.94, 0.7, 0.64], ear: [0.95, 0.62, 0.78], blush: [1, 0.9, 0.88], brow: [0.97, 0.78, 0.7], claw: [0.62, 0.1, 0.12] },
  azure: { fur: [0.37, 0.75, 0.63], cream: [0.95, 0.83, 0.62], iris: [0.93, 0.32, 0.06], ruff: [0.08, 0.5, 0.52], paw: [0.37, 0.73, 0.62], ear: [0.96, 0.84, 0.7], blush: [1, 0.7, 0.38], brow: [0.95, 0.85, 0.6], claw: [0.55, 0.1, 0.1] },
  amber: { fur: [0.98, 0.42, 0.13], cream: [0.98, 0.87, 0.7], iris: [0.9, 0.1, 0.19], ruff: [0.43, 0.17, 0.09], paw: [0.93, 0.36, 0.12], ear: [0.97, 0.66, 0.68], blush: [1, 0.6, 0.58], brow: [1, 0.85, 0.66], claw: [0.5, 0.06, 0.07] },
  violet: { fur: [0.33, 0.13, 0.38], cream: [0.7, 0.45, 0.72], iris: [0.62, 0.36, 0.86], ruff: [0.22, 0.09, 0.28], paw: [0.33, 0.13, 0.38], ear: [0.8, 0.55, 0.86], blush: [0.86, 0.74, 1], brow: [0.78, 0.6, 0.9], claw: [0.7, 0.08, 0.14] },
};
export const COATED = `uniform vec3 creamC, irisC, blushC, browC, pawC; float soft(float d){ float w = fwidth(d)*.75; return smoothstep(w,-w,d); } float egg(vec2 p, vec2 r){ float k = length(p/r); return (k-1.)*min(r.x,r.y); }
  vec4 base(){ vec3 a = vC.rgb; vec2 q = vec2(abs(vO.x), vO.y); vec3 jet = vec3(.045,.02,.035);
    if (vM.z > .5 && vM.z < 1.5) { float edge = .437-.6*min(q.x,.05)-.42*max(0.,q.x-.05)-.06*smoothstep(.05,-.06,vO.z); a = mix(a*(1.-.1*smoothstep(.05,.0,vO.y-edge)), creamC, soft(q.y-edge));
      if (vO.z > .02) { a = mix(a, blushC, .85*soft(egg(q-vec2(.097,.314), vec2(.028,.018)))); a = mix(a, blushC*vec3(.62,.42,.42), soft(min(length(q-vec2(.09,.315)), length(q-vec2(.105,.315)))-.0034)); a = mix(a, browC, soft(egg(vec2(q.x-.073+(q.y-.474)*.35, q.y-.474), vec2(.017,.0115))));
        a = mix(a, jet, soft(max(egg(q-vec2(.1005,.387), vec2(.0565,.0575)), -(q.y-.362+(q.x-.07)*1.25)))); a = mix(a, vec3(.97,.95,.95), soft(egg(q-vec2(.0935,.3775), vec2(.045,.0505)))); a = mix(a, jet, soft(egg(q-vec2(.087,.379), vec2(.0385,.0505)))); vec2 e = q-vec2(.087,.379);
        a = mix(a, mix(irisC, irisC*vec3(.42,.3,.36), smoothstep(-.012,-.008,e.y+.2*e.x)), soft(egg(e, vec2(.0355,.0475)))); a = mix(a, min(vec3(1.),irisC*1.35+.08), .7*soft(egg(e+vec2(0.,.034), vec2(.021,.0095)))); a = mix(a, irisC*vec3(.2,.1,.16), soft(egg(e+vec2(.003,-.004), vec2(.0235,.0295)))); a = mix(a, vec3(1.), soft(egg(e+vec2(.003,-.005), vec2(.0148,.02))));
        a = mix(a, jet, soft(egg(q-vec2(0.,.3385), vec2(.0082,.0068)))); float m = .3165-.0075*sin(min(1.,q.x/.024)*1.5708)+.004*smoothstep(.024,.04,q.x); a = mix(a, jet, soft(max(abs(q.y-m)-.0016, q.x-.039))); } }
    else if (vM.z > 1.5 && vM.z < 2.5) a = mix(a, creamC, soft(vO.y-.115-1.*max(0.,vO.z+.085)-.01*sin(vO.z*60.)));
    else if (vM.z > 2.5 && vM.z < 3.5) a = mix(creamC, pawC, soft(vO.y-.03-.004*sin(vO.x*210.)));
    return vec4(a*.7, vC.a); }`;
const PEACH = [0.94, 0.74, 0.66];
export const FOLK = {
  lady: { skin: PEACH, hair: [0.74, 0.725, 0.76], tip: [0.68, 0.6, 0.76], iris: [0.3, 0.5, 0.78], brow: [0.5, 0.44, 0.6], eye: [1.505, 0, 0.72], ring: 1, legs: PEACH, shoe: [0.76, 0.64, 0.4], cloth: [[0.88, 0.87, 0.86], [0.88, 0.87, 0.86], [0.2, 0.195, 0.215], [0.76, 0.68, 0.42], [0.9, 0.82, 0.68]] },
  maid: { skin: PEACH, hair: [0.68, 0.655, 0.7], tip: [0.54, 0.44, 0.62], iris: [0.42, 0.45, 0.78], brow: [0.48, 0.42, 0.58], eye: [1.505, 0, 0.72], legs: PEACH, shoe: [0.76, 0.64, 0.4], cloth: [[0.14, 0.135, 0.15], [0.92, 0.91, 0.92], [0.7, 0.69, 0.7], [0.1, 0.1, 0.115], [0.08, 0.17, 0.33]] },
  youth: { man: 1, skin: PEACH, hair: [0.2, 0.17, 0.045], tip: [0.26, 0.225, 0.07], iris: [0.3, 0.27, 0.12], brow: [0.24, 0.2, 0.06], eye: [1.605, 1, 0.6], ring: 1, legs: [0.17, 0.1, 0.095], shoe: [0.25, 0.15, 0.13] },
  worker: { man: 1, skin: [0.9, 0.67, 0.55], hair: [0.2, 0.13, 0.11], tip: [0.27, 0.18, 0.14], iris: [0.36, 0.22, 0.12], brow: [0.16, 0.1, 0.09], eye: [1.605, 0, 0.6], ring: -1, legs: [0.9, 0.67, 0.55], shoe: [0.2, 0.12, 0.09] },
};
export const FACED = `uniform vec3 irisC, browC, eyeC; float soft(float d){ float w = fwidth(d)*.75; return smoothstep(w,-w,d); } float egg(vec2 p, vec2 r){ float k = length(p/r); return (k-1.)*min(r.x,r.y); }
  vec4 base(){ vec3 a = vC.rgb; if (vM.z < .5 || vM.z > 1.5 || vO.z < .03) return vC; vec2 q = vec2(abs(vO.x), vO.y-eyeC.x); vec3 jet = vec3(.1,.055,.07); float up = eyeC.z;
    a = mix(a, a*vec3(1.,.74,.7), .5*smoothstep(1.,.2,length((q-vec2(.047,-.024))/vec2(.02,.011)))); vec2 e = (q-vec2(.0345,.0))*1.12; float top = mix(.0115,.0165,up), open = egg(e-vec2(0.,-.001), vec2(.0185,top));
    a = mix(a, jet, soft(max(egg(e-vec2(.0012,.0022), vec2(.0212,top+.0024)), -(e.y+.0005+(e.x-.006)*.5)))); a = mix(a, jet, soft(max(abs(e.y-(e.x-.019)*.55-.002)-.0016, abs(e.x-.021)-.0045)));
    a = mix(a, vec3(.97,.95,.96)*mix(.8,1.,smoothstep(.012,.004,e.y)), soft(max(open, e.x-.0172))); vec2 i = e-vec2(-.001,.0); vec3 iris = mix(irisC*1.3+.06, irisC*.42, smoothstep(-.012,.01,i.y)); a = mix(a, iris*.45, soft(max(egg(i, vec2(.0112,.0156)), open))); a = mix(a, iris, soft(max(egg(i, vec2(.0096,.0138)), open))); a = mix(a, irisC*.2, soft(max(egg(i-vec2(0.,.001), vec2(.0042,.0064)), open))); a = mix(a, vec3(1.), soft(egg(vec2(e.x*sign(vO.x),e.y)-vec2(-.0042,.0055), vec2(.0032,.0038))));
    a = mix(a, browC, soft(max(abs(q.y-.031+(q.x-.034)*(q.x-.034)*5.-(q.x-.034)*(up > .8 ? .02 : .16))-mix(.0021,.0013,up), abs(q.x-.034)-.0185))); a = mix(a, a*vec3(.74,.5,.48), soft(egg(vec2(vO.x-.002,q.y+.031), vec2(.0032,.0022)))); a = mix(a, vec3(.5,.2,.2), soft(max(abs(q.y+.0525-q.x*q.x*2.)-.0011, q.x-.0125)));
    if (eyeC.y > .5) { vec2 g = q-vec2(.0365,-.003); float box = max(abs(g.x)-.0245, abs(g.y)-.0155); a = mix(a, vec3(.03,.03,.04), soft(abs(box+.0012)-.0018)); a = mix(a, vec3(.03,.03,.04), soft(max(abs(q.y-.004)-.0016, q.x-.012))); a = mix(a, vec3(.03,.03,.04), soft(max(abs(q.y-.005)-.0022, .06-q.x))); }
    return vec4(a, vC.a); }`;
