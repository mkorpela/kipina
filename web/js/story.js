// Every word in the game, and which picture and music belong to each room.
'use strict';

const K = {};

K.ROOMS = [
  { name: 'Crash Bay', line: 'Cargo deck. Something fell in.', wall: 'crash', bg: 'crash', music: 'crash', haze: '#1d3a44', edge: '#7fb0b0', mote: 'spark' },
  { name: 'The Underroots', line: 'The garden went looking for water.', wall: 'green', bg: 'roots', music: 'roots', haze: '#2c2438', edge: '#93a45a', mote: 'spore' },
  { name: 'The Spine', line: 'Lifts out of order since day 1,311.', wall: 'crash', bg: 'spine', music: 'spine', haze: '#2a3a4c', edge: '#86a6b8', mote: 'dust' },
  { name: 'The Greenhouse', line: 'Nobody told the roses to stop.', wall: 'green', bg: 'green', music: 'green', haze: '#3d5a45', edge: '#a4c35c', mote: 'petal' },
  { name: 'Coolant Works', line: 'Do not drink. Do not swim. Do not fall.', wall: 'coolant', bg: 'coolant', music: 'coolant', haze: '#1f5560', edge: '#5fd0cf', mote: 'bubble' },
  { name: 'Cryo Gallery', line: 'Shh. Nine thousand people are sleeping.', after: 'Nine thousand unmade beds.', wall: 'cryo', bg: 'cryo', music: 'cryo', haze: '#6d8ba4', edge: '#dff3ff', mote: 'snow' },
  { name: 'The Archive', line: 'Everything anybody wanted to remember.', wall: 'archive', bg: 'archive', music: 'archive', haze: '#5a3432', edge: '#e0a868', mote: 'paper' },
  { name: 'The Observatory', line: 'Something out there is still circling.', after: 'Something out there is waving.', wall: 'bridge', bg: 'observatory', music: 'observatory', haze: '#1f3148', edge: '#d1b26a', mote: 'dust' },
  { name: 'Bridge Stair', line: 'Somebody has been counting.', after: 'Nobody is counting any more.', wall: 'bridge', bg: 'stair', music: 'bridge', haze: '#2a4a48', edge: '#c9aa62', mote: 'snow' },
  { name: 'The Bridge', line: 'Somebody is still awake.', after: 'Somebody is humming.', wall: 'bridge', bg: 'arena', music: 'bridge', haze: '#1c2c36', edge: '#c9aa62', mote: 'snow' },
  { name: 'Boiler Deck', line: 'Still warm. Somebody has been shovelling.', wall: 'boilers', bg: 'boilers', music: 'boilers', haze: '#4a2c22', edge: '#e0905a', mote: 'ember' },
  { name: 'The Furnace', line: 'Staff only. Staff of one.', wall: 'boilers', bg: 'furnace', music: 'boilers', haze: '#5a2a1a', edge: '#f0a060', mote: 'ember' },
  { name: 'The Chimney', line: 'Hot air rises. So should you.', wall: 'boilers', bg: 'chimney', music: 'boilers', haze: '#4a2c30', edge: '#e0905a', mote: 'ember' },
  { name: 'Outside', line: 'Mind the step. There is no step.', wall: 'outside', bg: 'outside', music: 'outside', haze: '#141c34', edge: '#8fa4d8', mote: 'star' },
  { name: 'The Sorting Hall', line: 'Nine million letters, all of them nearly delivered.', wall: 'crash', bg: 'sorting', music: 'puzzle', haze: '#28444a', edge: '#d8b878', mote: 'paper' },
  { name: 'Muistola', line: 'It plays back whatever you leave in it.', wall: 'archive', bg: 'memory', music: 'memory', haze: '#2a2850', edge: '#9fd6ff', mote: 'spore' },
  { name: 'Lost Parcels', line: 'If found, please shuffle.', wall: 'bridge', bg: 'lost', music: 'parcels', haze: '#3c2438', edge: '#e0a0b0', mote: 'paper' },
  { name: 'The Bilge', line: 'Every ship has one. Nobody shows it to the guests.', after: 'The guests have asked for a tour.', wall: 'coolant', bg: 'bilge', music: 'coolant', haze: '#1c3a38', edge: '#7fc0a8', mote: 'bubble' },
  { name: 'Clocking-In Hall', line: 'Nobody goes home before the bell.', after: 'Everybody has gone home. Some of them miss it.', wall: 'boilers', bg: 'shift', music: 'bridge', haze: '#3c2026', edge: '#d8a068', mote: 'dust' },
  { name: 'The Long Window', line: 'Closed, because of the view.', after: 'Somebody very big is looking in.', wall: 'cryo', bg: 'window', music: 'outside', haze: '#232848', edge: '#c3cdf2', mote: 'star' },
];

