// What happens on the page when Kipinä meets somebody: talks, gifts, the creature book, and the short pause
// before a place where the world works differently.
'use strict';

K.Meetings = {
  // What the page remembers of one game, apart from the save: cards that were shown, creatures that were met.
  remember() {
    this.cards = new Set(K.memory.get('cards') || []);
    this.seen = new Set(K.memory.get('seen') || []);
    this.said = {};
    this.heard = new Set(K.memory.get('tuuli') || []);
    this.small = { rest: [], turn: 0 };
    this.watched = {};
  },

  forget() {
    K.memory.set('cards', []);
    K.memory.set('seen', []);
    K.memory.set('tuuli', []);
    this.remember();
  },

  // The next line of somebody who has several, in turn and not by chance, so that none is missed.
  nextLine(who, lines) { const n = this.said[who] || 0; this.said[who] = n + 1; return lines[n % lines.length]; },

  // Events about who and what lives here. Answers whether it was one of them.
  meets(e, s) {
    const E = K.EV;
    const p = this.painter;
    const { fx } = p;
    const play = (n) => this.sound.fxPlay(n);
    const mid = s.x + 5;
    switch (e.what) {
      case E.REPELLED: {
        const way = e.value ? 1 : -1;
        play('bzzt');
        fx.word(pick(['BZZT!', 'BWOING!', 'ZWIP!']), mid + way * 12, s.y - 14, 15, '#8af0ff', '#17324a');
        fx.lines(mid - way * 4, s.y + 7, 10, ['#8af0ff', '#ffffff'], 4.5, way > 0 ? 0 : Math.PI, 0.9);
        fx.ring(mid - way * 5, s.y + 7, 26, '#8af0ff', 16);
        fx.bump(2.4);
        p.squash = 0.12;
        this.input.rumble(0.3, 0.9, 120);
        if (!(s.abilities & 2)) this.tip('field', K.TIP_FIELD[0]); else this.tip('field2', K.TIP_FIELD[1]);
        return true;
      }
      case E.SPLASHED:
        play(e.value ? 'surface' : 'splash');
        p.splashAt(e.x, e.y, !e.value);
        if (!e.value) { fx.word(pick(['SPLASH!', 'SPLOSH!', 'PLUNGE!']), e.x, e.y - 26, 16, '#eafffb', '#1f8a86'); this.input.rumble(0.3, 0.2, 90); }
        return true;
      case E.TALKED: this.talks(e.value, s); return true;
      case E.THAWED:
        if (!e.value) { play('fizz'); fx.word('BRRR!', e.x, e.y - 34, 15, '#c8f2ff', '#24548a'); this.note(K.COLD, 330); return true; }
        play('melt');
        fx.word('TSSSSS!', e.x, e.y - 40, 24, '#fdfaf0', '#ff8a35');
        fx.puff(e.x, e.y, 16, 40, '#f1f6fa');
        fx.burst(e.x, e.y - 6, 14, 1.8, ['#ffd257', '#ff8a3a', '#c8f2ff'], 2, 0.02, 50);
        p.tending = 18;
        this.keep();
        return true;
      case E.WOKE_TUULI:
        play('hello');
        p.wokeUp = p.time;
        p.tuuliAt = 'bed';
        fx.ring(e.x, e.y - 10, 54, '#c8f2ff', 34);
        fx.puff(e.x, e.y, 14, 34, '#eaf6ff');
        this.keep();
        this.soon(70, () => fx.say(K.TUULI.up[0], 'tuuli', 130));
        this.soon(215, () => fx.say(K.TUULI.up[1], 'tuuli', 130));
        this.soon(360, () => fx.say(K.TUULI.up[2], 'tuuli', 230));
        if (!s.done) this.soon(620, () => this.speaker.say('boots'));
        return true;
      case E.STIRRED: this.stirs(e, s); return true;
      case E.LOOKED:
        play('moth');
        fx.ring(e.x, e.y, 60, '#ffe29a', 34);
        fx.burst(e.x, e.y, 26, 1.6, ['#ffe29a', '#d9c2ff', '#ffffff'], 1.6, -0.01, 60);
        this.note(K.MOTHS.big, 360);
        return true;
      case E.GAVE: this.gave(e.value, s); return true;
      case E.BUFFETED:
        play('flap');
        fx.word(pick(['FWUMP!', 'WHOOF!', 'FLAP!']), mid, s.y - 20, 16, '#e7dcff', '#5a4490');
        fx.puff(mid, s.y + 7, 7, 14, '#cfc4e6');
        fx.bump(3);
        this.input.rumble(0.5, 0.1, 120);
        this.tip('buffeted', K.MOTHS.buffeted);
        return true;
      case E.SETTLED:
        play('settle');
        fx.burst(mid - s.face * 8, s.y + 5, 5, 0.8, ['#d9c2ff', '#ffffff'], 1.2, 0, 30);
        // Out goes the light.
        fx.ring(mid, s.y + 7, 24, '#8a6fd0', 24);
        play('hide');
        this.tip('settled', K.MOTHS.settled);
        return true;
      case E.SCATTERED: play('flap'); play('shine'); fx.ring(mid, s.y + 7, 26, '#ffd257', 16); fx.burst(mid, s.y + 4, 12, 1.8, ['#d9c2ff', '#8a74c4'], 1.5, 0, 34); return true;
      case E.GRABBED: play('grab'); fx.ring(e.x, e.y, 22, '#ffe29a', 14); return true;
      case E.LET_GO: play('grab'); return true;
      case E.MOUNTED:
        play('settle'); play('flap');
        fx.word('HUP!', mid, s.y - 20, 17, '#fdfaf0', '#6a4fb0');
        fx.puff(mid, s.y + 14, 7, 18, '#cfc4e6');
        this.tip('ride', K.MOTHS.ride);
        return true;
      case E.HOPPED_OFF: play('jump'); play('flap'); fx.puff(mid, s.y + 14, 6, 12, '#cfc4e6'); return true;
      case E.SPOTTED:
        play('warn');
        fx.ring(e.x, e.y, 34, '#ff5a3c', 20);
        fx.say(this.nextLine('sees', K.CURFEW.sees), 'curfew', 80);
        return true;
      case E.HALTED:
        play('brake');
        fx.word('SKREEEE!', e.x, e.y - 14, 16, '#fdfaf0', '#54606b');
        fx.burst(e.x, e.y - 22, 14, 2.6, ['#ffd257', '#ff8a3a', '#fff3c4'], 1.6, 0.06, 26);
        this.soon(34, () => fx.say(this.nextLine('halts', K.CURFEW.halts), 'curfew', 110));
        return true;
      case E.CAUGHT:
        play('hurt'); play('clang');
        fx.flash = 0.5;
        fx.bump(7);
        fx.word('GOT YOU!', Math.max(p.cam.x + 80, Math.min(p.cam.x + K.VIEW_W - 80, mid)), s.y - 30, 24, '#fdfaf0', '#d8322e');
        this.input.rumble(0.9, 0.6, 260);
        fx.say(this.nextLine('caught', K.CURFEW.caught), 'curfew', 110);
        this.soon(118, () => this.tip('caught', K.CURFEW.back));
        return true;
      case E.BOARDING: if (this.posts(s).length) this.map(); else { play('fizz'); this.note(K.ONE_STOP, 330); } return true;
      case E.GREETED: {
        const lines = K.CALM[e.value];
        const f = s.foes.filter((o) => o.kind === e.value).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
        if (f) p.hears(f.id);
        if (!lines || !f) return true;
        // Not before its eyes have changed.
        this.soon((p.eyes?.get(f.id) || 0) >= 0.5 ? 4 : 44, () => { play('hello'); const words = this.nextLine(`calm${e.value}`, lines); fx.say(words, `m${f.id}`, 70 + words.length * 3, f.id); });
        return true;
      }
      case E.CRACKLED: play('crackle'); p.zapFar = e.value; this.tip('crackle', K.TIP_EEL); return true;
      case E.DISCHARGED:
        play('shock');
        p.zapFar = e.value;
        fx.word('ZZZAPPP!', e.x, e.y - e.value - 12, 22, '#eaffff', '#1f6fb8');
        fx.ring(e.x, e.y, e.value + 8, '#8ad4ff', 22);
        fx.bump(5);
        this.input.rumble(0.7, 0.9, 200);
        return true;
      case E.KNOCKED: play('bat'); fx.word(pick(['TONK!', 'BOP!']), e.x, e.y - 16, 13); fx.lines(e.x, e.y, 6, ['#fff7d0', '#ffd257'], 4); return true;
    }
    return false;
  },

  // What Tuuli says next: the rest of what she was saying, something about what has happened, or
  // whatever is on her mind. Everything she has told is kept, so that she starts on nothing twice.
  chatter(s) {
    const { small, heard } = this;
    if (!small.rest.length) {
      const news = Object.entries(K.TUULI.news).find(([id, [fits]]) => !heard.has(id) && fits(s));
      let [id, lines] = news ? [news[0], news[1].slice(1)] : [];
      if (!news) {
        const [all, kind] = s.done ? [K.TUULI.later, 'l'] : [K.TUULI.talk, 't'];
        let left = all.map((_, i) => `${kind}${i}`).filter((n) => !heard.has(n));
        if (!left.length) { left = all.map((_, i) => `${kind}${i}`).filter((n) => n !== small.last); left.forEach((n) => heard.delete(n)); }
        id = small.last = left[Math.floor(Math.random() * left.length)];
        lines = all[+id.slice(1)];
      }
      heard.add(id);
      K.memory.set('tuuli', [...heard]);
      small.rest = [...lines];
    }
    const words = small.rest.shift();
    const life = 100 + words.length * 3;
    const turn = ++small.turn;
    this.painter.fx.say(words, 'tuuli', life + (small.rest.length ? 8 : 40));
    // She goes on by herself while somebody is there to listen.
    if (small.rest.length) this.soon(life, () => {
      if (small.turn !== turn) return;
      const [x, y] = this.painter.whereIs('tuuli');
      if (Math.hypot(this.now.x - x, this.now.y - y) < 130) this.chatter(this.now); else small.rest = [];
    });
  },

  talks(who, s) {
    if (who === 4 && s.abilities & K.GOT.NIGHT_LIGHT && !s.events.some((o) => o.what === K.EV.GAVE)) { this.sound.fxPlay('hello'); this.chatter(s); return; }
    const [name, lines] = { 6: ['stoker', K.STOKER], 4: ['tuuli', K.TUULI], 17: ['courier', K.COURIER] }[who] || [];
    if (!name) return;
    this.sound.fxPlay(name === 'stoker' ? 'grumble' : 'hello');
    const words = this.nextLine(name + (s.done ? '+' : ''), s.done ? lines.later : lines.talk);
    // With a gift in hand the line waits until that has been looked at.
    const say = () => this.painter.fx.say(words, name, 110 + words.length * 3);
    if (s.events.some((o) => o.what === K.EV.GAVE)) this.soon(100, say); else say();
  },

  // A spark for the courier who fell asleep on the way in.
  stirs(e, s) {
    const p = this.painter;
    p.stirred = { at: p.time };
    p.tending = 14;
    const has = [e.value & 1, e.value & 2, e.value & 4];
    if (has.every(Boolean)) {
      ['bell', 'winding', 'hello'].forEach((n, i) => this.soon(6 + i * 34, () => this.sound.fxPlay(n)));
      this.soon(10, () => p.fx.word('DING DONG!', e.x, e.y - 40, 20, '#fdfaf0', '#c98a1f'));
      this.soon(46, () => p.fx.word('KRRRK-TIK-TIK!', e.x, e.y - 34, 18, '#fdfaf0', '#3a6fc0'));
      return;
    }
    this.sound.fxPlay('fizz');
    const lacks = K.COURIER.lacks.filter((_, i) => !has[i]);
    const list = lacks.length > 1 ? `${lacks.slice(0, -1).join(', ')} and ${lacks.at(-1)}` : lacks[0];
    this.note(`${K.COURIER.stir} It would take ${list}.`, 400);
  },

  gave(bit, s) {
    if (bit === 18) { this.keep(); this.prize('diver'); this.music(s); return; }
    const it = K.GAVE[bit];
    if (!it) return;
    this.keep();
    if (it.note) { this.sound.fxPlay('cell'); this.painter.fx.ring(s.x + 5, s.y + 4, 46, '#ffe08a', 26); this.note(it.note, 300); return; }
    this.art.get(it.art);
    const wait = { 21: 50, 22: 360, 23: 130, 30: 240, 31: 30 }[bit] || 60;
    this.soon(wait, () => {
      this.sound.fxPlay('gift');
      this.input.rumble(0.4, 0.8, 300);
      this.tell([{ ...it, head: it.name, boom: it.sound, gift: true }], () => {
        this.close();
        if (bit === 23) this.soon(20, () => this.painter.fx.say(K.COURIER.talk[1], 'courier', 260));
        if (bit === 31) this.soon(20, () => this.painter.fx.say(K.CURFEW.off, 'curfew', 200));
      });
    });
  },

  // Out with the night shift, or home with it again.
  blow() {
    const on = !this.now.longNight;
    if (!this.engine.whistle(on)) return;
    this.close();
    this.sound.fxPlay('tweet');
    this.painter.fx.word('TWEEEEET!', this.now.x + 5, this.now.y - 30, 24, '#fdfaf0', on ? '#d8322e' : '#2f8fe0');
    this.painter.fx.bump(4);
    this.note(K.WHISTLED[on ? 0 : 1], 320);
    this.keep();
  },

  // ── The creature book ────────────────────────────────────────────────────

  // Somebody small has written down what the moths want, one of them has had its look, or the letter is read.
  mothsExplained(s) { return !!s && (!!s.done || !!(s.abilities & K.GOT.FRIENDS) || this.engine.finds.some((f, i) => f.what === 'M' && s.taken & (1 << i))); },

  pageOf(f) { return K.BOOK.find((b) => b.kind === f.kind && !!b.night === (f.kind === 4 && f.night)); },

  // A creature counts as met once it has been in sight for a moment. A guardian has to wait until the
  // fight is over, since the news would lie on its bar of health.
  lookAround(s) {
    if (s.dead || s.fighting || this.painter.time < 60) return;
    const { x, y } = this.painter.cam;
    const met = (b) => {
      if (!b || this.seen.has(b.id)) return;
      this.watched[b.id] = (this.watched[b.id] || 0) + 1;
      if (this.watched[b.id] < 4) return;
      this.seen.add(b.id);
      K.memory.set('seen', [...this.seen]);
      // Two toasts at a time would push each other away.
      this.soon(1, () => this.toast(K.BOOK_NEW.replace('{n}', b.name)));
    };
    for (const f of s.foes) {
      if (f.hp <= 0 || f.x < x || f.y < y || f.x > x + K.VIEW_W - 12 || f.y > y + K.VIEW_H - 12) continue;
      met(this.pageOf(f));
      if (f.night && f.kind !== 4) met(K.BOOK.find((b) => b.id === 'night'));
    }
  },

  book() {
    const list = $('book-list');
    list.innerHTML = '';
    const known = K.BOOK.filter((b) => this.seen.has(b.id));
    $('book-count').textContent = `${known.length} of ${K.BOOK.length}`;
    for (const b of K.BOOK) {
      const got = this.seen.has(b.id);
      const d = document.createElement('div');
      d.className = got ? 'creature' : 'creature blank';
      d.tabIndex = 0;
      const pic = this.icon(b.art);
      if (!got) this.blacken(pic);
      const t = document.createElement('div');
      const h = document.createElement('h3');
      h.textContent = got ? b.name : '?';
      t.append(h);
      if (got) {
        const q = document.createElement('p');
        // What the ship believes about it, until somebody has found out better.
        const says = b.before && !this.mothsExplained(this.now) ? b.before : b;
        q.textContent = says.text;
        t.append(q);
        if (says.after) {
          const w = document.createElement('p');
          const m = document.createElement('b');
          m.textContent = 'Is it after you? ';
          w.append(m, says.after);
          t.append(w);
        }
      } else { const q = document.createElement('p'); q.textContent = K.BOOK_BLANK; t.append(q); }
      d.append(pic, t);
      list.append(d);
    }
    this.open('book');
    list.scrollTop = 0;
  },

  blacken(canvas) {
    const g = canvas.getContext('2d');
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#8d836d';
    g.fillRect(0, 0, canvas.width, canvas.height);
  },

  // ── A pause before something new ─────────────────────────────────────────

  // Shown once in a game. It waits while there is something more urgent than reading.
  card(id, wait = 10) {
    if (this.cards.has(String(id)) || !K.CARDS[id]) return;
    this.soon(wait, () => {
      if (this.cards.has(String(id))) return;
      const s = this.now;
      if (this.screen || s.dead || s.fighting || s.heat || s.shift || s.air || (typeof id === 'number' && s.room !== id)) { if (typeof id !== 'number') this.card(id, 60); return; }
      const c = K.CARDS[id];
      this.art.get(`bg-${c.bg}`).then(() => {
        if (this.screen || !this.playing || this.cards.has(String(id))) return;
        this.cards.add(String(id));
        K.memory.set('cards', [...this.cards]);
        $('card-head').textContent = c.head;
        const list = $('card-lines');
        list.innerHTML = '';
        for (const line of c.lines) { const li = document.createElement('li'); li.append(...this.rich(line)); list.append(li); }
        this.sound.fxPlay('page');
        this.drawCard($('card-art'), c);
        this.open('card');
      });
    });
  },

  // The picture on a card is put together from the game's own drawings, so it looks like the place itself.
  drawCard(canvas, c) {
    const g = canvas.getContext('2d');
    const { width: w, height: h } = canvas;
    const { sprites } = this.art.images;
    const bg = this.art.images[`bg-${c.bg}`];
    const k = Math.max(w / bg.width, h / bg.height);
    g.save();
    g.drawImage(bg, (w - bg.width * k) / 2, (h - bg.height * k) / 2, bg.width * k, bg.height * k);
    if (c.water) {
      const y = h * c.water;
      const deep = g.createLinearGradient(0, y, 0, h);
      deep.addColorStop(0, 'rgba(80,215,205,.45)');
      deep.addColorStop(1, 'rgba(8,60,92,.72)');
      g.fillStyle = deep;
      g.fillRect(0, y, w, h - y);
      g.beginPath();
      for (let x = -5; x <= w + 5; x += 8) g.lineTo(x, y + Math.sin(x * 0.03) * 4);
      for (const [color, wide] of [[K.INK, 8], ['#effffb', 4]]) { g.strokeStyle = color; g.lineWidth = wide; g.stroke(); }
      for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(K.hash(i, 1) * w, y + 14 + K.hash(i, 2) * (h - y - 20), 2 + K.hash(i, 3) * 5, 0, 7); g.lineWidth = 2; g.strokeStyle = 'rgba(220,255,250,.7)'; g.stroke(); }
    }
    if (c.arc) {
      const [[x0, y0], [x1, y1], [x2, y2]] = c.arc.map(([x, y]) => [x * w, y * h]);
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x1, y1, x2, y2);
      g.setLineDash([3, 15]);
      g.lineCap = 'round';
      g.lineWidth = 7;
      g.strokeStyle = '#fff3c4';
      g.stroke();
      g.setLineDash([]);
    }
    for (const [name, x, y, size, turn = 0] of c.show) {
      const [, , sw, sh] = K.ATLAS[name];
      const s = (h * 0.3 * size) / Math.max(sh, sw * 0.7);
      if (K.HERO[name]) K.portrait(g, this.art.images, name, x * w, y * h, s, turn); else K.sprite(g, sprites, name, x * w, y * h, s, 1, ...K.mid(name), { turn });
    }
    g.restore();
  },
};
