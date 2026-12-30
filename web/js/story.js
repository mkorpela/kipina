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
  { name: 'The Observatory', line: 'Something out there is still circling.', after: 'Something out there is waving. Something behind it is not.', wall: 'bridge', bg: 'observatory', music: 'observatory', haze: '#1f3148', edge: '#d1b26a', mote: 'dust' },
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
  { name: 'The Sleeping Corridor', line: 'Lights out after ten.', after: 'Somebody has left a light on. Several people have.', wall: 'crash', bg: 'sleep', music: 'cryo', haze: '#1b2240', edge: '#7f8fc9', mote: 'dust' },
];

K.INTRO = [
  { art: 'intro-1', text: 'The starship Revontuli left for a new sun with nine thousand people on board. Every Sunday it sent a letter home.' },
  { art: 'intro-2', text: 'Then one night it put out every light it had. The last letter home was very short: "Something is following us."' },
  { art: 'intro-order', text: 'The Warden, who looks after the ship, gave the machines one last order: "Put out every light." Nobody ever told them to stop.' },
  { art: 'intro-5', text: 'So home wrote back, and built a courier to carry the letter. Then another letter, and another courier. Forty of them went out to look. Forty places stayed empty.' },
  { art: 'intro-3', text: 'A hundred years later, number forty-one found the ship. Not very gently.' },
  { art: 'intro-4', text: 'Courier 41 is called Kipinä, which means "spark". The job is one letter, addressed: "To whoever is still awake."' },
  { art: 'intro-6', text: 'The machines still follow that order. And Kipinä is a light. But an order has to come from somebody. So somebody must be in.' },
];

// {jump}, {strike}, {dash}, {spark} become the player's own keys or buttons.
K.GIFTS = {
  1: { art: 'get-claws', demo: 'kick', sound: 'KLANK!', name: 'Magnet Claws', text: 'Lean into a metal wall to slide down it slowly. Press {jump} to kick away, then come back higher up. Smooth, shiny walls are too slippery.' },
  2: { art: 'get-dash', demo: 'dash', sound: 'VWOOOSH!', name: 'Static Dash', text: 'Press {dash} to shoot straight ahead, on the ground or in the air. Nothing can touch you while you dash, and curtains of static let you through.' },
  3: { art: 'get-flare', demo: 'flare', sound: 'FWOOMPH!', name: 'Flare Jump', text: 'Press {jump} again in mid-air for a second jump. It comes back when you touch the ground, hold a wall or bounce off something.' },
  4: { art: 'get-express', demo: 'express', sound: 'SHRIIP!', name: 'Express Stamp', text: 'Goes a long way. Your swipes reach further from now on.' },
  5: { art: 'get-fragile', demo: 'fragile', sound: 'MMMM.', name: 'Fragile Stamp', text: 'Handle with care. Drops of light grow twice as fast at every lamp.' },
  6: { art: 'get-airmail', demo: 'airmail', sound: 'FWIP!', name: 'Airmail Stamp', text: 'Never on the ground for long. You can dash again almost at once.' },
  i: { art: 'get-nose', demo: 'nose', sound: 'SNIFF!', name: 'Brass Nose', text: 'Every letter knows where it wants to go, and now you can smell it too. From now on the map shows a red ring around the next place.' },
};

// What the three rooms against the clock give.
K.PRIZES = {
  diver: { art: 'get-diver', demo: 'more', sound: 'GLUG!', name: "Diver's Bulb", text: 'The one light on the ship that nobody could find to put out. It has been behind the old float tank all along. One more bulb.' },
  card: { art: 'get-card', demo: 'card', sound: 'DRRRING!', name: 'Time Card', text: 'Stamped for one whole night. When your last bulb would go out, it now works overtime and holds, once between two rests.' },
  dust: { art: 'get-dust', demo: 'dust', sound: 'SHIMMER!', name: 'Silver Dust', text: 'Something enormous once leaned on this window to look in, and it was careful not to break it. The dust it left clings to your tail. Every machine you break now leaves some static there.' },
};

// What somebody gives, by its bit. See Game.give in engine/friends.blood. The flash is number 32, from the ship itself.
K.GAVE = {
  32: { short: 'Empties your tail, and blinds machines for a moment.', art: 'get-flash', demo: 'flash', sound: 'FWASH!', name: 'Tail Flash', text: 'Three lamps, and something in the ship answers. Hold {spark} away from any lamp, and all of your static goes at once. It dazzles machines and scares moths. Then you stand in the dark, until you have run about.' },
  21: { short: 'Melts very old ice.', art: 'get-ember', demo: 'ember', sound: 'FOOSH!', name: "Stoker's Ember", text: '"For cold feet," says the Stoker. It melts even what has been frozen for a hundred years. There is ice like that up in the Cryo Gallery.' },
  22: { short: 'Your tail charges while you stand still.', art: 'get-nightlight', demo: 'nightlight', sound: 'CLICK!', name: "Tuuli's Night Light", text: '"I asked it to leave one on," says Tuuli. "This one. You can have it, I am not scared any more." From now on your tail charges while you stand still, too.' },
  23: { short: 'Comes along on the top deck and does what you do, a moment later.', art: 'get-seventeen', demo: 'two', sound: 'TICK-TOCK!', name: 'Number Seventeen', text: 'It stretches, creaks and gets up. On the top deck it now comes along, and does whatever you do, a moment later.' },
  24: { head: 'Front door bell', note: '"I took it to bed, so that I would hear if somebody came," says Tuuli. "Nobody rang." It used to hang by the front door, and it wakes anybody.' },
  25: { head: 'Mainspring', note: 'A mainspring, still tight. Somebody who has stopped could use one.' },
  26: { head: 'Fine oil', note: 'A bottle of fine oil. One drop, and anything old moves again.' },
  31: { short: 'One more bulb.', art: 'get-confiscated', demo: 'more', sound: 'CLICK!', name: 'The Reading Bulb', text: 'The tag says: "Taken from: Tuuli, cabin 9. Reason: reading after ten." Under that, in purple crayon: "I WAS ONLY LOOKING AT THE PICTURES." One more bulb.' },
  30: { short: 'Calls out the night shift, on every deck.', art: 'get-whistle', demo: 'whistle', sound: 'TWEEEET!', name: "The Warden's Whistle", text: '"It calls the night shift," says the Warden. "All of it. They would love to play again. Only blow it if you mean it." You find it in the pause menu.' },
};