K.INTRO = [
  { art: 'intro-1', text: 'The starship Revontuli left for a new sun with nine thousand people on board. Every Sunday it sent a letter home.' },
  { art: 'intro-2', text: 'Then one night it put out every light it had. The last letter home was very short: "Something is following us."' },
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
  i: { art: 'get-nose', sound: 'SNIFF!', name: 'Brass Nose', text: 'Every letter knows where it wants to go, and now you can smell it too. From now on the map shows a red ring around the next place.' },
};

// What the three rooms against the clock give.
K.PRIZES = {
  diver: { art: 'get-diver', sound: 'GLUG!', name: "Diver's Bulb", text: 'The one light on the ship that nobody could find to put out. It has been at the bottom of the drain all along. One more bulb on your string.' },
  card: { art: 'get-card', sound: 'DRRRING!', name: 'Time Card', text: 'Stamped for one whole night. When your last bulb would go out, it now works overtime and holds, once between two rests.' },
  dust: { art: 'get-dust', sound: 'SHIMMER!', name: 'Silver Dust', text: 'Something enormous once leaned on this window to look in, and it was careful not to break it. The dust it left clings to your tail. Every machine you break now leaves some static there.' },
};

// The six parcel stickers from the hall of lost parcels, and a bag of nuts.
K.STICKERS = [
  { name: 'Three Ways', text: 'Three sparks instead of one.', color: '#4fd0c4' },
  { name: 'Springy', text: 'Sparks bounce off walls.', color: '#ff8fbd' },
  { name: 'Magnetic', text: 'Sparks turn toward machines.', color: '#b48cff' },
  { name: 'Carbon Copy', text: 'Every swipe happens twice.', color: '#ffa04d' },
  { name: 'Oversize', text: 'Huge sparks that hit twice as hard and go straight through.', color: '#ff6a55' },
  { name: 'Return to Sender', text: 'Orbs you swipe fly back as sparks.', color: '#6fb4ff' },
  { name: 'Bag of nuts', text: 'Ten brass nuts.', color: '#f0c860' },
];
K.FIRST_STICKER = { art: 'get-sticker', sound: 'ZWIP!', text: 'From now on your swipes throw a spark. Every sticker adds its own trick to all the others.' };

K.PAGES = [
  { art: 'page-1', head: "Warden's log, day 1", text: 'Passengers loaded: 9,012. One of them bit my thumb. Her name is Tuuli and she is four. I have decided not to report it.' },
  { art: 'page-2', head: "Warden's log, day 212", text: 'The gardener says roses need a little water. Nobody has ever told me how much a little is. Tuuli laughed so hard that she had to sit down. Note to self: do it again tomorrow.' },
  { art: 'page-3', head: "Warden's log, day 1,304", text: 'Something has found us. Many somethings. The biggest have wings as wide as houses, and they make no sound. Whenever we light a window, they turn towards it. The passengers are frightened. I was not built to be frightened. I have checked the locks eleven times.' },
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
  L: { art: 'page-17', head: 'Courier 17', text: 'Number seventeen got here first, a long time ago. It knocked. Nobody opened. So it sat down where it could be seen from far away, held on to its letter, and kept its tail lit for whoever came next. The moths have kept it company ever since.' },
};
K.GARDEN_PAGE = { art: 'page-garden', head: "Captain's log, last page", text: 'My old friend waters the roses every morning. One drop each, very carefully. I have not had the heart to explain. If the garden is in bloom when you read this, then somebody finally gave it a proper drink. Thank you. Now go and see about the lights.' };

