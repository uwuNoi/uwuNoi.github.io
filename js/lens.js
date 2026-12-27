const VERT = `#version 300 es
out vec2 p; uniform float R; void main() { vec2 q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); p = vec2(q.x * R, -q.y) * .5; gl_Position = vec4(q, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; out vec4 o;
uniform sampler2D A, B, Ad, Bd; uniform vec4 Va, Vb; uniform vec4 Sa, Sb; uniform float R, k, t, dust, lit;
vec2 at(vec4 v, vec4 s, vec2 q, float z) { float base = min(1., s.z / R) / v.x; q *= base; vec2 h = vec2(R, 1.) * base * .5, c = s.w != 0. ? vec2(v.y * s.z, v.z) : vec2(clamp(v.y * s.z, min(h.x, s.z * .5), max(s.z - h.x, s.z * .5)), clamp(v.z, min(h.y, .5), max(1. - h.y, .5))); return (q * (1. - v.w * (z * .92 + .04)) + c - s.xy * (z - .25)) / vec2(s.z, 1.); }
float far(sampler2D D, vec4 v, vec4 s, vec2 q) { float z = .6; for (int i = 0; i < 6; i++) z = mix(z, texture(D, at(v, s, q, z)).r, .7); return z; }
const vec3 NIGHT = vec3(.024, .039, .137);
vec3 look(sampler2D T, vec4 v, vec4 s, vec2 q, float z) { vec2 u = at(v, s, q, z); vec3 c = texture(T, u).rgb; vec3 g = textureLod(T, u, 5.).rgb * .6 + textureLod(T, u, 6.5).rgb * .4; float w = max(max(g.r, g.g), g.b); c += g * smoothstep(.55, 1., w) * (.10 + lit * .22); if (s.w != 0.) { vec2 e = min(u, 1. - u); c = mix(NIGHT, c, smoothstep(0., abs(s.w) / s.z, e.x) * (s.w < 0. ? 1. : smoothstep(-.17, .03, e.y))); } return c; }
float hash(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
vec3 motes(vec2 q, float z) { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { float f = float(i), n = 5. + f * 3.5, near = .95 - f * .24; if (near < z - .04) continue; vec2 g = q * n * (1. - Va.w * near * .8) + vec2(sin(t * .13 + f) * .4 + f * 7.3, -t * (.05 + .02 * f)), i2 = floor(g), r = g - i2; float a = hash(i2 + f * 17.), b = hash(i2 + 9.7 + f); vec2 m = .5 + .34 * vec2(sin(t * (.3 + a * .4) + a * 40.), cos(t * (.25 + b * .4) + b * 31.)); float d = length(r - m), size = mix(.018, .05, b * b); c += vec3(1., .80, .52) * exp(-d * d / (size * size)) * step(.72, a) * (.25 + .75 * pow(.5 + .5 * sin(t * (.8 + a) + b * 50.), 2.)) * (.75 - f * .1); } return c; }
void main() {
  float za = far(Ad, Va, Sa, p); vec3 c;
  if (k <= 0.) c = look(A, Va, Sa, p, za);
  else {
    float zb = far(Bd, Vb, Sb, p), rush = sin(k * 3.14159), m = smoothstep(0., 1., clamp((k * 1.62 - za * .92 - .12) / .42, 0., 1.)); vec3 a = vec3(0.), b = a; float j = hash(gl_FragCoord.xy * .013 + fract(t));
    for (int i = 0; i < 6; i++) { float s = 1. - rush * .06 * (float(i) + j) / 6.; a += look(A, Va, Sa, p * s, za); b += look(B, Vb, Sb, p * s, zb); }
    c = mix(a, b, m) / 6.; c += vec3(1., .78, .46) * (m * (1. - m) * .42 + rush * rush * .07 * exp(-dot(p, p) * 5.));
  }
  c += motes(p, za) * dust; vec2 q = p / vec2(R, 1.); c *= 1. - .2 * smoothstep(.12, .62, dot(q, q)); o = vec4(c + (hash(gl_FragCoord.xy * .017) - .5) / 255., 1.);
}`;

export function createLens(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  const at = {}; for (const n of ['A', 'B', 'Ad', 'Bd', 'Va', 'Vb', 'Sa', 'Sb', 'R', 'k', 't', 'dust', 'lit']) at[n] = gl.getUniformLocation(prog, n); ['A', 'Ad', 'B', 'Bd'].forEach((n, i) => gl.uniform1i(at[n], i));
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const bitmap = async (src) => { const r = await fetch(src); if (!r.ok) throw new Error(`${r.status} ${src}`); return createImageBitmap(await r.blob()); };
  function upload(im, plain) {
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, plain ? gl.R8 : gl.RGBA8, plain ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, im);
    for (const n of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, n, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, plain ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); if (!plain) { gl.generateMipmap(gl.TEXTURE_2D); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4); } return tex;
  }
  return {
    async load(src, map) { const [a, d] = await Promise.all([bitmap(src), bitmap(map)]); if (gl.isContextLost()) throw new Error('WebGL'); const pic = { ar: a.width / a.height, tex: upload(a), map: upload(d, true) }; a.close(); d.close(); return pic; },
    drop(pic) { if (pic) { gl.deleteTexture(pic.tex); gl.deleteTexture(pic.map); } },
    size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } },
    draw(a, b, k, t, dust = 1, lit = 0) {
      const w = canvas.width, h = canvas.height; gl.viewport(0, 0, w, h); gl.uniform1f(at.R, w / h); gl.uniform1f(at.k, b ? k : 0); gl.uniform1f(at.t, t); gl.uniform1f(at.dust, dust); gl.uniform1f(at.lit, lit);
      [a, b ?? a].forEach((s, i) => { gl.activeTexture(gl.TEXTURE0 + i * 2); gl.bindTexture(gl.TEXTURE_2D, s.pic.tex); gl.activeTexture(gl.TEXTURE1 + i * 2); gl.bindTexture(gl.TEXTURE_2D, s.pic.map); gl.uniform4f(i ? at.Vb : at.Va, s.zoom, s.x, s.y, s.walk); gl.uniform4f(i ? at.Sb : at.Sa, s.sx, s.sy, s.pic.ar, s.soft ?? 0); });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
