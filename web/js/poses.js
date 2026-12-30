// Where things are inside each drawing, in pixels of its cell in the sprite atlas (js/atlas.js).
'use strict';

// Kipinä: [feet x, feet y, neck x, neck y, tail root x, tail root y]. The feet point is put at the
// middle of the bottom of the body. `flip` turns about its middle instead.
K.HERO_SCALE = 0.096;
K.HERO = {
  run1: [129, 238, 138, 132, 101, 172], run2: [131, 239, 136, 139, 98, 179], run3: [131, 237, 138, 132, 102, 173],
  run4: [128, 238, 135, 132, 99, 170], run5: [129, 240, 139, 136, 100, 177], run6: [131, 237, 139, 132, 99, 173],
  leap: [138, 232, 150, 125, 118, 162], apex: [127, 230, 135, 125, 106, 164], fall: [121, 232, 120, 134, 101, 177],
  dash: [143, 197, 153, 154, 106, 157], cling: [142, 226, 138, 127, 110, 177], flip: [130, 130, 114, 126, 62, 156],
  wind: [126, 239, 134, 136, 99, 174], swipe: [123, 239, 136, 134, 88, 173], follow: [115, 239, 128, 137, 81, 173],
  up: [133, 233, 139, 109, 109, 157], down: [118, 222, 116, 116, 77, 153], hurt: [123, 229, 115, 123, 108, 177],
  idle1: [157, 254, 159, 145, 135, 199], idle2: [126, 254, 127, 148, 102, 201], look: [100, 254, 105, 142, 76, 200],
  swim1: [155, 172, 166, 152, 122, 184], swim2: [133, 172, 143, 152, 99, 184], tread: [100, 178, 113, 141, 82, 186],
  tuck: [140, 232, 146, 165, 98, 196], push: [96, 230, 116, 131, 76, 172],
  weary1: [127, 242, 143, 137, 92, 175], weary2: [116, 241, 138, 142, 76, 175], limp1: [110, 240, 143, 136, 81, 172],
  limp2: [126, 233, 143, 128, 91, 168], sink: [112, 233, 135, 150, 82, 198], rise: [102, 236, 146, 162, 78, 204],
  mend: [152, 232, 150, 139, 120, 195], sit: [128, 235, 123, 152, 103, 211], off: [106, 235, 100, 180, 52, 178],
};

// The eyes in each drawing, the near one and the far one, for the poses that keep them open. The weary ones
// are drawn with an empty visor, so that their eyes can be anything.
K.GAZE = {
  run1: [[164, 93], [185, 93]], run2: [[164, 100], [186, 100]], run3: [[164, 93], [185, 92]], run4: [[164, 92], [185, 91]],
  run5: [[163, 96], [185, 95]], run6: [[164, 92], [185, 92]], leap: [[160, 78], [179, 72]], apex: [[149, 89], [169, 89]],
  fall: [[137, 106], [161, 110]], dash: [[197, 121], [217, 122]], cling: [[137, 88], [156, 84]], flip: [[148, 131]],
  wind: [[165, 101], [185, 102]], swipe: [[163, 105], [183, 105]], follow: [[152, 106], [172, 108]], up: [[144, 65], [164, 58]],
  down: [[156, 99], [177, 103]], idle1: [[173, 100], [194, 99]], idle2: [[149, 109], [173, 108]], look: [[109, 87], [133, 82]],
  swim1: [[198, 121], [220, 122]], swim2: [[175, 123], [199, 124]], tread: [[109, 87], [132, 82]],
  weary1: [[170, 99], [192, 100]], weary2: [[166, 111], [188, 113]], limp1: [[160, 99], [182, 100]], limp2: [[172, 93], [194, 94]],
  sink: [[162, 118], [185, 120]], rise: [[165, 117], [187, 116]],
};
K.BARE = new Set(['weary1', 'weary2', 'limp1', 'limp2', 'sink', 'rise']);

// One stride: reach, plant, pass, push. Both legs look alike, so two rounds read as left and right.
K.RUN = ['run1', 'run2', 'run5', 'run6', 'run4', 'run2', 'run5', 'run3'];