K.WARDEN = {
  meet: 'NO LIGHTS.',
  warn: { 1: ['STAND STILL.', 'BACK TO THE DARK.'], 4: ['QUIET.', 'THEY WILL SEE.'], 6: ['PUT IT OUT.', 'GO OUT.'] },
  angry: 'THEY WILL SEE YOU. THEY WILL FOLLOW YOU IN.',
  freed: '...what was I guarding?',
  dazzled: ['TOO BRIGHT!', 'MY EYES!', 'NOT THE LAMP!'],
  visit: ['I have read it nine times now. It is still good.', 'Tuuli says I should smile. I am smiling.', 'I left a lamp on for you. I left all of them on.', 'Mind your thumb around that one. She bites.'],
};
K.STOKER = {
  meet: 'WHO LET THE COLD IN?',
  warn: { 1: ['COMING THROUGH!', 'MIND YOUR TOES!'], 4: ['HOOOOH...', 'DEEP BREATH...'], 6: ['SHOVEL, SHOVEL!', 'HOT! HOT! HOT!'] },
  angry: 'NINE THOUSAND PAIRS OF FEET, AND ONE SHOVEL!',
  freed: '...hang on. You\'re not the cold. You\'re the POST!',
  after: 'Up the chimney with you, then. I\'ll light the big one.',
  about: 'Be gentle with the one upstairs. It used to be the funny one.',
};
K.LEAK = 'You landed on this ship rather hard, and it cracked the glass. Weld all three cracks before the air is gone!';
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
  nose: 'Our old postman had a brass nose that smelled where every letter wanted to go. He left it up in the Observatory when he went to bed. Nobody has collected it.',
  voice: 'That voice? That is the Warden. It used to read bedtime stories over those loudspeakers.',
  after: 'A letter going OUT? I have practised for a hundred years. ...Where does the stamp go?',
};
// In the order of SHELF in engine/game.blood, which knows the prices.
K.SHELF = [
  { icon: 'mapItem', name: 'Map of the ship', text: 'Shows every room, and what is still lying in it.', bit: 256 },
  { icon: 'oil', name: 'Quick oil', text: 'Run faster.', bit: 64 },
  { icon: 'coil2', name: 'Copper coil', text: 'Lighting a lamp takes less static.', bit: 128 },
  { icon: 'cell', name: 'Spare cell', text: 'One more bulb of health.', bit: 512 },
];

K.PLANTS = [
  { name: "Captain's rose", gift: 'A rose for your chest. One more bulb of health!' },
  { name: 'Lamp-flower', gift: 'It crackles! Your tail charges twice as fast now.' },
  { name: 'Nut tree', gift: 'Forty brass nuts, still warm from the sun lamp.' },
  { name: 'Moonberry', gift: 'Something is stuck to this berry.' },
];

K.ENDING = [
  { art: 'end-1', text: '"Nine thousand people," said Kipinä. "All safe. You did it very well." Then it held out the letter. "Sorry it\'s late."' },
  { letter: true },
  { art: 'end-2', text: 'The Warden read it twice. "She said it would not be long," it said. Its own lamp had been out for a hundred years. It only needed a spark.' },
  { art: 'end-moths', text: 'And out in the dark, ten thousand lost things saw a lamp in a window, and came home.' },
  { art: 'end-3', head: "Warden's log, day 1", text: 'Passengers awake: 9,012. One of them bit my thumb. I have decided to leave the lights on.' },
];
// Comes before the last panel if Courier 17 was found.
K.ENDING_17 = { art: 'end-foxes', text: '"Signed for," said the Warden, and tied the blue scarf twice so that it would hold. "You were never late. We were."' };

