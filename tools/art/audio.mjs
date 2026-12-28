// Composes the music with Lyria.   node tools/art/audio.mjs tools/art/<tracks>.json [name ...]
// Tracks land in audio/raw/<name>.<ext>. A track that exists is kept.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { record, spent, BUDGET_EUR } from '../ledger.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const RAW = join(ROOT, 'audio/raw');
const MODEL = process.env.KIPINA_MUSIC_MODEL || 'lyria-4';
const KEY = process.env.GEMINI_API_KEY;
const EUR_PER_TRACK = 0.5;
if (!KEY) throw new Error('GEMINI_API_KEY is not set');
mkdirSync(RAW, { recursive: true });
const [file, ...only] = process.argv.slice(2);
const { style = '', jobs } = JSON.parse(readFileSync(resolve(file), 'utf8'));

async function compose(job) {
  if (readdirSync(RAW).some((f) => f.startsWith(`${job.name}.`))) return `${job.name}: kept`;
  if (spent() + EUR_PER_TRACK > BUDGET_EUR) return `${job.name}: stopped, budget reached`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `${job.prompt} ${style}` }] }], generationConfig: { responseModalities: ['AUDIO', 'TEXT'] } }),
      signal: AbortSignal.timeout(400_000),
    }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (res.ok) {
      const json = await res.json();
      const audio = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      record({ name: job.name, model: MODEL, ok: !!audio, eur: EUR_PER_TRACK, tokens: json.usageMetadata?.totalTokenCount });
      if (audio) {
        const mime = audio.inlineData.mimeType;
        const ext = /mpeg|mp3/.test(mime) ? 'mp3' : /wav/.test(mime) ? 'wav' : /ogg|opus/.test(mime) ? 'ogg' : 'bin';
        writeFileSync(join(RAW, `${job.name}.${ext}`), Buffer.from(audio.inlineData.data, 'base64'));
        return `${job.name}: composed (${mime})`;
      }
      if (attempt === 3) return `${job.name}: no audio (${json.candidates?.[0]?.finishReason})`;
    } else {
      const text = (await res.text()).slice(0, 400);
      if (![0, 429].includes(res.status) && res.status < 500 || attempt === 3) return `${job.name}: failed ${res.status} ${text}`;
      await new Promise((r) => setTimeout(r, 6000 * attempt));
    }
  }
}
const queue = jobs.filter((j) => !only.length || only.includes(j.name));
await Promise.all([0, 1, 2].map(async () => { while (queue.length) console.log(await compose(queue.shift())); }));
console.log(`At most about EUR ${spent().toFixed(2)} spent so far`);
