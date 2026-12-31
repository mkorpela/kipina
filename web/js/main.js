// Runs the game: the clock, the screens, saving, and what each event looks and sounds like.
'use strict';

const $ = (id) => document.getElementById(id);
const pick = (list) => list[(Math.random() * list.length) | 0];

K.options = { music: 0.75, effects: 0.8, shake: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, rumble: true, swap: false, light: 0.5, clock: false, xray: false, mute: false };

// What the player's browser remembers. Everything still works if it remembers nothing.
K.memory = {
  get(key) { try { return JSON.parse(localStorage.getItem(`kipina.${key}`)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`kipina.${key}`, JSON.stringify(value)); } catch { /* private window */ } },
};

K.App = class {
  constructor(engine, art) {
    this.engine = engine;
    this.art = art;
    this.input = new K.Input();
    this.sound = new K.Sound();
    this.painter = new K.Painter($('view'), engine, art);
    this.painter.onClonk = (sunk) => this.sound.fxPlay(sunk ? 'clang' : 'bong');
    this.pad = new K.TouchPad($('pad'), this.input);
    this.screen = null;      // the open screen, or null while playing
    this.playing = false;
    this.left = 0;
    this.last = 0;
    this.later = [];         // things to do after some steps of play
    this.tips = new Set(K.memory.get('tips') || []);
    this.stepSide = 0;
    this.met = Number(K.memory.get('met')) || 0;   // visits to Lokero
    this.lessons = new K.Lessons(this);
    this.speaker = new K.Speaker(this);
    this.backstage = new K.Backstage(this);
    this.bosses = K.memory.get('bosses') || 0;   // one bit for each guardian met
    this.told = K.memory.get('told');            // how many log pages the last ending had, or null
    Object.assign(K.options, K.memory.get('options') || {});
    K.setKeys();
    this.ways = new K.Ways(this);
    this.remember();
    this.painter.onStop = (name) => this.sound.fxPlay(name);
    this.painter.onClink = () => this.sound.fxPlay('nut');
    this.painter.onNut = () => this.sound.fxPlay('nut');
    // Every piece of the glass has its own note, each higher than the one before.
    this.painter.onBulb = (nth) => { this.sound.note(nth); this.input.rumble(0.1, 0.3, 60); };
    this.painter.onBlaze = () => { this.sound.fxPlay('blaze'); this.painter.fx.bump(3); this.input.rumble(0.5, 0.7, 500); };
    this.painter.onCalm = () => this.sound.fxPlay('calm');
    this.input.menuMode = () => !!this.screen;
    this.input.onMenu = (word) => this.menu(word);
    this.input.onDevice = () => this.device();
    if (location.hash.includes('nowords')) { K.wordless = true; document.documentElement.classList.add('wordless'); }
    K.dress();
    this.wire();
    this.device();
    this.fit();
    addEventListener('resize', () => this.fit());
    // Some phones tell their new size only a moment after they were turned.
    addEventListener('orientationchange', () => { for (const ms of [120, 500]) setTimeout(() => this.fit(), ms); });
    K.noZoom();
    document.addEventListener('visibilitychange', () => this.away(document.hidden));
    for (const type of ['pointerdown', 'keydown', 'touchend', 'click']) addEventListener(type, (e) => this.sound.wake(e), true);
    requestAnimationFrame((t) => this.loop(t));
  }

  // ── The clock ────────────────────────────────────────────────────────────

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const passed = Math.min(now - this.last, 100);
    this.last = now;
    this.input.poll();
    this.sound.tick();
    if (!this.playing) return;
    if (this.screen === 'map' && !this.travel) this.painter.pulseMap($('map-view'), now);
    if (this.screen) { this.left = 0; return; }
    const STEP = (1000 / 60) * this.painter.pace(this.now);
    this.left += passed;
    while (this.left >= STEP && !this.screen && this.playing) {
      this.left -= STEP;
      this.step();
    }
    if (this.playing) this.painter.frame(this.was, this.now, this.screen ? 1 : this.left / STEP);
  }

  step() {
    // Nobody steers inside a pipe.
    const bits = this.painter.trip ? 0 : this.input.bits();
    try { this.engine.tick(bits); } catch (e) { this.slipped(e); return; }
    this.was = this.now;
    this.now = this.engine.read();
    const s = this.now;
    s.lookUp = !!(bits & K.BUTTON.UP) && s.grounded && Math.abs(s.vx) < 0.3;
    for (const e of s.events) { this.lessons.event(e, s); this.ways.event(e, s); this.react(e, s); }
    this.lessons.step(s);
    this.speaker.step(s);
    this.painter.step(s);
    this.footsteps(s);
    this.pulse(s);
    // Shutters tick before they fall shut.
    for (const left of [s.openA, s.openB]) if (left > 0 && left < 100 && left % (left < 50 ? 10 : 20) === 0) this.sound.fxPlay('tick');
    // The nuts of a machine ring when they arrive.
    if (s.nuts > this.was.nuts && !s.events.some((e) => e.what === K.EV.PAID)) { this.sound.fxPlay('nut'); this.painter.nutPop = this.painter.time + 8; }
    for (const l of this.later) l.wait--;
    const due = this.later.filter((l) => l.wait <= 0);
    this.later = this.later.filter((l) => l.wait > 0);
    for (const l of due) l.run();
    if (s.frames % 15 === 0) { this.tipsNow(s); this.lookAround(s); this.ways.look(s); }
    this.sound.under(s.wet, K.plight(s) === 3 && !s.waking);
    if (s.frames % 6 === 0) {
      $('b-dash').hidden = !(s.abilities & 2);
      $('b-spark').classList.toggle('ready', !!s.near && (s.near !== 108 || s.charge >= (s.abilities & 128 ? 2 : 3)));
    }
  }

  // The heart of somebody who is low: heard and felt, quicker on the last bulb. It stops while anything is said.
  pulse(s) {
    const p = K.plight(s);
    if (p < 2 || s.dead || s.waking || s.freeze) { this.beat = 0; return; }
    const every = p === 3 ? 62 : 84;
    this.beat = ((this.beat || 0) + 1) % every;
    if (this.beat !== 1 && this.beat !== 13) return;
    this.sound.fxPlay(this.beat === 1 ? 'pulse' : 'pulse2');
    this.input.rumble(0, this.beat === 1 ? 0.22 : 0.12, 45);
  }

  // The rules should never stop. If they do, go on from the last save instead of freezing.
  slipped(e) {
    console.error('the rules stopped', e);
    this.engine.game = 0n; // half a step was done, so this game is left alone
    if (!this.goOn(this.saved)) { this.playing = false; this.title(); return; }
    this.note(K.SLIPPED, 480);
  }

  soon(wait, run) { this.later.push({ wait, run }); }

  footsteps(s) {
    if (!s.grounded || Math.abs(s.vx) < 1) return;
    const side = Math.floor(this.painter.stride / 34);
    if (side !== this.stepSide) { this.stepSide = side; this.sound.fxPlay('step'); if (side % 2) this.painter.fx.puff(s.x + 5 - s.vx * 2, s.y + 13, 1, 2, '#b9b4a8'); }
  }

  // ── What each event looks and sounds like ────────────────────────────────

  react(e, s) {
    if (this.meets(e, s) || this.metMate(e, s)) return;
    const E = K.EV;
    const fx = this.painter.fx;
    const p = this.painter;
    const play = (n) => this.sound.fxPlay(n);
    const feet = s.y + 14;
    const mid = s.x + 5;
    switch (e.what) {
      case E.JUMPED: play('jump'); fx.puff(mid, feet, 5); p.squash = -0.2; break;
      case E.KICKED: play('kick'); fx.puff(mid - s.face * 6, s.y + 8, 5, 2); p.squash = -0.16; break;
      case E.FLARED:
        play('flare');
        p.spin = 18;
        fx.ring(mid, feet, 22, '#ffe08a');
        fx.burst(mid, feet, 12, 2.2, ['#ffd257', '#ff9b3a', '#fff3c4'], 1.9, 0.05, 22);
        break;
      case E.DASHED:
        play('dash');
        fx.lines(mid, s.y + 7, 9, ['#9ff6ff', '#ffffff'], 5, s.face > 0 ? Math.PI : 0, 0.9);
        fx.bump(1.2);
        break;
      case E.LANDED: play('land'); fx.puff(mid, feet, 7, 9); p.squash = 0.2; break;
      case E.SWUNG: play('swing'); break;
      case E.STRUCK: {
        const warden = e.value === 3 || e.value === 6;
        play(warden || e.value === 2 || e.value === 7 ? 'clang' : 'hit');
        fx.lines(e.x, e.y, 9, ['#fff7d0', '#ffd257'], 5.5);
        fx.shards(e.x, e.y, 3, warden ? ['#8f98a3', '#c9a24c'] : ['#5f9a97', '#c4683a']);
        fx.word(pick(['POW!', 'KLANG!', 'BONK!', 'KRAK!', 'TOK!', 'WHAP!']), e.x + (Math.random() - 0.5) * 18, e.y - 18, 13);
        fx.bump(2.6);
        this.input.rumble(0.35, 0.5, 70);
        break;
      }
      case E.BEAT:
        if (e.value === 10) { // only a little one
          play('hit');
          fx.shards(e.x, e.y, 6, ['#5f9a97', '#c4683a', '#ff8a5c'], 2.4);
          fx.word(pick(['PLINK!', 'TING!', 'PIP!']), e.x, e.y - 14, 12);
          fx.bump(2);
          break;
        }
        play('beat');
        fx.shards(e.x, e.y, 14, [['#5f9a97', '#c4683a', '#d9d2c4'], ['#8af0ff', '#54606b', '#ffffff'], ['#c08a35', '#4c6470', '#e9c46a'], null, null, ['#6a5a58', '#c4683a', '#8f98a3'], null, ['#c9a24c', '#2f6f6c', '#8f98a3'], null, ['#b5653a', '#4f8d93', '#e0a06a'], null, ['#4c6470', '#c4683a', '#8ad4ff']][e.value] || ['#fff'], 3.2);
        fx.burst(e.x, e.y, 12, 2.6, ['#ffd257', '#ff8a3a', '#fff3c4'], 2.6);
        fx.ring(e.x, e.y, 34, '#fff3c4');
        fx.word(pick(['KA-BLAM!', 'KRUNCH!', 'POOF!', 'KA-CHUNK!', 'SPROING!']), e.x, e.y - 22, 18, '#fdfaf0', '#ff6a35');
        fx.bump(4.5);
        this.input.rumble(0.6, 0.6, 130);
        break;
      case E.HURT:
        play('hurt');
        play('pop');
        fx.flash = 0.3;
        fx.word(pick(['ZRRT!', 'OUCH!', 'BZZAP!', 'YIPE!']), e.x, e.y - 22, 17, '#ff5a3c');
        fx.burst(e.x, e.y, 9, 2.6, ['#ffbf3d', '#fff3c4']);
        fx.bump(6);
        this.input.rumble(1, 0.7, 210);
        if (s.lamps) this.tip('mend', K.TIP_MEND);
        break;
      case E.SPIKED:
        play(e.value ? 'sizzle' : 'spike');
        play('pop');
        fx.flash = 0.3;
        fx.word(pick(e.value ? ['HOT HOT!', 'TSSSS!', 'YEOWCH!'] : ['SPOING!', 'YEOWCH!', 'POKE!']), e.x, e.y - 22, 17, '#ff5a3c');
        fx.shards(e.x, e.y, 7, ['#fdfaf0', '#ffbf3d']);
        fx.bump(5);
        this.input.rumble(1, 0.7, 180);
        break;
      case E.DIED:
        play('die');
        play('pop');
        this.tipUntil = 0;
        $('tip').classList.remove('show');
        fx.flash = 0.6;
        fx.burst(e.x, e.y, 22, 3, e.value === 2 ? ['#d8fbff', '#8af0ff', '#ffffff'] : ['#ffbf3d', '#ff8a3a', '#fff3c4'], 2.6, 0.03, 60);
        fx.shards(e.x, e.y, 9, ['#ffe9a8', '#ffffff', '#8a97a5'], 2.6);
        fx.word(K.FELL[e.value] || '...FZZT', e.x, e.y - 24, 20, '#9fb4c4');
        fx.bump(e.value === 4 ? 11 : 7);
        this.sound.play(null, 0.7);
        this.input.rumble(1, 1, 420);
        break;
      case E.WOKE:
        this.was = s;
        fx.clear();
        play('arrive');
        this.soon(Math.max(1, s.waking - 8), () => { this.caption(this.now.room); this.music(this.now); this.ease(this.now); });
        break;
      case E.TOOK: this.took(e, s); break;
      case E.RESTED:
        play('rest');
        fx.ring(mid, s.y + 4, 46, '#ffe08a', 28);
        fx.burst(mid, s.y, 12, 1.4, ['#ffe08a', '#fff3c4'], 1.6, -0.03, 50);
        this.keep();
        this.toast('Saved', 'check');
        fx.puff(mid - 10, s.y - 14, 5, 16, '#f1ece0');
        this.tip('station', K.TIPS.find((t) => t.id === 'station').text);
        if (s.bright) this.card('tube', 50);
        break;
      case E.MENDED:
        play('mend');
        p.drink(e.value, s);
        fx.ring(mid, s.y + 6, 30, '#ffe9a0', 20);
        fx.burst(mid, s.y + 6, 8, 1.6, ['#ffe08a', '#ffb347'], 1.6, -0.04, 30);
        break;
      case E.RIPENED: if (s.hp < s.maxHp) play('ripe'); break;
      case E.PAID: p.pay(e.x, e.y, e.value); if (!e.value) { play('empty'); this.tip('empty', K.TIP_EMPTY); } break;
      case E.STASHED:
        play('harvest');
        p.pay(e.x, e.y, 15);
        fx.word(pick(['KLIRR!', 'JINGLE!', 'KA-CHING!']), e.x, e.y - 22, 20, '#ffe08a', '#7a4a20');
        fx.ring(e.x, e.y, 34, '#ffe08a', 20);
        this.keep();
        break;
      case E.FLASHED:
        play('flash');
        p.letFlash(mid, s.y + 6, e.value);
        fx.flash = 0.85;
        fx.bump(6);
        fx.word(pick(['FWASH!', 'FLASH!', 'FOOMF!']), mid, s.y - 26, 24, '#ffffff', '#2f8fc4');
        this.input.rumble(0.9, 0.9, 200);
        break;
      case E.FIRED:
        play('fire');
        fx.lines(e.x, e.y, 6, ['#ffb27a', '#fff3c4'], 4);
        if (e.value) fx.bump(3);
        break;
      case E.PARRIED:
        play('parry');
        fx.lines(e.x, e.y, 10, ['#ffffff', '#8af0ff'], 5);
        fx.word('TING!', e.x, e.y - 12, 14, '#8af0ff');
        fx.bump(1.6);
        this.input.rumble(0.2, 0.8, 60);
        break;
      case E.FIGHT:
        play('gate');
        fx.bump(6);
        this.input.rumble(0.8, 0.4, 260);
        // Its picture is shown the first time only, not on every new try.
        if (this.bosses & (1 << e.value)) this.soon(16, () => this.guardianAgain(e.value === 6));
        else {
          this.bosses |= 1 << e.value;
          K.memory.set('bosses', this.bosses);
          this.soon(20, () => this.meetGuardian(e.value === 6));
        }
        break;
      case E.SPILLED:
        play('drop');
        fx.word(e.value > 1 ? 'POP! POP! POP!' : 'POP! POP!', e.x, e.y - 48, 17, '#fdfaf0', '#c4683a');
        fx.shards(e.x, e.y - 12, 8, ['#b5653a', '#e0a06a', '#8f98a3'], 3.4);
        if (e.value > 1) p.leaveHusk(e.x, e.y, e.value & 1);
        break;
      case E.SLAMMED:
        if (e.value === 2) { // a carrier comes down
          play('land');
          fx.puff(e.x, e.y, 10, 24, '#c9c0b0');
          fx.word('WHUMP!', e.x, e.y - 34, 15);
          fx.bump(3);
          break;
        }
        play('slam');
        fx.bump(e.value ? 7 : 9);
        fx.word(e.value ? 'KRANG!' : pick(['THOOM!', 'WHUMP!']), e.x, e.y - 34, 24, '#fdfaf0', '#d8322e');
        fx.puff(e.x, e.y, 14, 44, '#c9c0b0');
        fx.shards(e.x, e.y - 3, 8, ['#8f98a3', '#5b636e'], 3);
        fx.ring(e.x, e.y, 60, '#fff3c4');
        this.input.rumble(1, 0.5, 240);
        break;
      case E.ENRAGED:
        play('angry');
        fx.flash = 0.45;
        fx.bump(9);
        fx.say(s.fighting === 2 ? K.STOKER.angry : K.WARDEN.angry, s.fighting === 2 ? 'stoker' : 'warden', 170);
        this.input.rumble(1, 1, 500);
        break;
      case E.FREED:
        play('freed');
        fx.flash = 1;
        fx.bump(10);
        fx.shards(e.x, e.y, 26, ['#8f98a3', '#dff3ff', '#c9a24c'], 4);
        this.sound.play(null, 1.4);
        this.input.rumble(1, 1, 600);
        if (e.value === 6) {
          this.soon(70, () => fx.say(K.STOKER.freed, 'stoker', 210));
          this.soon(300, () => { fx.say(K.STOKER.after, 'stoker', 250); this.music(this.now); });
          this.soon(570, () => fx.say(K.STOKER.about, 'stoker', 260));
        } else this.soon(70, () => fx.say(K.WARDEN.freed, 'warden', 260));
        this.keep();
        break;
      case E.ENTERED: this.arrive(e.value, s); this.music(s); this.keep(); this.overheard(e.value, s); this.card(e.value); break;
      case E.BOUNCED: play('bounce'); p.squash = -0.24; fx.ring(mid, feet + 6, 16, '#ffffff', 10); break;
      case E.WARNED:
        play('warn');
        if (Math.random() < 0.45) fx.say(pick((s.fighting === 2 ? K.STOKER : K.WARDEN).warn[e.value] || ['...']), s.fighting === 2 ? 'stoker' : 'warden', 62);
        break;
      case E.FLUFFED:
        play('fluff');
        fx.burst(e.x, e.y, e.value ? 34 : 10, e.value ? 1.7 : 1.2, ['#b69cff', '#e7dcff', '#8a74c4'], 1.6, 0.01, e.value ? 110 : 50);
        // A moth comes apart into dust, and that makes hardly any sound.
        if (e.value) fx.puff(e.x, e.y, 8, 12, '#8a74c4'); else fx.word(pick(['PFFT', 'FLUMP', 'FLOOF']), e.x, e.y - 14, 12, '#d9c2ff');
        break;
      case E.BATTED:
        play('bat');
        fx.word(pick(['BONK!', 'DOINK!', 'CLONK!']), e.x, e.y - 18, 15);
        fx.lines(e.x, e.y, 8, ['#fff7d0', '#ffd257'], 5);
        fx.bump(3);
        this.input.rumble(0.5, 0.4, 90);
        break;
      case E.SIZZLED: play('sizzle'); fx.puff(e.x, e.y, 4, 6, '#8d8580'); fx.burst(e.x, e.y, 5, 1.4, ['#ff8a3a', '#ffd257'], 1.6); break;
      case E.RUMBLED:
        play('rumble');
        fx.bump(7);
        this.input.rumble(0.9, 0.5, 700);
        this.note(K.RUMBLE, 260);
        this.sound.play('chimney', 0.4);
        break;
      case E.ESCAPED:
        play('escape');
        fx.word('PWOOOMF!', e.x, e.y + 14, 26, '#fdfaf0', '#ff8a35');
        fx.puff(e.x, e.y + 16, 16, 40, '#e9e2d6');
        fx.burst(e.x, e.y + 14, 20, 3, ['#ffd257', '#ff8a3a', '#fff3c4'], 2.6);
        fx.bump(6);
        this.keep();
        break;
      case E.CLICKED:
        play(e.value === 2 ? 'lamp' : 'click');
        play('shutter');
        fx.ring(e.x, e.y, 18, ['#4cbccb', '#ee6b9b', '#f3b73c'][e.value]);
        break;
      case E.LISTENED:
        play('listen');
        p.tending = 14;
        p.tapeOn = this.engine.tapes.reduce((a, b) => (Math.hypot(b.col * 16 - e.x, b.row * 16 - e.y) < Math.hypot(a.col * 16 - e.x, a.row * 16 - e.y) ? b : a));
        break;
      case E.ECHOED: play('echo'); fx.ring(s.echoX + 5, s.echoY + 7, 24, '#8af0ff'); break;
      case E.LIT: this.lit(e, s); break;
      case E.FIZZLED:
        play('fizz');
        if (!e.value) p.tending = 10;
        fx.word('fzt', mid, s.y - 14, 11, '#9fd6e6');
        this.tip('fizz', K.TIP_FIZZ);
        break;
      case E.WENT_OUT: play('fizz'); fx.puff(e.x + 4, e.y - 24, 6, 8, '#59606a'); break;
      case E.POWERED:
        play('gate');
        play('escape');
        fx.bump(8);
        fx.flash = 0.25;
        for (const d of p.doors) if (d.kind === K.TILE.BULKHEAD) { fx.word('KRR-CHUNK!', d.x + 8, d.y - 6, 20, '#fdfaf0', '#d99a2b'); fx.puff(d.x + 8, d.y + d.h, 12, 26, '#d9d2c4'); }
        this.input.rumble(0.9, 0.5, 420);
        break;
      case E.DAZZLED:
        play('parry');
        play('clang');
        fx.flash = 0.7;
        fx.bump(8);
        fx.ring(e.x, e.y + 20, 90, '#fff3c4', 26);
        fx.word('FWASH!', e.x, e.y - 34, 26, '#ffe08a', '#d8322e');
        fx.say(pick(K.WARDEN.dazzled), 'warden', 80);
        this.input.rumble(0.8, 0.8, 260);
        break;
      case E.PLANTED: play('plant'); p.tending = 18; fx.puff(e.x, e.y - 4, 6, 14, '#8a6a45'); this.toast(`${K.PLANTS[e.value].name}, planted`, 'seed'); this.keep(); break;
      case E.WATERED:
        play('water');
        p.tending = 18;
        fx.add(14, () => ({ kind: 'dot', x: e.x + (Math.random() - 0.5) * 18, y: e.y - 26, vx: (Math.random() - 0.5) * 0.6, vy: 0.4, fall: 0.12, size: 1.5, life: 20 + Math.random() * 8, color: '#7fdcff' }));
        this.keep();
        break;
      case E.GREW: if (s.room === 3) play('grow'); break;
      case E.PICKED: {
        play('harvest');
        p.tending = 18;
        const plant = K.PLANTS[e.value];
        const first = !this.was.beds[e.value].picked;
        fx.burst(e.x, e.y - 24, 18, 2, ['#ffd257', '#fff3c4', '#9cc04e'], 2.2, 0.02, 40);
        // If a sticker came with it, that has just been named.
        if (first && s.events.some((o) => o.what === E.CHOSE)) { /* said already */ } else if (first) this.note(plant.gift, 300); else this.toast('Brass nuts', 'nuts');
        this.keep();
        break;
      }
      case E.GARDEN: this.soon(60, () => this.tell([{ ...K.GARDEN_PAGE, page: 'Pinned to the captain\'s chair' }])); this.keep(); break;
      case E.SPUN:
        p.newHall();
        play('spin');
        p.tending = 14;
        fx.bump(5);
        fx.flash = 0.35;
        fx.word('SHUFFLE!', e.x, e.y - 60, 24, '#fdfaf0', '#b0508a');
        this.music(s);
        break;
      case E.DROPPED_IN: play('drop'); fx.puff(e.x, e.y, 7, 14, '#cbb9a0'); fx.ring(e.x, e.y, 22, '#ffb0d0'); break;
      case E.OFFERED: play('offer'); this.music(s); break;
      case E.CHOSE: this.chose(e.value, s); break;
      case E.TURNED: {
        play('creak');
        play('water');
        p.tending = 18;
        p.turned = { nth: e.value, at: p.time };
        fx.ring(e.x, e.y - 14, 30, '#8af0c4');
        fx.bump(3);
        this.input.rumble(0.4, 0.2, 260);
        const left = 4 - K.count(s.valves);
        if (left) fx.word(['', 'ONE LEFT!', 'TWO LEFT!', 'THREE LEFT!'][left], e.x, e.y - 50, 20, '#fdfaf0', '#1f8a86');
        if (left === 3) this.note(K.VALVED, 300);
        this.keep();
        break;
      }
      case E.DRENCHED:
        play('hurt');
        play('sizzle');
        fx.flash = 0.6;
        fx.bump(8);
        fx.word('ZZZAP!', e.x, e.y - 22, 26, '#8af0ff', '#17324a');
        fx.lines(e.x, e.y, 14, ['#8af0ff', '#ffffff'], 6);
        this.input.rumble(1, 1, 320);
        this.music(s);
        break;
      case E.DRAINED: play('escape'); fx.word('GLUG GLUG!', e.x, e.y - 56, 24, '#fdfaf0', '#1f8a86'); this.music(s); this.keep(); this.note(K.DRAINED, 420); break;
      case E.CLOCKED_IN:
        play('stamp');
        play('horn');
        p.tending = 18;
        fx.bump(5);
        fx.word('KA-CHING!', e.x, e.y - 60, 24, '#fdfaf0', '#a8302a');
        this.music(s);
        break;
      case E.WENT_HOME: fx.puff(e.x, e.y, 9, 20, '#d9c2a4'); fx.ring(e.x, e.y, 20, '#ffe08a'); break;
      case E.CLOCKED_OUT:
        play('hello');
        play('bright');
        fx.flash = 0.35;
        fx.word('DRRRING!', e.x, e.y - 50, 28, '#fdfaf0', '#c98a1f');
        this.input.rumble(0.5, 0.8, 500);
        this.music(s);
        this.keep();
        if (e.value) this.prize('card'); else this.toast('Overtime', 'nuts');
        break;
      case E.LEAKING:
        play('escape');
        play('zap');
        fx.bump(7);
        fx.flash = 0.3;
        fx.word('CRRRACK!', e.x + 30, e.y - 30, 26, '#e6f4ff', '#3a3f86');
        this.input.rumble(0.8, 0.4, 400);
        this.note(K.LEAK, 360);
        this.music(s);
        break;
      case E.SEALED: {
        let left = 0;
        for (let i = 0; i < 3; i++) if (!(s.sealed & (1 << i))) left++;
        play('sizzle');
        play('stamp');
        fx.ring(e.x, e.y, 34, '#ffb36b');
        fx.burst(e.x, e.y, 18, 2.4, ['#ffd257', '#ff9b3a', '#ffffff'], 2, 0, 34);
        fx.bump(4);
        if (left) fx.word(left === 1 ? 'ONE LEFT!' : 'TWO LEFT!', e.x, e.y - 30, 20, '#fdfaf0', '#3a3f86');
        this.input.rumble(0.4, 0.4, 160);
        break;
      }
      case E.BLOWN_OUT:
        play('hurt');
        play('whoosh');
        play('escape');
        fx.flash = 0.6;
        fx.bump(9);
        fx.word('WHOOOSH!', e.x, e.y - 22, 28, '#e6f4ff', '#3a3f86');
        this.note(K.BLOWN, 380);
        fx.lines(e.x, e.y, 18, ['#dff3ff', '#ffffff'], 7);
        this.input.rumble(1, 1, 360);
        this.music(s);
        break;
      case E.AIRTIGHT: play('gate'); play('bright'); this.music(s); this.keep(); this.prize('dust'); if (!s.done) this.speaker.say('tight'); break;
      case E.HELD:
        play('parry');
        play('lamp');
        fx.flash = 0.5;
        fx.ring(mid, s.y + 6, 60, '#ffe08a', 30);
        fx.word('OVERTIME!', e.x, e.y - 34, 24, '#ffe08a', '#a8302a');
        break;
      case E.VISITED: this.soon(4, () => this.shop()); break;
      case E.ZAPPED: play('zap'); break;
      case E.POPPED: fx.burst(e.x, e.y, 5, 1.6, ['#ffd257', '#fff3c4'], 1.5, 0, 14); break;
      case E.BLOCKED:
        play(e.value === 7 ? 'blocked' : 'bat');
        fx.word(e.value === 7 ? pick(K.DOORMAN) : pick(['TOK!', 'DONK!']), e.x, e.y - 22, 14, '#e6eef2');
        fx.lines(e.x, e.y, 8, ['#ffffff', '#c9d1d6'], 5);
        fx.bump(2.4);
        this.input.rumble(0.5, 0.2, 80);
        break;
      case E.STAMPED:
        play('stamp');
        p.stampInk(e.x, e.y);
        fx.bump(5);
        fx.word(pick(['KA-THUNK!', 'STOMP!', 'KER-CHUNK!']), e.x, e.y - 40, 17);
        fx.puff(e.x, e.y, 10, 34, '#c9c0b0');
        this.input.rumble(0.7, 0.2, 120);
        break;
      case E.BRIGHTER:
        play('bright');
        fx.ring(mid, s.y + 6, 90, '#ffe08a', 44);
        fx.burst(mid, s.y, 30, 3, ['#ffe08a', '#8af0c4', '#ff9be0'], 2.4, -0.02, 70);
        this.tipUntil = 0;
        if (e.value === 1) this.card('tube', 110); else this.note(K.BRIGHTER[e.value], 520);
        this.keep();
        break;
      case E.DAWN:
        this.keep();
        // A visit, unless the ending was never seen to its end or the whole log has been found since.
        if (e.value && this.told !== null && !this.owed(s)) fx.say(pick(K.WARDEN.visit), 'warden', 230); else this.soon(12, () => this.ending(s));
        break;
    }
  }

  // What the loudspeakers have to say about a room.
  overheard(room, s) {
    const say = (id) => this.speaker.say(id);
    if (s.done) { say('morning'); if (room === 3) say('water'); if (room === 13) this.soon(150, () => say('again')); return; }
    if (room === 13 && s.abilities & 4 && !s.freed && !this.hatchTold) { this.hatchTold = true; this.soon(40, () => this.note(this.goal(this.now), 480, K.goalDemo(this.now))); }
    if (room === 13) { this.soon(150, () => say('knock')); if (s.moths) this.soon(400, () => say('shadow')); }
    if (room === 2 && s.abilities & 4) say('dent');
    if (!s.sturdy && [6, 8, 10].includes(room)) say('night');
    if (room === 10 && s.warm) return;
    if (room === 17 && !s.drained) say('bilge');
    if (room === 18 && !(s.abilities & 524288)) say('clocking');
    if (room === 19 && !(s.abilities & 1048576)) say('window');
    if (room === 4) say('bus');
    say({ 3: 'roses', 5: 'quiet', 8: 'back', 10: 'heating' }[room]);
  }

  // A lamp is burning again.
  lit(e, s) {
    const fx = this.painter.fx;
    this.sound.fxPlay('lamp');
    this.painter.tending = 16;
    fx.lines(s.x + 5, s.y + 2, 7, ['#8af0ff', '#ffffff'], 4);
    fx.ring(e.x + 4, e.y - 20, 54, '#ffe08a', 30);
    fx.burst(e.x + 4, e.y - 20, 14, 1.8, ['#ffd257', '#fff3c4'], 1.8, -0.02, 44);
    this.input.rumble(0.2, 0.6, 120);
    const n = K.count(s.lamps);
    this.painter.pour(e.value, n);
    if (n === 1) this.note(K.FIRST_LAMP, 300, 'drop');
    if (!s.done) this.speaker.say({ 1: 'first', 5: 'five', 14: 'fourteen' }[n]);
    this.keep();
  }

  // A parcel was opened.
  chose(what, s) {
    const fx = this.painter.fx;
    const it = K.STICKERS[what];
    this.sound.fxPlay('sticker');
    fx.ring(s.x + 5, s.y + 4, 46, it.color, 26);
    fx.burst(s.x + 5, s.y, 20, 2.6, [it.color, '#ffffff'], 2.2, 0, 40);
    this.keep();
    this.music(s);
    if (what > 5) return;
    const own = K.STICKERS.slice(0, 6).filter((_, i) => s.abilities & (1024 << i)).length;
    if (own === 1) this.soon(24, () => this.tell([{ ...K.FIRST_STICKER, demo: it.demo, gift: true, boom: K.FIRST_STICKER.sound, head: it.name, text: `${it.text} ${K.FIRST_STICKER.text}` }]));
    else this.note(`${it.name}: ${it.text}`, 300, it.demo);
  }

  took(e, s) {
    const f = this.engine.finds[e.value];
    const fx = this.painter.fx;
    fx.ring(e.x, e.y, 46, '#ffe08a', 26);
    fx.burst(e.x, e.y, 20, 2.6, ['#ffe08a', '#ffffff', '#ff9b3a'], 2.2, 0, 40);
    this.keep();
    if (f.what === '*') {
      this.sound.fxPlay('page');
      const n = this.pages(s);
      this.soon(16, () => this.tell([{ ...K.PAGES[n - 1], page: this.pageName(n) }]));
    } else if (f.what === '+') {
      this.sound.fxPlay('cell');
      this.toast('One more bulb', 'cell');
    } else if (f.what === 'n') {
      this.toast('Brass nuts', 'nuts');
    } else if (f.what === 's') {
      this.sound.fxPlay('cell');
      this.note('A seed! There is soil waiting in the Greenhouse.', 260, 'seed');
    } else if (K.PAPERS[f.what]) {
      this.sound.fxPlay('page');
      this.soon(16, () => this.tell([{ ...K.PAPERS[f.what], page: 'Not in the log' }]));
    } else {
      this.sound.fxPlay('gift');
      this.input.rumble(0.4, 0.8, 300);
      const gift = K.GIFTS[f.what];
      this.art.get(gift.art);
      this.soon(20, () => this.tell([{ ...gift, head: gift.name, boom: gift.sound, gift: true }], () => {
        this.close();
        // The nose is for the map, so there it goes to work at once.
        if (f.what === 'i') { this.mapFrom = null; this.map(); }
        if (!(f.what <= 3)) return;
        // Where to go with it, and what the ship thinks of that.
        this.note(this.goal(this.now), 460, K.goalDemo(this.now));
        this.speaker.say({ 1: 'climb', 2: 'post', 3: 'singing' }[f.what]);
      }));
    }
  }

  // Something that was won rather than found.
  prize(what) {
    const it = K.PRIZES[what];
    this.art.get(it.art);
    this.soon(70, () => { this.sound.fxPlay('gift'); this.tell([{ ...it, head: it.name, boom: it.sound, gift: true }]); });
  }

  pageName(n) { return n === 8 ? 'Not in the log. In the fox.' : `Page ${n} of 8`; }

  has(s, letter) { return this.engine.finds.some((f, i) => f.what === letter && s.taken & (1 << i)); }

  pages(s) { return this.engine.finds.filter((f, i) => f.what === '*' && s.taken & (1 << i)).length; }

  music(s) {
    const t = s.fighting ? (s.fighting === 2 ? 'stoker' : 'warden')
      : s.heat || s.air ? 'chimney'
        : s.shift ? 'parcels'
        : s.freed && s.room === 9 ? null : K.ROOMS[s.room].music;
    this.sound.play(t);
  }

  guardianAgain(stoker) {
    if (!this.now.fighting) return;
    this.sound.play(stoker ? 'stoker' : 'warden', 0.5);
    this.sound.fxPlay('angry');
    this.painter.fx.say((stoker ? K.STOKER : K.WARDEN).meet, stoker ? 'stoker' : 'warden', 80);
  }

  meetGuardian(stoker) {
    const [art, name, tune, who, words] = stoker ? ['boss-stoker', 'The Stoker', 'stoker', 'stoker', K.STOKER.meet] : ['boss', 'The Warden', 'warden', 'warden', K.WARDEN.meet];
    this.art.get(art).then(() => {
      if (!this.playing) return;
      // Paused while the picture was on its way: wait for the game to go on.
      if (this.screen) { this.soon(1, () => this.meetGuardian(stoker)); return; }
      if (!this.now.fighting) return;
      $('boss-art').src = K.file(`art/${art}.webp`);
      $('boss-name').textContent = name;
      this.open('boss');
      this.sound.play(tune, 0.5);
      this.sound.fxPlay('angry');
      const done = () => {
        clearTimeout(this.bossTimer);
        if (this.screen !== 'boss') return;
        this.close();
        if (document.hidden) { this.pause(); return; }
        this.painter.fx.say(words, who, 90);
      };
      this.bossTimer = setTimeout(done, 2100);
      this.bossDone = done;
    });
  }

  // ── Little texts over the game ───────────────────────────────────────────

  // Name a room when it is new, or when it has been a while: not at every step through a doorway.
  arrive(room, s) {
    const last = this.lastIn[room];
    if (last === undefined || s.frames - last > 90 * 60) this.caption(room);
    this.lastIn[this.was.room] = this.lastIn[room] = s.frames;
  }

  caption(room) {
    const c = $('caption');
    c.querySelector('b').textContent = K.ROOMS[room].name;
    c.querySelector('span').textContent = (this.now?.done && K.ROOMS[room].after) || K.ROOMS[room].line;
    c.classList.remove('show');
    void c.offsetWidth;
    c.classList.add('show');
    this.captionUntil = this.painter.time + 252;
  }

  // `pic` is one from the atlas, or the name of a symbol.
  toast(text, pic) {
    const t = $('toast');
    const w = document.createElement('span');
    w.textContent = text;
    t.replaceChildren(...(pic ? [K.ATLAS[pic] ? this.icon(pic) : K.glyph(pic)] : []), w);
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
  }

  // A tip shows once in a lifetime, for long enough to read.
  tip(id, text, pic = K.TIP_PICTURES[id]) {
    if (this.tips.has(id) || this.tipUntil > this.painter.time || this.speaker.id) return;
    this.tips.add(id);
    K.memory.set('tips', [...this.tips]);
    this.note(text, 380, pic);
  }

  // A longer remark, in the same place as the tips.
  // `pic` is a little loop or a picture that says the same without them.
  note(text, time, pic) {
    this.speaker.yield();
    this.tipText = text;
    this.tipPic = !pic ? null : K.DEMOS[pic] ? K.demoCanvas(pic, this) : this.icon(pic);
    this.fillTip();
    $('tip').classList.add('show');
    // Where it ends, for what is drawn at the same place.
    this.painter.noteEnds = $('tip').offsetTop + $('tip').offsetHeight;
    this.tipUntil = this.painter.time + time;
  }

  fillTip() {
    const w = document.createElement('span');
    w.append(...this.rich(this.tipText));
    $('tip').replaceChildren(...(this.tipPic ? [this.tipPic] : []), w);
  }

  tipsNow(s) {
    if (this.tipUntil && this.painter.time > this.tipUntil) { $('tip').classList.remove('show'); this.tipUntil = 0; this.painter.noteEnds = 0; }
    // One thing at a time: these come up in a place, and can wait until no sign is there.
    if (this.painter.lesson) return;
    const c = s.x / 16;
    const r = s.y / 16;
    for (const t of K.TIPS) {
      if (t.from && t.room === s.room && c >= t.from[0] && c <= t.to[0] && r >= t.from[1] && r <= t.to[1]) this.tip(t.id, t.text);
    }
  }

  // Text with {jump} and the like turned into little key caps.
  rich(text) {
    return text.split(/(\{\w+\})/).filter(Boolean).map((part) => {
      const m = part.match(/^\{(\w+)\}$/);
      if (!m) return document.createTextNode(part);
      const k = document.createElement('kbd');
      k.textContent = this.input.name(m[1]);
      return k;
    });
  }

  // ── Saving ───────────────────────────────────────────────────────────────

  keep() { this.saved = this.engine.save(); K.memory.set('save', this.saved); }

  start(sturdy) {
    this.engine.start(sturdy);
    this.met = 0;
    K.memory.set('met', 0);
    this.lessons.reset();
    this.speaker.reset();
    this.forget();
    this.hatchTold = false;
    this.bosses = 0;
    K.memory.set('bosses', 0);
    this.told = null;
    K.memory.set('told', null);
    this.falls = [];
    K.memory.set('eased', 0);
    this.begin();
  }

  goOn(save) {
    if (!this.engine.load(save)) return false;
    this.begin();
    return true;
  }

  // Change between Brave and Gentle in the middle of a game. The save holds it as one bit.
  courage(gentle) {
    const save = this.engine.save();
    save[7] = gentle ? save[7] | 1 : save[7] & ~1;
    if (this.goOn(save)) this.toast(gentle ? 'Gentle: seven bulbs' : 'Brave: four bulbs', 'bulb1');
  }

  // Whoever falls often on a touch screen is offered the gentle way, once in a game.
  ease(s) {
    // Travelling by tube post wakes the fox up too. That is no fall.
    if (s.deaths === this.fallen) return;
    this.fallen = s.deaths;
    this.falls = (this.falls || []).filter((at) => s.frames - at < 5 * 3600 && at <= s.frames);
    this.falls.push(s.frames);
    if (this.falls.length < 3 || s.sturdy || this.input.device !== 'touch' || K.memory.get('eased')) return;
    K.memory.set('eased', 1);
    this.open('ease');
  }

  begin() {
    this.now = this.engine.read();
    this.was = this.now;
    this.fallen = this.now.deaths;
    this.playing = true;
    this.later = [];
    this.painter.fx.clear();
    this.painter.idle = 0;
    this.painter.ink = [];
    Object.assign(this.painter, { pet: null, melted: this.now.thawed ? 1 : 0, tuuliAt: 'post', wokeUp: 0, stirred: null, floats: undefined, looseWas: null, stops: null, trip: null, eyes: null });
    this.painter.lights = [];
    this.painter.newHall();
    Object.assign(this.painter, { loot: [], junk: [], hung: null, pulse: null, dark: undefined, darkIn: undefined, reach: undefined, blaze: 0, burst: null, end: null, over: [] });
    Object.assign(this.painter, { hadNuts: false, bulbs: undefined, wentOut: undefined, wentOn: undefined, held: undefined, thought: null, shows: null });
    this.ways.recall();
    this.speaker.clear();
    $('tip').classList.remove('show');
    if (this.painter) this.painter.noteEnds = 0;
    this.tipUntil = 0;
    this.close();
    this.keep();
    this.lastIn = { [this.now.room]: this.now.frames };
    this.caption(this.now.room);
    this.music(this.now);
    if (K.STEAM[this.input.kind]) this.tip('steam', K.STEAM_TIP[this.input.kind === 'steamDesk' ? 0 : 1]);
    this.painter.frame(this.now, this.now, 1);
    if (document.hidden) this.pause();
  }

  quit() {
    this.keep();
    this.playing = false;
    this.engine.drop();
    this.title();
  }

  // ── Screens ──────────────────────────────────────────────────────────────

  open(id) {
    // A screen that opens in the middle of play must not take a tap that was meant for Jump.
    if (this.playing && !this.screen && this.input.device === 'touch') {
      document.body.classList.add('fresh');
      clearTimeout(this.freshly);
      this.freshly = setTimeout(() => document.body.classList.remove('fresh'), 350);
    }
    for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
    if (id !== 'map') this.travel = null;
    $('map').classList.toggle('travel', id === 'map' && !!this.travel);
    this.screen = id;
    this.input.grab = null;
    this.pad.letGo();
    this.sound.duck(this.playing && ['pause', 'map', 'log', 'book', 'card', 'how', 'options'].includes(id));
    document.body.classList.toggle('open', true);
    const first = $(id).querySelector('.first:not([hidden])') || $(id).querySelector('button:not([hidden])');
    first?.focus({ preventScroll: true });
  }

  close() {
    for (const el of document.querySelectorAll('.screen')) el.hidden = true;
    this.travel = null;
    this.screen = null;
    this.sound.duck(false);
    this.input.hush();
    document.body.classList.toggle('open', false);
    this.covered();
    document.activeElement?.blur?.();
  }

  // Run something that needs every picture, once they are all here.
  whenDrawn(run) {
    if (this.art.whole) { run(); return; }
    $('loading').hidden = false;
    this.art.rest.then(() => { $('loading').hidden = true; run(); }, () => failed(K.NO_PICTURES));
  }

  made() {
    $('made-played').textContent = K.BACKSTAGE.played;
    $('made-wrong').textContent = K.BACKSTAGE.wrong;
    const list = $('made-list');
    list.innerHTML = '';
    for (const [what, how] of K.BACKSTAGE.list) {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = what;
      dd.textContent = how;
      list.append(dt, dd);
    }
    $('o-xray').checked = K.options.xray;
    this.backstage.open();
  }

  title() {
    K.label($('mute'), K.options.mute ? 'mute' : 'sound', K.options.mute ? 'Turn sound on' : 'Turn sound off');
    $('full').hidden = !matchMedia('(pointer: coarse)').matches || !(document.fullscreenEnabled || K.barred());
    $('go-on').hidden = !this.savedGame();
    $('go-on').classList.toggle('first', !$('go-on').hidden);
    this.open('title');
    this.sound.play('title');
    window.KIPINA?.look();   // is there a newer version?
  }

  // The game that would be lost, as a small picture with a line through it.
  replacing() {
    const old = this.savedGame();
    $('replace').hidden = !old;
    if (!old) return;
    const c = $('replace-pic');
    const g = c.getContext('2d');
    const { width: w, height: h } = c;
    const room = old.length > 4 ? old[4] : 1;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#14303d';
    g.fillRect(0, 0, w, h);
    const k = w / 2920;
    K.RECTS.forEach((r, i) => { const known = room & (1 << i); g.fillStyle = known ? '#5f9fb8' : '#22384a'; g.fillRect((r.x + 34) * k, (r.y + 34) * k, (r.w - 28) * k, (r.h - 28) * k); });
    if (this.art.images.sprites) { const [x, y, sw, sh] = K.ATLAS.idle1; g.drawImage(this.art.images.sprites, x, y, sw, sh, w * 0.4, h * 0.1, h * 0.84 * (sw / sh), h * 0.84); }
    g.lineCap = 'round';
    for (const [color, wide] of [['#0a0c15', 13], ['#f0402c', 7]]) { g.strokeStyle = color; g.lineWidth = wide; for (const [x0, x1] of [[0.12, 0.88], [0.88, 0.12]]) { g.beginPath(); g.moveTo(w * x0, h * 0.12); g.lineTo(w * x1, h * 0.88); g.stroke(); } }
  }

  savedGame() {
    const s = K.memory.get('save');
    return Array.isArray(s) && [8, 15, K.SAVE_LEN].includes(s.length) ? s : this.saved || null;
  }

  // Show comic panels one after another, then call `done`.
  tell(panels, done = () => this.close(), skippable = false) {
    this.story = { panels, at: 0, done };
    $('skip').hidden = !skippable;
    for (const p of panels) if (p.art) this.art.get(p.art);
    this.panel();
    this.open('story');
  }

  panel() {
    const { panels, at } = this.story;
    const p = panels[at];
    const fig = $('panel');
    if (p.hush) this.sound.play(null, 2);
    if (p.knock) this.sound.fxPlay('knocks');
    fig.className = p.letter ? 'letter' : p.page ? 'page' : p.gift ? 'gift' : p.knock ? 'knock' : p.aside ? 'aside' : '';
    $('story').dataset.kind = fig.className;
    $('story').scrollTop = 0;
    fig.hidden = true;
    const show = () => {
      if (!this.story || this.story.panels[this.story.at] !== p) return;
      fig.hidden = false;
      $('panel-art').hidden = !!p.letter;
      if (p.art) { $('panel-art').src = K.file(`art/${p.art}.webp`); $('panel-art').alt = ''; }
      $('boom').textContent = p.boom || '';
      const cap = $('panel-text');
      cap.innerHTML = '';
      if (p.head) { const h = document.createElement('h2'); h.textContent = p.head; cap.append(h); }
      if (p.letter) K.LETTER.forEach((line) => { const q = document.createElement('p'); q.textContent = line; cap.append(q); });
      else { const q = document.createElement('p'); q.append(...this.rich(p.text)); cap.append(q); }
      if (p.demo) cap.append(K.demoCanvas(p.demo, this));
      if (p.page) { const q = document.createElement('small'); q.textContent = p.page; cap.append(q); }
      K.label($('next'), 'play', at < panels.length - 1 ? 'Next' : p.last || 'Go on');
    };
    if (p.art) this.art.get(p.art).then(show); else show();
  }

  nextPanel() {
    if ($('panel').hidden) return;
    const st = this.story;
    this.sound.fxPlay('page');
    if (++st.at < st.panels.length) { this.panel(); return; }
    this.story = null;
    st.done();
  }

  ending(s) {
    this.sound.play('dawn', 2.5);
    const pages = this.pages(s);
    const panels = [...K.ENDING];
    panels.splice(-1, 0, K.ENDING_17);
    if (pages === 8) {
      const words = K.SECRET.text;
      panels.push({ ...K.SECRET, text: this.has(s, 'M') ? words.replace('We are keeping', `${K.SECRET_UNTO}We are keeping`) : words });
    }
    panels.push(...K.OUTSIDE);
    this.tell(panels, () => this.theEnd(s, pages));
  }

  // The last letter is still to be read: the log is whole now, and was not at the last ending.
  owed(s) { return !!s.done && this.told !== null && this.told < 8 && this.pages(s) === 8; }

  goal(s) { return this.owed(s) ? K.GOAL_LOG : K.goal(s); }

  theEnd(s, pages) {
    this.told = pages;
    K.memory.set('told', pages);
    const secs = Math.floor(s.frames / 60);
    const two = (n) => String(n).padStart(2, '0');
    const time = secs >= 3600 ? `${Math.floor(secs / 3600)}:${two(Math.floor(secs / 60) % 60)}:${two(secs % 60)}` : `${Math.floor(secs / 60)}:${two(secs % 60)}`;
    $('end-time').textContent = time;
    $('end-share').textContent = `${this.share(s)}%`;
    $('end-falls').textContent = s.deaths;
    const missing = 8 - pages;
    $('end-hint').textContent = missing ? K.SECRET_HINT.replace('{n}', missing === 1 ? 'one page' : `${missing} pages`) : '';
    $('end-hint').hidden = !missing;
    $('end-credits').textContent = K.CREDITS;
    this.open('end');
  }

  // How much of the ship has been seen to, in percent: finds, machines freed, lamps, stickers, garden, shop,
  // and everything that somebody gives.
  share(s) {
    const lit = (bits, n) => Array.from({ length: n }, (_, i) => (bits >> i) & 1).reduce((a, b) => a + b, 0);
    const finds = this.engine.finds.length;
    const lamps = this.engine.lamps.length;
    const got = lit(s.taken, finds) + lit(s.lamps, lamps) + lit(s.abilities >> 10, 6) + lit(s.abilities >> 6, 4) + lit(s.abilities >> 18, 7) + lit(s.abilities >> 27, 2) + (s.abilities >>> 31) + s.beds.filter((b) => b.picked).length + (s.warm ? 1 : 0) + (s.freed ? 1 : 0);
    return Math.floor((got / (finds + lamps + 26)) * 100);
  }

  // At a charging station the tube post goes to every other one that has been used.
  posts(s) { return s.bright && s.resting && s.grounded && !s.fighting ? this.engine.stations.map((_, i) => i).filter((i) => s.stops & (1 << i) && i !== s.pod) : []; }

  // `leave` is from inside a station: then it is the timetable of the tube post.
  map(leave) {
    const s = this.now;
    const posts = this.posts(s);
    // Only the nose knows where. The words are for everybody.
    this.painter.mapGoal = !this.has(s, 'i') ? null : this.owed(s) ? [111, 14] : K.goalAt(s, this.engine);
    if (leave && posts.length) { this.openTravel(posts); return; }
    this.open('map');
    const c = $('map-view');
    const box = c.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.max(1, Math.round(box.width * d));
    c.height = Math.max(1, Math.round(box.height * d));
    document.body.dataset.news = '';
    this.painter.drawMap(c, s);
    const words = document.createElement('span');
    words.append(...this.rich(this.goal(s)));
    const demo = K.goalDemo(s);
    $('map-goal').replaceChildren(...(demo ? [K.demoCanvas(demo, this)] : []), words);
    // What has been found, as pictures with numbers. Whoever cannot see them hears the words.
    const count = (pic, n, all, says) => {
      const e = document.createElement('span');
      const w = document.createElement('b');
      w.textContent = `${n}/${all}`;
      w.setAttribute('aria-label', `${says}: ${n} of ${all}`);
      e.append(this.icon(pic), w);
      return e;
    };
    $('map-count').replaceChildren(count('lantern', K.count(s.lamps), this.engine.lamps.length, 'Lamps lit'), count('page', this.pages(s), 8, 'Log pages'));
  }

  // What to call a charging station: its room, and which one if there are two.
  stopName(i) {
    const { stations } = this.engine;
    const room = (m) => K.RECTS.findIndex((r) => m.col * 16 >= r.x && m.col * 16 < r.x + r.w && m.row * 16 >= r.y && m.row * 16 < r.y + r.h);
    const at = stations[i];
    const twin = stations.find((m) => m !== at && room(m) === room(at));
    const which = !twin ? '' : twin.row !== at.row ? (at.row < twin.row ? ', top' : ', middle') : at.col < twin.col ? ', west' : ', east';
    return K.ROOMS[room(at)].name + which;
  }

  // Off by tube post: into the hatch, up the pipe, and out of the other one.
  send(i) {
    if (this.painter.trip || !this.posts(this.now).includes(i)) return;
    const { stations } = this.engine;
    this.travel = null;
    this.close();
    this.sound.fxPlay('tube');
    this.painter.fx.word('FWOOMP!', this.now.x + 5, this.now.y - 40, 22);
    this.soon(this.painter.travel(stations[this.now.pod], true), () => {
      if (!this.engine.send(i)) return;
      this.lessons.learn('tube');
      this.now = { ...this.engine.read(), lookUp: false };
      this.was = this.now;
      this.painter.fx.clear();
      this.painter.fx.flash = 0.6;
      if (this.painter.stops) this.painter.stops[i] = 1;
      this.painter.travel(stations[i], false);
      this.sound.fxPlay('tube');
      this.caption(this.now.room);
      this.music(this.now);
      this.keep();
    });
  }

  // Lokero's shelf.
  shop(words) {
    const s = this.now;
    if (!words) {
      // Sooner or later it mentions the nose, for as long as that lies about.
      const { first, voice, nose, hello, after, bell, tuuli } = K.LOKERO;
      const lost = !this.has(s, 'i');
      const more = [...hello, ...(lost ? [nose] : []), ...(s.abilities & K.GOT.BELL ? [] : [bell]), ...(s.abilities & K.GOT.NIGHT_LIGHT ? [tuuli] : [])];
      words = s.done ? this.nextLine('lokero+', after) : this.met === 0 ? first : this.met === 1 ? voice : lost && this.met === 2 ? nose : pick(more);
      K.memory.set('met', ++this.met);
      this.sound.fxPlay('hello');
    }
    $('shop-words').textContent = words;
    $('shop-nuts').textContent = s.nuts;
    if (!$('till-nuts').querySelector('canvas')) $('till-nuts').prepend(this.icon('nut'));
    const list = $('shelf');
    list.innerHTML = '';
    K.SHELF.forEach((it, i) => {
      const own = s.abilities & it.bit;
      const price = this.engine.price(i);
      const b = document.createElement('button');
      b.className = own ? (it.bit === K.GOT.DYES ? 'item' : 'item sold') : s.nuts < price ? 'item dear' : 'item';
      const pic = document.createElement('span');
      pic.className = 'pic';
      pic.append(K.demoCanvas(it.demo, this));
      // Where the loop does not show the thing itself, it is in the corner.
      if (!['chart', 'ring', 'coil'].includes(it.demo)) pic.append(this.icon(it.icon));
      b.append(pic);
      const t = document.createElement('span');
      const n = document.createElement('b');
      n.textContent = it.name;
      t.append(n, it.text);
      const c = document.createElement('i');
      if (!own) c.append(this.icon('nut'), `${price}`); else c.append(K.glyph('check'));
      c.setAttribute('aria-label', !own ? `${price} nuts` : it.bit === K.GOT.DYES ? 'Yours. Press to change the colour' : 'Yours');
      b.append(t, c);
      b.onclick = () => this.buy(i);
      list.append(b);
    });
    this.art.get('shop');
    if (this.screen !== 'shop') this.open('shop');
  }

  buy(i) {
    const it = K.SHELF[i];
    const dye = it.bit === K.GOT.DYES;
    if (this.now.abilities & it.bit) {
      if (!dye) return;
      this.dye((K.options.scarf || 0) + 1);
      this.sound.fxPlay('sticker');
      this.shop(K.LOKERO.dyed);
      $('shelf').children[i].focus();
      return;
    }
    const ok = this.engine.buy(i);
    if (ok && dye) this.dye(1);
    this.sound.fxPlay(ok ? 'sticker' : 'fizz');
    if (ok) {
      this.now = { ...this.engine.read(), lookUp: false };
      this.was = this.now;
      this.painter.lokeroGlad = this.painter.time + 120;
      this.keep();
    }
    const all = K.SHELF.every((o) => this.now.abilities & o.bit);
    this.shop(ok ? (all ? K.LOKERO.gone : pick(K.LOKERO.thanks)) : K.LOKERO.poor);
    $('shelf').children[i].focus();
  }

  dye(n) { K.options.scarf = n % K.SCARVES.length; K.memory.set('options', K.options); }

  // One picture from the atlas, for use on a screen.
  icon(name) {
    const [x, y, w, h] = K.ATLAS[name];
    const c = document.createElement('canvas');
    c.width = c.height = 120;
    const k = Math.min(112 / w, 112 / h);
    c.getContext('2d').drawImage(this.art.images.sprites, x, y, w, h, 60 - (w * k) / 2, 60 - (h * k) / 2, w * k, h * k);
    return c;
  }

  log() {
    const s = this.now;
    const n = this.pages(s);
    const list = $('log-list');
    list.innerHTML = '';
    const leaf = (p, page, name) => {
      const b = document.createElement('button');
      b.className = 'leaf';
      if (p) {
        const im = document.createElement('img');
        im.src = K.file(`art/${p.art}.webp`);
        im.alt = p.head;
        b.append(im);
        b.onclick = () => this.tell([{ ...p, page }], () => this.log());
      } else { b.disabled = true; b.textContent = '?'; b.ariaLabel = name; }
      list.append(b);
    };
    K.PAGES.forEach((p, i) => leaf(i < n && p, this.pageName(i + 1), `Page ${i + 1}, not found yet`));
    // Loose papers show up here only once they are found.
    for (const l of ['E', 'M', 'L']) if (this.has(s, l)) leaf(K.PAPERS[l], 'Not in the log');
    if (s.beds.every((b) => b.picked)) leaf(K.GARDEN_PAGE, 'Pinned to the captain\'s chair');
    $('log-none').hidden = n > 0;
    // Stickers and stamps collected so far.
    const own = $('log-own');
    own.innerHTML = '';
    const add = (icon, name, text, demo) => {
      const d = document.createElement('div');
      const t = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = name;
      t.append(b, text);
      d.append(demo ? K.demoCanvas(demo, this) : this.icon(icon), t);
      own.append(d);
    };
    if (s.abilities & 262144) add('diver', K.PRIZES.diver.name, K.PRIZES.diver.text, 'more');
    if (s.abilities & 524288) add('card', K.PRIZES.card.name, K.PRIZES.card.text, 'card');
    if (s.abilities & 1048576) add('crack1', K.PRIZES.dust.name, K.PRIZES.dust.text, 'dust');
    for (const bit of [21, 22, 23, 25, 26, 30, 31]) if (s.abilities & (1 << bit) && !((bit === 25 || bit === 26) && s.abilities & K.GOT.COURIER)) { const it = K.GAVE[bit]; add({ 21: 'ember', 22: 'nightlight', 23: 'strip', 25: 'mainspring', 26: 'oilcan', 30: 'whistle', 31: 'lastbulb' }[bit], it.name || it.head, it.short || it.note, it.demo); }
    if (K.count(s.lamps) >= K.FLASH_LAMPS) add('drop', K.GAVE[32].name, K.GAVE[32].short, 'flash');
    if (this.has(s, 'i')) add('nose', K.GIFTS.i.name, K.GIFTS.i.text, 'nose');
    for (const i of [4, 5, 6]) if (s.abilities & (1 << (i - 1))) add(`stamp${i}`, K.GIFTS[i].name, K.GIFTS[i].text, K.GIFTS[i].demo);
    K.STICKERS.slice(0, 6).forEach((k, i) => { if (s.abilities & (1024 << i)) add(`sticker${i}`, k.name, k.text, k.demo); });
    this.open('log');
  }

  controls() {
    const d = this.input.kind;
    const n = K.NAMES[d];
    $('how-head').textContent = { keys: 'Keyboard', touch: 'Touch', xbox: 'Controller', playstation: 'PlayStation controller', nintendo: 'Nintendo controller' }[d] || 'Steam Deck';
    const rows = [['Walk', n.move], ['Jump', n.jump], ['Swipe', n.strike], ['Spark: light, start, talk', n.spark], ['Dash, once found', n.dash], ...(this.playing && K.count(this.now.lamps) >= K.FLASH_LAMPS ? [['Flash: hold', n.spark]] : []), ['Map', n.map], ['Pause', n.pause]];
    $('how-list').innerHTML = '';
    for (const [what, key] of rows) {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      const k = document.createElement('kbd');
      dt.textContent = what;
      k.textContent = key;
      dd.append(k);
      $('how-list').append(dt, dd);
    }
    $('how-steam').hidden = !K.STEAM[d];
    $('how-steam').textContent = K.STEAM[d] || '';
    $('pad-swap').hidden = this.input.device !== 'pad';
    $('pad-swap').textContent = `Swap ${n.strike.split(' or ')[0]} and ${n.spark.split(' or ')[0]}${K.options.swap ? ' back' : ''}`;
    $('keys-change').hidden = d !== 'keys';
    $('keys-reset').hidden = true;
    $('how-words').hidden = false;
    $('how-demos').replaceChildren(...['walk', 'high', 'swipe', 'run', 'spark', 'rest'].map((id) => K.demoCanvas(id, this)));
    this.input.grab = null;
    this.changing = false;
    this.open('how');
  }

  // The keyboard list again, this time with a button for each key, to press a new one for it.
  changeKeys(at) {
    this.changing = true;
    this.input.grab = null;
    $('how-head').textContent = 'Change keys';
    $('keys-change').hidden = true;
    $('keys-reset').hidden = false;
    $('how-words').hidden = true;
    const list = $('how-list');
    list.innerHTML = '';
    let focus = null;
    for (const [what, name] of Object.entries(K.MOVES)) {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      const b = document.createElement('button');
      dt.textContent = name;
      b.className = 'key';
      b.textContent = K.NAMES.keys[what];
      b.setAttribute('aria-label', `${name}: ${K.NAMES.keys[what]}. Press to change`);
      b.onclick = () => {
        b.textContent = 'Press a key';
        b.classList.add('wait');
        this.input.grab = (e) => {
          if (!e.code || /^(Control|Alt|Meta|OS)/.test(e.code)) return;
          this.input.grab = null;
          if (e.code !== 'Escape') {
            const mine = { ...K.options.keys };
            for (const other of Object.keys(mine)) if (mine[other].code === e.code) delete mine[other];
            mine[what] = { code: e.code, label: K.keyLabel(e) };
            K.options.keys = mine;
            this.saveKeys();
          }
          this.changeKeys(what);
        };
      };
      if (what === at) focus = b;
      dd.append(b);
      list.append(dt, dd);
    }
    (focus || list.querySelector('button')).focus();
  }

  saveKeys() {
    K.setKeys();
    K.memory.set('options', K.options);
    this.painter.keyName = (what) => this.input.short(what);
  }

  settings() {
    $('o-music').value = K.options.music * 100;
    $('o-effects').value = K.options.effects * 100;
    $('o-light').value = K.options.light * 100;
    $('o-shake').checked = K.options.shake > 0;
    $('o-rumble').checked = K.options.rumble;
    $('o-clock').checked = K.options.clock;
    $('o-rumble').parentNode.hidden = this.input.device === 'touch' && !navigator.vibrate;
    $('courage').hidden = !this.playing;
    if (this.playing) K.label($('o-courage'), 'bulb', this.now.sturdy ? 'Switch to Brave' : 'Switch to Gentle');
    this.open('options');
  }

  // Where Back leads from each screen.
  back() {
    const home = () => (this.playing ? this.pause() : this.title());
    switch (this.screen) {
      case 'title': return;
      case 'story': if (!$('skip').hidden) $('skip').click(); else this.nextPanel(); return;
      case 'boss': this.bossDone?.(); return;
      case 'end': return;
      case 'pause': case 'shop': case 'ease': case 'card': this.close(); break;
      case 'how': if (this.changing) this.controls(); else home(); break;
      case 'map': if (this.mapFrom === 'pause') this.pause(); else this.close(); break;
      default: home();
    }
    this.sound.fxPlay('no');
  }

  pause() {
    const whistle = this.now.abilities & K.GOT.WHISTLE;
    $('blow').hidden = !whistle;
    K.label($('blow'), 'whistle', this.now.longNight ? 'Send the night shift home' : "Blow the Warden's whistle");
    this.open('pause');
  }

  menu(word) {
    this.sound.wake();
    if (!this.screen) {
      if (!this.playing || this.now.dead) return;
      if (word === 'pause') { this.sound.fxPlay('yes'); this.pause(); }
      if (word === 'map') { this.sound.fxPlay('page'); this.mapFrom = null; this.map(); }
      return;
    }
    if (this.screen === 'boss') { if (word === 'yes') this.bossDone?.(); return; }
    if (this.travel) {
      if (word === 'yes') this.send(this.travel.pick);
      else if (['left', 'right', 'up', 'down'].includes(word)) this.lean(word);
      else this.back();
      return;
    }
    const at = document.activeElement;
    if (word === 'yes') {
      if (this.screen === 'story') return this.nextPanel();
      if (at && at !== document.body && $(this.screen).contains(at)) at.click();
      return;
    }
    if (word === 'no') return this.back();
    if (word === 'pause') { if (this.screen === 'pause') this.back(); return; }
    if (word === 'map') { if (this.screen === 'map') this.back(); return; }
    if (at?.type === 'range' && (word === 'left' || word === 'right')) {
      at.value = +at.value + (word === 'left' ? -5 : 5);
      at.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    this.moveFocus(word);
  }

  // Go to the nearest control in a direction.
  moveFocus(word) {
    const all = [...$(this.screen).querySelectorAll('button, input, a, [tabindex]')].filter((e) => !e.disabled && e.offsetParent !== null);
    if (!all.length) return;
    const at = all.includes(document.activeElement) ? document.activeElement : null;
    if (!at) { all[0].focus(); return; }
    const mid = (e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const [x, y] = mid(at);
    let best = null;
    let cost = Infinity;
    for (const e of all) {
      const [ex, ey] = mid(e);
      const [along, aside] = { up: [y - ey, ex - x], down: [ey - y, ex - x], left: [x - ex, ey - y], right: [ex - x, ey - y] }[word];
      if (e === at || along < 4) continue;
      const c = along + Math.abs(aside) * 2.2;
      if (c < cost) { cost = c; best = e; }
    }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); this.sound.fxPlay('move'); }
  }

  wire() {
    const on = (id, run) => $(id).addEventListener('click', () => { this.sound.wake(); run(); });
    const yes = (run) => () => { this.sound.fxPlay('yes'); run(); };
    on('go-on', yes(() => this.whenDrawn(() => { const s = this.savedGame(); if (!s || !this.goOn(s)) { this.toast('That save could not be read.'); K.memory.set('save', null); this.saved = null; this.title(); } })));
    on('new', yes(() => { $('later').textContent = `${this.input.device === 'touch' ? 'Gentle is a good start on a touch screen. ' : ''}You can change this later under Options.`; this.replacing(); for (const el of document.querySelectorAll('[data-bulbs]')) el.replaceChildren(...Array.from({ length: Number(el.dataset.bulbs) }, () => this.icon('bulb1'))); this.open('choose'); }));
    on('brave', yes(() => this.fresh(false)));
    on('gentle', yes(() => this.fresh(true)));
    for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => this.back());
    on('next', () => this.nextPanel());
    on('panel', () => this.nextPanel());
    on('skip', () => { const st = this.story; this.story = null; st.done(); });
    on('resume', yes(() => this.close()));
    on('to-map', yes(() => { this.mapFrom = 'pause'; this.map(); }));
    const chart = $('map-view');
    chart.addEventListener('pointermove', (e) => { if (!this.travel) return; const i = this.under(e); if (i !== null) this.choose(i); });
    chart.addEventListener('click', (e) => { if (!this.travel) return; const i = this.under(e); if (i !== null) { this.choose(i); this.send(i); } });
    on('to-log', yes(() => this.log()));
    on('to-book', yes(() => this.book()));
    on('blow', () => this.blow());
    on('card-ok', yes(() => this.close()));
    on('leave', yes(() => this.quit()));
    for (const id of ['to-options', 'title-options']) on(id, yes(() => this.settings()));
    for (const id of ['to-how', 'title-how']) on(id, yes(() => this.controls()));
    on('title-made', yes(() => this.whenDrawn(() => this.made())));
    on('mute', () => { K.options.mute = !K.options.mute; K.memory.set('options', K.options); this.sound.level(); this.title(); $('mute').focus(); });
    on('full', () => {
      if (!document.fullscreenEnabled) this.open('bigger');
      else if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
    });
    on('o-courage', yes(() => this.courage(!this.now.sturdy)));
    on('ease-yes', yes(() => this.courage(true)));
    on('ease-no', yes(() => this.close()));
    on('keys-change', yes(() => this.changeKeys()));
    on('pad-swap', yes(() => { K.options.swap = !K.options.swap; K.memory.set('options', K.options); this.controls(); $('pad-swap').focus(); }));
    on('keys-reset', yes(() => { K.options.keys = {}; this.saveKeys(); this.changeKeys(); }));
    on('shop-leave', () => this.back());
    on('boss', () => this.bossDone?.());
    on('again', yes(() => this.goOn(this.saved)));
    on('home', yes(() => this.quit()));
    // A button of a controller does not count as a click for every browser, and then no new page opens. The game
    // stays where it is in any case, and says where to go.
    on('write', yes(() => { const page = window.open(K.WRITE_BACK, '_blank'); if (page) page.opener = null; else { $('end-where').textContent = `Your browser kept that page shut. It is at ${K.WRITE_BACK.replace('https://', '')}`; $('end-where').className = 'goal'; } }));
    on('t-pause', () => this.menu('pause'));
    on('t-map', () => this.menu('map'));
    const option = (id, read) => $(id).addEventListener('input', () => { read($(id)); K.memory.set('options', K.options); this.sound.level(); });
    option('o-music', (e) => { K.options.music = e.value / 100; K.options.mute = false; });
    option('o-effects', (e) => { K.options.effects = e.value / 100; K.options.mute = false; this.sound.level(); this.sound.fxPlay('move'); });
    option('o-light', (e) => { K.options.light = e.value / 100; if (this.playing) this.painter.frame(this.was, this.now, 1); });
    option('o-shake', (e) => { K.options.shake = e.checked ? 1 : 0; });
    option('o-xray', (e) => { K.options.xray = e.checked; });
    option('o-clock', (e) => { K.options.clock = e.checked; });
    option('o-rumble', (e) => { K.options.rumble = e.checked; this.input.rumble(0.6, 0.6, 150); });
  }

  fresh(sturdy) {
    this.tell(K.INTRO, () => this.whenDrawn(() => this.start(sturdy)), true);
    this.sound.play('title');
  }

  // ── The window ───────────────────────────────────────────────────────────

  device() {
    document.body.dataset.device = this.input.device;
    this.painter.keyName = (what) => this.input.short(what);
    if (this.tipUntil && this.tipText) this.fillTip();
    if (this.screen === 'how' && !this.changing) this.controls();
    this.fit();
  }

  fit() {
    if (!this.painter) return;
    const w = innerWidth;
    const h = innerHeight;
    const tall = this.input.device === 'touch' && h > w;
    document.body.classList.toggle('tall', tall);
    const wide = tall ? w : Math.min(w, (h * 16) / 9);
    const css = Math.floor(wide);
    $('stage').style.width = `${css}px`;
    $('stage').style.height = `${Math.round((css * 9) / 16)}px`;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const px = Math.min(Math.round(css * (window.devicePixelRatio || 1)), coarse ? 1280 : 1920);
    this.painter.resize(px, Math.round((px * 9) / 16));
    this.covered();
    if (this.playing) this.painter.frame(this.now, this.now, 1);
    if (this.screen === 'map' && !this.travel) this.painter.drawMap($('map-view'), this.now);
  }

  // How much of the picture lies under the touch controls on either side, in the units of the ship.
  covered() {
    const [stage, stick, buttons] = ['stage', 'stick', 'buttons'].map((id) => $(id).getBoundingClientRect());
    const part = (px) => Math.min(120, Math.max(0, (px / stage.width) * K.VIEW_W));
    this.painter.cover = stick.width && !document.body.classList.contains('tall') ? { left: part(stick.right - stage.left), right: part(stage.right - buttons.left) } : null;
    // The bulbs of health always show. Boxes of words go below them, or on a touch screen beside them.
    const words = parseFloat(getComputedStyle(document.body).getPropertyValue('--words'));
    this.painter.railEnds = words ? ((words / 100) * innerWidth - stage.left) / stage.width : 1;
    const low = this.painter.railSize(1).low * this.painter.small * (stage.width / K.VIEW_W);
    document.body.style.setProperty('--rail', `${Math.ceil(stage.top + low) + 6}px`);
  }

  away(hidden) {
    this.sound.hold(hidden);
    if (!hidden) { if (this.screen === 'title') window.KIPINA?.look(); return; }
    if (this.playing) this.keep();
    if (this.playing && !this.screen && !this.now.dead) this.pause();
  }
};

