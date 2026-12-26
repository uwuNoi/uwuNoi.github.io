import { P, run } from '../moves.js';
import { STAND } from '../pose.js';

const { sin, cos } = Math;
export { FIRE, GOLD, RED, createBlows } from '../blows.js';
export { horde } from '../crowd.js';
export { FIST, N, OPEN, P, W, run } from '../moves.js';
export { clamp, keys, poses, step } from '../time.js';
export { STAND };
export const mix = (a, b, t) => a + (b - a) * t, span = (R, a, b) => a + (b - a) * R();
export const come = (x, z, yaw, v, at, s = 1) => ({ x: x - sin(yaw) * v * at, z: z - cos(yaw) * v * at, yaw, v, stop: at, s });
export const TIDE = [2.3, 0.3, 1.5], STONE = [2.6, 1.0, 0.2];
export const HANG = { ...P.windup, fR: P.leap.fR, fL: P.leap.fL, hip: [0, 0, 0] }, dash = (from, z) => run((from - z) * 1.35, 1.08);
