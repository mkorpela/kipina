// Duels on every core. Each worker holds an engine of its own.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

if (!isMainThread) {
  const { arena } = await import('./duel.mjs');
  const duel = await arena();
  parentPort.on('message', ({ id, jobs }) => parentPort.postMessage({ id, out: jobs.map(duel) }));
  parentPort.postMessage({ ready: true });
}

export async function pool(size = Math.max(1, availableParallelism() - 3)) {
  const waiting = [];
  const free = [];
  const asked = new Map();
  let next = 0;
  const pump = () => { while (free.length && waiting.length) { const { id, jobs } = waiting.shift(); free.shift().postMessage({ id, jobs }); } };
  const workers = Array.from({ length: size }, () => {
    const w = new Worker(fileURLToPath(import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: 1024 } });
    w.on('message', (m) => { if (!m.ready) { asked.get(m.id)(m.out); asked.delete(m.id); } free.push(w); pump(); });
    w.on('error', (x) => { console.error(x); process.exit(1); });
    return w;
  });
  return {
    size,
    // Longest first would be better, but duels of one kind take about as long.
    run: async (jobs, each = 2) => {
      const parts = [];
      for (let i = 0; i < jobs.length; i += each) parts.push(jobs.slice(i, i + each));
      const out = await Promise.all(parts.map((part) => new Promise((ok) => { const id = next++; asked.set(id, ok); waiting.push({ id, jobs: part }); pump(); })));
      return out.flat();
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}
