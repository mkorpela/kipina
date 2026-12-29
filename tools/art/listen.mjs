// Has a model that can hear listen to every track and say what is in it.
//   node tools/art/listen.mjs <folder with mp3 files> [name ...]
// A second opinion next to measurements, not a replacement for ears.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { record, spent } from '../ledger.mjs';

const KEY = process.env.GEMINI_API_KEY;
if (!KEY) throw new Error('GEMINI_API_KEY is not set');
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const headers = { 'content-type': 'application/json', 'x-goog-api-key': KEY };
let model = process.env.KIPINA_EAR_MODEL;
if (!model) {
  const { models = [] } = await (await fetch(`${API}?pageSize=200`, { headers })).json();
  const names = models.map((m) => m.name.slice(7)).filter((n) => /^gemini/.test(n) && !/image|banana|tts|live|embed|audio|omni|robot|computer|lite/.test(n));
  console.log('can choose from', names.join(' '));
  model = names.filter((n) => /flash/.test(n)).sort((a, b) => parseFloat(b.replace(/[^\d.]/g, '')) - parseFloat(a.replace(/[^\d.]/g, '')))[0];
}
const [dir, ...only] = process.argv.slice(2);
const files = readdirSync(resolve(dir)).filter((f) => f.endsWith('.mp3') && (!only.length || only.includes(f.slice(0, -4))));
const ask = `You are a video game music supervisor. This is one looping background track. Listen to all of it and answer as JSON with these keys:
"mood" (max 12 words), "instruments" (max 12 words), "tempo" (slow, medium or fast), "energy" (1 calm to 10 frantic), "voices" (none, or say what: singing, choir, speech, and at which times),
"changes" (sudden changes, stops or silences, with times), "ending" (does it fade out, stop hard or run on), "flaws" (audible glitches, distortion, clipping, out-of-tune notes, with times, or none),
"tiring" (1 pleasant for ten minutes on repeat to 10 annoying fast), "same_tune" (a known tune whose actual melody this follows note for note closely enough that a listener would name it, or none; do not list pieces that merely share a style), "same_style" (well-known soundtracks in a similar style, or none), "fits" (which kind of game area would suit it, max 10 words).`;
const out = {};
await Promise.all([0, 1, 2, 3, 4, 5].map(async () => {
  while (files.length) {
    const f = files.shift();
    const res = await fetch(`${API}/${model}:generateContent`, {
      method: 'POST', headers, signal: AbortSignal.timeout(90_000),
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/mpeg', data: readFileSync(join(resolve(dir), f)).toString('base64') } }, { text: ask }] }], generationConfig: { responseMimeType: 'application/json' } }),
    }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (!res.ok) { console.log(f, res.status, (await res.text()).slice(0, 200)); continue; }
    const j = await res.json();
    record({ name: `listen-${f}`, model, ok: true, eur: 0.03, tokens: j.usageMetadata?.totalTokenCount });
    const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
    try { out[f.slice(0, -4)] = JSON.parse(text); } catch { out[f.slice(0, -4)] = text; }
  }
}));
writeFileSync('out/listen.json', JSON.stringify(out, null, 1));
for (const [name, o] of Object.entries(out).sort()) console.log(`\n${name}: ${typeof o === 'string' ? o : Object.entries(Array.isArray(o) ? o[0] : o).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' | ')}`);
console.log(`\nheard by ${model}. At most about EUR ${spent().toFixed(2)} spent so far`);
