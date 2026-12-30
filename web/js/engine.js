// The bridge to the game itself, which is Blood compiled to WebAssembly (engine/*.blood).
// js/wasm.js holds the compiled bytes, so the page also works straight from a folder.
'use strict';

K.BUTTON = { LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, JUMP: 16, STRIKE: 32, DASH: 64, SPARK: 128 };
K.EV = {
  JUMPED: 1, KICKED: 2, FLARED: 3, DASHED: 4, LANDED: 5, SWUNG: 6, STRUCK: 7, BEAT: 8, HURT: 9, SPIKED: 10, DIED: 11,
  WOKE: 12, TOOK: 13, RESTED: 14, MENDED: 15, FIRED: 16, PARRIED: 17, FIGHT: 18, SLAMMED: 19, ENRAGED: 20, FREED: 21,
  ENTERED: 22, BOUNCED: 23, WARNED: 24, DAWN: 25, FLUFFED: 26, BATTED: 27, SIZZLED: 28, RUMBLED: 29, ESCAPED: 30, CLICKED: 31, LISTENED: 32,
  ECHOED: 33, LIT: 34, FIZZLED: 35, WENT_OUT: 36, PLANTED: 37, WATERED: 38, GREW: 39, PICKED: 40, GARDEN: 41, SPUN: 42, DROPPED_IN: 43,
  OFFERED: 44, CHOSE: 45, VISITED: 46, ZAPPED: 47, POPPED: 48, BLOCKED: 49, STAMPED: 50, BRIGHTER: 51, POWERED: 52, DAZZLED: 53,
  TURNED: 54, DRENCHED: 55, DRAINED: 56, CLOCKED_IN: 57, WENT_HOME: 58, CLOCKED_OUT: 59, HELD: 60, LEAKING: 62, SEALED: 63, AIRTIGHT: 64, BLOWN_OUT: 65,
  SPILLED: 61, REPELLED: 66, SPLASHED: 69, TALKED: 70, THAWED: 71, WOKE_TUULI: 72, STIRRED: 73, GAVE: 75,
  SETTLED: 77, SCATTERED: 78, GRABBED: 79, LET_GO: 80, KNOCKED: 81, SPOTTED: 82, HALTED: 83, CAUGHT: 84, BOARDING: 87,
  GREETED: 88, CRACKLED: 89, DISCHARGED: 90, FLASHED: 91, RIPENED: 92, PAID: 93, STASHED: 94,
  JOINED: 95, STAYED: 96, MATE_HURT: 97, MATE_OUT: 98, RATTLED: 99, ROCKED: 100, TOPPLED: 101, LURED: 102,
};
K.TILE = { AIR: 0, HULL: 1, SLICK: 2, LEDGE: 3, SPIKES: 4, STATIC: 5, GATE: 6, DRAFT: 7, DOOR: 8, PLATE_A: 9, PLATE_B: 10, SHUTTER_A: 11, SHUTTER_B: 12, EYE: 13, SHUTTER_EYE: 14, FLAP: 15, BULKHEAD: 16, ICE: 17, TANK: 18, SLUICE: 19, PILE: 20 };
K.MAP_W = 180;
K.MAP_H = 102;
K.VIEW_W = 400;
K.VIEW_H = 225;
// Camera rooms in screens of 30 by 17 tiles: column, row, width, height. As in engine/world.blood.
K.RECTS = [[1, 3, 1, 1], [0, 3, 1, 1], [2, 1, 1, 3], [0, 2, 2, 1], [3, 3, 2, 1], [3, 2, 2, 1], [3, 1, 2, 1], [1, 1, 1, 1], [2, 0, 1, 1], [3, 0, 1, 1],
  [2, 4, 3, 1], [5, 4, 1, 1], [5, 1, 1, 3], [4, 0, 2, 1], [0, 4, 2, 1], [0, 0, 1, 2], [1, 0, 1, 1], [2, 5, 2, 1], [4, 5, 1, 1], [0, 5, 2, 1], [5, 5, 1, 1]]
  .map(([c, r, w, h]) => ({ x: c * 480, y: r * 272, w: w * 480, h: h * 272 }));

