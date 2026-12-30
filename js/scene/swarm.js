import { seeded } from './glsl.js';
import { createPoints } from './points.js';

// 近處的星星：鏡頭移動時從旁邊過去的那些
export function createSwarm(count, seed) {
  const rnd = seeded(seed);
  return createPoints(count, () => {
    const r = 0.09 * 100 ** rnd(), u = (rnd() * 2 - 1) * 0.6, a = rnd() * 6.2832, s = Math.sqrt(1 - u * u), v = rnd(), b = 0.4 + 2.4 * rnd() ** 4;
    const tint = v < 0.3 ? [1, 0.68, 0.42] : v < 0.75 ? [0.5, 0.68, 1] : [1, 0.97, 0.94];
    return { pos: [Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], size: 0.02 + 0.05 * rnd() ** 5, tint: tint.map((c) => c * b) };
  }, { max: 26, grow: 0.06 });
}
