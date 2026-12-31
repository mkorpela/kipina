// Music from files, and every sound effect made on the spot with Web Audio.
'use strict';

K.Sound = class {
  constructor() {
    this.ctx = null;
    this.now = null;   // the track that should be playing
    this.decks = [];
    this.throttle = {};
    this.spots = {};   // where each track was left, to go on from there
    this.low = 1;      // music steps back while a menu is open
    this.idle = [];    // music players nobody is using
    this.held = false; // the page is hidden
  }

  // Browsers only allow sound after a click or key press, so this runs from the first one.
  wake(e) {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.out = this.ctx.createDynamicsCompressor();
      this.out.threshold.value = -14;
      this.out.ratio.value = 6;
      this.out.connect(this.ctx.destination);
      this.fx = this.ctx.createGain();
      this.fx.connect(this.out);
      this.tunes = this.ctx.createGain();
      // Under water the music comes from far away.
      this.deep = this.ctx.createBiquadFilter();
      this.deep.type = 'lowpass';
      this.deep.frequency.value = 20000;
      this.tunes.connect(this.deep).connect(this.ctx.destination);
      // A short echo gives the ship its size.
      this.echo = this.ctx.createDelay(1);
      this.echo.delayTime.value = 0.19;
      const back = this.ctx.createGain();
      back.gain.value = 0.32;
      const soft = this.ctx.createBiquadFilter();
      soft.type = 'lowpass';
      soft.frequency.value = 1500;
      this.echo.connect(soft).connect(back).connect(this.echo);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.22;
      soft.connect(wet).connect(this.fx);
      const n = this.ctx.sampleRate;
      this.hiss = this.ctx.createBuffer(1, n, n);
      const d = this.hiss.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.level();
      if (this.now) { const t = this.now; this.now = null; this.play(t); }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    // Phones let a player start by itself only once a touch has allowed that very player, so the
    // first real touch allows a few, and every track uses one of those.
    if (navigator.userActivation ? !navigator.userActivation.isActive : e?.pointerType === 'touch') return;
    while (!this.allowed && this.idle.length < 4) this.idle.push(this.newPlayer());
    if (!this.allowed) for (const p of this.idle) p.el.load();
    this.allowed = true;
    if (!this.held) for (const d of this.decks) if (d.goal && d.el.paused) d.el.play().catch(() => {});
  }

  newPlayer() {
    const el = new Audio();
    el.preload = 'auto';
    // Straight from a folder the browser will not let Web Audio touch the file, so there the
    // element's own volume does the work.
    let source = null;
    if (location.protocol.startsWith('http')) try { source = this.ctx.createMediaElementSource(el); } catch { /* the element plays by itself */ }
    return { el, source };
  }

  level() {
    if (!this.ctx) return;
    const on = K.options.mute ? 0 : 1;
    this.fx.gain.value = on * K.options.effects ** 2 * 0.9;
    this.tunes.gain.setTargetAtTime(on * K.options.music ** 2 * 0.95 * this.low, this.ctx.currentTime, 0.12);
    for (const d of this.decks) d.apply();
  }

  under(on, low) {
    // On the last bulb it is a little further away, too.
    const far = on ? 620 : low ? 1500 : 20000;
    if (!this.ctx || this.sunk === far) return;
    this.sunk = far;
    this.deep.frequency.setTargetAtTime(far, this.ctx.currentTime, on ? 0.12 : 0.3);
  }

  duck(on) { this.low = on ? 0.45 : 1; this.level(); }

  // ── Music ────────────────────────────────────────────────────────────────

  // Fade to a track. Each track also fades from its own end into its own start.
  play(name, fade = 1.6) {
    if (this.now === name) return;
    this.now = name;
    if (!this.ctx) return;
    // A track that is still fading out just comes back.
    const back = this.decks.find((d) => d.name === name && !d.goal && !d.passed && !d.over);
    for (const d of this.decks) if (d !== back) { if (d.goal) this.spots[d.name] = d.el.currentTime; d.fadeTo(0, fade); }
    if (back) back.fadeTo(1, fade);
    else if (name) this.decks.push(new K.Deck(this, name, fade, /^(title|warden|stoker|dawn)$/.test(name) ? 0 : this.spots[name]));
  }

  // Call every frame.
  tick() {
    if (!this.ctx) return;
    for (const d of [...this.decks]) d.tick();
    this.decks = this.decks.filter((d) => !d.over);
  }

  hold(on) {
    this.held = on;
    if (!this.ctx) return;
    if (on) this.ctx.suspend(); else this.ctx.resume();
    for (const d of this.decks) if (on) d.el.pause(); else d.el.play().catch(() => {});
  }

  // ── Effects ──────────────────────────────────────────────────────────────

  tone(type, from, to, time, vol, { at = 0, attack = 0.004, echo = 0 } = {}) {
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + time);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    o.connect(g).connect(this.fx);
    if (echo) g.connect(this.echo);
    o.start(t);
    o.stop(t + time + 0.02);
  }

  noise(filter, from, to, time, vol, { at = 0, q = 1, attack = 0.003, echo = 0 } = {}) {
    const t = this.ctx.currentTime + at;
    const s = this.ctx.createBufferSource();
    s.buffer = this.hiss;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(to, 20), t + time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    s.connect(f).connect(g).connect(this.fx);
    if (echo) g.connect(this.echo);
    s.start(t, Math.random() * 0.8);
    s.stop(t + time + 0.02);
  }

  // Notes one after another, in half steps from A4.
  tune(notes, gap, type, vol, time = 0.28) {
    notes.forEach((n, i) => { if (n !== null) this.tone(type, 440 * 2 ** (n / 12), 440 * 2 ** (n / 12), time, vol, { at: i * gap, echo: 1 }); });
  }

  // One bulb of the ring of nine, each a step higher.
  note(nth) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const n = [-9, -7, -5, -2, 0, 3, 5, 7, 10][nth] ?? 3;
    this.tune([n], 0, 'triangle', 0.2, 0.9);
    this.tune([n + 12], 0, 'sine', 0.09, 1.2);
    this.noise('highpass', 5200, 7600, 0.05, 0.12);
  }

  fxPlay(name) {
    if (!this.ctx || this.ctx.state !== 'running' || !K.FX[name]) return;
    const t = this.ctx.currentTime;
    if (this.throttle[name] > t) return;
    this.throttle[name] = t + 0.035;
    K.FX[name](this, 0.94 + Math.random() * 0.12);
  }
};

