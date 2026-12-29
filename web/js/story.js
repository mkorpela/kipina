// Every word in the game, and which picture and music belong to each room.
'use strict';

const K = {};

K.ROOMS = [
  { name: 'Crash Bay', line: 'Cargo deck. Something fell in.', wall: 'crash', bg: 'crash', music: 'crash', haze: '#1d3a44', edge: '#7fb0b0', mote: 'spark' },
  { name: 'The Underroots', line: 'The garden went looking for water.', wall: 'green', bg: 'roots', music: 'roots', haze: '#2c2438', edge: '#93a45a', mote: 'spore' },
  { name: 'The Spine', line: 'Lifts out of order since day 1,311.', wall: 'crash', bg: 'spine', music: 'spine', haze: '#2a3a4c', edge: '#86a6b8', mote: 'dust' },
  { name: 'The Greenhouse', line: 'Nobody told the roses to stop.', wall: 'green', bg: 'green', music: 'green', haze: '#3d5a45', edge: '#a4c35c', mote: 'petal' },
  { name: 'Coolant Works', line: 'Do not drink. Do not swim. Do not fall.', wall: 'coolant', bg: 'coolant', music: 'coolant', haze: '#1f5560', edge: '#5fd0cf', mote: 'bubble' },
  { name: 'Cryo Gallery', line: 'Shh. Nine thousand people are sleeping.', wall: 'cryo', bg: 'cryo', music: 'cryo', haze: '#6d8ba4', edge: '#dff3ff', mote: 'snow' },
  { name: 'The Archive', line: 'Everything anybody wanted to remember.', wall: 'archive', bg: 'archive', music: 'archive', haze: '#5a3432', edge: '#e0a868', mote: 'paper' },
  { name: 'The Observatory', line: 'Something out there is still circling.', wall: 'bridge', bg: 'observatory', music: 'observatory', haze: '#1f3148', edge: '#d1b26a', mote: 'dust' },
  { name: 'Bridge Stair', line: 'Somebody has been counting.', wall: 'bridge', bg: 'stair', music: 'bridge', haze: '#2a4a48', edge: '#c9aa62', mote: 'snow' },
  { name: 'The Bridge', line: 'Somebody is still awake.', wall: 'bridge', bg: 'arena', music: 'bridge', haze: '#1c2c36', edge: '#c9aa62', mote: 'snow' },
  { name: 'Boiler Deck', line: 'Still warm. Somebody has been shovelling.', wall: 'boilers', bg: 'boilers', music: 'boilers', haze: '#4a2c22', edge: '#e0905a', mote: 'ember' },
  { name: 'The Furnace', line: 'Staff only. Staff of one.', wall: 'boilers', bg: 'furnace', music: 'boilers', haze: '#5a2a1a', edge: '#f0a060', mote: 'ember' },
  { name: 'The Chimney', line: 'Hot air rises. So should you.', wall: 'boilers', bg: 'chimney', music: 'boilers', haze: '#4a2c30', edge: '#e0905a', mote: 'ember' },
  { name: 'Outside', line: 'Mind the step. There is no step.', wall: 'outside', bg: 'outside', music: 'outside', haze: '#141c34', edge: '#8fa4d8', mote: 'star' },
  { name: 'The Sorting Hall', line: 'Nine million letters, all of them nearly delivered.', wall: 'crash', bg: 'sorting', music: 'puzzle', haze: '#28444a', edge: '#d8b878', mote: 'paper' },
  { name: 'Muistola', line: 'It plays back whatever you leave in it.', wall: 'archive', bg: 'memory', music: 'memory', haze: '#2a2850', edge: '#9fd6ff', mote: 'spore' },
  { name: 'Lost Parcels', line: 'If found, please shuffle.', wall: 'bridge', bg: 'lost', music: 'parcels', haze: '#3c2438', edge: '#e0a0b0', mote: 'paper' },
];

K.INTRO = [
  { art: 'intro-1', text: 'The starship Revontuli left for a new sun with nine thousand people on board. Every Sunday it sent a letter home.' },
  { art: 'intro-2', text: 'Then one night it put out every light it had, and the letters stopped. Nobody at home ever knew why.' },
  { art: 'intro-5', text: 'So home wrote back, and built couriers to carry the answer. Forty of them went out to look. Forty places stayed empty.' },
  { art: 'intro-3', text: 'A hundred years later, number forty-one found the ship. Not very gently.' },
  { art: 'intro-4', text: 'Courier 41 is called Kipinä, which means "spark". The job is one letter, addressed: "To whoever is still awake."' },
  { art: 'intro-6', text: 'The lamps are dead, the doors are shut, and the old machines have forgotten what visitors are. But somebody turned these lights off. So somebody must be in.' },
];

