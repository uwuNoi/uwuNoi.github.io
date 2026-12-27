import { P, run } from '../moves.js';
import { flip, STAND } from '../pose.js';

const { sin, cos, PI, atan2 } = Math;
export { FIRE, GOLD, RED, createBlows } from '../blows.js';
import { horde } from '../crowd.js';
export { horde };
export { FIST, N, OPEN, P, W, run } from '../moves.js';
import { step } from '../time.js';
export { clamp, keys, poses } from '../time.js';
export { step };
export { STAND };
export const mix = (a, b, t) => a + (b - a) * t, span = (R, a, b) => a + (b - a) * R();
export const come = (x, z, yaw, v, at, s = 1) => ({ x: x - sin(yaw) * v * at, z: z - cos(yaw) * v * at, yaw, v, stop: at, s });
export const TIDE = [2.5, 0.75, 0.14], STONE = [2.6, 1.0, 0.2];
export const HANG = { ...P.windup, fR: P.leap.fR, fL: P.leap.fL, hip: [0, 0, 0] }, dash = (from, z) => run((from - z) * 1.35, 1.08);
export const prop = (of, o) => ({ kind: 'prop', of, ...o }), flock = (of, o) => ({ kind: 'flock', of, ...o }), pulse = (a, b, c, d) => (t) => step(a, b, t) * (1 - step(c, d, t));
export const swarm = (n, seed, [cx, cz], [r0, r1], [t0, t1], { a = [0, PI * 2], v = [4, 7], s = [1, 1.3] } = {}) => horde(n, seed, (R) => { const g = span(R, ...a), r = span(R, r0, r1), x = cx + sin(g) * r, z = cz + cos(g) * r; return come(x, z, atan2(cx - x, cz - z), span(R, ...v), span(R, t0, t1), span(R, ...s)); });
export const embers = (out, at, box, n = 260, c = [3.4, 1.2, 0.4], over = 5, t = 0) => out.particles.push({ kind: 'ember', n, t, over, at, box, dir: [0.2, 1, 0], wide: 0.5, speed: [0.5, 2], life: [0.8, 2], size: [0.012, 0.04], c, grav: -0.6 });
export const threads = (out, from, t, n, R, { c = [5, 2.6, 0.6], h = [9, 26], life = 1.1, up = [-0.1, 0.35] } = {}) => { for (let i = 0; i < n; i++) { const g = (i / n) * PI * 2 + 0.1 * R(), e = span(R, ...up); out.beams.push({ t: t + 0.3 * R(), at: from[i % from.length], r: 0.024 + 0.02 * R(), h: span(R, ...h), dir: [sin(g) * cos(e), sin(e), cos(g) * cos(e)], c, life }); } };

export const VIOLET = [2.1, 1.5, 4.4], mirror = (p) => { const o = flip(p), [x, y, z, a, b, c] = p.prop ?? [0, 0.8, 0.4, 0, 1, 0]; return { ...o, prop: [-x, y, z, -a, b, c], use: [...(p.use ?? [0, 0])].reverse(), grip: [...(p.grip ?? [0, 0])].reverse() }; };
export const shroud = (out, path, t0, t1, n = 14) => { for (let i = 0; i < n; i++) { const t = mix(t0, t1, i / (n - 1)), p = path(t); out.particles.push({ kind: 'smoke', n: 3, t, at: [p[0], p[1] + 1, p[2]], box: [0.5, 1.3, 0.5], dir: [0, 0.4, 0], wide: 0.8, speed: [0.2, 1], life: [0.35, 0.8], size: [0.16, 0.36], grow: 2.2, drag: 2, c: [0.07, 0.04, 0.13] }, { kind: 'petal', n: 7, t, at: [p[0], p[1] + 1, p[2]], box: [0.7, 1.5, 0.7], dir: [0, 0.2, 0], wide: 0.9, speed: [0.4, 2], life: [0.5, 1.2], size: [0.03, 0.09], c: [0.34, 0.2, 0.8], drag: 1.4, grav: 0.5 }); } };