K.LETTER = [
  'Dear Revontuli,',
  'We went out and met the ones who were following you. It took us a long time to be brave enough.',
  'They were never hunting you. They were lost in the dark, and you were the only lamp in it.',
  'So please put the lamps back on. They are only moths.',
  'With love from everybody at home',
  'P.S. This is copy number 41. We will keep sending it until somebody writes back.',
];

K.SECRET = { art: 'end-letter', text: '"Dear Earth. Thank you for your letter. The moths are very polite. We are keeping the fox."' };
K.SECRET_17 = '"Dear Earth. Thank you for your letters. The moths are very polite. We are keeping the foxes."';
K.SECRET_UNTO = 'Unto still has no mouth. We checked. ';
K.SECRET_HINT = 'One letter home still has to be written. The Warden wants its whole log first: {n} missing.';

K.CREDITS = 'Kipinä is Finnish for "spark". The Finnish word for the northern lights, revontulet, means "fox fires": in an old story a fox paints them on the sky with its tail. The rules of the game are written in Blood, a new programming language, and compiled to WebAssembly. Art and music were made with Gemini models.';

// How each thing that can be picked up looks: picture, height and the colour of its light.
K.FINDS = {
  1: { name: 'claws', high: 27, light: '255,150,70' }, 2: { name: 'dashgem', high: 28, light: '90,220,255' }, 3: { name: 'flare', high: 33, light: '255,190,70' },
  4: { name: 'stamp4', high: 25, light: '255,110,90' }, 5: { name: 'stamp5', high: 25, light: '255,215,110' }, 6: { name: 'stamp6', high: 25, light: '130,195,255' },
  '*': { name: 'page', high: 16, light: '255,240,200' }, '+': { name: 'cell', high: 17, light: '255,200,90' }, E: { name: 'chart', high: 17, light: '255,240,200' },
  M: { name: 'crayon', high: 18, light: '215,170,255' }, i: { name: 'nose', high: 22, light: '255,150,120' }, n: { name: 'nuts', high: 17, light: '255,210,110' }, s: { name: 'seed', high: 23, light: '170,225,110' },
};

// What the Warden says over the loudspeakers, each once in a game.
K.SPEAKER = {
  first: 'ATTENTION. THIS IS THE WARDEN. A LAMP IS LIT. WHOEVER DID THAT, PLEASE UNDO IT.',
  roses: 'DO NOT WATER THE ROSES. THE ROSES GET ONE DROP EACH. I COUNT THE DROPS.',
  climb: 'NO CLIMBING. EVERYBODY KNOWS THAT. ASK ANYBODY. ...IS THERE ANYBODY?',
  five: 'FIVE LAMPS. PLEASE. SOME OF THEM ARE AS BIG AS HOUSES, AND THEY FOLLOW THE LIGHT.',
  quiet: 'QUIET, PLEASE. THERE IS SOMETHING IMPORTANT IN THIS ROOM. I HAVE FORGOTTEN WHAT.',
  post: 'NO POST TODAY EITHER. SHE SAID IT WOULD NOT BE LONG. I HAVE COUNTED. IT IS LONG.',
  heating: 'THE HEATING IS NOT MY DEPARTMENT. WE HAVE NOT SPOKEN SINCE HE STOPPED SINGING.',
  night: 'THE NIGHT SHIFT WEARS RED, SO THAT IT IS SEEN IN TIME. IT HAS BEEN ON DUTY FOR A VERY LONG NIGHT.',
  bilge: 'PLEASE DO NOT TURN THE RED WHEEL AT THE BOTTOM. THE OTHER THREE ARE A LONG WAY FROM IT.',
  clocking: 'WHOEVER CLOCKS IN STAYS UNTIL THE BELL. THEY COME FASTER TOWARDS THE END. THEY WANT TO GO HOME TOO.',
  window: 'THE LONG WINDOW IS CLOSED. I SWITCHED OFF THE GRAVITY, SO THAT NOBODY WOULD SIT DOWN THERE AND WAVE AT THEM.',
  tight: 'THE AIR STAYS IN AGAIN. I NO LONGER KNOW WHO IT IS FOR, BUT SOMEBODY WILL WANT IT. THANK YOU. ...NOW PUT OUT THAT TAIL.',
  bus: 'THE POT ON LEGS IS THE SCHOOL BUS. PLEASE DO NOT SHAKE IT. THEY ALL GET OFF AT ONCE.',
  singing: 'THE STOKER IS SINGING. THAT IS NOT ALLOWED. ...HOW DOES THE SECOND VERSE GO?',
  knock: 'SOMEBODY KNOCKED ON THIS HATCH ONCE. I DID NOT OPEN. THAT IS ALSO THE RULE.',
  fourteen: 'FOURTEEN LAMPS. PUT THEM OUT. ...YOU MAY LEAVE ONE ON. SOMEBODY ASKED ME, ONCE.',
  dent: 'THERE IS A SMALL DENT IN MY THUMB. IT LOOKS LIKE TEETH. WHY AM I FOND OF IT?',
  back: 'GO BACK, LITTLE LIGHT. I HAVE ONE RULE LEFT. I DO NOT KNOW WHAT I AM WITHOUT IT.',
  morning: 'GOOD MORNING. THIS IS YOUR WARDEN. THE LIGHTS ARE ON. PLEASE DO NOT BITE ANYBODY.',
  water: 'THE ROSES MAY HAVE AS MUCH WATER AS THEY LIKE. I HAVE BEEN TOLD.',
};

