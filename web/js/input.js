// Keyboard, game controllers and touch, all turned into the same eight buttons.
'use strict';

K.Input = class {
  constructor() {
    this.keys = new Set();
    this.touch = 0;
    this.pad = 0;
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
    this.brand = 'xbox';
    this.onMenu = () => {};      // 'up' 'down' 'left' 'right' 'yes' 'no' 'pause' 'map'
    this.onDevice = () => {};
    this.menuMode = () => false; // true while a screen, not the game, has the buttons
    this.padBefore = 0;
    this.padRepeat = 0;
    this.taps = 0;               // buttons pressed since the game last looked, so quick taps are not lost
    this.quiet = 0;              // buttons that must be let go before they count again
    this.clicks = new Set();     // mouse buttons held
    this.deck = K.onDeck();
    this.steam = this.deck ? 'steamDesk' : null; // which of Steam's keyboard layouts seems to be typing
    this.shown = this.kind;

    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => { this.keys.clear(); this.clicks.clear(); this.touch = this.taps = 0; });
    addEventListener('gamepadconnected', (e) => this.use('pad', e.gamepad));
    addEventListener('gamepaddisconnected', () => { this.pad = 0; if (this.device === 'pad') this.use(matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'); });
    // A finger anywhere brings the touch controls back, whatever was used before.
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { this.touched = e.timeStamp; this.use('touch'); } }, true);
    if (K.onLinux()) this.mice();
  }

  // Whose names the buttons go by: 'keys', 'touch', the brand of a controller, or a layout of Steam's.
  get kind() { return this.device === 'pad' ? this.brand : this.device === 'keys' && this.steam ? this.steam : this.device; }

  use(device, pad) {
    this.device = device;
    if (pad) this.brand = K.Input.brandOf(pad.id);
    if (this.kind === this.shown) return;
    this.shown = this.kind;
    this.onDevice();
  }

  static brandOf(id) {
    // Steam also gives this number to other makers' controllers. On a Steam Deck it is the Deck itself.
    if (/28de/i.test(id)) return K.onDeck() || !/11ff/i.test(id) ? 'deck' : 'xbox';
    if (/045e|xbox|xinput/i.test(id)) return 'xbox';
    if (/054c|playstation|dualshock|dualsense|wireless controller/i.test(id)) return 'playstation';
    if (/057e|nintendo|switch|joy-con/i.test(id)) return 'nintendo';
    return 'xbox';
  }

  // A Steam Deck shows the browser a keyboard and a mouse until it is told to be a gamepad. The triggers are
  // mouse buttons there, and B, Y and the shoulder buttons can be Back and Forward.
  mice() {
    const { STRIKE, SPARK, DASH } = K.BUTTON;
    this.clickBits = { 0: STRIKE, 2: SPARK, 3: DASH, 4: SPARK };
    const press = (e, down) => {
      if (!down) this.clicks.delete(e.button);
      // A finger is followed by a click of its own.
      if (e.timeStamp - this.touched < 1000) return;
      const menu = this.menuMode();
      // The trackpads of a Deck click even while it is a gamepad.
      if (this.device === 'pad') return;
      if (e.button > 2 && (this.deck || !menu)) {
        e.preventDefault();
        if (this.steam) this.steam = 'steamWeb';
      }
      if (!down) return;
      if (menu) { if (this.deck && e.button === 3) this.onMenu('no'); return; }
      this.use('keys');
      if (e.button === 1) { e.preventDefault(); this.onMenu('map'); return; }
      this.clicks.add(e.button);
      this.taps |= this.clickBits[e.button] || 0;
    };
    addEventListener('mousedown', (e) => press(e, true));
    addEventListener('mouseup', (e) => press(e, false));
    for (const type of ['contextmenu', 'auxclick']) addEventListener(type, (e) => { if (!this.menuMode()) e.preventDefault(); });
    addEventListener('wheel', () => { if (this.steam === 'steamWasd' && !this.menuMode()) this.taps |= DASH; }, { passive: true });
    // In the layout for browsers the View button closes the page. Ask first.
    addEventListener('beforeunload', (e) => { if (this.kind === 'steamWeb' && !this.menuMode()) e.preventDefault(); });
  }

  // Tell Steam's layouts apart by the keys that only one of them has.
  guess(e) {
    const { code, timeStamp } = e;
    if (code === 'Enter' || code === 'Space') {
      if (this.pair && this.pair.code !== code && timeStamp - this.pair.at < 60) this.steam = 'steamWeb';
      else if (code === 'Enter' && this.steam === 'steamWasd') this.steam = 'steamDesk';
      this.pair = { code, at: timeStamp };
    } else if (/^Key[WADREF]$/.test(code)) { if (!e.ctrlKey) this.steam = 'steamWasd'; }
    else if (/^(Alt|Page)/.test(code)) this.steam = 'steamDesk';
    // No layout has the other letters, so this is a real keyboard.
    else if (/^Key/.test(code) && code !== 'KeyS') this.steam = null;
  }

  key(e, down) {
    if (!down) this.keys.delete(e.code);
    if (this.steam && down && !e.repeat) this.guess(e);
    // Y types S on top of Forward there.
    if (this.steam === 'steamWeb' && e.code === 'KeyS') { e.preventDefault(); return; }
    // One press of A types both Enter and Space in one of Steam's layouts. In a menu it counts once.
    if (down && /^(Enter|Space)$/.test(e.code) && e.code !== this.yes?.code && e.timeStamp - this.yes?.at < 60) {
      e.preventDefault();
      if (this.steam) this.steam = 'steamWeb';
      return;
    }
    // The shoulder buttons of a Steam Deck can be Ctrl and Alt. Alt with an arrow would leave the page.
    const shoulder = this.steam === 'steamDesk' && !this.menuMode() && /^(Arrow|Space|Enter|Shift|Control|Alt)/.test(e.code);
    if (e.metaKey || ((e.ctrlKey || e.altKey) && !shoulder)) return;
    if (this.grab && down) { e.preventDefault(); if (!e.repeat) this.grab(e); return; }
    const menu = this.menuMode();
    // Let form controls and focused buttons keep their own keys.
    if (menu && e.target instanceof HTMLInputElement && /Arrow(Left|Right)/.test(e.code)) return;
    const bit = K.KEYS[e.code];
    // A key the player has chosen for a move does only that while playing.
    let word = !menu && K.chosen(e.code) ? undefined : K.MENU_KEYS[e.code];
    if (menu && this.steam === 'steamWasd' && e.code === 'KeyE') word = 'no'; // the B button
    if (!bit && !word) return;
    e.preventDefault();
    if (down) { this.keys.add(e.code); if (!e.repeat) this.taps |= bit || 0; this.use('keys'); }
    if (down && !e.repeat && word && (menu || word === 'pause' || word === 'map' || word === 'no')) this.onMenu(word === 'no' && !menu ? 'pause' : word);
    else if (down && e.repeat && menu && /up|down|left|right/.test(word)) this.onMenu(word);
    // Counted from now, because what the first key opened may have taken a while.
    if (down && !e.repeat && menu && word === 'yes') this.yes = { code: e.code, at: performance.now() };
  }

  // Read the controllers. Call once per drawn frame.
  poll() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
    let bits = 0;
    let words = 0;
    for (const p of pads) {
      const { on, hat: hatted } = K.standard(p);
      const [x = 0, y = 0] = p.axes;
      const B = K.BUTTON;
      let b = 0;
      if (on(14) || x < -0.35) b |= B.LEFT;
      if (on(15) || x > 0.35) b |= B.RIGHT;
      if (on(12) || y < -0.55) b |= B.UP;
      if (on(13) || y > 0.55) b |= B.DOWN;
      // Some older pads report the cross as a ninth axis.
      if (hatted) {
        const hat = Math.round((p.axes[9] + 1) * 3.5);
        if (hat >= 0 && hat <= 7) b |= [B.UP, B.UP | B.RIGHT, B.RIGHT, B.RIGHT | B.DOWN, B.DOWN, B.DOWN | B.LEFT, B.LEFT, B.LEFT | B.UP][hat];
      }
      if (on(0)) b |= B.JUMP;
      if (on(2)) b |= B.STRIKE;
      if (on(1) || on(5) || on(7)) b |= B.DASH;
      if (on(3) || on(4) || on(6)) b |= B.SPARK;
      let w = 0;
      if (on(9)) w |= 1;
      if (on(8)) w |= 2;
      // In menus, yes is the bottom button, except on Nintendo pads, where it is the right one.
      const right = K.Input.brandOf(p.id) === 'nintendo';
      // The spark button, which opened the shop or the hatch, also says yes to what is in there.
      if (on(right ? 1 : 0) || on(3)) w |= 4;
      if (on(right ? 0 : 1)) w |= 8;
      if (b || w) { this.use('pad', p); this.lastPad = p.index; }
      bits |= b;
      words |= w;
    }
    this.taps |= bits & ~this.pad;
    this.pad = bits;

    const B = K.BUTTON;
    const all = words | (bits & (B.LEFT | B.RIGHT | B.UP | B.DOWN)) << 8;
    const fresh = all & ~this.padBefore;
    const menu = this.menuMode();
    if (fresh & 1) this.onMenu('pause');
    else if (fresh & 2) this.onMenu('map');
    else if (menu && fresh & 4) this.onMenu('yes');
    else if (menu && fresh & 8) this.onMenu('no');
    // Directions repeat while held.
    const dir = all >> 8;
    this.padRepeat = dir && !(fresh >> 8) ? this.padRepeat + 1 : 0;
    if (menu && dir && (fresh >> 8 || (this.padRepeat > 24 && this.padRepeat % 7 === 0))) {
      this.onMenu(dir & B.UP ? 'up' : dir & B.DOWN ? 'down' : dir & B.LEFT ? 'left' : 'right');
    }
    this.padBefore = all;
  }

  bits() {
    let b = this.touch | this.pad | this.taps;
    this.taps = 0;
    for (const code of this.keys) b |= K.KEYS[code] || 0;
    for (const n of this.clicks) b |= this.clickBits[n] || 0;
    // Left and right together mean neither.
    if ((b & 3) === 3) b &= ~3;
    this.quiet &= b;
    return b & ~this.quiet;
  }

  // Ignore whatever is held now until it is let go, so closing a screen does not make Kipinä jump.
  hush() { this.quiet = 0; this.quiet = this.bits(); }

  rumble(strong, weak, ms) {
    if (!K.options.rumble) return;
    if (this.device === 'pad') {
      const p = navigator.getGamepads()[this.lastPad];
      p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
    } else if (this.device === 'touch') navigator.vibrate?.(Math.round(ms * 0.4));
  }

  // What to call a button on the device in use, as text for prompts.
  name(what) {
    return K.NAMES[this.kind][what] || (what === 'down' ? 'Down' : what);
  }

  // The same, short enough for a key cap in the game.
  short(what) {
    if (what === 'move' && /^(deck|steam)/.test(this.kind)) return this.name(what).split(' or ')[0];
    if (what === 'move') return { keys: K.options.keys?.left || K.options.keys?.right ? K.NAMES.keys.move : '← →', touch: 'Left pad', pad: 'Left stick' }[this.device];
    return this.name(what).split(' or ')[0];
  }
  words(text) { return text.replace(/\{(\w+)\}/g, (_, what) => this.name(what)); }
};