// The six parcel stickers from the hall of lost parcels, and a bag of nuts.
K.STICKERS = [
  { demo: 'sticker0', name: 'Three Ways', text: 'Three sparks instead of one.', color: '#4fd0c4' },
  { demo: 'sticker1', name: 'Springy', text: 'Sparks bounce off walls.', color: '#ff8fbd' },
  { demo: 'sticker2', name: 'Magnetic', text: 'Sparks turn toward machines.', color: '#b48cff' },
  { demo: 'sticker3', name: 'Carbon Copy', text: 'Every swipe happens twice.', color: '#ffa04d' },
  { demo: 'sticker4', name: 'Oversize', text: 'Huge sparks that hit twice as hard and go straight through.', color: '#ff6a55' },
  { demo: 'sticker5', name: 'Return to Sender', text: 'Orbs you swipe fly back as sparks.', color: '#6fb4ff' },
  { demo: 'nuts', name: 'Bag of nuts', text: 'A few brass nuts.', color: '#f0c860' },
];
K.FIRST_STICKER = { art: 'get-sticker', sound: 'ZWIP!', text: 'From now on your swipes throw a spark. Every sticker adds its own trick to all the others.' };

K.PAGES = [
  { art: 'page-1b', head: "Warden's log, day 1", text: 'Passengers loaded: 9,012. One of them bit my thumb. Her name is Tuuli and she is four. I have decided not to report it.' },
  { art: 'page-2b', head: "Warden's log, day 212", text: 'The gardener says roses need a little water. Nobody has ever told me how much a little is. Tuuli laughed so hard that she had to sit down. Note to self: do it again tomorrow.' },
  { art: 'page-3', head: "Warden's log, day 1,304", text: 'Something has found us. Many somethings. The biggest have wings as wide as houses, and they make no sound. Whenever we light a window, they turn towards it. The passengers are frightened. I was not built to be frightened. I have checked the locks eleven times.' },
  { art: 'page-4', head: "Warden's log, day 1,310", text: 'Everyone will sleep until it is safe. The captain stays up, because captains do. "Keep them dark, old friend," she said. "Keep them hidden. When it is over, they will send us a letter." I asked how long that takes. She said, "Oh, not long."' },
  { art: 'page-5b', head: "Warden's log, day 1,311", text: 'I put the lights out myself, so that it would be done quietly. Tuuli asked me to leave one on. I said no. I have thought about that every day since.' },
  { art: 'page-6', head: "Warden's log, day twenty thousand and something", text: 'The captain is under the roses now. I give them a little water. I have run out of wall to count on. Once I lit a lamp, because Tuuli had asked for one. Something came to the window and knocked until I put it out. It was not a moth. There is no letter.' },
  { art: 'page-7', head: "Warden's log", text: 'Something is glowing on the lower decks. No lights. That is the rule. I do not remember who made it. I do not remember what is in the round glass beds. I only remember: no lights.' },
  { art: 'page-8', head: 'Courier 41, first memory', text: '"Forty couriers went looking," he said, and tied the scarf twice so that it would hold. "The first one only had it tied once. We always do it twice now. You can\'t find a ship that has no lights. But somebody else never lost it. They have been circling it for a hundred years. So don\'t look for the ship, little spark. Follow the moths."' },
];

// Papers that nobody was meant to find.
K.PAPERS = {
  E: { art: 'page-council', head: 'Council notes, day 1,308', text: 'Item one: who is after whom. The crawlers are after loose screws, and wait under the lamps, where screws shine. The moths gather at the lamps too. Everything on this chart is after the thing before it, so the last arrow must point at us. Passed, eight votes to one. The one against asked if anybody had actually seen a moth eat anything.' },
  M: { art: 'page-tuuli', head: 'Purple crayon, day 1,309', text: '"This is Unto. He is as big as my house. I looked and looked and he does not have a mouth. He only wants to see the lamp." Found behind a heater. Nobody showed it to the council, because it was past bedtime.' },
  L: { art: 'page-17', head: 'Courier 17', text: 'Number seventeen got here first, a long time ago. It knocked. Nobody opened. So it sat down where it could be seen from far away, held on to its letter, and kept its tail lit for whoever came next. The moths have kept it company ever since.' },
};
K.GARDEN_PAGE = { art: 'page-garden', head: "Captain's log, last page", text: 'My old friend waters the roses every morning. One drop each, very carefully. I have not had the heart to explain. If the garden is in bloom when you read this, then somebody finally gave it a proper drink. Thank you. Now go and see about the lights.' };

K.WARDEN = {
  meet: 'TWO LIGHTS? NO LIGHTS.',
  warn: { 1: ['STAND STILL.', 'BACK TO THE DARK.'], 4: ['QUIET.', 'THEY WILL SEE.', 'NOT YOU AGAIN.'], 6: ['PUT IT OUT.', 'GO OUT.'] },
  angry: 'THEY WILL SEE YOU. THEY WILL FOLLOW YOU IN.',
  freed: '...your eyes are not red. ...What was I guarding?',
  dazzled: ['TOO BRIGHT!', 'MY EYES!', 'NOT IN MY FACE!'],
  lamp: ['LIGHTS OUT.', 'NOT THAT ONE.', 'OFF.', 'WHO LIT THAT?'],
  visit: ['I am still afraid of them. I have left every lamp on anyway.', 'I have read it nine times now. It is still good.', 'Tuuli says I should smile. I am smiling.', 'I left a lamp on for you. I left all of them on.', 'Mind your thumb around that one. She bites.'],
};
K.STOKER = {
  talk: ['Nine thousand pairs of feet, and every one of them warm. You are welcome.', 'There is somebody small in the ice, up in the gallery. My ember will see to that.', 'I sing when nobody is listening. You were not listening, were you?', 'The one upstairs stopped laughing first. The lamps came later.', 'You fight like a spark plug. That is a compliment.'],
  later: ['They came down to say thank you. All nine thousand. In a queue.', 'I am teaching the big one the second verse.', 'Tuuli wants to know if one can toast bread on me. One can.'],
  meet: 'WHO LET THE COLD IN?',
  warn: { 1: ['COMING THROUGH!', 'MIND YOUR TOES!'], 4: ['HOOOOH...', 'DEEP BREATH...'], 6: ['SHOVEL, SHOVEL!', 'HOT! HOT! HOT!'] },
  angry: 'NINE THOUSAND PAIRS OF FEET, AND ONE SHOVEL!',
  freed: '...hang on. You\'re not the cold. You\'re the POST!',
  after: 'Up the chimney with you, then. I\'ll light the big one.',
  about: 'Be gentle with the one upstairs. It used to be the funny one.',
};
K.LEAK = 'You landed on this ship rather hard, and it cracked the glass. The gate is shut, and the air in here runs out! Push something that floats about onto each of the three cracks. Anything fits anywhere, and every covered crack slows the leak.';
K.BLOWN = 'The air ran out, and the wind threw you into the airlock. Whatever is on a crack stays there. In you go again!';
K.DRAINED = 'All four are open, and the last of the water runs away. Without it the float tank has nothing to float on. What was it stuck in front of?';
K.VALVED = 'The water sinks a little, and the old float tank sinks with it. Three more wheels, in any order you like.';
K.RUMBLE = 'Far below, somebody very helpful has lit the big one.';