// One playing track.
K.Deck = class {
  constructor(sound, name, fade, from = 0) {
    this.sound = sound;
    this.name = name;
    this.player = sound.idle.pop() || sound.newPlayer();
    this.el = this.player.el;
    this.el.src = K.file(`music/${name}.mp3`);
    if (from > 6) this.el.currentTime = from;
    this.gain = 0;
    this.goal = 1;
    this.rate = 1 / fade;
    this.last = sound.ctx.currentTime;
    if (this.player.source) {
      this.node = sound.ctx.createGain();
      this.node.gain.value = 0;
      this.player.source.connect(this.node).connect(sound.tunes);
    }
    this.apply();
    this.el.play().catch(() => {});
  }

  fadeTo(goal, time) { this.goal = goal; this.rate = 1 / Math.max(time, 0.05); }

  apply() {
    if (this.node) this.node.gain.value = this.gain;
    else this.el.volume = Math.min(1, (K.options.mute ? 0 : 1) * this.gain * K.options.music ** 2 * 0.95 * this.sound.low);
  }

  tick() {
    const t = this.sound.ctx.currentTime;
    const by = (t - this.last) * this.rate;
    this.last = t;
    this.gain = this.gain < this.goal ? Math.min(this.goal, this.gain + by) : Math.max(this.goal, this.gain - by);
    this.apply();
    const left = this.el.duration - this.el.currentTime;
    if (this.goal && left < 3 && !this.passed) {
      this.passed = true;
      this.fadeTo(0, 3);
      this.sound.decks.push(new K.Deck(this.sound, this.name, 2.2));
    }
    if ((this.goal === 0 && this.gain === 0) || this.el.ended) { this.stop(); }
  }

  // Give the player back for the next track.
  stop() {
    this.over = true;
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
    this.player.source?.disconnect();
    this.node?.disconnect();
    this.sound.idle.push(this.player);
  }
};