{
  const { LEFT, RIGHT, UP, DOWN, JUMP, STRIKE, DASH, SPARK } = K.BUTTON;
  // By place on the keyboard, so these also work on layouts other than QWERTY. The first two are named in prompts.
  const USUAL = {
    left: [LEFT, 'ArrowLeft', 'KeyA'], right: [RIGHT, 'ArrowRight', 'KeyD'], up: [UP, 'ArrowUp', 'KeyW'], down: [DOWN, 'ArrowDown', 'KeyS'],
    // Enter, R, Ctrl and Alt are there for the Steam Deck. See key() for when the last two count.
    jump: [JUMP, 'Space', 'KeyZ', 'KeyK', 'Enter'], strike: [STRIKE, 'KeyX', 'KeyJ', 'KeyR'], dash: [DASH, 'KeyC', 'ShiftLeft', 'ShiftRight', 'KeyL', 'ControlLeft', 'AltLeft'], spark: [SPARK, 'KeyE', 'KeyF', 'KeyI', 'KeyV'],
  };
  K.MOVES = { left: 'Left', right: 'Right', up: 'Up', down: 'Down', jump: 'Jump', strike: 'Swipe', spark: 'Spark', dash: 'Dash, once found' };
  const label = (code) => ({ ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' }[code] || code.replace(/^(Key|Digit)|(Left|Right)$/g, ''));
  K.keyLabel = (e) => (e.key.length === 1 && e.key !== ' ' ? e.key.toUpperCase() : label(e.code));
  K.chosen = (code) => Object.values(K.options.keys || {}).some((k) => k.code === code);

  // Put the usual keys in place, and over them the ones the player has chosen: { jump: { code, label } }.
  K.setKeys = () => {
    const mine = K.options.keys || {};
    K.KEYS = {};
    for (const [bit, ...codes] of Object.values(USUAL)) for (const c of codes) K.KEYS[c] = bit;
    for (const [what, k] of Object.entries(mine)) if (USUAL[what]) K.KEYS[k.code] = USUAL[what][0];
    const n = K.NAMES.keys;
    for (const [what, [bit, ...codes]] of Object.entries(USUAL)) {
      n[what] = mine[what]?.label || codes.filter((c) => K.KEYS[c] === bit).slice(0, 2).map(label).join(' or ') || 'nothing';
    }
    n.move = mine.left || mine.right ? `${n.left} and ${n.right}` : 'Arrow keys or A and D';
    n.map = K.KEYS.KeyM ? 'Tab' : 'M';
  };
  K.MENU_KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Enter: 'yes', Space: 'yes', KeyZ: 'yes', KeyX: 'yes', KeyJ: 'yes', KeyK: 'yes', KeyE: 'yes', KeyF: 'yes', Escape: 'no', Backspace: 'no', KeyP: 'pause', KeyM: 'map', Tab: 'map',
  };
  K.NAMES = {
    keys: { pause: 'Esc', ok: 'Enter' }, // the rest comes from K.setKeys
    touch: { move: 'Left pad', jump: 'Jump', strike: 'Swipe', dash: 'Dash', spark: 'Spark', map: 'Map', pause: 'Pause', ok: 'Tap' },
    xbox: { move: 'Left stick or D-pad', jump: 'A', strike: 'X', dash: 'B or RT', spark: 'Y or LT', map: 'View', pause: 'Menu', ok: 'A' },
    playstation: { move: 'Left stick or D-pad', jump: '✕', strike: '□', dash: '○ or R2', spark: '△ or L2', map: 'Create', pause: 'Options', ok: '✕' },
    nintendo: { move: 'Left stick or D-pad', jump: 'B', strike: 'Y', dash: 'A or ZR', spark: 'X or ZL', map: 'Minus', pause: 'Plus', ok: 'A' },
    deck: { move: 'Stick or D-pad', jump: 'A', strike: 'X', dash: 'B or R2', spark: 'Y or L2', map: 'View', pause: 'Menu', ok: 'A' },
    // The buttons of a Steam Deck while Steam turns them into keys: on the desktop, in the layout for browsers, and in the one for keyboard games.
    steamDesk: { move: 'Stick or D-pad', jump: 'A or Y', strike: 'R2', dash: 'L1 or R1', spark: 'L2', map: 'View', pause: 'Menu', ok: 'A' },
    steamWeb: { move: 'D-pad', jump: 'A', strike: 'R2', dash: 'B or L1', spark: 'Y or L2', map: 'L5', pause: 'Menu', ok: 'A' },
    steamWasd: { move: 'Stick or D-pad', jump: 'A', strike: 'X or R2', dash: 'R1 or L1', spark: 'Y or L2', map: 'View', pause: 'Menu', ok: 'A' },
  };
}

K.onLinux = () => /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);