K.PINNED = 'Some ways that were shut for you are open now. They are golden on the map: {map}';
K.FIRST_LAMP = 'Drops of light grow at a lamp, and each one mends a bulb. Far above, something heavy turns its head.';

// Tuuli, once she is out of bed, and Courier 17, once it is wound up.
K.TUULI = {
  up: ['Is it morning? It is still dark.', 'Oh! You are a fox. Hello, fox. You did not ring.', 'I am going down to Lokero now, to look at the stamps. Come and visit!'],
  // What she has to say about what has happened, each of them once. When it fits, and the lines.
  news: {
    knock: [(s) => s.done, 'Somebody knocked, and I was nearly there!', 'Did you know that the Warden can RUN?'],
    ouch: [(s) => s.hp <= 1, 'Your lights are nearly out! Sit down here. I will guard you.', 'I am very good at guarding. Nobody has ever taken this stool.'],
    light: [() => true, 'You came! That is my night light in your tail. It looks better on you.', 'You may give it back when you are big.'],
    ember: [(s) => s.abilities & 1 << 21, 'Did you melt all that ice with your nose?', '...With an ember. That is nearly a nose.'],
    fox: [(s) => s.abilities & 1 << 23, 'Number seventeen is awake? Then there are two of you!', 'I once pushed the big table with two people. With one it only wobbles.'],
    wound: [(s) => K.app.has(s, 'L') && !(s.abilities & 1 << 23), 'There is a fox by the front door who will not get up?', 'Ring the bell! And if that is not enough: my music box did that too. It only wanted a new spring and a drop of oil.'],
    tank: [(s) => s.drained, 'Did you let ALL the water out? Did it go glug at the end?', 'I pulled the plug in the captain\'s bath once. It went glug for an hour.', 'And there was a lamp behind the tank? So that is where it was. I counted them, you know. There was always one too few.'],
    float: [(s) => s.seen & 1 << 17 && !s.valves, 'In the bilge there is a big red tank, and it is stuck under the ceiling. It wants to go up, and it cannot.', 'I had a balloon like that. We had to wait until it was tired.'],
    window: [(s) => s.abilities & 1 << 20, 'You put a tea tray over a hole in the window?', 'That is very clever. I would have used jam.'],
    bell: [(s) => s.abilities & 1 << 19, 'You stayed until the bell! I am never allowed to stay until the bell.', 'I have only heard it through a pillow.'],
    roses: [(s) => s.abilities & 1 << 16, 'You smell of roses. Did you give them a proper drink?', 'The captain let me hold the watering can once. With both hands. I shall go and tell her that they are out.'],
    lamps: [(s) => K.count(s.lamps) >= 9, 'It is much lighter on the stairs now. I went to the toilet all by myself.', 'Well. Lokero stood outside and sang.'],
    chimney: [(s) => s.escaped, 'You came UP the chimney? I am not allowed to do that.', 'I asked if I was allowed to go down it, and they had to think for a long time.'],
    copy: [(s) => s.seen & 1 << 15 && s.abilities & 4, 'There is a room upstairs that does everything you did.', 'I said BOO to it. It said nothing, but it jumped.'],
    lamp: [(s) => s.abilities & 1 << 31, 'That is my reading lamp! It took that away from me. Twice.', 'I was not reading. I cannot read. I was looking at the pictures.'],
    calm: [(s) => s.done, 'The red ones have blue eyes now. I like blue better.', 'One of them said good evening to me. It was the middle of the day.'],
    lantern: [(s) => s.abilities & 1 << 27, 'You have a moth in a lantern! What is it called?', 'It is called Button now.'],
    scarf: [() => K.options.scarf > 0, 'Your scarf was another colour before. Did you spill something?', 'I like it. It looks like the inside of a sweet.'],
    sticker: [(s) => s.abilities & 64512, 'Who gave you a sticker? I only get one when I have been brave.', 'Were you brave? You can tell me. I bit a robot.'],
    nuts: [(s) => s.nuts >= 120, 'You rattle when you walk. Are there nuts in your boots?', 'I would buy something. Lokero gets sad when nobody buys anything.'],
    bonk: [(s) => s.deaths >= 8, 'When you fall down, the whole ship goes bonk. I count them.', 'I have run out of fingers. Can I use yours?'],
    morning: [(s) => s.done, 'The Warden said good morning to me. It had practised first. I heard it through the door.', 'It said "GOOD MORNING" eleven times, and every time a little less loud.'],
    whistle: [(s) => s.abilities & 1 << 30, 'It gave you the WHISTLE? It never gave me the whistle.', 'I know why. But still.'],
  },
  // And what is on her mind anyway, in any order, none of it twice before all of it has been said.
  talk: [
    ['Did you see Unto? He is as big as my house.', 'Not this house. The one with the red door. This one is bigger, but it is mostly stairs.'],
    ['I bit its thumb once. The Warden\'s.', 'It tastes like spoons.'],
    ['The Warden said no when I asked for a light.', 'But it said it very quietly.'],
    ['Lokero lets me lick the stamps.', 'The blue ones are the best. The green ones taste of Tuesday.'],
    ['A moth sat on my head once, and the Warden walked right past me.', 'I had to stand very, very still. I even stopped my toes.'],
    ['Do the crawlers know that you are not a biscuit tin?', 'One of them looked at you as if you were.'],
    ['Do you want to play hide and seek?', '...You cannot win. You glow.'],
    ['They say that the lifts have been out of order since the night we went to bed.', 'I only pressed all the buttons once.'],
    ['I slept for a hundred years, and I still have to brush my teeth.', 'Who makes the rules here? I want to see the paper.'],
    ['I had a very long dream. There was a bus in it, and the bus was made of porridge.', 'I do not want to talk about it.', '...It had raisins.'],
    ['How old are you? I am four. Or a hundred and four.', 'Lokero is looking for the right form.'],
    ['My mother is in the ninth row. She snores.', 'That is how I know that she is fine.'],
    ['The Warden used to read to us at bedtime, over the loudspeakers. It did all the voices.', 'They were all the same voice. It was the best part of the day.'],
    ['What does your letter say? I can read. I can read T and I can read U.', 'Is there a U in it? Then it is probably for me.'],
    ['I know a song. It goes: lamp, lamp, lamp, lamp, moth.', 'The second verse is the same, but louder.'],
    ['I drew the whole ship with my purple crayon.', 'Then there was no more paper, so the engine room is on a heater.'],
    ['Every day I asked if it was far to the new sun.', 'The captain always said: "One day less than yesterday." She was never wrong.'],
    ['I am going to have a dog when we get there. Or a fox.', 'Do you know any foxes?'],
    ['Are you a real fox or a post fox?', 'Post foxes are better. Real ones never bring anything.'],
    ['Nobody gets a biscuit before everybody is up. That is the rule.', 'There are nine thousand of them. Could you hurry a bit?'],
    ['If I swallow a nut, will a nut tree grow in my stomach?', 'Lokero wants to know. Quite soon.'],
    ['I am not scared of the dark any more. The dark is only the Warden with the lights off.', 'I am still a bit scared of the porridge bus.'],
  ],
  later: [
    ['The Warden asked me to leave a light on last night.', 'I said yes. I said it very loudly.'],
    ['The roses got too much water again.', 'The Warden did it on purpose. I laughed so much that I had to sit down.'],
    ['Unto waved! With all the wings!', 'I waved back with both boots.'],
    ['I am allowed to stay up late now. I have slept for a hundred years.', 'My mother says that it does not work like that. The Warden says that it does.'],
    ['My mother woke up and asked if I had slept well.', 'I said no, I had visitors.'],
    ['Everybody wants to know who turned the lights on.', 'I say that it was me and a fox. Mostly me.'],
    ['The Warden has a new bedtime story. It is about a fox with a letter.', 'It does all the voices. They are still all the same voice.'],
    ['We wrote a letter back. I drew Unto on it.', 'Lokero had to find a bigger envelope. Then a bigger letterbox.'],
    ['Are you going home now?', '...You can also stay. I asked. They said yes before I had finished asking.'],
    ['There was a queue for the biscuits. Nine thousand and eleven people.', 'I was first. I know the Warden.'],
    ['I showed everybody my drawing from the heater. They had to carry the whole heater.', 'The council said sorry to Unto. All nine of them, one at a time.'],
  ],
};
K.COURIER = {
  stir: 'One ear moves. It has been asleep for a very, very long time.',
  lacks: ['something loud', 'a new spring', 'a drop of oil'],
  // Why it gets no further than the top deck.
  stays: ['I stay up here. Somebody has to be seen from outside.', 'Not down there. Up here they can see my tail.', 'I will keep a light on.'],
  joins: ['There you are.', 'After you.', 'I was only resting.'],
  out: ['My spring... go on without me!', 'I will sit this one out.', 'Give me a moment. Or a hundred years.'],
  talk: ['There was a hook for a bell by the door, but no bell. So I knocked. For nine days.', 'You are late. So am I. You go first, and I do as you do, only a little later. That is how I have always worked.', 'The door to the bridge? One of us only makes that pile rock. It has a moment to settle down again. It should not get one.', 'I could hear somebody behind the door, holding it shut.', 'The other thirty-nine? Still out there. You will not see their tails. Ask yourself why.', 'On the tenth day I read my letter. Then I was glad that the door had stayed shut.', 'How did I find the ship? I asked the moths. They cannot answer, but they all looked the same way.', 'When the others go past, the moths sit down on my tail. Then there is nobody here.', 'Light the lamps, little one. The others will see them too. Light them anyway.'],
  later: ['They stand quite still out there. I know that way of standing. I did it for a very long time.', 'I will sit here a little longer, with my tail on. One of them might look up.'],
};
// The moths. They have no mouths, so nobody can ask them anything.
K.MOTHS = {
  settled: 'There is a moth on your tail, and no light gets out from under it. The machines have lost you, but only for as long as you do not move.',
};
K.TIP_EEL = 'It is charging up. Get out of the ring, or keep still. Whoever hits it now sets it off. Afterwards it is empty.';
// The warden of the sleeping corridor.
K.CURFEW = {
  sees: ['LIGHTS OUT!', 'WHO IS STILL UP?', 'IT IS PAST TEN!', 'I CAN SEE THAT!'],
  halts: ['...hm.', '...nobody.', '...all asleep.', '...must have been a dream.'],
  caught: ['BED. NOW.', 'AND STAY THERE.', 'NO MORE STORIES.'],
  back: 'It brought you back to where this floor begins, and it took a bulb. It only stops when your light is out: under a moth, and without moving.',
  off: 'Nobody up? Then I can... oh.',
};
// What the machines say once the order has been withdrawn, each kind in turn.
K.CALM = {
  0: ['Found one! And another one. Good day.', 'You have a loose screw. May I?', 'Still so shiny. I am only looking.'],
  1: ['I am a LIGHT! Did you know? I am a light!', 'No alarm today. None at all.', 'Shall I shine on something for you?'],
  2: ['Good evening! Oh, it is good to say that again.', 'Welcome aboard! Do come in.', 'Good evening. Good evening. Good evening!'],
  5: ['Any luggage? Any luggage at all?', 'I could carry your letter. No? Your scarf?', 'Nine thousand suitcases, and all of them to go down!'],
  7: ['You are on the list. I have put you on the list.', 'After you!', 'The door is open. It feels very odd.'],
  9: ['All aboard! Hold on to a handle.', 'Next stop: the kitchen.', 'They may get off alone now. I am not crying.'],
  10: ['We got OFF the bus!', 'I am on my way to the kitchen!'],
  11: ['All cables in good order. Sorry about the tingling.', 'Would you like to see my favourite cable?', 'I only hum now. Listen!'],
};
// Climbing into the hatch when there is nowhere else to come out.
K.ONE_STOP = 'The hatch is open, but no other station has unfolded yet. Rest at another one, and it joins the line.';
K.TIP_FIELD = ['A curtain of static. It throws you back, but it does not hurt. Something would have to be quicker than it.', 'Dash, and the curtain has no time to push you back: {dash}.'];
K.WHISTLED = ['The night shift is up, on every deck. They are so pleased to see you.', 'The night shift goes home. One of them waves.'];
K.COLD = 'Ice, a hundred years old, and something behind it glows. Your sparks do nothing to it. It would take real heat.';

