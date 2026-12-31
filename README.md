# Kipinä

*A small fox. A dark ship. A very late letter.*

**[Play it in the browser](https://pabot.org/kipina/)** · [Watch the trailer](https://youtu.be/idLqYKGnvZg) (45 seconds)

[![The title, a small robot fox in a dark ship, and two moments from the game](web/preview.jpg)](https://pabot.org/kipina/)

A comic-book metroidvania for the browser. Kipinä, a courier the size of a fox, falls into the
starship Revontuli with a letter that is far too late. The lights are out, nine thousand people are
asleep, and somebody on board is still awake.

Twenty-one rooms, two guardians, puzzle rooms, a flooded bilge to swim in and to empty, a night shift that comes in
faster and faster, a hall without gravity whose air is running out, a corridor where everybody has to be asleep,
a post office, a garden, a hall that is never the same twice, moths that want your light, somebody small in the ice,
a second fox who has sat by the front door for a hundred years and does what you do once it is awake,
a book of all the creatures, and a story told in panels and letters. The rules of the game are written in
[Blood](https://github.com/anomalyco/blood), a new programming language, and compiled to WebAssembly;
the page around them is plain JavaScript with no libraries.

## Play

Play at [pabot.org/kipina](https://pabot.org/kipina/), or download the project and open `web/index.html`:
there is nothing to install or build, and it works straight from the disk.

To put a copy of your own online, serve the `web` folder from any static host. On GitHub Pages, start the
workflow "Publish the game" by hand. It gives every file a mark of its content in its name, so that no browser mixes
files of two versions. `node tools/publish.mjs <folder>` makes the same folder for any other host. Put your address in
`og:url` and `og:image` in `web/index.html`, which other sites read when somebody shares the link.

| | Keyboard | Xbox | PlayStation | Nintendo | Touch |
|---|---|---|---|---|---|
| Walk | Arrows or A and D | Stick or D-pad | Stick or D-pad | Stick or D-pad | Left pad |
| Jump (hold for higher) | Space or Z | A | ✕ | B | Jump |
| Swipe (aim with up and down) | X or J | X | □ | Y | Swipe |
| Swim and float | All four directions, jump for a stroke | Stick, A | Stick, ✕ | Stick, B | Left pad, Jump |
| Dash, once found | C or Shift | B or RT | ○ or R2 | A or ZR | Dash |
| Spark: light, start, water, talk, choose (hold for a flash, once found) | E or F | Y or LT | △ or L2 | X or ZL | Spark |
| Map | M | View | Create | Minus | Map |
| Pause | Esc | Menu | Options | Plus | Pause |

Every key can be changed under Controls. The first room teaches the basics by having you do them.
How the fox is doing can be seen on the fox: the eyes and the way it walks tell its health, and the light of
its tail how much static is in it. That tail is often the only light in the room. A string of bulbs at the top of
the picture shows exactly how much health is left.

Running charges it, and a spark from it lights lamps. A drop of light falls from a lamp when it is lit, and one more
every ten seconds. Each drop mends one bulb of health. Its light also runs along the floor and climbs into the glass over every charging
station, one of nine pieces for each lamp: when the glass is full, the old tube post runs again, and there is more to
come after that. After three lamps, the same button held down lets
all the static go at once, in a flash that blinds the machines near by and leaves you in the dark. The machines
have orders to put out every light, and yours is the only one that walks. A moth can cover it, but only while you
stand still.

Nothing but the story has to be read. A see-through fox shows each move where it is first needed, and the shop,
the rules of odd places and the map of the tube post are pictures that move. Add `#nowords` to the address to see
the game without its words.

Charging stations save the game, and whoever goes out wakes up at the last one. A wall that is too high for now is
marked on the map as soon as somebody has tried it a few times, and the mark turns to gold with the move that opens it.

**Brave** is the intended difficulty; **Gentle** gives more health and slower dangers, and is a good start on a touch
screen. You can switch between them in the middle of a game under Options, which also has music, effects, how dark the
ship is, screen shake, vibration and a clock for the hurried.

On a **Steam Deck**, Steam shows the browser a keyboard and a mouse unless told otherwise. The game can be
played that way, and names the right buttons (R2 swipes, L2 sparks, L1 dashes). To get the gamepad itself,
hold the Menu button (three lines) for a moment on the desktop, or choose a gamepad layout in the controller
settings in gaming mode. If the browser still sees no gamepad, it may lack the permission. For Chrome from
Flathub: `flatpak override --user --filesystem=/run/udev:ro com.google.Chrome`, then start it again. For
Chromium the last word is `org.chromium.Chromium`.

On a phone the game is best held sideways. **Full screen** on the title screen hides the browser's bars.
iPhones do not allow that, so there the button tells how to put the game on the home screen instead.

The game saves in the browser's own storage. It sends nothing anywhere.

## How it is made

| Folder | What is in it |
|---|---|
| `engine/` | The rules, in Blood: movement, machines, guardians, puzzles, rooms, saving, and their tests |
| `web/` | The page: drawing on a canvas, sound, input, the words of the story, pictures and music |
| `tools/art/` | The orders for every picture and track, and the scripts that made, cut and packed them |
| `tools/play/` | A player made of code that finishes the game, scripts that check the page, and the search for difficulty |
| `.claude/skills/` | What making this taught us, written for the next agent: the rules in Blood, difficulty, prices, the coded player, art, publishing |

The engine knows nothing about pictures. The page asks it for one step sixty times a second, and reads
back a flat sheet of numbers and a list of events. Because a step depends only on the state and the
buttons, the same code can be searched. `engine/search.blood` tries every way of walking, jumping and
dashing from a place, and `engine/route_tests.blood` uses it to check which rooms each new move opens
and to look for places with no way back. It looks at movement only, with the shutters open, and does
not try bouncing off machines.

The order of the story has a proof of its own, in `engine/way_tests.blood`. Blood comes with a model checker, `verify`.
It gets a small model of the way to the last guardian: what each step needs and what it gives. The checker goes through
every order in which the steps can be taken, and shows that nobody meets the Warden before both friends are awake and
that the end can always be reached. Then it takes every one of those steps in the real game, from every situation, through
a save, and once more with a death before each step. It also tries every step that should not work yet, and the game has to
refuse it. Two more models ask whether one fox could ever bring down the pile that takes two, frame by frame, and whether
anything that happens in the last fight can leave somebody stuck. Each of them is also given ships that are built wrong,
and has to notice.

To see the search run, choose **How it was made** on the title screen: it looks for a way through the
ship in your browser, live, and then walks it. The same page can turn on an X-ray view that shows the
boxes and numbers the rules work with.

### How hard it is

Every machine goes by a row of numbers in `engine/skills.blood`: its health, how long it warns, how fast it
strikes, how long it rests. `tools/play/tune.mjs` looks for those numbers by itself. Three made-up people, one
new to games like this, one used to them and one sharp, fight each machine many times. They react 200 to 400
milliseconds late, press the wrong thing now and then, and cannot see what comes. A table in the same file says
how such fights should go at that point in the story: how many knocks they cost, how long they last, and how
often a guardian or a room against the clock is beaten on the first try. [CMA-ES](https://arxiv.org/abs/1604.00772), a search for things that
can only be tried out, then moves the numbers towards that table. New numbers are kept only if they do clearly
better in fights the search never used. This happens while the game is built, so it does not change as you play.

One more of them asks whether the right things are hard: it only hammers the attack button, and must not get far.
Another check fights the guardians with and without the best stickers. That is `tune.mjs sense`.

`tools/play/purse.mjs` does the same sort of sum for the shop: what there is to earn, how long each price takes, and
what somebody would get who only breaks the same machines over and over. They pay half the second time and then nothing.

`tools/play/cross.mjs` asks the same about the way between the fights. Its people cross every pit in the ship in both
directions, with the machines that live there, and one of them plays on a phone and hits the wrong button in one of three
tries. A pit is unfair if a beginner loses more than one life at it. It was written after somebody lost ten at one of them.

The made-up people know the rules by heart and only stand in for real ones. They show that one machine is harder
than another, not that a fight is fun. The first person to finish the game showed how far off they can be: the
numbers said "about right", the person said "too easy", and had three hundred nuts left with nothing to buy. The
table and the prices are now set by that game.

### What was checked, and what was not

- A player made of code plays the real game from the first room to the ending in one run: it finds
  everything, lights every lamp, solves the puzzles, shops, gardens and beats both guardians. It knows
  where things are and may think between steps. In the two big fights it reacts slowly, like a person,
  and does not know what the guardian will do next.
- One person has played an earlier version to its end, in 16 minutes on a real Steam Deck, and somebody new to games
  like this has played a part of one on a phone. Most of what is new since then comes from those two games. Nobody has
  played this version from start to end yet.
- Phones, a tablet and the other controllers are simulated in a browser when a version is checked.

### Build and test

You need Blood 0.0.28, and Clang with `wasm-ld` for `wasm32`.

```sh
sh tools/build.sh             # engine/*.blood -> web/js/wasm.js
sh tools/fresh.sh             # is that file built from the engine as it is now?
blood test --release engine   # rules, routes, saves and proofs; the first time it fetches Blood's checker
blood lint
node tools/counts.mjs         # are the numbers on the page "How it was made" still true?
```

#### The gates

What has to be right before anything becomes public is not left to anybody's memory. Turn the hooks on once in each copy
of the repository:

```sh
node tools/gate.mjs hooks
git config kipina.host user@host      # only if the heavy checks should run on another machine
```

- **Before a commit**, in about two seconds: JavaScript and JSON can be read, `wasm.js` is built from these rules, the
  numbers on the page are true, and no key, mail address, path of somebody's machine or word from your own private list
  (`.git/info/private-words`) is in it. If the rules changed, their tests run as well.
- **Before a push**: every new commit and its message is searched in the same way. Then a clean copy of the commit is
  tested as a whole: rules, coded player, difficulty, prices, pits and the page.

Both look at what git has, not at what lies around in the folder. What passed is remembered by the content that it
depends on, so new words in this file do not play the whole game again. `node tools/gate.mjs push` runs the second gate
without pushing. A hook is a help and no lock: git can be told to skip it, and a new copy has none until it is turned on.

The page checks need Node and Playwright with a Chromium browser:

```sh
sh tools/play/all.sh                              # the coded player goes through every part of the game
sh tools/play/all.sh 3000 whole                   # and all of it in one run
WAYS=new sh tools/play/all.sh                     # the same, but without the ways that are known already
node tools/play/replay.mjs out/runs/story.json    # and its run is shown on the real page
node tools/play/opening.mjs                       # pictures of each lesson in the first rooms
node tools/play/tour.mjs                          # pictures of every room and screen
node tools/play/hunt.mjs                          # how fast the search is
node tools/play/tune.mjs check                    # is every machine about as hard as it should be?
node tools/play/tune.mjs sense                    # are hammering and stickers worth what they should be?
node tools/play/measure.mjs warden,alone          # one guardian in detail, with and without help
node tools/play/tune.mjs all write                # look for new numbers, about half an hour on 28 cores
node tools/play/cross.mjs                         # is every pit fair to a beginner, and on a phone?
node tools/play/purse.mjs                         # what there is to earn, against the prices in the shop
node tools/play/gates.mjs                         # which places open with a later move, for the marks on the map
node tools/play/stuck.mjs                         # somebody jumps at each of those walls: does the game notice?
node tools/play/trailer.mjs                       # a trailer from recorded runs, needs ffmpeg
node tools/play/preview.mjs                       # the picture shown when the link is shared
node tools/play/devices.mjs                       # phones, tablets, controllers, a Steam Deck, saving
node tools/play/small.mjs                         # every screen on small phones, quick taps, near misses
node tools/play/music.mjs                         # which track plays where, looping, the first touch
node tools/play/corners.mjs                       # endings seen twice, lost pictures and other corners
node tools/play/props.mjs                         # everything that stands in the ship stands on floor
node tools/play/words.mjs                         # everybody the story names can be met, every picture exists
node tools/play/chatter.mjs                       # Tuuli has enough to say, and does not repeat herself
node tools/play/slow.mjs                          # late pictures must not move or stretch any button
node tools/play/monkey.mjs                        # random buttons from many saves
node tools/play/friends.mjs                       # everybody can be talked to, whatever happened before
node tools/play/site.mjs https://pabot.org/kipina/ # the public page has every file and starts
```

`KIPINA_CHROME` can point at the browser to use. `tools/mac.sh` runs the heavy steps on another machine.

### Make the art and music again

The pictures were made with `gemini-nano-banana-3` and the music with `lyria-4`, from the orders in
`tools/art/*.json`. The full-size originals are not in the repository. To make new ones, set
`GEMINI_API_KEY` and run `node tools/art/gen.mjs tools/art/<file>.json` or
`node tools/art/audio.mjs tools/art/<file>.json`. **This costs money**; the scripts keep a ledger and stop
at a limit. Then `python tools/art/pack.py` packs the pictures and `sh tools/art/master.sh` evens out the music.
Sound effects are not recordings: the page plays them from a few lines of code each.

## Credits

- Art and music were made with Google's Gemini models, chosen, cut and corrected for the game.
- Code, words, rooms and rules were written with [Claude Code](https://claude.com/claude-code).
- Lettering: [Bangers](https://github.com/googlefonts/bangers) and
  [Comic Neue](https://github.com/crozynski/comicneue), both under the SIL Open Font License, included in `web/fonts`.
- *Kipinä* is Finnish for "spark". *Revontulet*, the northern lights, means "fox fires".

## Licence

- **Code, words, rooms and rules:** the [MIT licence](LICENSE).
- **Art and music** (`web/art`, `web/music` and `web/icon.png`): [Creative Commons Attribution 4.0](LICENSE-ART.txt).
  To give credit, write "Kipinä by Mikko Korpela, CC BY 4.0" and link here. They were made with AI models, so in
  some countries they may have little or no copyright to license; use them under these terms wherever they do.
- **Not ours:** the fonts keep their [Open Font](web/fonts/Bangers-OFL.txt) [licences](web/fonts/ComicNeue-OFL.txt),
  and the parts of Blood inside `web/js/wasm.js` keep [Blood's MIT licence](web/js/Blood-LICENSE.txt).
