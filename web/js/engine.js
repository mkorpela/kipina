// The bridge to the game itself, which is Blood compiled to WebAssembly (engine/*.blood).
// js/wasm.js holds the compiled bytes, so the page also works straight from a folder.
'use strict';

K.BUTTON = { LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, JUMP: 16, STRIKE: 32, DASH: 64, MEND: 128 };
K.EV = {
  JUMPED: 1, KICKED: 2, FLARED: 3, DASHED: 4, LANDED: 5, SWUNG: 6, STRUCK: 7, BEAT: 8, HURT: 9, SPIKED: 10, DIED: 11,
  WOKE: 12, TOOK: 13, RESTED: 14, MENDED: 15, FIRED: 16, PARRIED: 17, FIGHT: 18, SLAMMED: 19, ENRAGED: 20, FREED: 21,
  ENTERED: 22, BOUNCED: 23, WARNED: 24, DAWN: 25,
};
K.TILE = { AIR: 0, HULL: 1, SLICK: 2, LEDGE: 3, SPIKES: 4, STATIC: 5, GATE: 6 };
K.MAP_W = 150;
K.MAP_H = 68;
K.VIEW_W = 400;
K.VIEW_H = 225;
// Camera rooms in screens of 30 by 17 tiles: column, row, width, height. As in engine/world.blood.
K.RECTS = [[1, 3, 1, 1], [0, 3, 1, 1], [2, 1, 1, 3], [0, 2, 2, 1], [3, 3, 2, 1], [3, 2, 2, 1], [3, 1, 2, 1], [1, 1, 1, 1], [2, 0, 1, 1], [3, 0, 1, 1]]
  .map(([c, r, w, h]) => ({ x: c * 480, y: r * 272, w: w * 480, h: h * 272 }));

// Slots 0 to 36 of what kip_read writes. As in engine/web.blood.
const HEAD = ['x', 'y', 'vx', 'vy', 'face', 'grounded', 'sliding', 'dash', 'strike', 'aim', 'mercy', 'hp', 'maxHp', 'charge', 'mending',
  'abilities', 'taken', 'room', 'seen', 'camX', 'camY', 'frames', 'deaths', 'dead', 'spiked', 'fighting', 'freed', 'done', 'freeze',
  'resting', 'foeCount', 'shotCount', 'eventCount', 'sturdy', 'dashReady', 'flareReady', 'pod'];

K.Engine = class {
  static async open() {
    const text = atob(K.WASM);
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return new K.Engine(instance.exports);
  }

  constructor(e) {
    this.e = e;
    if (e.__wasm_call_ctors) e.__wasm_call_ctors();
    this.game = 0n;
    this.room = 4096;
    this.sheet = e.blood_alloc(this.room * 4, 16) >>> 0;
    this.save8 = e.blood_alloc(32, 16) >>> 0;
    const tiles = e.blood_alloc(K.MAP_W * K.MAP_H, 16) >>> 0;
    e.kip_tiles(tiles, K.MAP_W * K.MAP_H);
    this.tiles = new Uint8Array(e.memory.buffer, tiles, K.MAP_W * K.MAP_H).slice();
    const marks = e.blood_alloc(256, 16) >>> 0;
    const n = e.kip_marks(marks, 256);
    const m = new Uint8Array(e.memory.buffer, marks, n * 3);
    const all = Array.from({ length: n }, (_, i) => ({ what: String.fromCharCode(m[i * 3]), col: m[i * 3 + 1], row: m[i * 3 + 2] }));
    this.finds = all.filter((a) => a.what !== 'S');
    this.pods = all.filter((a) => a.what === 'S');
  }

  tile(col, row) {
    return col < 0 || row < 0 || col >= K.MAP_W || row >= K.MAP_H ? K.TILE.HULL : this.tiles[row * K.MAP_W + col];
  }

  start(sturdy) {
    this.drop();
    this.game = this.e.kip_new(sturdy ? 1 : 0, (Date.now() & 0x7fffffff) >>> 0);
  }

  // Go on from a save. Answers false, and starts nothing, if the save makes no sense.
  load(save) {
    if (!Array.isArray(save) || save.length !== 8 || save.some((n) => !Number.isInteger(n) || n < 0 || n > 0xffffffff)) return false;
    new Uint32Array(this.e.memory.buffer, this.save8, 8).set(save);
    const game = this.e.kip_load(this.save8, 8, (Date.now() & 0x7fffffff) >>> 0);
    if (!game) return false;
    this.drop();
    this.game = game;
    return true;
  }

  drop() {
    if (this.game) this.e.kip_free(this.game);
    this.game = 0n;
  }

  save() {
    this.e.kip_save(this.game, this.save8, 8);
    return Array.from(new Uint32Array(this.e.memory.buffer, this.save8, 8));
  }

  tick(buttons) { this.e.kip_tick(this.game, buttons >>> 0); }

  // The whole frame as plain objects.
  read() {
    this.e.kip_read(this.game, this.sheet, this.room);
    const f = new Float32Array(this.e.memory.buffer, this.sheet, this.room);
    const s = {};
    HEAD.forEach((name, i) => { s[name] = f[i]; });
    let at = 40;
    s.foes = [];
    for (let i = 0; i < s.foeCount; i++, at += 10) {
      s.foes.push({ id: i, kind: f[at], x: f[at + 1], y: f[at + 2], vx: f[at + 3], vy: f[at + 4], face: f[at + 5], hp: f[at + 6], state: f[at + 7], clock: f[at + 8], hurt: f[at + 9] });
    }
    s.shots = [];
    for (let i = 0; i < s.shotCount; i++, at += 5) s.shots.push({ x: f[at], y: f[at + 1], vx: f[at + 2], vy: f[at + 3], wave: f[at + 4] > 0 });
    s.events = [];
    for (let i = 0; i < s.eventCount; i++, at += 4) s.events.push({ what: f[at], x: f[at + 1], y: f[at + 2], value: f[at + 3] });
    return s;
  }
};