// What the button does to whatever is close by, as a symbol: see drawSymbol in signs.js.
K.DOES = {
  K: 'talk', T: 'wake', U: 'talk', W: 'talk',
  P: 'tubesign',
  V: 'drain',
  N: 'nut',
  L: (s) => (s.abilities & (1 << 23) ? 'talk' : 'wake'),
  e: (s) => (s.abilities & (1 << 21) ? 'ember' : null),
};

// Before the first steps in a place where the world works differently: the game waits, and says how.
// Each has a little loop that shows it: see demo.js.
K.CARDS = {
  13: { head: 'Outside', bg: 'outside', demo: 'outside', lines: ['There is hardly any weight out here. You fall slowly and jump three times as far.', 'So jump early, and steer on the way down.'] },
  17: { head: 'The Bilge: deep water', bg: 'bilge', demo: 'bilge', lines: ['The water stands nearly up to the ceiling. Four red wheels let it out, a part each, in any order.', 'Something shines in the shaft in the middle, behind an old float tank. A float goes wherever the water goes.', '{jump} is one strong stroke. A breath lasts for a while: watch the dial. Sparks go out in water.', 'Your tail glows while you swim, and an eel comes for it. When it curls up and crackles, get out of the ring, or keep still and dark.'] },
  19: { head: 'The Long Window: no weight at all', bg: 'window', demo: 'window', lines: ['Let go, and you drift on. Close to a wall you can hold on to it.', '{jump} at a wall pushes you off, hard.', 'Whatever was not tied down floats about in here. You can push it, or carry it: {spark}.'] },
  18: { head: 'The Clocking-In Hall', bg: 'shift', demo: 'shift', lines: ['Whoever clocks in stays until the bell rings.', 'You do not have to beat anybody. You only have to be standing when it is over.', 'They come faster towards the end.'] },
  12: { head: 'The Chimney', bg: 'chimney', demo: 'chimney', lines: ['The grates blow warm air. Stand in it, and it carries you up.', 'If it ever gets really hot down here: up, and do not look back.'] },
  20: { head: 'The Sleeping Corridor', bg: 'sleep', demo: 'corridor', lines: ['Lights out after ten! A warden goes its rounds on the rail, up and down through all three floors, always at the same pace.', 'It only sees what is in front of its lamp, on the floor it is on. Then it comes, faster and faster, and stops the moment the light is out.', 'So stand still under a moth, let it roll by, and run on behind its back.'] },
  tube: { head: 'The tube post is running again!', bg: 'sorting', demo: 'post', lines: ['A tail makes static, static makes sparks, and every lamp you light sends a little current back to the ship. Nine lamps are enough to blow air through the old pipes.', 'So every charging station you have used now unfolds into a stop. Rest there, climb into the hatch with {spark}, and choose where to come out.', 'The others unfold when you first rest at them.'] },
};

