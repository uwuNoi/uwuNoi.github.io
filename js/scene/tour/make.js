import { createMason } from '../mason.js';
import { seeded } from '../glsl.js';
import { MAPS } from './maps.js';
import { VISTA } from './vista.js';
import { bind } from '../cast/rig.js';
import { buildCrown, buildGiant } from '../giant.js';
import { kitOf } from './kit.js';

const giants = new Map(), rest = async () => {};
const giantOf = async (d) => { if (!giants.has(d)) giants.set(d, { body: await buildGiant(d, rest), crown: buildCrown(d) }); return giants.get(d); };

export async function make({ who, map, bare, clay, size, quality, detail, rig }) {
  if (clay) return (await import(`../clay/${clay[0]}.js`))[clay[1]](detail);
  if (who) { const { head, rects, sheets, limbs, hands, ...f } = (await import(`../cast/${who}.js`))[who](size, quality), o = { ...f, chin: head.chin, h: head.h }; if (rig) { const { joints, bone, weight } = bind({ ...o, sheets, limbs, hands }, f.tags); Object.assign(o.attrs, { bone, weight }); o.joints = joints; } return o; }
  const def = MAPS[map], m = createMason(seeded(def.seed ?? 11), detail), fx = [], lamps = [], back = createMason(seeded(5), detail), view = bare ? VISTA[map] : null, giant = view?.giant ?? def.giant ? await giantOf(detail * 0.7) : null, k = kitOf(m, fx, lamps, view && (view.door ? 'door' : true)), b = kitOf(back, fx, lamps, !!view); if (!view?.own) def.build(k, b, giant); view?.build?.(k, b, giant);
  const pack = (b) => { if (!b.count) return null; const g = b.build(); return { attrs: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, [a.array, a.itemSize]])), index: g.index.array }; };
  return { ...pack(m), back: pack(back), fx, lamps };
}
export const loads = (made) => [made, made.back].filter(Boolean).flatMap((p) => [...Object.values(p.attrs).map(([a]) => a.buffer), p.index.buffer]).concat(made.pixels ? [made.pixels.buffer] : []);
