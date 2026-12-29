// Numbers a demanding player would ask about: how the fox moves.   node tools/play/feel.mjs
import { engine } from './pilot.mjs';
const { K, e } = await engine();
const [L, R, U, D, J, S, X] = [1, 2, 4, 8, 16, 32, 64];
const at = (s) => `${(s.x / 16).toFixed(1)},${(s.y / 16).toFixed(1)}`;
const fresh = () => { e.start(false, 7); for (let i = 0; i < 90; i++) e.tick(0); return e.read(); };
const run = (keys, n) => { let s; const out = []; for (let i = 0; i < n; i++) { e.tick(typeof keys === 'function' ? keys(i) : keys); s = e.read(); out.push([s.x, s.y]); } return out; };
const s0 = fresh();
let t = run(R, 40);
const full = t.findIndex((p, i) => i > 0 && p[0] - t[i - 1][0] > 2.15);
console.log('start', at(s0), '| frames to full speed', full, '| speed px/s', ((t[39][0] - t[38][0]) * 60).toFixed(0));
t = run((i) => (i < 60 ? 0 : 0), 60); 
let y0 = e.read().y; t = run(J, 60);
const top = Math.min(...t.map((p) => p[1]));
console.log('full jump', ((y0 - top) / 16).toFixed(2), 'tiles, top at frame', t.findIndex((p) => p[1] === top), ', back down at', t.findIndex((p, i) => i > 25 && p[1] >= y0 - 0.1));
run(0, 30); y0 = e.read().y; t = run((i) => (i < 3 ? J : 0), 60);
console.log('tapped jump', ((y0 - Math.min(...t.map((p) => p[1]))) / 16).toFixed(2), 'tiles');