// The creature book. A page fills in when its creature is met. `before` is what the ship believes until somebody finds out better.
K.BOOK = [
  { id: 'crawler', kind: 0, art: 'crawl1', name: 'Screw crawler', text: 'It was built to pick up loose screws, and it finds them by their shine. Since the order it puts out whatever shines. You are very shiny.' },
  { id: 'wisp', kind: 1, art: 'wisp1', name: 'Loose alarm', text: 'An alarm light that has come off its bracket. It was told to put out lights and has never noticed that it is one.' },
  { id: 'sentry', kind: 2, art: 'awake', name: 'Door greeter', text: 'It was built to stand by a door and wish everybody a good evening. Since the order it does so with sparks.' },
  { id: 'roller', kind: 5, art: 'roll0', name: 'Tumbler', text: 'It used to carry suitcases and was proud of its speed. There are no suitcases left. The speed is still there.' },
  { id: 'doorman', kind: 7, art: 'door1', name: 'Doorman', text: 'Behind that shield is a list of guests. You are not on it. Nobody has been on it for a hundred years. Its back is less strict.' },
  { id: 'stamper', kind: 8, art: 'stamper', name: 'Great stamp', text: 'It used to stamp ten thousand letters a day. It only sees well enough to hit what is under it, and it misses the letters.' },
  { id: 'carrier', kind: 9, art: 'carry1', name: 'School bus', text: 'A pot on legs that took the kitchen helpers to work. They are still inside, and they are still not allowed to get off alone.' },
  { id: 'mite', kind: 10, art: 'mite1', name: 'Kitchen helper', text: 'Very small, very quick, and never alone. It has waited for a hundred years to be let off the bus.' },
  { id: 'eel', kind: 11, art: 'eel1', name: 'Cable eel', text: 'It looked after the cables under water and gave a small shock to whatever chewed on them. Since the order it gives a big one to whatever glows. After that it has to lie down for a while.' },
  { id: 'curfew', kind: 12, art: 'curfew', name: 'The Curfew', text: 'It goes its rounds and drives at any light that is still on after ten. It has been after ten for a hundred years. When the light goes out it stops, because then everybody is asleep.' },
  { id: 'moth', kind: 4, art: 'moth1', name: 'Lamp moth', text: 'Nobody has ever seen one eat. They come wherever there is a light, and they never do anything there except look at it.', after: 'No. Only after the light.',
    before: { text: 'Where one of them sits down on a lamp, it goes dark. They come without a sound, and there are always more of them than last time.', after: 'It comes straight for your tail.' } },
  { id: 'night', night: true, art: 'crawl1X', name: 'The night shift', text: 'The same as by day, in red, so that everybody could get out of the way in time. They are the ones who never sat down. They hit twice as hard.' },
  { id: 'stoker', kind: 6, art: 'stoker', name: 'The Stoker', text: 'It has kept nine thousand people warm with one shovel. It never heard about the order. It thought you were a draught.' },
  { id: 'warden', kind: 3, art: 'guard', name: 'The Warden', text: 'It gave the order, and then it stood guard over it, until it no longer knew why. There is a dent in its thumb.' },
];
K.BOOK_NEW = 'New in the creature book: {n}';
K.BOOK_BLANK = 'Not met yet';
// What the ship gives back at eighteen and twenty-seven lamps. Nine have a card of their own.
K.BRIGHTER = {
  2: 'Eighteen lamps. The ship looks almost awake, and it has found you one more bulb of health.',
  3: 'Every lamp on the ship is lit. The dark has nowhere left to sit, and your tail has caught the northern lights.',
};
// What is heard when the last bulb goes, by what did it: see BY_BLOW and the others in engine/game.blood.
K.FELL = ['...FZZT', 'TSSSSS...', 'BLUB...', 'KRAK!', 'KA-RASH!', 'WHOOOOSH...'];
K.DOORMAN = ['NO ENTRY!', 'WE ARE CLOSED!', 'NOT TODAY!', 'STAFF ONLY!', 'DONK!'];
K.INK_STAMPS = ['LATE', 'FRAGILE', 'OOPS', 'VOID', 'APPROVED', 'RETURN'];

