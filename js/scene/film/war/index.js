import okhema from './okhema.js';
import bloodbathed from './bloodbathed.js';
import strife from './strife.js';
import sanctum from './sanctum.js';
import abyss from './abyss.js';
import murmuring from './murmuring.js';
import nemesis from './nemesis.js';
import demigod from './demigod.js';
import dragonbone from './dragonbone.js';
import fortress from './fortress.js';
import cloudedge from './cloudedge.js';
import slate from './slate.js';
import lightless from './lightless.js';
import fallen from './fallen.js';
import aedes from './aedes.js';
import warbling from './warbling.js';
import radiant from './radiant.js';
import universal from './universal.js';
import nightmare from './nightmare.js';
import memortis from './memortis.js';
import vortex from './vortex.js';
import finale from './finale.js';
import page from './page.js';

export const STAGES = [okhema, strife, abyss, bloodbathed, murmuring, nemesis, sanctum, demigod, dragonbone, fortress, cloudedge, slate, lightless, fallen, aedes, warbling, radiant, universal, nightmare, memortis, vortex, finale, page];
export function assemble(names) {
  const out = { stages: [], slow: [], beats: [], titles: [], end: 0 }; for (const s of names?.length ? names.map((n) => STAGES.find((q) => (q.id ?? q.map) === n)) : STAGES) {
    const pre = out.end ? 0 : s.pre ?? 0, a0 = out.end + pre, i = out.stages.push({ ...s, a0, cam: s.cam.map(([t, ...r]) => [t + a0, ...r]) }) - 1; for (const [a, b, ...r] of s.slow ?? []) out.slow.push([a + a0, b + a0, ...r]); for (const b of s.beats ?? []) out.beats.push({ ...b, a: b.t + a0, stage: i }); if (!s.mute) out.titles.push({ a: a0 + 0.2, to: a0 + 1.25, place: s.map }); for (const [who, a, b, pull] of s.who ?? []) out.titles.push({ a: a + a0, to: b + a0, who, pull }); out.end += pre + s.time;
  } return out;
}
