// Draws the game's art with Gemini.
//
//   node tools/art/gen.mjs tools/art/<jobs>.json [name ...]
//
// A jobs file is { style, jobs: [{ name, prompt, aspect, size, refs: [name or path], plain }] }.
// Images land in art/raw/<name>.png. An image that exists is kept; delete it to draw it again.
// Every call is written to art/ledger.json, and the run stops before the budget is reached.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const RAW = join(ROOT, 'art/raw');
const LEDGER = join(ROOT, 'art/ledger.json');
const MODEL = process.env.KIPINA_IMAGE_MODEL || 'gemini-nano-banana-3';
const KEY = process.env.GEMINI_API_KEY;
const BUDGET_EUR = 200;
// A deliberately high guess per image, so the count can only overstate what was spent.
const EUR_PER_IMAGE = 0.25;
const AT_ONCE = 4;

if (!KEY) throw new Error('GEMINI_API_KEY is not set');
mkdirSync(RAW, { recursive: true });
const ledger = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : [];
const spent = () => ledger.filter((e) => e.ok).length * EUR_PER_IMAGE;

const [file, ...only] = process.argv.slice(2);
const { style = '', jobs } = JSON.parse(readFileSync(resolve(file), 'utf8'));
const pathOf = (ref) => (existsSync(join(RAW, `${ref}.png`)) ? join(RAW, `${ref}.png`) : resolve(ROOT, ref));

async function draw(job) {
  const out = join(RAW, `${job.name}.png`);
  if (existsSync(out)) return `${job.name}: kept`;
  const parts = (job.refs || []).map((ref) => ({
    inlineData: { mimeType: 'image/png', data: readFileSync(pathOf(ref)).toString('base64') },
  }));
  parts.push({ text: job.plain ? job.prompt : `${job.prompt}\n\n${style}` });
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseModalities: ['TEXT', 'IMAGE'],
      imageConfig: { aspectRatio: job.aspect || '1:1', imageSize: job.size || '1K' },
    },
  };
  for (let attempt = 1; attempt <= 4; attempt++) {
    if (spent() + EUR_PER_IMAGE > BUDGET_EUR) return `${job.name}: stopped, budget reached`;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180_000),
    }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (res.ok) {
      const json = await res.json();
      const image = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      ledger.push({ name: job.name, model: MODEL, ok: !!image, size: job.size || '1K', usage: json.usageMetadata, at: new Date().toISOString() });
      writeFileSync(LEDGER, JSON.stringify(ledger, null, 1));
      if (image) {
        writeFileSync(out, Buffer.from(image.inlineData.data, 'base64'));
        return `${job.name}: drawn (${image.inlineData.mimeType}, ${json.usageMetadata?.candidatesTokenCount ?? '?'} tokens)`;
      }
      if (attempt === 4) return `${job.name}: no image (${json.candidates?.[0]?.finishReason})`;
    } else {
      const text = (await res.text()).slice(0, 300);
      const retry = res.status === 0 || res.status === 429 || res.status >= 500;
      if (!retry || attempt === 4) return `${job.name}: failed ${res.status} ${text}`;
      await new Promise((r) => setTimeout(r, 4000 * attempt));
    }
  }
}

const todo = jobs.filter((j) => !only.length || only.includes(j.name));
const queue = [...todo];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (queue.length) console.log(await draw(queue.shift()));
}));
console.log(`${ledger.filter((e) => e.ok).length} images so far, at most about EUR ${spent().toFixed(2)}`);
