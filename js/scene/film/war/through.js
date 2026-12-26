import { MAPS } from '../../tour/maps.js';
import { createBlows } from '../blows.js';

export const through = (map) => { const d = MAPS[map], time = d.len / 17, k = time / d.time; return { map, time, cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], ...d.path.map(([t, x, y, z, lx, ly, lz, fov]) => [t * k, [x, y, z], [lx, ly, lz], fov + 4]), [time - 0.35, [0, 2.8 + (d.rise ?? 0), 8 - d.len], [0, 3 + (d.rise ?? 0), -d.len - 10], 64]].filter((r, i, l) => !i || (r[0] > l[i - 1][0] + 0.15 && r[1][2] < l[i - 1][1][2])), make: () => createBlows(1, 0).out }; };
