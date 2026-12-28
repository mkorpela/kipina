// What the generated art and music cost. One line per call, appended, so parallel runs are safe.
// The euro figures are deliberately high guesses, not a bill.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('./ledger.jsonl', import.meta.url));
export const BUDGET_EUR = 200;

export function record(entry) {
  appendFileSync(FILE, JSON.stringify({ ...entry, at: new Date().toISOString() }) + '\n');
}

export function spent() {
  if (!existsSync(FILE)) return 0;
  return readFileSync(FILE, 'utf8').split('\n').filter(Boolean).reduce((sum, line) => sum + (JSON.parse(line).eur || 0), 0);
}
