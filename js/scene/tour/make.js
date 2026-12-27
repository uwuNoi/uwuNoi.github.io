import { createMason } from '../mason.js';
import { seeded } from '../glsl.js';
import { MAPS } from './maps.js';
import { VISTA } from './vista.js';
import { FIT, stretch } from '../cast/fit.js';
import { bind } from '../cast/rig.js';
import { nook } from '../cast/nook.js';
import { buildCrown, buildGiant, buildVeins } from '../giant.js';
import { buildCerces } from '../dryad.js';
import { K } from './stone.js';
import { kitOf } from './kit.js';

const giants = new Map(), rest = async () => {};
const giantOf = async (d, name) => { if (name === 'cerces') { if (!giants.has(name)) giants.set(name, await buildCerces(d, rest)); return giants.get(name); } if (!giants.has(d)) giants.set(d, { body: await buildGiant(d, rest), crown: buildCrown(d, false), veins: buildVeins(K.heart) }); return giants.get(d); };

export async function make({ who, map, bare, clay, size, quality, detail, rig }) {
  if (clay) return (await import(`../clay/${clay[0]}.js`))[clay[1]](detail);
  if (who) { const { head, rects, sheets, limbs, hands, ...f } = (await import(`../cast/${who}.js`))[who](size, quality, rig), o = { ...f, chin: head.chin, h: head.h }; const fit = FIT[who]; if (rig || fit) { const all = { ...o, sheets, limbs, hands }; if (fit) stretch(all, fit); const { joints, bone, weight } = bind(all, f.tags, fit); if (rig) { Object.assign(o.attrs, { bone, weight }); o.joints = joints; } } nook(o, o.tall); return o; }
  const def = MAPS[map], m = createMason(seeded(def.seed ?? 11), detail), fx = [], lamps = [], back = createMason(seeded(5), detail), view = bare ? VISTA[map] : null, giant = view?.giant ?? def.giant ? await giantOf(detail * 0.7, view?.giant) : null, k = kitOf(m, fx, lamps, view && (view.door ? 'door' : true), view?.cels), b = kitOf(back, fx, lamps, !!view, view?.cels); if (!view?.own) def.build(k, b, giant); view?.build?.(k, b, giant);
  const pack = (b) => { if (!b.count) return null; const g = b.build(); return { attrs: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, [a.array, a.itemSize]])), index: g.index.array }; };
  return { ...pack(m), back: pack(back), fx, lamps };
}
export const loads = (made) => [made, made.back].filter(Boolean).flatMap((p) => [...Object.values(p.attrs).map(([a]) => a.buffer), p.index.buffer]).concat(made.pixels ? [made.pixels.buffer] : []);
