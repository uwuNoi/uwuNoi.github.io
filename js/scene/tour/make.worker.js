import { loads, make } from './make.js';
onmessage = async ({ data: [id, job] }) => { try { const made = await make(job); postMessage([id, made], loads(made)); } catch (e) { postMessage([id, null, String(e?.stack ?? e)]); } };
postMessage(['ready']);
