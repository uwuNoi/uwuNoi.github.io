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