// Browsers do not say that they run on a Steam Deck. Old laptops can have a screen of its size, but not its processor.
K.onDeck = () => {
  const is = (k) => Math.abs(Math.max(screen.width, screen.height) * k - 1280) < 9 && Math.abs(Math.min(screen.width, screen.height) * k - 800) < 9;
  return K.onLinux() && (navigator.hardwareConcurrency || 8) > 4 && (is(1) || is(window.devicePixelRatio || 1));
};

// Browsers put the buttons of the controllers they know in a standard order, or should.
// Gives on(i): is standard button i down? The player can turn X and Y round.
K.standard = (p) => {
  const { on, hat } = K.ordered(p);
  return { on: K.options.swap ? (i) => on(i === 2 ? 3 : i === 3 ? 2 : i) : on, hat };
};
K.ordered = (p) => {
  const raw = (i) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4);
  if (p.mapping === 'standard') {
    // Linux calls the X button "north". Firefox believes it, except for Xbox drivers, so on a Steam Deck and on
    // everything else that goes through Steam it has X and Y the wrong way round.
    const turned = K.onLinux() && /Firefox/.test(navigator.userAgent) && /28de/i.test(p.id);
    return { on: turned ? (i) => raw(i === 2 ? 3 : i === 3 ? 2 : i) : raw };
  }
  const past = (axis, sign) => () => (p.axes[axis] || 0) * sign > 0.4;
  const order = (list) => ({ on: (i) => [list[i]].flat().some((at) => (typeof at === 'function' ? at() : at !== undefined && raw(at))) });
  // Older versions of Firefox leave them as they come. First the Deck and the later Steam Controllers without Steam.
  if (/28de.*(1205|130[2-5])/i.test(p.id) && p.buttons.length >= 20) return order([3, 4, 5, 6, 7, 8, [9, past(9, 1)], [10, past(8, 1)], 11, 12, 14, 15, 16, 17, 18, 19]);
  // The order of Linux for Xbox controllers, which Steam copies. The triggers and the cross are axes.
  if (K.onLinux() && p.buttons.length === 11 && p.axes.length === 8) return order([0, 1, 2, 3, 4, 5, past(2, 1), past(5, 1), 6, 7, 9, 10, past(7, -1), past(7, 1), past(6, -1), past(6, 1)]);
  return { on: raw, hat: p.axes.length > 9 };
};