// What to do next: shown on the map, and once after each new move.
K.goal = (s) => {
  if (s.done) return 'The letter is delivered. The lights are on. Anything still lying about is yours to find.';
  if (s.freed) return 'The Warden is waiting on the bridge. You still have a letter to deliver.';
  if (s.abilities & 4 && s.room === 13) return 'There is a hatch at the west end of the hull. Hold down and press {jump} to drop through it. The top of the Spine is close to there.';
  if (s.abilities & 4) return 'The top of the Spine is too smooth to climb, but you can jump twice now. Somebody is up there.';
  if (s.warm) return 'The boiler doors stand open. Something bright is hanging behind the furnace.';
  if (s.abilities & 2) return 'Static lets you through now. Under the west end of the Coolant Works the floor is only a grating, and it is warm down there.';
  if (s.abilities & 1) return 'Metal walls can be climbed now. There is a duct in the ceiling next to where the claws lay, and the far end of the Coolant Works goes up a long way.';
  return 'Find whoever is still awake. The Greenhouse is overgrown, but something in there still hums.';
};
K.GOAL_LOG = 'The log is whole again. Take it to the Warden on the bridge. There is one letter left to write.';
// The same as a place, in map tiles, for whoever has found the nose.
K.goalAt = (s, engine) => {
  const find = (what) => { const f = engine.finds.find((m) => m.what === what); return [f.col, f.row]; };
  if (s.done) return null;
  if (s.freed) return [111, 14];
  if (s.abilities & 4) return s.room === 13 ? [126, 14] : [75, 1];
  if (s.warm) return find('3');
  if (s.abilities & 2) return [94, 66];
  return find(s.abilities & 1 ? '2' : '1');
};

// Signs that show a move where it is first needed and stay until it has been done. See lessons.js.
K.LESSONS = {
  walk: '{move} to walk',
  jump: '{jump} to jump',
  high: 'Hold {jump} to jump further',
  swipe: '{strike} to swipe',
  run: 'Run about! It charges your tail',
  spark: '{spark} to light the lamp',
  rest: 'Stand here to rest and save',
  cling: 'Jump at a metal wall and lean on it',
  kick: '{jump} to kick off the wall',
  dash: '{dash} to dash',
  flare: '{jump}, then {jump} again in the air',
  again: '{jump} again!',
  float: '{steer} to float',
  push: '{jump} at a wall to push off',
  dazzle: '{spark} at a lamp. Quick!',
};
// On a touch screen the buttons already carry the names of the moves.
K.LESSONS_TOUCH = { jump: 'Press {jump}', high: 'Hold {jump} for longer', swipe: 'Press {strike}', dash: 'Press {dash}', flare: 'Press {jump} twice' };

