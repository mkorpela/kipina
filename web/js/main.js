// Runs the game: the clock, the screens, saving, and what each event looks and sounds like.
'use strict';

const $ = (id) => document.getElementById(id);
const pick = (list) => list[(Math.random() * list.length) | 0];

K.options = { music: 0.75, effects: 0.8, shake: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, rumble: true };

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
    this.pad = new K.TouchPad($('pad'), this.input);
    this.screen = null;      // the open screen, or null while playing
    this.playing = false;
    this.left = 0;
    this.last = 0;
    this.later = [];         // things to do after some steps of play
    this.tips = new Set(K.memory.get('tips') || []);
    this.stepSide = 0;
    Object.assign(K.options, K.memory.get('options') || {});
    this.input.menuMode = () => !!this.screen;
    this.input.onMenu = (word) => this.menu(word);
    this.input.onDevice = () => this.device();
    this.wire();
    this.device();
    this.fit();
    addEventListener('resize', () => this.fit());
    document.addEventListener('visibilitychange', () => this.away(document.hidden));
    for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => this.sound.wake(), true);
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
    if (this.screen) { this.left = 0; return; }
    const STEP = 1000 / 60;
    this.left += passed;
    while (this.left >= STEP && !this.screen && this.playing) {
      this.left -= STEP;
      this.step();
    }
    if (this.playing) this.painter.frame(this.was, this.now, this.screen ? 1 : this.left / STEP);
  }

  step() {
    const bits = this.input.bits();
    this.engine.tick(bits);
    this.was = this.now;
    this.now = this.engine.read();
    const s = this.now;
    s.lookUp = !!(bits & K.BUTTON.UP) && s.grounded && Math.abs(s.vx) < 0.3;
    for (const e of s.events) this.react(e, s);
    this.painter.step(s);
    this.footsteps(s);
    if (s.mending && s.mending % 9 === 1) this.sound.fxPlay('mending');
    for (const l of this.later) l.wait--;
    const due = this.later.filter((l) => l.wait <= 0);
    this.later = this.later.filter((l) => l.wait > 0);
    for (const l of due) l.run();
    if (s.frames % 15 === 0) this.tipsNow(s);
    this.pad.mend ??= $('b-mend');
    if (s.frames % 6 === 0) {
      $('b-dash').hidden = !(s.abilities & 2);
      this.pad.mend.classList.toggle('ready', s.charge >= 3 && s.hp < s.maxHp);
    }
  }

  soon(wait, run) { this.later.push({ wait, run }); }

  footsteps(s) {
    if (!s.grounded || Math.abs(s.vx) < 1) return;
    const side = Math.floor(this.painter.stride / 34);
    if (side !== this.stepSide) { this.stepSide = side; this.sound.fxPlay('step'); if (side % 2) this.painter.fx.puff(s.x + 5 - s.vx * 2, s.y + 13, 1, 2, '#b9b4a8'); }
  }

  // ── What each event looks and sounds like ────────────────────────────────

  react(e, s) {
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
        const warden = e.value === 3;
        play(warden || e.value === 2 ? 'clang' : 'hit');
        fx.lines(e.x, e.y, 9, ['#fff7d0', '#ffd257'], 5.5);
        fx.shards(e.x, e.y, 3, warden ? ['#8f98a3', '#c9a24c'] : ['#5f9a97', '#c4683a']);
        fx.word(pick(['POW!', 'KLANG!', 'BONK!', 'KRAK!', 'TOK!', 'WHAP!']), e.x + (Math.random() - 0.5) * 18, e.y - 18, 13);
        fx.bump(2.6);
        this.input.rumble(0.35, 0.5, 70);
        break;
      }
      case E.BEAT:
        play('beat');
        fx.shards(e.x, e.y, 14, [['#5f9a97', '#c4683a', '#d9d2c4'], ['#8af0ff', '#54606b', '#ffffff'], ['#c08a35', '#4c6470', '#e9c46a']][e.value] || ['#fff'], 3.2);
        fx.burst(e.x, e.y, 12, 2.6, ['#ffd257', '#ff8a3a', '#fff3c4'], 2.6);
        fx.ring(e.x, e.y, 34, '#fff3c4');
        fx.word(pick(['KA-BLAM!', 'KRUNCH!', 'POOF!', 'KA-CHUNK!', 'SPROING!']), e.x, e.y - 22, 18, '#fdfaf0', '#ff6a35');
        fx.bump(4.5);
        this.input.rumble(0.6, 0.6, 130);
        break;
      case E.HURT:
        play('hurt');
        fx.flash = 0.3;
        fx.word(pick(['ZRRT!', 'OUCH!', 'BZZAP!', 'YIPE!']), e.x, e.y - 22, 17, '#ff5a3c');
        fx.burst(e.x, e.y, 9, 2.6, ['#ffbf3d', '#fff3c4']);
        fx.bump(6);
        this.input.rumble(1, 0.7, 210);
        if (s.charge >= 3) this.tip('mend', K.TIP_MEND);
        break;
      case E.SPIKED:
        play('spike');
        fx.flash = 0.3;
        fx.word(pick(['SPOING!', 'YEOWCH!', 'POKE!']), e.x, e.y - 22, 17, '#ff5a3c');
        fx.shards(e.x, e.y, 7, ['#fdfaf0', '#ffbf3d']);
        fx.bump(5);
        this.input.rumble(1, 0.7, 180);
        break;
      case E.DIED:
        play('die');
        fx.flash = 0.6;
        fx.burst(e.x, e.y, 22, 3, ['#ffbf3d', '#ff8a3a', '#fff3c4'], 2.6, 0.03, 60);
        fx.word('...FZZT', e.x, e.y - 24, 20, '#9fb4c4');
        fx.bump(7);
        this.sound.play(null, 0.7);
        this.input.rumble(1, 1, 420);
        break;
      case E.WOKE:
        this.was = s;
        fx.clear();
        play('wake');
        fx.ring(mid, s.y + 5, 40, '#ffe08a', 26);
        this.caption(s.room);
        this.music(s);
        break;
      case E.TOOK: this.took(e, s); break;
      case E.RESTED:
        play('rest');
        fx.ring(mid, s.y + 4, 46, '#ffe08a', 28);
        fx.burst(mid, s.y, 12, 1.4, ['#ffe08a', '#fff3c4'], 1.6, -0.03, 50);
        this.keep();
        this.toast('Rested and saved');
        this.tip('pod', K.TIPS.find((t) => t.id === 'pod').text);
        break;
      case E.MENDED:
        play('mend');
        fx.ring(mid, s.y + 6, 30, '#ffe9a0', 20);
        fx.burst(mid, s.y + 6, 10, 1.8, ['#ffe08a', '#8af0ff'], 1.7, -0.04, 34);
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
        this.soon(20, () => this.meetWarden());
        break;
      case E.SLAMMED:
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
        fx.say(K.WARDEN.angry, 'warden', 170);
        this.input.rumble(1, 1, 500);
        break;
      case E.FREED:
        play('freed');
        fx.flash = 1;
        fx.bump(10);
        fx.shards(e.x, e.y, 26, ['#8f98a3', '#dff3ff', '#c9a24c'], 4);
        this.sound.play(null, 1.4);
        this.input.rumble(1, 1, 600);
        this.soon(70, () => fx.say(K.WARDEN.freed, 'warden', 260));
        this.keep();
        break;
      case E.ENTERED: this.caption(e.value); this.music(s); this.keep(); break;
      case E.BOUNCED: play('bounce'); p.squash = -0.24; fx.ring(mid, feet + 6, 16, '#ffffff', 10); break;
      case E.WARNED:
        play('warn');
        if (Math.random() < 0.45) fx.say(pick(K.WARDEN.warn[e.value] || ['...']), 'warden', 62);
        break;
      case E.DAWN: this.keep(); this.soon(12, () => this.ending(s)); break;
    }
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
      this.soon(16, () => this.tell([{ ...K.PAGES[n - 1], page: n }]));
    } else if (f.what === '+') {
      this.sound.fxPlay('cell');
      this.toast('A spare cell! You can take one more knock.');
    } else {
      this.sound.fxPlay('gift');
      this.input.rumble(0.4, 0.8, 300);
      const gift = K.GIFTS[f.what];
      this.art.get(gift.art);
      this.soon(20, () => this.tell([{ ...gift, head: gift.name, boom: gift.sound, gift: true }]));
    }
  }

  pages(s) { return this.engine.finds.filter((f, i) => f.what === '*' && s.taken & (1 << i)).length; }

  music(s) {
    const t = s.fighting ? 'warden' : s.freed && s.room === 9 ? null : K.ROOMS[s.room].music;
    this.sound.play(t);
  }

  meetWarden() {
    this.art.get('boss').then(() => {
      if (!this.playing) return;
      $('boss-art').src = 'art/boss.webp';
      this.open('boss');
      this.sound.play('warden', 0.5);
      this.sound.fxPlay('angry');
      const done = () => {
        clearTimeout(this.bossTimer);
        if (this.screen !== 'boss') return;
        this.close();
        this.painter.fx.say(K.WARDEN.meet, 'warden', 90);
      };
      this.bossTimer = setTimeout(done, 2100);
      this.bossDone = done;
    });
  }

  // ── Little texts over the game ───────────────────────────────────────────

  caption(room) {
    const c = $('caption');
    c.querySelector('b').textContent = K.ROOMS[room].name;
    c.querySelector('span').textContent = K.ROOMS[room].line;
    c.classList.remove('show');
    void c.offsetWidth;
    c.classList.add('show');
  }

  toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
  }

  // A tip shows once in a lifetime, for long enough to read.
  tip(id, text) {
    if (this.tips.has(id) || this.tipUntil > this.painter.time) return;
    this.tips.add(id);
    K.memory.set('tips', [...this.tips]);
    this.tipText = text;
    $('tip').innerHTML = '';
    $('tip').append(...this.rich(text));
    $('tip').classList.add('show');
    this.tipUntil = this.painter.time + 380;
  }

  tipsNow(s) {
    if (this.tipUntil && this.painter.time > this.tipUntil) { $('tip').classList.remove('show'); this.tipUntil = 0; }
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
    this.begin();
  }

  goOn(save) {
    if (!this.engine.load(save)) return false;
    this.begin();
    return true;
  }

  begin() {
    this.now = this.engine.read();
    this.was = this.now;
    this.playing = true;
    this.later = [];
    this.painter.fx.clear();
    this.painter.idle = 0;
    this.close();
    this.keep();
    this.caption(this.now.room);
    this.music(this.now);
    this.painter.frame(this.now, this.now, 1);
  }

  quit() {
    this.keep();
    this.playing = false;
    this.engine.drop();
    this.title();
  }

  // ── Screens ──────────────────────────────────────────────────────────────

  open(id) {
    for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
    this.screen = id;
    this.pad.letGo();
    document.body.classList.toggle('open', true);
    const first = $(id).querySelector('.first:not([hidden])') || $(id).querySelector('button:not([hidden])');
    first?.focus({ preventScroll: true });
  }

  close() {
    for (const el of document.querySelectorAll('.screen')) el.hidden = true;
    this.screen = null;
    this.input.hush();
    document.body.classList.toggle('open', false);
    document.activeElement?.blur?.();
  }

  title() {
    $('go-on').hidden = !this.savedGame();
    $('go-on').classList.toggle('first', !$('go-on').hidden);
    this.open('title');
    this.sound.play('title');
  }

  savedGame() {
    const s = K.memory.get('save');
    return Array.isArray(s) && s.length === 8 ? s : this.saved || null;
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
    fig.className = p.letter ? 'letter' : p.page ? 'page' : p.gift ? 'gift' : '';
    fig.hidden = true;
    const show = () => {
      if (!this.story || this.story.panels[this.story.at] !== p) return;
      fig.hidden = false;
      $('panel-art').hidden = !!p.letter;
      if (p.art) { $('panel-art').src = `art/${p.art}.webp`; $('panel-art').alt = ''; }
      $('boom').textContent = p.boom || '';
      const cap = $('panel-text');
      cap.innerHTML = '';
      if (p.head) { const h = document.createElement('h2'); h.textContent = p.head; cap.append(h); }
      if (p.letter) K.LETTER.forEach((line) => { const q = document.createElement('p'); q.textContent = line; cap.append(q); });
      else { const q = document.createElement('p'); q.append(...this.rich(p.text)); cap.append(q); }
      if (p.page) { const q = document.createElement('small'); q.textContent = `Page ${p.page} of 8`; cap.append(q); }
      $('next').textContent = at < panels.length - 1 ? 'Next' : p.last || 'Go on';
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
    if (pages === 8) panels.push(K.SECRET);
    this.tell(panels, () => this.theEnd(s, pages));
  }

  theEnd(s, pages) {
    const got = this.engine.finds.filter((_, i) => s.taken & (1 << i)).length + 1;
    const secs = Math.floor(s.frames / 60);
    const two = (n) => String(n).padStart(2, '0');
    const time = secs >= 3600 ? `${Math.floor(secs / 3600)}:${two(Math.floor(secs / 60) % 60)}:${two(secs % 60)}` : `${Math.floor(secs / 60)}:${two(secs % 60)}`;
    $('end-time').textContent = time;
    $('end-share').textContent = `${Math.round((got / 15) * 100)}%`;
    $('end-falls').textContent = s.deaths;
    const missing = 8 - pages;
    $('end-hint').textContent = missing ? K.SECRET_HINT.replace('{n}', missing === 1 ? 'one page' : `${missing} pages`) : '';
    $('end-hint').hidden = !missing;
    $('end-credits').textContent = K.CREDITS;
    this.open('end');
  }

  map() {
    const s = this.now;
    this.open('map');
    const c = $('map-view');
    const box = c.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.max(1, Math.round(box.width * d));
    c.height = Math.max(1, Math.round(box.height * d));
    this.painter.drawMap(c, s);
    const goal = s.freed ? K.GOAL_FREED : K.GOALS[(s.abilities & 1) + ((s.abilities >> 1) & 1) + ((s.abilities >> 2) & 1)];
    $('map-goal').textContent = goal;
    const cells = this.engine.finds.filter((f, i) => f.what === '+' && s.taken & (1 << i)).length;
    $('map-count').textContent = `Log pages ${this.pages(s)} of 8. Spare cells ${cells} of 3. A star marks something left behind.`;
  }

  log() {
    const n = this.pages(this.now);
    const list = $('log-list');
    list.innerHTML = '';
    K.PAGES.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'leaf';
      if (i < n) {
        const im = document.createElement('img');
        im.src = `art/${p.art}.webp`;
        im.alt = p.head;
        b.append(im);
        b.onclick = () => this.tell([{ ...p, page: i + 1 }], () => this.log());
      } else { b.disabled = true; b.textContent = '?'; b.ariaLabel = `Page ${i + 1}, not found yet`; }
      list.append(b);
    });
    $('log-none').hidden = n > 0;
    this.open('log');
  }

  controls() {
    const d = this.input.device === 'pad' ? this.input.brand : this.input.device;
    const n = K.NAMES[d];
    $('how-head').textContent = { keys: 'Keyboard', touch: 'Touch', xbox: 'Controller', playstation: 'PlayStation controller', nintendo: 'Nintendo controller' }[d];
    const rows = [['Walk', n.move], ['Jump', n.jump], ['Swipe', n.strike], ['Mend (hold)', n.mend], ['Dash, once found', n.dash], ['Map', n.map], ['Pause', n.pause]];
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
    this.open('how');
  }

  settings() {
    $('o-music').value = K.options.music * 100;
    $('o-effects').value = K.options.effects * 100;
    $('o-shake').checked = K.options.shake > 0;
    $('o-rumble').checked = K.options.rumble;
    this.open('options');
  }

  // Where Back leads from each screen.
  back() {
    const home = () => (this.playing ? this.open('pause') : this.title());
    switch (this.screen) {
      case 'title': return;
      case 'story': if (!$('skip').hidden) $('skip').click(); else this.nextPanel(); return;
      case 'boss': this.bossDone?.(); return;
      case 'end': return;
      case 'pause': this.close(); break;
      case 'map': if (this.mapFrom === 'pause') this.open('pause'); else this.close(); break;
      default: home();
    }
    this.sound.fxPlay('no');
  }

  menu(word) {
    this.sound.wake();
    if (!this.screen) {
      if (!this.playing || this.now.dead) return;
      if (word === 'pause') { this.sound.fxPlay('yes'); this.open('pause'); }
      if (word === 'map') { this.sound.fxPlay('page'); this.mapFrom = null; this.map(); }
      return;
    }
    if (this.screen === 'boss') { if (word === 'yes') this.bossDone?.(); return; }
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
    const all = [...$(this.screen).querySelectorAll('button, input, a')].filter((e) => !e.disabled && e.offsetParent !== null);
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
    on('go-on', yes(() => { const s = this.savedGame(); if (!s || !this.goOn(s)) { this.toast('That save could not be read.'); K.memory.set('save', null); this.saved = null; this.title(); } }));
    on('new', yes(() => { $('replace').hidden = !this.savedGame(); this.open('choose'); }));
    on('brave', yes(() => this.fresh(false)));
    on('gentle', yes(() => this.fresh(true)));
    for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => this.back());
    on('next', () => this.nextPanel());
    on('panel', () => this.nextPanel());
    on('skip', () => { const st = this.story; this.story = null; st.done(); });
    on('resume', yes(() => this.close()));
    on('to-map', yes(() => { this.mapFrom = 'pause'; this.map(); }));
    on('to-log', yes(() => this.log()));
    on('leave', yes(() => this.quit()));
    for (const id of ['to-options', 'title-options']) on(id, yes(() => this.settings()));
    for (const id of ['to-how', 'title-how']) on(id, yes(() => this.controls()));
    on('boss', () => this.bossDone?.());
    on('again', yes(() => this.goOn(this.saved)));
    on('home', yes(() => this.quit()));
    on('t-pause', () => this.menu('pause'));
    on('t-map', () => this.menu('map'));
    const option = (id, read) => $(id).addEventListener('input', () => { read($(id)); K.memory.set('options', K.options); this.sound.level(); });
    option('o-music', (e) => { K.options.music = e.value / 100; });
    option('o-effects', (e) => { K.options.effects = e.value / 100; this.sound.fxPlay('move'); });
    option('o-shake', (e) => { K.options.shake = e.checked ? 1 : 0; });
    option('o-rumble', (e) => { K.options.rumble = e.checked; this.input.rumble(0.6, 0.6, 150); });
  }

  fresh(sturdy) {
    this.tell(K.INTRO, () => this.start(sturdy), true);
    this.sound.play('title');
  }

  // ── The window ───────────────────────────────────────────────────────────

  device() {
    document.body.dataset.device = this.input.device;
    if (this.tipUntil && this.tipText) { $('tip').innerHTML = ''; $('tip').append(...this.rich(this.tipText)); }
    if (this.screen === 'how') this.controls();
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
    if (this.playing) this.painter.frame(this.now, this.now, 1);
    if (this.screen === 'map') this.map();
  }

  away(hidden) {
    this.sound.hold(hidden);
    if (!hidden) return;
    if (this.playing) this.keep();
    if (this.playing && !this.screen && !this.now.dead) this.open('pause');
  }
};

// ── Start ──────────────────────────────────────────────────────────────────

{
  const names = ['sprites', 'tail', 'title-art', ...K.ROOMS.map((r) => `bg-${r.bg}`), ...new Set(K.ROOMS.map((r) => `wall-${r.wall}`))];
  const start = async (kept) => {
    try {
      const art = new K.Art();
      const bar = $('bar');
      const [engine] = await Promise.all([
        K.Engine.open(),
        art.load(names, (t) => { bar.style.width = `${t * 100}%`; }),
        document.fonts?.load('20px Bangers').catch(() => {}),
        document.fonts?.load('20px "Comic Neue"').catch(() => {}),
      ]);
      K.app = new K.App(engine, art);
      if (kept?.save) K.app.saved = kept.save;
      window.claude?.hot?.snapshot(() => ({ save: K.app.playing ? K.app.engine.save() : K.app.saved || null }));
      $('loading').remove();
      K.app.title();
    } catch (e) {
      console.error(e);
      $('loading').classList.add('failed');
      $('loading').querySelector('p').textContent = 'The game could not start in this browser. It needs WebAssembly, which every browser from the last few years has.';
    }
  };
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
}
