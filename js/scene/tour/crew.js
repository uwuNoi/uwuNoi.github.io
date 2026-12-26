import * as THREE from '../../../vendor/three/three.min.js';
import { make } from './make.js';

export function hire(n = 1) {
  if (n < 2) return one(); const all = Array.from({ length: n }, () => ({ c: one(), busy: 0 }));
  return { ask(job) { const w = all.reduce((a, b) => (b.busy < a.busy ? b : a)); w.busy++; return w.c.ask(job).finally(() => { w.busy--; }); }, stop() { all.forEach((w) => w.c.stop()); } };
}
function one() {
  let worker = null, id = 0, alive = false; const jobs = new Map(), wait = [];
  const local = async (job) => { await new Promise((r) => setTimeout(r)); return make(job); };
  const fall = () => { if (!worker) return; worker.terminate(); worker = null; for (const [, j] of jobs) wait.push(j); jobs.clear(); flush(); };
  const flush = () => { for (const j of wait.splice(0)) { if (worker) { jobs.set(++id, j); worker.postMessage([id, j.job]); } else local(j.job).then(j.ok, j.no); } };
  try {
    if (typeof OffscreenCanvas === 'undefined') throw new Error('不支援');
    worker = new Worker(new URL('./make.worker.js', import.meta.url), { type: 'module' }); worker.onerror = fall;
    worker.onmessage = ({ data: [n, made, err] }) => { if (n === 'ready') { alive = true; return flush(); } const j = jobs.get(n); jobs.delete(n); if (made) j?.ok(made); else if (j) local(j.job).then(j.ok, () => j.no(new Error(err))); };
    setTimeout(() => { if (!alive) { fall(); flush(); } }, 8000);
  } catch { worker = null; }
  return { ask: (job) => new Promise((ok, no) => { wait.push({ job, ok, no }); if (alive || !worker) flush(); }), stop() { worker?.terminate(); worker = null; jobs.clear(); } };
}
export const shapeOf = ({ attrs, index }) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n, u]] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(a, n, !!u)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g; };