K.LOKERO = {
  first: 'A customer! Take a number, please. Forty-one? Then there are forty before you.',
  hello: ['Next, please! Oh. Just you.', 'Nothing for you today. Nothing for anybody, really.', 'Do mind the queue.', 'I have sorted everything twice. By colour, then by smell.'],
  thanks: ['Stamped, sealed, yours.', 'No refunds. I have lost the form.', 'A pleasure. Do come again. Please.'],
  dyed: 'Very smart. The post has never looked better.',
  poor: 'That costs more nuts than you have. The rusty ones out there are full of them.',
  gone: 'Sold out! I have never said that before.',
  nose: 'Our old postman had a brass nose that smelled where every letter wanted to go. He left it up in the Observatory when he went to bed. Nobody has collected it.',
  voice: 'That voice? That is the Warden. It used to read bedtime stories over those loudspeakers.',
  bell: 'The bell from the front door? It wakes anybody. But it was gone one evening, and the same evening somebody small went to bed very quietly.',
  tuuli: 'She licks the stamps. I have stopped asking her not to.',
  after: ['A letter going OUT? I have practised for a hundred years. ...Where does the stamp go?', 'Thirty-nine outside, and not one appointment. I told them to take a number. They HAVE numbers.'],
};
// In the order of SHELF in engine/game.blood, which knows the prices.
K.SHELF = [
  { icon: 'mapItem', demo: 'chart', name: 'Map of the ship', text: 'Shows every room, and what is still lying in it.', bit: 256 },
  { icon: 'oil', demo: 'oil', name: 'Quick oil', text: 'Run faster.', bit: 64 },
  { icon: 'coil2', demo: 'coil', name: 'Copper coil', text: 'Lighting a lamp takes less static.', bit: 128 },
  { icon: 'cell', demo: 'more', name: 'Spare cell', text: 'One more bulb of health.', bit: 512 },
  { icon: 'dyes', demo: 'dyes', name: 'Scarf dyes', text: 'Four new colours. Press here again to change.', bit: 1 << 28 },
  { icon: 'mothlamp', demo: 'mothlamp', name: 'Moth lantern', text: 'Somebody small lives in it, and flies ahead to whatever you have missed.', bit: 1 << 27 },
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
  { art: 'end-eyes', text: 'Then it spoke to every deck at once. "The order about the lights is withdrawn. Thank you. That will be all." And one after another, all over the ship, red eyes turned blue.' },
  { art: 'end-moths', text: 'And out in the dark, ten thousand lost things saw a lamp in a window, and came home.' },
  { art: 'end-3b', head: "Warden's log, day 1", text: 'Passengers awake: 9,012. One of them had been up for hours and was sitting on the stamps. She bit my thumb. I have decided to leave the lights on.' },
];
// Comes before the last of these.
K.ENDING_17 = { art: 'end-foxes', text: 'They mended number seventeen in the workshop, by the stove. It would not let go of its letter. "Not this one," it said. The Warden tied the blue scarf twice so that it would hold. "You were never late," it said. "I heard you knock. I was afraid that you were one of the others."' };

K.LETTER = [
  'Dear Revontuli,',
  'We went out and met the ones who were following you. It took us a long time to be brave enough.',
  'They were never hunting you. They were lost in the dark, and you were the only lamp in it.',
  'So please put the lamps back on. They are only moths.',
  'With love from everybody at home',
  'P.S. This is letter number 41. We will keep writing until somebody writes back. If any of the first forty still arrive, please do not open them. We were afraid when we wrote those.',
];

