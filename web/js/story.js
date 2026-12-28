// Every word of the story. Memory pages are shown in this order whichever page is found first,
// so the tale always unfolds the right way round.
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
];

K.INTRO = [
  { art: 'intro-1', text: 'The starship Revontuli. Nine thousand people on the long road to a new sun.' },
  { art: 'intro-2', text: 'Then, one night, somebody put out all its lights. Nobody back home ever knew why.' },
  { art: 'intro-3', text: 'A hundred years later it was found again. Not very gently.' },
  { art: 'intro-4', text: 'One courier. One spark. One letter, addressed: "To whoever is still awake."' },
];

// {jump}, {strike}, {dash}, {mend} become the player's own keys or buttons.
K.GIFTS = {
  1: { art: 'get-claws', sound: 'KLANK!', name: 'Magnet Claws', text: 'Lean into a metal wall to slide down it slowly. Press {jump} to kick away, then come back higher up. Smooth, shiny walls are too slippery.' },
  2: { art: 'get-dash', sound: 'VWOOOSH!', name: 'Static Dash', text: 'Press {dash} to shoot straight ahead, on the ground or in the air. Nothing can touch you while you dash, and curtains of static let you through.' },
  3: { art: 'get-flare', sound: 'FWOOMPH!', name: 'Flare Jump', text: 'Press {jump} again in mid-air for a second jump. It comes back when you touch the ground, hold a wall or bounce off something.' },
};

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

K.WARDEN = {
  meet: 'NO LIGHTS.',
  warn: { 1: ['STAND STILL.', 'BACK TO THE DARK.'], 4: ['QUIET.', 'THEY WILL SEE.'], 6: ['PUT IT OUT.', 'GO OUT.'] },
  angry: 'THEY WILL SEE YOU. THEY WILL FOLLOW YOU IN.',
  freed: '...what was I guarding?',
};

K.ENDING = [
  { art: 'end-1', text: '"Delivery for the Warden," said Kipinä. "Sorry it\'s late."' },
  { letter: true },
  { art: 'end-2', text: 'It only needed a spark.' },
  { art: 'end-moths', text: 'And out in the dark, ten thousand lost things saw a lamp in a window, and came home.' },
  { art: 'end-3', head: "Warden's log, day 1", text: 'Passengers awake: 9,012. One of them bit my thumb. I have decided to leave the lights on.' },
];

K.LETTER = [
  'Dear Revontuli,',
  'We went out and met them. It took us a long time to be brave enough.',
  'They were never hunting you. They were lost, and you were the only light for a hundred years in any direction.',
  'So please put the lamps back on. They are only moths.',
  'With love from everybody at home',
  'P.S. This is copy number 41. We will keep sending it until somebody writes back.',
];

K.SECRET = { art: 'end-letter', text: '"Dear Earth. Thank you for your letter. The moths are very polite. We are keeping the fox."' };
K.SECRET_HINT = 'The Warden is still missing {n} of its log. It would like them back.';

K.CREDITS = 'Kipinä is Finnish for "spark". The game runs on Blood, compiled to WebAssembly. Art and music were made with Gemini models.';

// What to do next, by abilities found: shown on the map.
K.GOALS = [
  'Find whoever is still awake. The Greenhouse is overgrown, but something in there still hums.',
  'Metal walls can be climbed now. The far end of the Coolant Works goes up a long way.',
  'Static lets you through now. The Archive has kept something behind it.',
  'The top of the Spine is too smooth to climb, but you can jump twice now. Somebody is up there.',
];
K.GOAL_FREED = 'The Warden is waiting on the bridge. You still have a letter to deliver.';

// Tips that appear once, close to where they help. Places are map tiles.
K.TIPS = [
  { id: 'move', room: 0, from: [30, 60], to: [40, 68], text: '{move} to walk. {jump} to jump. Hold it to jump higher.' },
  { id: 'strike', room: 0, from: [43, 60], to: [60, 68], text: '{strike} to swipe. Hold up or down to aim.' },
  { id: 'pod', event: 14, text: 'You are rested. If you fall, you wake up here.' },
  { id: 'drop', room: 2, from: [60, 40], to: [90, 50], text: 'Hold down and press {jump} to drop through a ledge.' },
  { id: 'pogo', room: 3, from: [30, 40], to: [58, 50], text: 'In the air, hold down and press {strike} to bounce off machines.' },
];
K.TIP_MEND = 'Swiping machines fills your spark. Stand still and hold {mend} to mend yourself.';