// Machines: scale, then for each drawing the point that sits at the middle of the bottom of the
// body (or the middle of the body for the wisp).
K.FOES = [
  { w: 20, h: 13, scale: 0.12, at: { crawl1: [168, 197], crawl2: [160, 197], coil: [160, 197], charge: [160, 192] } },
  { w: 14, h: 16, scale: 0.16, mid: true, at: { wisp1: [212, 94], wisp2: [188, 96], angry: [210, 76], dive: [198, 96] } },
  { w: 16, h: 18, scale: 0.12, at: { asleep: [198, 238], awake: [164, 238], aim: [196, 234], recoil: [150, 233] } },
  { w: 40, h: 46, scale: 0.13, at: { guard: [271, 486], crouch: [268, 482], midair: [277, 470], slam: [275, 462], rush: [280, 451], kneel: [260, 465] } },
  { w: 26, h: 16, scale: 0.17, mid: true, names: ['moth1', 'moth2', 'moth3', 'mothOh'] },
  { w: 17, h: 16, scale: 0.115, names: ['roll0', 'dizzy'], round: ['ball1', 'ball2'] },
  { w: 34, h: 36, scale: 0.135, names: ['stoker', 'stokeWind', 'stokeIn', 'stokeOut', 'stokeSit'], round: ['stokeBall'] },
  { w: 18, h: 24, scale: 0.118, at: { door1: [176, 285], doorWind: [165, 286], doorSlam: [190, 270], doorOpen: [141, 273], doorTurn: [150, 272] } },
  { w: 26, h: 14, scale: 0.122, at: { stamper: [162, 191], stamped: [145, 192] } },
  { w: 22, h: 20, scale: 0.142, names: ['carry1', 'carry2', 'carryWind', 'carryLeap', 'carryOpen'] },
  { w: 11, h: 8, scale: 0.125, names: ['mite1', 'mite2', 'miteHop'], round: ['miteTumble'] },
  { w: 26, h: 11, scale: 0.215, mid: true, names: ['eel1', 'eel2', 'eel3', 'eelCoil', 'eelZap', 'eelLimp'] },
  // It hangs from a rail, which is drawn a little aslant in the pictures.
  { w: 24, h: 42, scale: 0.15, mid: true, at: { curfew: [205, 196], curfewSees: [200, 196], curfewRuns: [208, 190], curfewZzz: [204, 196] } },
];
// The Warden's eye in each drawing, for the glow.
K.EYES = { guard: [304, 126], crouch: [331, 208], midair: [293, 156], slam: [359, 181], rush: [381, 137], kneel: [331, 182] };

// Where to hold a picture that is not listed above: by its feet or by its middle.
K.foot = (name) => { const a = K.ATLAS[name]; return [a[4] + a[2] / 2, a[5] + a[3] - 6]; };
K.mid = (name) => { const a = K.ATLAS[name]; return [a[4] + a[2] / 2, a[5] + a[3] / 2]; };
for (const f of K.FOES) {
  if (!f.names) continue;
  f.at = {};
  for (const n of f.names) f.at[n] = f.mid ? K.mid(n) : K.foot(n);
  for (const n of f.round || []) f.at[n] = K.mid(n);
}
// The Stoker leans about, so these are set by eye.
K.FOES[6].at.stokeWind[0] = 190;
K.FOES[6].at.stokeOut[0] = 196;
// Each picture of the moth has its body somewhere else. Pinned to the eye, and turned a little so that
// the body points the same way, only the wings move: the place of the eye, and the turn.
K.MOTH = { moth1: [222, 142, 0.08], moth2: [207, 132, 0], moth3: [218, 77, -0.08], mothOh: [217, 123, 0.14] };
const pinned = (dx, dy) => Object.fromEntries(Object.entries(K.MOTH).map(([n, [x, y, turn]]) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [n, [x - dx * c - dy * s, y - dy * c + dx * s]];
}));
K.FOES[4].at = pinned(51, 10);
// On a tail its wings are down most of the time, and those are in the middle.
K.MOTH_SITS = pinned(42, -40);
// A moth as big as a rowing boat.
K.BIG_MOTH = { ...K.FOES[4], w: 56, h: 34, scale: 0.36 };
// The night shift stands just like its daytime self.
for (const f of K.FOES) for (const n of Object.keys(f.at)) if (K.ATLAS[`${n}X`]) f.at[`${n}X`] = f.at[n];