K.SECRET = { art: 'end-letter-b', text: '"Dear Earth. Thank you for your letters. The moths are very polite. We are keeping the foxes."' };
K.SECRET_UNTO = 'Unto still has no mouth. We checked. ';
// And then, whatever was found: who has been outside all the time. The music stops before the first of them.
K.OUTSIDE = [
  { art: 'end-red', hush: true, aside: true, text: 'That night, small red lights came out of the dark. Two, then ten, then seventy-eight, always in pairs. Moths go to every light there is. Not one of them went to these. Kipinä waved. Nobody waved back.' },
  { art: 'end-window-b', aside: true, text: 'The first of them came up to the glass. It had no scarf, and its letter had been torn open. "No lights," it said. The Warden dropped its watering can. It had heard that voice once before, at this window, and it had been afraid ever since.' },
  { art: 'end-hatch', knock: true, boom: 'KNOCK! KNOCK! KNOCK!', text: '"I will get it!" shouted Tuuli.' },
];
// Where whoever wants to know more can say so.
K.WRITE_BACK = 'https://github.com/mkorpela/kipina/issues';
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
  first: 'ATTENTION. THIS IS THE WARDEN. A LAMP IS LIT. ALL MACHINES: THE ORDER STANDS. PUT OUT EVERY LIGHT. ...THE SMALL ONE WITH THE TAIL AS WELL.',
  boots: 'SOMEBODY IS OUT OF BED. I CAN HEAR BOOTS. ...I KNOW THOSE BOOTS.',
  shadow: 'IF SOMETHING SITS DOWN ON YOUR LIGHT, DO NOT STAND STILL AND LET IT. THE LARGE ONES KEEP THEIR DISTANCE. ...SO FAR.',
  pile: 'THE BRIDGE IS CLOSED. EVERY SPARE BED IS IN FRONT OF THAT DOOR, AND SO ARE MY WATERING CANS. IT WOULD TAKE TWO OF YOU. ...YOU ONLY EVER COME ONE AT A TIME.',
  cans: '...MY WATERING CANS.',
  roses: 'DO NOT WATER THE ROSES. THE ROSES GET ONE DROP EACH. I COUNT THE DROPS.',
  climb: 'NO CLIMBING. EVERYBODY KNOWS THAT. ASK ANYBODY. ...IS THERE ANYBODY?',
  five: 'FIVE LAMPS. PLEASE. SOME OF THEM ARE AS BIG AS HOUSES, AND THEY FOLLOW THE LIGHT.',
  quiet: 'QUIET, PLEASE. THERE IS SOMETHING IMPORTANT IN THIS ROOM. I HAVE FORGOTTEN WHAT.',
  post: 'NO POST TODAY EITHER. SHE SAID IT WOULD NOT BE LONG. I HAVE COUNTED. IT IS LONG.',
  heating: 'THE HEATING IS NOT MY DEPARTMENT. WE HAVE NOT SPOKEN SINCE HE STOPPED SINGING.',
  night: 'THE NIGHT SHIFT WEARS RED, SO THAT IT IS SEEN IN TIME. IT HAS BEEN ON DUTY FOR A VERY LONG NIGHT.',
  bilge: 'PLEASE LEAVE THE FOUR RED WHEELS ALONE. THE WATER HOLDS UP THE TANK, AND THE TANK HIDES THE... THERE IS NOTHING BEHIND THE TANK.',
  clocking: 'WHOEVER CLOCKS IN STAYS UNTIL THE BELL. THEY COME FASTER TOWARDS THE END. THEY WANT TO GO HOME TOO.',
  window: 'THE LONG WINDOW IS CLOSED. I SWITCHED OFF THE GRAVITY, SO THAT NOBODY WOULD SIT DOWN THERE AND WAVE AT THEM.',
  tight: 'THE AIR STAYS IN AGAIN. I NO LONGER KNOW WHO IT IS FOR, BUT SOMEBODY WILL WANT IT. THANK YOU. ...NOW PUT OUT THAT TAIL.',
  bus: 'THE POT ON LEGS IS THE SCHOOL BUS. PLEASE DO NOT SHAKE IT. THEY ALL GET OFF AT ONCE.',
  singing: 'THE STOKER IS SINGING. THAT IS NOT ALLOWED. ...HOW DOES THE SECOND VERSE GO?',
  knock: 'SOMEBODY KNOCKED ON THIS HATCH FOR NINE DAYS. I HELD IT SHUT. I KNOW WHAT KNOCKS.',
  fourteen: 'FOURTEEN LAMPS. PUT THEM OUT. ...I LEFT ONE ON, ONCE, BECAUSE SOMEBODY ASKED ME. THEN SOMETHING KNOCKED.',
  dent: 'THERE IS A SMALL DENT IN MY THUMB. IT LOOKS LIKE TEETH. WHY AM I FOND OF IT?',
  back: 'GO BACK, LITTLE LIGHT. I HAVE ONE RULE LEFT. I DO NOT KNOW WHAT I AM WITHOUT IT.',
  morning: 'GOOD MORNING. THIS IS YOUR WARDEN. THE LIGHTS ARE ON. PLEASE DO NOT BITE ANYBODY.',
  water: 'THE ROSES MAY HAVE AS MUCH WATER AS THEY LIKE. I HAVE BEEN TOLD.',
  again: 'THEY ARE KNOCKING AGAIN. PLEASE DO NOT OPEN. ...THE LIGHTS STAY ON.',
};