// {jump}, {strike}, {dash}, {spark} become the player's own keys or buttons.
K.GIFTS = {
  1: { art: 'get-claws', sound: 'KLANK!', name: 'Magnet Claws', text: 'Lean into a metal wall to slide down it slowly. Press {jump} to kick away, then come back higher up. Smooth, shiny walls are too slippery.' },
  2: { art: 'get-dash', sound: 'VWOOOSH!', name: 'Static Dash', text: 'Press {dash} to shoot straight ahead, on the ground or in the air. Nothing can touch you while you dash, and curtains of static let you through.' },
  3: { art: 'get-flare', sound: 'FWOOMPH!', name: 'Flare Jump', text: 'Press {jump} again in mid-air for a second jump. It comes back when you touch the ground, hold a wall or bounce off something.' },
  4: { art: 'get-express', sound: 'SHRIIP!', name: 'Express Stamp', text: 'Goes a long way. Your swipes reach further from now on.' },
  5: { art: 'get-fragile', sound: 'MMMM.', name: 'Fragile Stamp', text: 'Handle with care. Lamplight mends you twice as fast.' },
  6: { art: 'get-airmail', sound: 'FWIP!', name: 'Airmail Stamp', text: 'Never on the ground for long. You can dash again almost at once.' },
};

// The six parcel stickers from the hall of lost parcels, and a bag of nuts.
K.STICKERS = [
  { name: 'Three Ways', text: 'Three sparks instead of one.', color: '#4fd0c4' },
  { name: 'Springy', text: 'Sparks bounce off walls.', color: '#ff8fbd' },
  { name: 'Magnetic', text: 'Sparks turn toward machines.', color: '#b48cff' },
  { name: 'Carbon Copy', text: 'Every swipe happens twice.', color: '#ffa04d' },
  { name: 'Oversize', text: 'Huge sparks that hit twice as hard and go straight through.', color: '#ff6a55' },
  { name: 'Return to Sender', text: 'Orbs you swipe fly back as sparks.', color: '#6fb4ff' },
  { name: 'Bag of nuts', text: 'Twenty-five brass nuts.', color: '#f0c860' },
];
K.FIRST_STICKER = { art: 'get-sticker', sound: 'ZWIP!', text: 'From now on your swipes throw a spark. Every sticker adds its own trick to all the others.' };

K.PAGES = [
  { art: 'page-1', head: "Warden's log, day 1", text: 'Passengers loaded: 9,012. One of them bit my thumb. Her name is Tuuli and she is four. I have decided not to report it.' },
  { art: 'page-2', head: "Warden's log, day 212", text: 'The gardener says roses need a little water. Nobody has ever told me how much a little is. Tuuli laughed so hard that she had to sit down. Note to self: do it again tomorrow.' },
  { art: 'page-3', head: "Warden's log, day 1,304", text: 'Something has found us. Many somethings. Their wings are as wide as houses and they make no sound. Whenever we light a window, they turn towards it. The passengers are frightened. I was not built to be frightened. I have checked the locks eleven times.' },
  { art: 'page-4', head: "Warden's log, day 1,310", text: 'Everyone will sleep until it is safe. The captain stays up, because captains do. "Keep them dark, old friend," she said. "Keep them hidden. When it is over, they will send us a letter." I asked how long that takes. She said, "Oh, not long."' },
  { art: 'page-5', head: "Warden's log, day 1,311", text: 'I put the lights out myself, so that it would be done quietly. Tuuli asked me to leave one on. I said no. I have thought about that every day since.' },
  { art: 'page-6', head: "Warden's log, day twenty thousand and something", text: 'The captain is under the roses now. I give them a little water. I have run out of wall to count on. There is no letter.' },
  { art: 'page-7', head: "Warden's log", text: 'Something is glowing on the lower decks. No lights. That is the rule. I do not remember who made it. I do not remember what is in the round glass beds. I only remember: no lights.' },
  { art: 'page-8', head: 'Courier 41, first memory', text: '"Forty couriers went looking," he said, and tied the scarf twice so that it would hold. "You can\'t find a ship that has no lights. But somebody else never lost it. They have been circling it for a hundred years. So don\'t look for the ship, little spark. Follow the moths."' },
];