// The first slots of what kip_read writes. As in engine/web.blood.
K.HEAD = ['x', 'y', 'vx', 'vy', 'face', 'grounded', 'sliding', 'dash', 'strike', 'aim', 'mercy', 'hp', 'maxHp', 'charge', 'mending',
  'abilities', 'taken', 'room', 'seen', 'camX', 'camY', 'frames', 'deaths', 'dead', 'spiked', 'fighting', 'freed', 'done', 'freeze',
  'resting', 'foeCount', 'shotCount', 'eventCount', 'sturdy', 'dashReady', 'flareReady', 'pod', 'heat', 'warm', 'escaped', 'nuts',
  'openA', 'openB', 'lit', 'echo', 'echoAt', 'echoX', 'echoY', 'echoHow', 'taken2', 'lamps1', 'lamps2', 'near', 'nearNth', 'nearX', 'nearY', 'seeds',
  'bed0', 'bed1', 'bed2', 'bed3', 'wave', 'round', 'layout', 'offer0', 'offer1', 'offer2', 'bright', 'stops', 'power', 'most', 'valves', 'shift', 'shiftLong', 'borrowed', 'air', 'sealed',
  'abilitiesHigh', 'press', 'settled', 'water', 'wet', 'breath', 'holding', 'thawed', 'longNight', 'gather', 'waking', 'dashX', 'dashY', 'moths', 'drained'];