// What to do next: shown on the map, and once after each new move.
K.goal = (s) => {
  if (s.done) return 'The letter is delivered. The lights are on. Anything still lying about is yours to find.';
  if (s.freed) return 'The Warden is waiting on the bridge. You still have a letter to deliver.';
  if (s.abilities & 4) {
    const G = K.GOT;
    if (!(s.abilities & G.EMBER)) return 'The Stoker is still sitting by its furnace, and it is holding something out to you.';
    if (!(s.abilities & G.NIGHT_LIGHT)) return 'The Stoker\'s ember is still hot. Up in the Cryo Gallery there is old ice, and something glows behind it.';
    if (!(s.abilities & G.COURIER)) {
      if (!K.app.has(s, 'L')) return 'At the east end of the Archive a shaft leads up to a hatch, and you can jump twice now. Somebody has been sitting out there on the hull for a long time.';
      const lacks = [[G.BELL, 'something loud'], [G.SPRING, 'a new spring'], [G.OIL, 'a drop of oil']].filter(([bit]) => !(s.abilities & bit)).map(([, name]) => name);
      return lacks.length ? `Number seventeen sits by the front door, out on the hull. It would take ${lacks.join(' and ')} to wake it.` : 'You have all it takes to wake number seventeen. It sits by the front door, out on the hull.';
    }
    if (s.room === 13) return 'There is a hatch at the west end of the hull. Hold down and press {jump} to drop through it. The top of the Spine is close to there, and from there it goes up to the bridge.';
    if (!s.down) return 'Every spare bed on the ship is piled up in the doorway of the bridge. One fox only makes it rock. But now there are two of you.';
    return 'The way to the bridge is free, and somebody up there has heard you.';
  }
  if (s.warm) return 'The boiler doors stand open. Something bright is hanging behind the furnace.';
  if (s.abilities & 2) return 'Static lets you through now. Under the west end of the Coolant Works the floor is only a grating, and it is warm down there.';
  if (s.abilities & 1) return 'Metal walls can be climbed now. There is a duct in the ceiling next to where the claws lay, and the far end of the Coolant Works goes up a long way.';
  return 'Find whoever is still awake. The Greenhouse is overgrown, but something in there still hums.';
};
// The move that opens the way, as a little loop beside those words.
K.goalDemo = (s) => (s.done || s.freed ? null : s.abilities & 4 ? (!(s.abilities & K.GOT.NIGHT_LIGHT) ? 'ember' : s.abilities & K.GOT.COURIER ? (s.down ? null : 'two') : K.app.has(s, 'L') ? null : 'flare') : s.warm ? null : s.abilities & 2 ? 'dash' : s.abilities & 1 ? 'kick' : null);
K.GOAL_LOG = 'The log is whole again. Take it to the Warden on the bridge. There is one letter left to write.';
// The same as a place, in map tiles, for whoever has found the nose.
K.goalAt = (s, engine) => {
  const find = (what) => { const f = engine.finds.find((m) => m.what === what); return [f.col, f.row]; };
  if (s.done) return null;
  if (s.freed) return [105, 14];
  if (s.abilities & 4) {
    const G = K.GOT;
    const part = (what) => { const p = engine.parts.find((m) => m.what === what); return [p.col, p.row]; };
    if (!(s.abilities & G.EMBER)) return [167, 82];
    if (!(s.abilities & G.NIGHT_LIGHT)) return [engine.pod.col, engine.pod.row];
    if (!(s.abilities & G.COURIER)) return !K.app.has(s, 'L') ? find('L') : !(s.abilities & G.SPRING) ? part('a') : !(s.abilities & G.OIL) ? part('b') : find('L');
    if (s.room === 13) return [126, 14];
    return s.down ? [100, 14] : [87, 14];
  }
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
  run: 'Run about!',
  spark: '{spark} to light the lamp',
  rest: 'Rest and save',
  cling: 'Jump at a metal wall',
  kick: '{jump} to kick off the wall',
  dash: '{dash} to dash',
  flare: '{jump}, then {jump} again in the air',
  again: '{jump} again!',
  push: '{jump} at a wall to push off',
  stroke: '{jump} for a strong stroke',
  plug: 'Push something over it',
  tube: '{spark} to travel',
  flash: 'Hold {spark}',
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
  { id: 'station', text: 'Saved. If your light goes out, you wake up here. Lamps only mend.' },
  { id: 'drop', room: 2, from: [60, 40], to: [90, 50], text: 'Hold down and press {jump} to drop through a ledge.' },
  { id: 'bounce', room: 3, from: [30, 40], to: [48, 50], text: 'In the air, hold down and press {strike} to bounce off machines.' },
];
K.SLIPPED = 'Something in the ship slipped. You are back at your last save.';
K.NO_START = 'The game could not start in this browser. It needs WebAssembly, which every browser from the last few years has.';
K.NO_PICTURES = 'Some of the pictures did not arrive. Check the connection and load the page again.';
// What shows the same without words.
K.TIP_PICTURES = { station: 'rest', drop: 'drop', bounce: 'bounce', mend: 'fragile', fizz: 'run', empty: 'nut', field2: 'dash' };
K.TIP_MEND = 'Drops of light grow at every lit lamp. Touch one to mend a bulb.';
K.TIP_FIZZ = 'Not enough static yet. Run about to charge your tail.';
K.TIP_EMPTY = 'This one has no nuts left in it. Every machine carries only so many.';

// The searches that can be watched behind the scenes: the moves allowed, and the thing to reach.
K.HUNTS = [
  { name: 'No moves yet', moves: 0, what: '1' },
  { name: 'With the first move', moves: 1, what: '2' },
];
K.BACKSTAGE = {
  played: 'A test player made of code. In one run it found everything on the ship, lit every lamp, beat both guardians and reached the ending, in less than fourteen minutes of play. It knows where things are and thinks as long as it likes between steps, so expect to need longer. In the two big fights it reacts slowly and cannot see what comes. One person has finished an earlier version, on a Steam Deck. Whether this one is fair, and fun, is for you to say.',
  wrong: 'That person found it too easy, had three hundred nuts left and nothing to spend them on, and asked where the girl from the story was. The numbers had said that all was well. So now she can be met, water is there to swim in, most fights are harder, and machines run out of nuts. Late one night the test player had landed the last blow on a guardian and the rules stopped dead. Blood named the exact line, and a test now guards it. Phones have only been tested in a simulated browser.',
  list: [
    ['Rules', '6,200 lines of Blood and a map drawn in 810 lines of text. Together they are a 150 KB WebAssembly file.'],
    ['Tests', '175. The largest search in them goes through 16 million situations.'],
    ['Proof', 'Blood\'s model checker goes through every order in which the story can be played, and shows that nobody gets stuck on the way to the end.'],
    ['Difficulty', 'Three made-up players fight every machine thousands of times, and a search called CMA-ES moves its numbers until the fights go as planned. One more only hammers the button, and must not get far.'],
    ['Page', '9,900 lines of plain JavaScript, with no libraries.'],
    ['Pictures', '180 ordered from gemini-nano-banana-3, then chosen, cut and corrected.'],
    ['Music', '33 pieces ordered from lyria-4. 19 are in the game.'],
    ['Sound effects', 'No recordings. Each one is a few lines of code.'],
    ['Price', 'About 72 euros for the pictures and music, by our own estimate. The work of the agent itself is not counted.'],
  ],
  full: 'This device has no room for a search that large.',
  start: 'Press a button to watch the rules of the game look for a way through the ship. This shows the whole map.',
  busy: '{n} situations tried so far',
  found: 'Found a way after trying {n} situations in {t} seconds, in your browser. Playing it takes {w} seconds.',
};