// Smaller tips that appear once, close to where they help. Places are map tiles. The puzzle rooms have none:
// there the machines show what they do.
// For a Steam Deck that shows the browser a keyboard instead of its buttons.
{
  const real = 'the real buttons: X swipes, B dashes and Y sparks.';
  const pick = `Steam is sending keys to the browser now. Press the Steam button, open the controller settings and choose a gamepad layout to get ${real}`;
  K.STEAM = { steamDesk: `Steam is sending keys to the browser now. Hold the Menu button (three lines) for a moment to get ${real}`, steamWeb: pick, steamWasd: pick };
  K.STEAM_TIP = ['Hold the Menu button (three lines) for a moment to play with the real buttons.', 'A gamepad layout in Steam works better. See Controls in the pause menu.'];
}

K.TIPS = [
  { id: 'station', text: 'Plugged in, rested and saved. If you fall, you wake up here.' },
  { id: 'drop', room: 2, from: [60, 40], to: [90, 50], text: 'Hold down and press {jump} to drop through a ledge.' },
  { id: 'bounce', room: 3, from: [30, 40], to: [48, 50], text: 'In the air, hold down and press {strike} to bounce off machines.' },
];
K.SLIPPED = 'Something in the ship slipped. You are back at your last save.';
K.NO_START = 'The game could not start in this browser. It needs WebAssembly, which every browser from the last few years has.';
K.NO_PICTURES = 'Some of the pictures did not arrive. Check the connection and load the page again.';
K.TIP_MEND = 'Stand by a lit lamp to mend.';
K.TIP_FIZZ = 'Not enough static yet. Run about to charge your tail.';

// The searches that can be watched behind the scenes: the moves allowed, and the thing to reach.
K.HUNTS = [
  { name: 'No moves yet', moves: 0, what: '1' },
  { name: 'With the first move', moves: 1, what: '2' },
];
K.BACKSTAGE = {
  played: 'A test player made of code. In one run it found everything on the ship, lit every lamp, beat both guardians and reached the ending, in eleven and a half minutes of play. It knows where things are and thinks as long as it likes between steps, so expect to need longer. In the two big fights it reacts slowly and cannot see what comes. No person has played this version from start to end yet, so whether it is fair, and fun, is for you to say.',
  wrong: 'Late in the night the test player, wearing every sticker, landed the last blow on a guardian and the rules stopped dead. Blood named the exact line, and a test now guards it. The first fire tail looked bad enough that a person asked for a fox tail instead. A review found touch buttons that vanished and music that stayed silent on phones. Phones and controllers have only been tested in a simulated browser.',
  list: [
    ['Rules', '3,900 lines of Blood and a map drawn in 790 lines of text. Together they are a 117 KB WebAssembly file.'],
    ['Tests', '99. The largest search in them goes through 16 million situations.'],
    ['Difficulty', 'Three made-up players fight every machine thousands of times, and a search called CMA-ES moves its numbers until the fights go as planned.'],
    ['Page', '6,000 lines of plain JavaScript, with no libraries.'],
    ['Pictures', '130 ordered from gemini-nano-banana-3, then chosen, cut and corrected.'],
    ['Music', '33 pieces ordered from lyria-4. 19 are in the game.'],
    ['Sound effects', 'No recordings. Each one is a few lines of code.'],
    ['Price', 'About 53 euros for the pictures and music, by our own estimate. The work of the agent itself is not counted.'],
  ],
  full: 'This device has no room for a search that large.',
  start: 'Press a button to watch the rules of the game look for a way through the ship. This shows the whole map.',
  busy: '{n} situations tried so far',
  found: 'Found a way after trying {n} situations in {t} seconds, in your browser. Playing it takes {w} seconds.',
};
