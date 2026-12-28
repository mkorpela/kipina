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
  mend: [152, 232, 150, 139, 120, 195], sit: [128, 235, 123, 152, 103, 211], off: [106, 235, 100, 180, 52, 178],
};
// One stride: reach, plant, pass, push. Both legs look alike, so two rounds read as left and right.
K.RUN = ['run1', 'run2', 'run5', 'run6', 'run4', 'run2', 'run5', 'run3'];

// Machines: scale, then for each drawing the point that sits at the middle of the bottom of the
// body (or the middle of the body for the wisp).
K.FOES = [
  { w: 20, h: 13, scale: 0.12, at: { crawl1: [168, 197], crawl2: [160, 197], coil: [160, 197], charge: [160, 192] } },
  { w: 14, h: 16, scale: 0.16, mid: true, at: { wisp1: [212, 94], wisp2: [188, 96], angry: [210, 76], dive: [198, 96] } },
  { w: 16, h: 18, scale: 0.12, at: { asleep: [198, 238], awake: [164, 238], aim: [196, 234], recoil: [150, 233] } },
  { w: 40, h: 46, scale: 0.13, at: { guard: [271, 486], crouch: [268, 482], midair: [277, 470], slam: [275, 462], rush: [280, 451], kneel: [260, 465] } },
];
// The Warden's eye in each drawing, for the glow.
K.EYES = { guard: [304, 126], crouch: [331, 208], midair: [293, 156], slam: [359, 181], rush: [381, 137], kneel: [331, 182] };