// Papers that nobody was meant to find.
K.PAPERS = {
  E: { art: 'page-council', head: 'Council notes, day 1,308', text: 'Item one: who eats whom. The crawlers eat screws. The crawlers gather under the lamps. The moths gather at the lamps too. Everything on this chart eats the thing before it, so the last arrow must point at us. Passed, eight votes to one. The one against asked if anybody had actually seen a moth eat anything.' },
  M: { art: 'page-tuuli', head: 'Purple crayon, day 1,309', text: '"This is Unto. He is as big as my house. I looked and looked and he does not have a mouth. He only wants to see the lamp." Found behind a heater. Nobody showed it to the council, because it was past bedtime.' },
  L: { art: 'page-17', head: 'Courier 17', text: 'Number seventeen got here first, a long time ago. Nobody heard the knocking. So it sat down where it could be seen from far away, held on to its letter, and kept its tail lit for whoever came next. The moths have kept it company ever since.' },
};
K.GARDEN_PAGE = { art: 'page-garden', head: "Captain's log, last page", text: 'My old friend waters the roses every morning. One drop each, very carefully. I have not had the heart to explain. If the garden is in bloom when you read this, then somebody finally gave it a proper drink. Thank you. Now go and see about the lights.' };

K.WARDEN = {
  meet: 'NO LIGHTS.',
  warn: { 1: ['STAND STILL.', 'BACK TO THE DARK.'], 4: ['QUIET.', 'THEY WILL SEE.'], 6: ['PUT IT OUT.', 'GO OUT.'] },
  angry: 'THEY WILL SEE YOU. THEY WILL FOLLOW YOU IN.',
  freed: '...what was I guarding?',
};
K.STOKER = {
  meet: 'WHO LET THE COLD IN?',
  warn: { 1: ['COMING THROUGH!', 'MIND YOUR TOES!'], 4: ['HOOOOH...', 'DEEP BREATH...'], 6: ['SHOVEL, SHOVEL!', 'HOT! HOT! HOT!'] },
  angry: 'NINE THOUSAND PAIRS OF FEET, AND ONE SHOVEL!',
  freed: '...hang on. You\'re not the cold. You\'re the POST!',
  after: 'Up the chimney with you, then. I\'ll light the big one.',
};
K.RUMBLE = 'Far below, somebody very helpful has lit the big one.';

K.FIRST_LAMP = 'Lamplight mends you. Far above, something heavy turns its head.';
// What the ship gives back at nine, eighteen and twenty-seven lamps.
K.BRIGHTER = {
  1: 'Nine lamps, and the old tube post is humming again! At a charging station, open the map with {map} and travel by tube.',
  2: 'Eighteen lamps. The ship looks almost awake, and it has found you one more bulb of health.',
  3: 'Every lamp on the ship is lit. The dark has nowhere left to sit, and your tail has caught the northern lights.',
};
K.DOORMAN = ['NO ENTRY!', 'WE ARE CLOSED!', 'NOT TODAY!', 'STAFF ONLY!', 'DONK!'];
K.INK_STAMPS = ['LATE', 'FRAGILE', 'OOPS', 'VOID', 'APPROVED', 'RETURN'];

K.LOKERO = {
  first: 'A customer! Take a number, please. Forty-one? What a coincidence.',
  hello: ['Next, please! Oh. Just you.', 'Nothing for you today. Nothing for anybody, really.', 'Do mind the queue.', 'I have sorted everything twice. By colour, then by smell.'],
  thanks: ['Stamped, sealed, yours.', 'No refunds. I have lost the form.', 'A pleasure. Do come again. Please.'],
  poor: 'That costs more nuts than you have. The rusty ones out there are full of them.',
  gone: 'Sold out! I have never said that before.',
};
// In the order of SHELF in engine/game.blood.
K.SHELF = [
  { icon: 'mapItem', name: 'Map of the ship', text: 'Shows every room, and what is still lying in it.', price: 20, bit: 256 },
  { icon: 'oil', name: 'Quick oil', text: 'Run faster.', price: 40, bit: 64 },
  { icon: 'coil2', name: 'Copper coil', text: 'Lighting a lamp takes less static.', price: 50, bit: 128 },
  { icon: 'cell', name: 'Spare cell', text: 'One more bulb of health.', price: 70, bit: 512 },
];

K.PLANTS = [
  { name: "Captain's rose", gift: 'A rose for your chest. One more bulb of health!' },
  { name: 'Lamp-flower', gift: 'It crackles! Your tail charges twice as fast now.' },
  { name: 'Nut tree', gift: 'Forty brass nuts, still warm from the sun lamp.' },
  { name: 'Moonberry', gift: 'Something is stuck to this berry.' },
];