Object.assign(K.App.prototype, K.Meetings, K.MateTalk, K.Travel);

// An iPhone's browser keeps its bars. Only a game on the home screen has the whole screen to itself.
K.barred = () => /iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

function failed(why) {
  $('loading').hidden = false;
  $('loading').classList.add('failed');
  $('loading').querySelector('p').textContent = why;
}

// ── Start ──────────────────────────────────────────────────────────────────

{
  // The title needs one picture. The rest come in behind it, the first room before the others.
  const names = [...new Set(['sprites', 'glow', 'tail', ...K.ROOMS.flatMap((r) => [`bg-${r.bg}`, `wall-${r.wall}`])])];
  const start = async (kept) => {
    try {
      const art = new K.Art();
      const bar = $('bar');
      const [engine] = await Promise.all([
        K.Engine.open(),
        art.get('title-art'),
        document.fonts?.load('20px Bangers').catch(() => {}),
        document.fonts?.load('20px "Comic Neue"').catch(() => {}),
      ]);
      K.app = new K.App(engine, art);
      // A new game opens with these two.
      if (!K.app.savedGame()) for (const p of K.INTRO.slice(0, 2)) if (p.art) art.get(p.art);
      // Straight from a folder the browser may not read this file, and has no use for it.
      if (location.protocol.startsWith('http')) document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'manifest.json' }));
      art.rest = art.load(names, (t) => { bar.style.width = `${t * 100}%`; }).then((all) => {
        if (all.includes(null)) throw new Error('some pictures did not come');
        K.app.painter.dress();
        art.whole = true;
      });
      art.rest.catch((e) => console.error(e));
      if (kept?.save) K.app.saved = kept.save;
      // Where the game runs as a Claude artifact, this keeps the game going when the page is replaced.
      window.claude?.hot?.snapshot(() => ({ save: K.app.playing ? K.app.engine.save() : K.app.saved || null }));
      $('loading').hidden = true;
      K.app.title();
    } catch (e) {
      console.error(e);
      failed(K.NO_START);
    }
  };
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
}