K.FX = {
  bzzt: (s, p) => { for (let i = 0; i < 4; i++) s.tone('sawtooth', (90 + i * 23) * p, 60, 0.05, 0.16, { at: i * 0.035 }); s.noise('highpass', 2600, 7000, 0.18, 0.2, { q: 2 }); s.tone('triangle', 240 * p, 620 * p, 0.2, 0.18, { at: 0.12, echo: 1 }); },
  splash: (s, p) => { s.noise('lowpass', 2600 * p, 300, 0.5, 0.6, { echo: 1 }); s.noise('bandpass', 900, 2400, 0.3, 0.2, { q: 1.2, at: 0.05 }); s.tone('sine', 260 * p, 70, 0.22, 0.24); for (let i = 0; i < 5; i++) s.tone('sine', (480 + i * 120) * p, (820 + i * 110) * p, 0.07, 0.07, { at: 0.16 + i * 0.06 }); },
  surface: (s, p) => { s.noise('bandpass', 700 * p, 3000, 0.26, 0.34, { q: 1 }); for (let i = 0; i < 4; i++) s.tone('sine', (900 + i * 160) * p, (1300 + i * 120) * p, 0.06, 0.07, { at: 0.08 + i * 0.05 }); },
  shine: (s) => { s.tone('sine', 220, 620, 0.2, 0.12, { echo: 1 }); s.noise('highpass', 3600, 6200, 0.08, 0.07); },
  bong: (s, p) => { for (const [k, v] of [[1, 0.26], [1.52, 0.16], [2.43, 0.1], [3.9, 0.05]]) s.tone('triangle', 104 * k * p, 97 * k * p, 1.1 / k ** 0.6, v, { echo: 1 }); s.noise('lowpass', 420, 180, 0.12, 0.3); },
  hide: (s) => { s.tone('sine', 520, 130, 0.42, 0.16, { echo: 1 }); s.noise('lowpass', 900, 160, 0.34, 0.22); },
  melt: (s) => { s.noise('highpass', 3200, 6400, 1.1, 0.24, { echo: 1 }); for (let i = 0; i < 9; i++) s.tone('sine', 900 - i * 40, 1300 - i * 50, 0.07, 0.07, { at: 0.25 + i * 0.1 }); s.tone('triangle', 180, 90, 0.8, 0.12); },
  moth: (s) => s.tune([10, 14, 17, 22, 17, 26], 0.11, 'sine', 0.1, 0.9),
  flap: (s, p) => { for (let i = 0; i < 3; i++) s.noise('lowpass', 620 * p, 120, 0.16, 0.5, { at: i * 0.09 }); },
  settle: (s, p) => { s.noise('bandpass', 1600 * p, 900, 0.09, 0.09, { q: 2 }); s.tone('sine', 1040 * p, 1240 * p, 0.22, 0.05, { echo: 1 }); },
  grab: (s, p) => { s.noise('lowpass', 1300 * p, 320, 0.08, 0.32); s.tone('triangle', 330 * p, 420 * p, 0.09, 0.14); },
  bell: (s) => { for (const [f, at] of [[1046, 0], [830, 0.34]]) for (const k of [1, 2.76, 5.4]) s.tone('sine', f * k, f * k * 0.995, 1.5 / k ** 0.4, 0.15 / k, { at, echo: 1 }); },
  winding: (s) => { for (let i = 0; i < 11; i++) { s.tone('square', 700 + i * 26, 500, 0.025, 0.09, { at: i * 0.05 }); s.noise('bandpass', 2600, 1500, 0.03, 0.18, { q: 3, at: i * 0.05 }); } },
  brake: (s, p) => { s.tone('sawtooth', 2100 * p, 1500 * p, 0.42, 0.07, { echo: 1 }); s.tone('square', 1420 * p, 1050 * p, 0.46, 0.05); s.noise('bandpass', 3600, 2400, 0.4, 0.2, { q: 4 }); },
  crackle: (s) => { for (let i = 0; i < 12; i++) { s.noise('highpass', 3000, 6000, 0.03, 0.1 + i * 0.012, { q: 2, at: i * 0.06 }); s.tone('sawtooth', 110 + i * 16, 90, 0.04, 0.05 + i * 0.006, { at: i * 0.06 }); } },
  shock: (s) => { s.noise('highpass', 1600, 5200, 0.42, 0.42, { echo: 1 }); s.tone('sawtooth', 980, 60, 0.4, 0.24, { echo: 1 }); for (let i = 0; i < 6; i++) s.tone('square', 1700 - i * 200, 300, 0.05, 0.1, { at: i * 0.04 }); },
  calm: (s) => { s.tone('sine', 660, 880, 0.18, 0.12, { echo: 1 }); s.tone('sine', 990, 1320, 0.3, 0.1, { at: 0.12, echo: 1 }); },
  grumble: (s, p) => { s.tone('sawtooth', 74 * p, 92 * p, 0.3, 0.16, { attack: 0.05, echo: 1 }); s.tone('sawtooth', 88 * p, 66 * p, 0.36, 0.16, { attack: 0.05, at: 0.26, echo: 1 }); },
  tweet: (s) => { for (let i = 0; i < 14; i++) s.tone('sine', i % 2 ? 2350 : 2060, i % 2 ? 2060 : 2350, 0.07, 0.17, { at: i * 0.06, echo: 1 }); s.noise('bandpass', 2300, 2500, 0.95, 0.1, { q: 9 }); },
  pop: (s, p) => { s.noise('highpass', 4600 * p, 7800, 0.07, 0.4); s.tone('triangle', 2600 * p, 1400, 0.09, 0.14); for (let i = 0; i < 4; i++) s.tone('triangle', (3100 + i * 370) * p, 2700 + i * 300, 0.07, 0.05, { at: 0.05 + i * 0.03 }); },
  pulse: (s) => { s.tone('sine', 62, 40, 0.17, 0.34); s.noise('lowpass', 150, 70, 0.08, 0.1); },
  pulse2: (s) => { s.tone('sine', 54, 36, 0.19, 0.22); },
  ripe: (s, p) => { s.tone('sine', 780 * p, 1180 * p, 0.09, 0.07, { echo: 1 }); s.tone('sine', 1180 * p, 1560 * p, 0.12, 0.05, { at: 0.07, echo: 1 }); },
  empty: (s, p) => { s.noise('lowpass', 900 * p, 240, 0.16, 0.2); s.tone('triangle', 210 * p, 120, 0.12, 0.1); },
  gather: (s) => { s.tone('sine', 180, 1900, 0.36, 0.13, { attack: 0.2, echo: 1 }); s.noise('bandpass', 900, 5200, 0.36, 0.1, { q: 3, attack: 0.2 }); },
  flash: (s) => { s.noise('highpass', 900, 9000, 0.5, 0.5, { echo: 1 }); s.tone('sine', 1900, 220, 0.5, 0.24, { echo: 1 }); s.tone('sine', 95, 40, 0.42, 0.5); s.tune([15, 22, 27], 0.03, 'sine', 0.1, 1.3); },
  blaze: (s) => { s.tune([-9, -5, -2, 3, 7, 10, 15, 19, 22, 27], 0.075, 'triangle', 0.17, 1.2); s.tone('sine', 82, 165, 1.6, 0.28, { attack: 0.3 }); s.noise('bandpass', 500, 5200, 1.2, 0.13, { q: 1.5, attack: 0.4, echo: 1 }); },
  cable: (s) => { for (let i = 0; i < 16; i++) { s.noise('highpass', 3400, 6400, 0.025, 0.07 + (i % 3) * 0.03, { q: 2, at: i * 0.055 }); s.tone('sine', 300 + i * 46, 340 + i * 50, 0.05, 0.045, { at: i * 0.055, echo: 1 }); } },
  arrive: (s) => { s.noise('bandpass', 5200, 1200, 0.24, 0.16, { q: 2 }); s.tone('sine', 1200, 180, 0.24, 0.1); },
  hum: (s) => { s.tone('square', 98, 98, 0.9, 0.06, { attack: 0.06, echo: 1 }); s.tone('sine', 55, 110, 0.7, 0.36, { attack: 0.04 }); s.tone('sine', 49, 38, 0.2, 0.4); s.noise('lowpass', 500, 180, 0.2, 0.3); },
  blink: (s) => { s.tone('sine', 880, 1320, 0.07, 0.1, { echo: 1 }); s.tone('sine', 1100, 1650, 0.08, 0.1, { at: 0.12, echo: 1 }); },
  shiver: (s, p) => { for (let i = 0; i < 6; i++) { s.noise('bandpass', (2000 + (i % 2) * 900) * p, 1500, 0.035, 0.16, { q: 3, at: i * 0.045 }); s.tone('triangle', (1500 + (i % 2) * 300) * p, 1300, 0.03, 0.05, { at: i * 0.045 }); } },
  catches: (s) => { s.noise('lowpass', 600, 2600, 0.3, 0.3, { attack: 0.03, echo: 1 }); s.tune([-9, -5, -2, 3], 0.06, 'triangle', 0.16, 0.5); },
  step: (s, p) => s.noise('bandpass', 900 * p, 500, 0.05, 0.05, { q: 2 }),
  jump: (s, p) => { s.tone('triangle', 260 * p, 560 * p, 0.14, 0.2); s.noise('highpass', 1800, 4200, 0.09, 0.05); },
  kick: (s, p) => { s.tone('triangle', 330 * p, 700 * p, 0.13, 0.2); s.noise('bandpass', 1400, 500, 0.08, 0.22, { q: 3 }); },
  flare: (s) => { s.tone('sine', 420, 1250, 0.28, 0.2, { echo: 1 }); s.noise('bandpass', 700, 3200, 0.3, 0.2, { q: 1.2, echo: 1 }); },
  dash: (s) => { s.noise('bandpass', 500, 3800, 0.2, 0.36, { q: 1.5, echo: 1 }); s.tone('sawtooth', 190, 70, 0.18, 0.09); },
  land: (s, p) => { s.tone('sine', 150 * p, 60, 0.1, 0.24); s.noise('lowpass', 700, 200, 0.07, 0.12); },
  swing: (s, p) => s.noise('bandpass', 1500 * p, 4800 * p, 0.1, 0.2, { q: 1.4 }),
  hit: (s, p) => { s.tone('square', 240 * p, 90, 0.1, 0.16); s.noise('bandpass', 2600 * p, 900, 0.09, 0.4, { q: 2, echo: 1 }); s.tone('triangle', 1250 * p, 700, 0.13, 0.12); },
  clang: (s, p) => { for (const f of [410, 655, 1130, 1810]) s.tone('triangle', f * p, f * p * 0.98, 0.34, 0.09, { echo: 1 }); s.noise('bandpass', 3000, 1200, 0.07, 0.34, { q: 2 }); },
  beat: (s) => { s.noise('lowpass', 3200, 160, 0.4, 0.5, { echo: 1 }); s.tone('sawtooth', 320, 45, 0.34, 0.16); s.tune([12, 7, 3], 0.05, 'square', 0.05, 0.1); },
  hurt: (s) => { s.tone('sawtooth', 520, 130, 0.26, 0.22); s.tone('square', 390, 90, 0.3, 0.12, { at: 0.03 }); s.noise('bandpass', 1800, 300, 0.16, 0.3); },
  spike: (s) => { s.tone('square', 900, 160, 0.2, 0.18); s.noise('highpass', 3000, 900, 0.14, 0.26); },
  die: (s) => { s.tone('sawtooth', 440, 55, 1.1, 0.2, { echo: 1 }); s.tone('triangle', 330, 41, 1.3, 0.22, { at: 0.08, echo: 1 }); s.noise('lowpass', 1200, 80, 0.9, 0.2); },
  wake: (s) => s.tune([-9, -5, -2, 3], 0.09, 'triangle', 0.16, 0.4),
  rest: (s) => s.tune([-9, -2, 3, 7, 10], 0.1, 'sine', 0.2, 0.7),
  mend: (s) => { s.tune([3, 7, 10, 15], 0.06, 'triangle', 0.17, 0.4); s.noise('bandpass', 900, 5200, 0.35, 0.08, { q: 3 }); },
  page: (s) => { s.noise('bandpass', 2200, 5200, 0.12, 0.2, { q: 1.5 }); s.noise('bandpass', 3800, 1600, 0.12, 0.16, { q: 1.5, at: 0.12 }); s.tune([3, 10, 7, 15], 0.09, 'sine', 0.14, 0.6); },
  cell: (s) => s.tune([-2, 3, 7, 10, 15, 19], 0.07, 'triangle', 0.18, 0.6),
  gift: (s) => { s.tune([-9, -5, -2, 3, 7, 10, 15, null, 22], 0.085, 'triangle', 0.2, 0.9); s.tone('sine', 110, 220, 1.1, 0.24, { attack: 0.05 }); s.noise('bandpass', 400, 6000, 0.9, 0.14, { q: 1.4, echo: 1 }); },
  fire: (s, p) => { s.tone('square', 700 * p, 210, 0.17, 0.12, { echo: 1 }); s.noise('bandpass', 1700, 600, 0.12, 0.2, { q: 2 }); },
  parry: (s, p) => { s.tone('triangle', 1700 * p, 2500 * p, 0.2, 0.17, { echo: 1 }); s.noise('highpass', 5000, 7000, 0.08, 0.2); },
  bounce: (s, p) => s.tone('triangle', 300 * p, 820 * p, 0.16, 0.18),
  gate: (s) => { s.noise('lowpass', 900, 90, 0.5, 0.6, { echo: 1 }); s.tone('sine', 85, 38, 0.6, 0.5); s.tone('square', 130, 60, 0.24, 0.12, { at: 0.05 }); },
  slam: (s) => { s.tone('sine', 120, 28, 0.6, 0.7); s.noise('lowpass', 1500, 60, 0.5, 0.6, { echo: 1 }); s.tone('square', 85, 35, 0.24, 0.14); },
  warn: (s, p) => { s.tone('sawtooth', 92 * p, 130 * p, 0.42, 0.18, { attack: 0.08, echo: 1 }); s.tone('sawtooth', 138 * p, 195 * p, 0.42, 0.1, { attack: 0.08 }); },
  angry: (s) => { s.tone('sawtooth', 70, 210, 1.1, 0.3, { attack: 0.2, echo: 1 }); s.tone('sawtooth', 104, 300, 1.1, 0.2, { attack: 0.2 }); s.noise('bandpass', 300, 1800, 1.1, 0.3, { q: 1, attack: 0.3 }); },
  freed: (s) => { s.tone('sine', 220, 55, 2.4, 0.3, { echo: 1 }); s.tune([-9, null, -2, null, 3, null, 7, null, 10], 0.24, 'sine', 0.18, 1.8); },
  fluff: (s, p) => { s.noise('lowpass', 900 * p, 260, 0.16, 0.3); s.tone('sine', 520 * p, 760 * p, 0.12, 0.08, { echo: 1 }); },
  knocks: (s) => { for (let i = 0; i < 3; i++) { const at = 0.45 + i * 0.46; s.tone('sine', 118, 44, 0.3, 0.62, { at, echo: 1 }); s.noise('lowpass', 900, 110, 0.13, 0.55, { at, echo: 1 }); s.tone('triangle', 236, 120, 0.1, 0.14, { at }); } },
  bat: (s, p) => { s.tone('sine', 210 * p, 70, 0.2, 0.4); s.tone('triangle', 640 * p, 320, 0.12, 0.16); s.noise('bandpass', 1500, 500, 0.08, 0.3, { q: 2 }); },
  sizzle: (s) => s.noise('highpass', 3400, 6500, 0.34, 0.16, { echo: 1 }),
  rumble: (s) => { s.noise('lowpass', 160, 320, 2.2, 0.8, { attack: 0.5 }); s.tone('sawtooth', 38, 62, 2.1, 0.3, { attack: 0.5 }); },
  escape: (s) => { s.noise('lowpass', 2400, 200, 0.9, 0.5, { echo: 1 }); s.tone('sine', 220, 900, 0.5, 0.22, { echo: 1 }); },
  click: (s) => { s.tone('square', 1200, 700, 0.03, 0.14); s.tone('sine', 190, 120, 0.09, 0.3, { at: 0.02 }); },
  tick: (s) => s.tone('square', 1500, 1300, 0.025, 0.05),
  shutter: (s) => { s.noise('bandpass', 500, 1300, 0.3, 0.2, { q: 3, at: 0.04 }); s.tone('sawtooth', 80, 130, 0.28, 0.07, { at: 0.04 }); },
  listen: (s) => { s.tone('square', 900, 900, 0.05, 0.1); s.tone('sine', 300, 440, 0.4, 0.1, { at: 0.06, echo: 1 }); s.noise('bandpass', 2400, 2600, 0.4, 0.06, { q: 6, at: 0.05 }); },
  echo: (s) => { s.tune([10, 7, 10], 0.09, 'sine', 0.12, 0.4); s.tone('sine', 900, 300, 0.4, 0.07, { echo: 1 }); },
  lamp: (s) => { s.noise('highpass', 4200, 7000, 0.05, 0.24); s.tone('square', 120, 118, 0.1, 0.07); s.tune([-9, -2, 3, 10], 0.07, 'triangle', 0.17, 0.7); s.tone('sine', 220, 222, 0.9, 0.1, { at: 0.1, attack: 0.2, echo: 1 }); },
  fizz: (s) => { s.noise('highpass', 3800, 1800, 0.13, 0.13); s.tone('square', 240, 90, 0.12, 0.05); },
  plant: (s, p) => { s.noise('lowpass', 700 * p, 260, 0.1, 0.3); s.noise('lowpass', 800 * p, 260, 0.1, 0.26, { at: 0.12 }); s.tone('sine', 330, 500, 0.16, 0.1, { at: 0.2, echo: 1 }); },
  water: (s, p) => { for (let i = 0; i < 6; i++) s.tone('sine', (700 + i * 90) * p, (1100 + i * 70) * p, 0.07, 0.08, { at: i * 0.055 }); s.noise('bandpass', 2600, 1700, 0.4, 0.06, { q: 1.4 }); },
  grow: (s) => s.tune([3, 5, 7, 10, 12], 0.06, 'sine', 0.1, 0.3),
  harvest: (s) => { s.noise('bandpass', 1800, 3600, 0.08, 0.2, { q: 2 }); s.tune([3, 7, 10, 15, 19], 0.07, 'triangle', 0.17, 0.6); },
  nut: (s, p) => { s.tone('triangle', 1700 * p, 1650 * p, 0.12, 0.08); s.tone('triangle', 2550 * p, 2500 * p, 0.16, 0.06, { at: 0.04 }); },
  spin: (s) => { for (let i = 0; i < 11; i++) s.tone('square', 500 + (i % 3) * 120, 420, 0.03, 0.08, { at: i * i * 0.009 }); s.noise('lowpass', 500, 160, 0.9, 0.4); s.tone('sine', 85, 42, 0.5, 0.5, { at: 0.9 }); },
  drop: (s, p) => { s.tone('sine', 900 * p, 240, 0.24, 0.12); s.tone('sine', 130, 60, 0.12, 0.3, { at: 0.2 }); },
  offer: (s) => s.tune([-2, 3, 7, 10, null, 10, 15], 0.09, 'triangle', 0.18, 0.5),
  sticker: (s) => { s.noise('bandpass', 1200, 4200, 0.12, 0.24, { q: 2 }); s.tune([3, 7, 12, 15, 19], 0.06, 'square', 0.06, 0.3); s.tune([3, 7, 12, 15, 19], 0.06, 'triangle', 0.14, 0.5); },
  hello: (s) => { s.tone('triangle', 2093, 2093, 0.6, 0.12, { echo: 1 }); s.tone('triangle', 1568, 1568, 0.7, 0.1, { at: 0.16, echo: 1 }); },
  zap: (s, p) => { s.tone('square', 1500 * p, 500, 0.08, 0.05); s.noise('highpass', 4200, 6500, 0.06, 0.08); },
  blocked: (s, p) => { s.tone('triangle', 196 * p, 190 * p, 0.5, 0.26, { echo: 1 }); s.tone('triangle', 523 * p, 515 * p, 0.3, 0.12); s.noise('bandpass', 1300, 600, 0.07, 0.4, { q: 3 }); },
  creak: (s, p) => s.tone('sawtooth', 210 * p, 320 * p, 0.3, 0.05, { attack: 0.1 }),
  stamp: (s) => { s.tone('sine', 150, 34, 0.4, 0.6); s.noise('lowpass', 1100, 90, 0.22, 0.55); s.noise('bandpass', 700, 1900, 0.14, 0.14, { q: 4, at: 0.1 }); },
  tube: (s) => { s.noise('bandpass', 260, 4200, 0.6, 0.4, { q: 2.4, attack: 0.05, echo: 1 }); s.tone('sine', 140, 980, 0.55, 0.14, { echo: 1 }); s.tone('sine', 260, 70, 0.2, 0.4, { at: 0.62 }); s.tone('triangle', 2093, 2093, 0.5, 0.1, { at: 0.72, echo: 1 }); },
  bright: (s) => { s.tune([-9, -5, -2, 3, 7, 10, 15, 19, 22], 0.1, 'triangle', 0.18, 1.1); s.tone('sine', 110, 111, 1.8, 0.2, { attack: 0.3 }); s.noise('highpass', 3000, 8000, 1.2, 0.06, { attack: 0.5, echo: 1 }); },
  horn: (s) => { s.noise('bandpass', 1800, 1500, 0.22, 0.16, { q: 2 }); s.tone('square', 392, 392, 0.2, 0.05, { at: 0.16, echo: 1 }); s.tone('square', 311, 311, 0.34, 0.05, { at: 0.36, echo: 1 }); },
  murmur: (s) => { const f = 88 + Math.random() * 46; s.tone('sawtooth', f, f * 0.9, 0.06, 0.05); s.noise('bandpass', 1500, 1200, 0.03, 0.03, { q: 4 }); },
  move: (s) => s.tone('triangle', 620, 700, 0.05, 0.08),
  yes: (s) => s.tune([3, 10], 0.05, 'triangle', 0.12, 0.16),
  no: (s) => s.tune([3, -4], 0.05, 'triangle', 0.1, 0.14),
  whoosh: (s) => s.noise('bandpass', 300, 2400, 0.32, 0.22, { q: 1, attack: 0.08 }),
};