// Phones answer two quick taps, or two thumbs, by zooming the page. Safari does so even where the styles
// say not to, so those touches are taken from the browser here.
K.noZoom = () => {
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  const hard = { passive: false };
  for (const type of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(type, stop, hard);
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) stop(e); }, hard);
  let from = null;
  let last = 0;
  document.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    from = { x: t.clientX, y: t.clientY };
    // During play only the real buttons, Map and Pause, are tapped in the browser's way.
    if (!document.body.classList.contains('open') && !e.target.closest?.('button')) stop(e);
  }, hard);
  document.addEventListener('touchend', (e) => {
    const quick = e.timeStamp - last < 450;
    last = e.timeStamp;
    if (!quick || !from || e.target.closest?.('input, #pad')) return;
    const t = e.changedTouches[0];
    stop(e);
    // The second tap still counts, unless it was a swipe.
    if (Math.hypot(t.clientX - from.x, t.clientY - from.y) < 12) e.target.closest?.('button, a, label, #panel, #boss')?.click();
  }, hard);
};

// The on-screen pad: a stick for the left thumb, and buttons that can be slid between without lifting.
// The thumb may land anywhere on its side. The stick comes along, so that it is never out of reach.
K.TouchPad = class {
  constructor(root, input) {
    this.input = input;
    const thumb = root.querySelector('#thumb');
    this.stick = root.querySelector('#stick');
    this.knob = root.querySelector('#knob');
    this.stickId = null;
    this.held = new Map();
    this.buttons = [...root.querySelectorAll('[data-bit]')];

    thumb.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.stickId !== null) return;
      thumb.setPointerCapture(e.pointerId);
      this.stickId = e.pointerId;
      const box = this.stick.getBoundingClientRect();
      this.reach = box.width / 2;
      this.home = this.mid = [box.left + this.reach, box.top + this.reach];
      this.stick.classList.add('on');
      input.use('touch');
      this.steer(e);
    });
    thumb.addEventListener('pointermove', (e) => { if (e.pointerId === this.stickId) this.steer(e); });
    const lift = (e) => { if (e.pointerId === this.stickId) { this.rest(); this.sum(); } };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) thumb.addEventListener(type, lift);

    const zone = root.querySelector('#buttons');
    const press = (e) => {
      e.preventDefault();
      input.use('touch');
      const bits = this.under(e);
      if (bits) this.held.set(e.pointerId, bits);
      this.sum();
    };
    zone.addEventListener('pointerdown', (e) => { e.target.releasePointerCapture?.(e.pointerId); this.held.set(e.pointerId, 0); press(e); });
    addEventListener('pointermove', (e) => { if (this.held.has(e.pointerId)) press(e); });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (this.held.delete(e.pointerId)) this.sum(); });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const type of ['touchstart', 'touchmove', 'touchend']) root.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  }

  // The button under a finger, or the closest one if it just missed. Between the swipe and its neighbour a thumb
  // presses both: a swipe costs nothing, and dashing or jumping with a swipe is one move and not two.
  under(e) {
    const { STRIKE, DASH, JUMP } = K.BUTTON;
    const off = {};
    let best = 0;
    let gap = 34;
    for (const el of this.buttons) {
      const b = el.getBoundingClientRect();
      if (!b.width) continue;
      const bit = +el.dataset.bit;
      off[bit] = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) - b.width / 2;
      if (off[bit] < gap) { gap = off[bit]; best = bit; }
    }
    const both = (a, b) => (best === a || best === b) && Math.max(off[a], off[b]) < 18;
    for (const other of [DASH, JUMP]) if (both(STRIKE, other)) return STRIKE | other;
    return best;
  }

  steer(e) {
    const reach = this.reach;
    let x = (e.clientX - this.mid[0]) / reach;
    let y = (e.clientY - this.mid[1]) / reach;
    const far = Math.hypot(x, y);
    if (far > 1) {
      // The stick follows a thumb that goes too far, so turning back is always a short way.
      this.mid = [e.clientX - (x / far) * reach, e.clientY - (y / far) * reach];
      x /= far;
      y /= far;
    }
    this.stick.style.translate = `${this.mid[0] - this.home[0]}px ${this.mid[1] - this.home[1]}px`;
    const { LEFT, RIGHT, UP, DOWN } = K.BUTTON;
    this.dir = (x < -0.28 ? LEFT : x > 0.28 ? RIGHT : 0) | (y < -0.5 ? UP : y > 0.5 ? DOWN : 0);
    this.knob.style.translate = `${x * reach * 0.6}px ${y * reach * 0.6}px`;
    this.sum();
  }

  sum() {
    let b = this.dir || 0;
    for (const bit of this.held.values()) b |= bit;
    this.input.taps |= b & ~this.input.touch;
    this.input.touch = b;
    for (const el of this.buttons) el.classList.toggle('on', !!(b & +el.dataset.bit));
  }

  rest() {
    this.stickId = null;
    this.dir = 0;
    this.stick.style.translate = this.knob.style.translate = '0 0';
    this.stick.classList.remove('on');
  }

  letGo() { this.held.clear(); this.rest(); this.sum(); }
};
