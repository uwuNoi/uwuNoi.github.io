import { createGenesis } from './genesis.js';

export function startOpening(canvas, { quick }) {
  let run = null, worker = null, finished, begun;
  const waiting = [], done = new Promise((r) => { finished = r; }), ready = new Promise((r) => { begun = r; });
  const room = () => [innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)];
  const send = (...m) => { if (run) run(m); else waiting.push(m); };
  const use = (f) => { run = f; waiting.splice(0).forEach(f); begun(); };
  const setup = () => { const [width, height, ratio] = room(); return { width, height, ratio, quick }; };
  const local = () => { if (run) return; worker?.terminate(); const show = createGenesis(canvas, { ...setup(), done: finished }); use(([n, v]) => show[n](v)); };
  try {
    if (!canvas.transferControlToOffscreen) throw new Error('不支援');
    worker = new Worker(new URL('./genesis.worker.js', import.meta.url), { type: 'module' });
    worker.onerror = local;
    worker.onmessage = ({ data }) => {
      if (data === 'done') finished();
      if (data !== 'ready' || run) return;
      const off = canvas.transferControlToOffscreen();
      worker.postMessage(['start', { ...setup(), canvas: off }], [off]);
      use((m) => worker.postMessage(m));
    };
    setTimeout(local, 1500);
  } catch { local(); }
  const onResize = () => send('size', room()), hurry = () => send('hurry');
  addEventListener('resize', onResize); addEventListener('pointerdown', hurry); addEventListener('keydown', hurry);
  return {
    ready,
    write: (name) => send('write', name),
    progress: (v) => send('progress', v),
    async finish() { send('finish'); await Promise.race([done, new Promise((r) => setTimeout(r, 7000))]); },
    close() { removeEventListener('resize', onResize); removeEventListener('pointerdown', hurry); removeEventListener('keydown', hurry); send('stop'); setTimeout(() => worker?.terminate(), 1000); },
  };
}