K.ENDING = [
  { art: 'end-1', text: '"Delivery for the Warden," said Kipinä. "Sorry it\'s late."' },
  { letter: true },
  { art: 'end-2', text: 'It only needed a spark.' },
  { art: 'end-moths', text: 'And out in the dark, ten thousand lost things saw a lamp in a window, and came home.' },
  { art: 'end-3', head: "Warden's log, day 1", text: 'Passengers awake: 9,012. One of them bit my thumb. I have decided to leave the lights on.' },
];
// Comes before the last panel if Courier 17 was found.
K.ENDING_17 = { art: 'end-foxes', text: '"Signed for," said the Warden, and tied the blue scarf twice so that it would hold. "You were never late. We were."' };

K.LETTER = [
  'Dear Revontuli,',
  'We went out and met them. It took us a long time to be brave enough.',
  'They were never hunting you. They were lost, and you were the only light for a hundred years in any direction.',
  'So please put the lamps back on. They are only moths.',
  'With love from everybody at home',
  'P.S. This is copy number 41. We will keep sending it until somebody writes back.',
];

K.SECRET = { art: 'end-letter', text: '"Dear Earth. Thank you for your letter. The moths are very polite. We are keeping the fox."' };
K.SECRET_17 = '"Dear Earth. Thank you for your letters. The moths are very polite. We are keeping the foxes."';
K.SECRET_HINT = 'The Warden is still missing {n} of its log. It would like them back.';

K.CREDITS = 'Kipinä is Finnish for "spark". The Finnish word for the northern lights, revontulet, means "fox fires": in an old story a fox paints them on the sky with its tail. The game runs on Blood, compiled to WebAssembly. Art and music were made with Gemini models.';

// How each thing that can be picked up looks: picture, height and the colour of its light.
K.FINDS = {
  1: { name: 'claws', high: 27, light: '255,150,70' }, 2: { name: 'dashgem', high: 28, light: '90,220,255' }, 3: { name: 'flare', high: 33, light: '255,190,70' },
  4: { name: 'stamp4', high: 25, light: '255,110,90' }, 5: { name: 'stamp5', high: 25, light: '255,215,110' }, 6: { name: 'stamp6', high: 25, light: '130,195,255' },
  '*': { name: 'page', high: 16, light: '255,240,200' }, '+': { name: 'cell', high: 17, light: '255,200,90' }, E: { name: 'chart', high: 17, light: '255,240,200' },
  M: { name: 'crayon', high: 18, light: '215,170,255' }, n: { name: 'nuts', high: 17, light: '255,210,110' }, s: { light: '170,225,110' },
};

// What to do next: shown on the map.
K.goal = (s) => {
  if (s.freed) return 'The Warden is waiting on the bridge. You still have a letter to deliver.';
  if (s.abilities & 4) return 'The top of the Spine is too smooth to climb, but you can jump twice now. Somebody is up there.';
  if (s.warm) return 'The boiler doors stand open. Something bright is hanging behind the furnace.';
  if (s.abilities & 2) return 'Static lets you through now. Under the west end of the Coolant Works the floor is only a grating, and it is warm down there.';
  if (s.abilities & 1) return 'Metal walls can be climbed now. The far end of the Coolant Works goes up a long way.';
  return 'Find whoever is still awake. The Greenhouse is overgrown, but something in there still hums.';
};

// Tips that appear once, close to where they help. Places are map tiles. The puzzle rooms have none:
// there the machines show what they do.
K.TIPS = [
  { id: 'move', room: 0, from: [30, 60], to: [37, 68], text: '{move} to walk. {jump} to jump. Hold it to jump higher.' },
  { id: 'lamp', room: 0, from: [38, 60], to: [41, 68], text: 'Running charges your tail with static. At a dead lamp, press {spark} to light it.' },
  { id: 'strike', room: 0, from: [45, 60], to: [60, 68], text: '{strike} to swipe. Hold up or down to aim.' },
  { id: 'station', text: 'Plugged in, rested and saved. If you fall, you wake up here.' },
  { id: 'drop', room: 2, from: [60, 40], to: [90, 50], text: 'Hold down and press {jump} to drop through a ledge.' },
  { id: 'bounce', room: 3, from: [30, 40], to: [48, 50], text: 'In the air, hold down and press {strike} to bounce off machines.' },
];
K.TIP_MEND = 'Stand by a lit lamp to mend.';
K.TIP_FIZZ = 'Not enough static yet. Run about to charge your tail.';