K.HEAD_LEN = 160;
// How many bits are set.
K.count = (n) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
K.FOE_LEN = 13;
K.SAVE_LEN = 26;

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
    this.saveAt = e.blood_alloc(K.SAVE_LEN * 4, 16) >>> 0;
    this.hallAt = e.blood_alloc(512, 16) >>> 0;
    const tiles = e.blood_alloc(K.MAP_W * K.MAP_H, 16) >>> 0;
    e.kip_tiles(tiles, K.MAP_W * K.MAP_H);
    this.tiles = new Uint8Array(e.memory.buffer, tiles, K.MAP_W * K.MAP_H).slice();
    const marks = e.blood_alloc(512, 16) >>> 0;
    const n = e.kip_marks(marks, 512);
    const m = new Uint8Array(e.memory.buffer, marks, n * 3);
    const all = Array.from({ length: n }, (_, i) => ({ what: String.fromCharCode(m[i * 3]), col: m[i * 3 + 1], row: m[i * 3 + 2] }));
    const of = (letters) => all.filter((a) => letters.includes(a.what));
    this.finds = of('123456*+LEMnsi');
    this.stations = of('S');
    this.lamps = of('l');
    this.beds = of('g');
    this.tapes = of('R');
    [this.start41] = of('P');
    [this.post] = of('N');
    [this.wheel] = of('Q');
    this.valves = of('V');
    [this.clock] = of('C');
    this.cracks = of('A');
    [this.frost] = of('e');
    [this.pod] = of('T');
    [this.stool] = of('U');
    [this.bulb] = of('7');
    [this.locker] = of('8');
    this.parts = of('ab');
    this.purses = of('$');
  }

  tile(col, row) {
    return col < 0 || row < 0 || col >= K.MAP_W || row >= K.MAP_H ? K.TILE.HULL : this.tiles[row * K.MAP_W + col];
  }

  start(sturdy) {
    this.drop();
    this.game = this.e.kip_new(sturdy ? 1 : 0, (Date.now() & 0x7fffffff) >>> 0);
  }

  // Go on from a save. Answers false, and starts nothing, if the save makes no sense.
  load(save, seed = Date.now() & 0x7fffffff) {
    if (!Array.isArray(save) || ![8, 15, K.SAVE_LEN].includes(save.length) || save.some((n) => !Number.isInteger(n) || n < 0 || n > 0xffffffff)) return false;
    new Uint32Array(this.e.memory.buffer, this.saveAt, save.length).set(save);
    const game = this.e.kip_load(this.saveAt, save.length, seed >>> 0);
    if (!game) return false;
    this.drop();
    this.game = game;
    return true;
  }

  // Look for a way through the ship. Answers a function that goes on for some situations, and says how
  // far it has got and which places are new.
  hunt({ moves, what }) {
    const { col, row } = this.finds.find((m) => m.what === what);
    const id = this.e.kip_hunt(moves, 0, col, row);
    const room = 20000;
    const out = this.e.blood_alloc(room * 4, 16) >>> 0;
    const sheet = (n) => new Uint32Array(this.e.memory.buffer, out, n);
    return {
      goal: { col, row },
      on: (most) => {
        const n = this.e.kip_hunt_on(id, most, out, room);
        const s = sheet(n + 3);
        return { tried: s[0], known: s[1], found: !!s[2], places: s.slice(3) };
      },
      // From the start to the goal, four frames of play apart.
      way: () => { const n = this.e.kip_hunt_way(id, out, room); return Array.from(sheet(n), (p) => [p & 0xffff, p >>> 16]).reverse(); },
    };
  }

  drop() {
    if (this.game) this.e.kip_free(this.game);
    this.game = 0n;
  }

  save() {
    this.e.kip_save(this.game, this.saveAt, K.SAVE_LEN);
    return Array.from(new Uint32Array(this.e.memory.buffer, this.saveAt, K.SAVE_LEN));
  }

  tick(buttons) { this.e.kip_tick(this.game, buttons >>> 0); }

  // By tube post to another charging station, by its number.
  send(to) { return !!this.e.kip_send(this.game, to); }

  buy(item) { return !!this.e.kip_buy(this.game, item); }

  // The Warden's whistle: call the night shift out, or send it home.
  whistle(on) { return !!this.e.kip_whistle(this.game, on ? 1 : 0); }

  // What a thing on the shelf costs, in brass nuts.
  price(item) { return this.e.kip_price(item); }

  // The hall of lost parcels has just been laid out anew: copy its tiles.
  hall() {
    const n = this.e.kip_hall(this.game, this.hallAt, 512);
    const t = new Uint8Array(this.e.memory.buffer, this.hallAt, n);
    for (let i = 0; i < n; i++) this.tiles[Math.floor(i / 30) * K.MAP_W + 30 + (i % 30)] = t[i];
  }

  // The whole frame as plain objects.
  read() {
    this.e.kip_read(this.game, this.sheet, this.room);
    const f = new Float32Array(this.e.memory.buffer, this.sheet, this.room);
    const s = {};
    K.HEAD.forEach((name, i) => { s[name] = f[i]; });
    s.taken |= s.taken2 << 16;
    s.abilities |= s.abilitiesHigh << 16;
    // What floats about at the long window, and which crack it plugs, counted from one.
    s.loose = [0, 1, 2, 3].map((i) => ({ x: f[K.HEAD.length + i * 3], y: f[K.HEAD.length + i * 3 + 1], plugs: f[K.HEAD.length + i * 3 + 2] }));
    s.lamps = s.lamps1 | (s.lamps2 << 16);
    // What put the light out, whether the flash is known, and the drops of light at every lamp.
    const rest = K.HEAD.length + 12;
    s.how = f[rest];
    s.flash = f[rest + 1];
    s.glows = Array.from(f.subarray(rest + 2, rest + 34));
    s.purses = f[rest + 34];
    // Courier 17: what it is up to, where, how it holds itself, its bulbs. And the pile at the bridge.
    const m = rest + 35;
    s.mate = { how: f[m], x: f[m + 1], y: f[m + 2], face: f[m + 3] & 1 ? 1 : -1, stands: !!(f[m + 3] & 2), clings: !!(f[m + 3] & 4), dashes: !!(f[m + 3] & 8), hp: f[m + 4], mercy: f[m + 5], strike: f[m + 6], aim: f[m + 7], most: f[m + 8] };
    s.rocking = f[m + 9];
    s.down = !!f[m + 10];
    s.beds = [s.bed0, s.bed1, s.bed2, s.bed3].map((b) => ({ stage: b & 7, wet: !!(b & 8), picked: !!(b & 16) }));
    s.offers = [s.offer0, s.offer1, s.offer2];
    let at = K.HEAD_LEN;
    s.foes = [];
    for (let i = 0; i < s.foeCount; i++, at += K.FOE_LEN) {
      s.foes.push({ id: i, kind: f[at], x: f[at + 1], y: f[at + 2], vx: f[at + 3], vy: f[at + 4], face: f[at + 5], hp: f[at + 6], state: f[at + 7], clock: f[at + 8], hurt: f[at + 9], night: !!f[at + 10], daze: f[at + 11], most: f[at + 12] });
    }
    s.shots = [];
    for (let i = 0; i < s.shotCount; i++, at += 5) s.shots.push({ x: f[at], y: f[at + 1], vx: f[at + 2], vy: f[at + 3], kind: f[at + 4] });
    s.events = [];
    for (let i = 0; i < s.eventCount; i++, at += 4) s.events.push({ what: f[at], x: f[at + 1], y: f[at + 2], value: f[at + 3] });
    return s;
  }
};
