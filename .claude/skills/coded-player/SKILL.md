---
name: coded-player
description: Test the whole game with a player made of code that finds its own way, then show its run on the real page. Use after changing rules, rooms or machines, to prove that everything can still be reached and finished, or to record footage.
---

# A player made of code

A step of the game depends only on its state and the buttons, and a game is a stretch of memory. So a state can be
copied, tried out and put back. Everything here follows from that.

- `engine/search.blood` tries every way of walking, jumping and dashing. `engine/route_tests.blood` uses it to prove
  which rooms each new move opens, and that no place is a dead end.
- `tools/play/pilot.mjs` plays the real game: it searches for a way to the next thing (`goTo`), and plans short button
  sequences in fights (`fight`). It writes down every button it pressed.
- `tools/play/replay.mjs` plays those buttons on the real page, clicks through the story, and fails on console errors.

```sh
sh tools/play/all.sh                             # every part, side by side
sh tools/play/all.sh 240 bilge shift             # only some
sh tools/play/all.sh 3000 whole                  # first room to ending in one run
node tools/play/pilot.mjs out/runs/whole.json whole 7 on   # goes on with the step at which it stopped
node tools/play/replay.mjs out/runs/story.json   # watch it on the page
```

## Ways it knows already

Looking for ways took nine tenths of the time, and nearly all of it went into finding the same ones again. So every
stage keeps them in `tools/play/ways/`: the buttons, and the tiles they lead through. `goTo` first plays a known way
from about the same place. If that does not arrive any more, it searches close to the old way, and only then everywhere.

- A known way counts only if it arrives under the rules as they are now. An old list can cost time, but cannot make a
  broken ship look whole. With a jump that was too weak, the same stages failed with the lists and without them.
- That there is *no* way cannot be shown by walking it. It is believed only for the same rules and the same state.
- Fights are kept too, but they are used again only if rules and state are the same to the last byte, since half a
  second of difference makes another fight of it. The real rules still play them and say who won.
- So all stages take a second when nothing changed, and the whole game in one run takes one too. Before, it was more
  than four minutes and more than half an hour. After a small change to the rules the stages take one to two minutes.
- After a change to rules or rooms run `all.sh`, and commit the lists that it wrote. `WAYS=new` looks for all of them
  again, which is worth it now and then: a known way is a good one, but perhaps no longer the best.
- What did not help was a greedier search. The estimate counts tiles through open air, so being greedy about it only
  crowds the places under ledges that nobody can jump to.

## When you add something

Give it a stage: a save to start from in `STAGES`, and a method that does it and throws if it did not work. Add the name
to the list in `all.sh`, and the call to the `whole` run, where the player should come to it. A stage fails if it left
something behind that is not in its list `later`. For a long time ours only wrote "cannot reach it yet" and was done.

## Turn what people say into checks

Notes from a real game are worth more than any run by the pilot, and they fade. For each one ask: which rule was broken,
and what else could break it? Then write that down as a test.

- "One of the stampers hung in the air" became a test that walks under every one of them and looks for its ceiling.
- "I never met the girl from the story" became `words.mjs`: everybody the story names has to stand somewhere.
- "What she says is a bit shallow" became `chatter.mjs`: she talks for two hundred lines and must not start on
  anything twice before all of it is said.
- "I did not understand what the valves were doing" was no number at all. The room had to show it, and that took two
  tries. In the first, one valve had to come before the others, and nothing said so. Now the room starts full, every
  valve lets out a part of the water in any order, and what is in the way goes down with it before everybody's eyes.
- "The rooms with new physics need a short pause" became a card for each, a check that none is missing, and a test that
  no machine waits within twelve steps of their doors.
- "The chasing game did not play well, the machine is too fast" meant that the place was wrong, not the number. It got a
  corridor of its own with hiding places at even distances, and a test in which somebody with slow hands gets through
  unseen and somebody who only runs does not.
- "It is slow on this machine" was no check at all until then. Time `painter.frame` with a tiny read-back after it, room
  by room, on the weakest computer there is. Ours lost most of its time to big canvases that were redrawn for nothing.
- "Too easy" and "too much money" became numbers in the tables of `tune.mjs` and `purse.mjs`.
- "People who do not read English should be able to play it" became a way to look: with `#nowords` in the address the
  page hides its words, and whatever then makes no sense needs a picture. `words.mjs` checks that every lesson, card,
  gift and thing in the shop has a loop that shows it.
- "I died ten times at the machine with the three shots" became `cross.mjs`: made-up people cross every pit both ways,
  and one of them plays on a phone and hits the wrong button in one of three tries. It found the same pit at once, and
  then showed that no number of the machine was wrong. A blow took away the way back, and whoever came back to life was
  shot at again before the feet were on the floor.
- "I kept trying to get over a wall" became `gates.mjs`, which writes down every place that only a later move opens,
  and `stuck.mjs`, in which somebody jumps at each of them until the page shows what is missing.
- "I kept hitting the wrong button" became a thumb in `devices.mjs` that lands a little beside where it was meant to.
  Move the buttons, let it press four thousand times, and compare.
- "I would rather see it in the world than on a meter" meant health in the fox's eyes and walk, charge in the light of
  its tail, and light that climbs the glass over a charging station. Photograph each state from full to empty, side by side. If two
  of them cannot be told apart at the size they are played at, the state is not shown. A sign that hangs beside a
  thing is still a meter. Our first try was a ring on the wall, and it lay over the lamp it was about: the second is the
  pipe of the machine itself.

## What to watch for

- The pilot does things in the order we had in mind. People do not. Ours never talked to Tuuli for the first time
  after the ending, and there the page broke. `monkey.mjs` found it by pressing random buttons, `friends.mjs` now walks
  up to everybody in every state. When random buttons find something, write down the case, so that it is tried each time.
- A replay without errors can still nag. `replay.mjs` counts how long each teaching sign was up: one of ours stayed for
  two and a half minutes, because the pilot never did what it asked.
- The pilot knows where things are. That a stage finishes proves that it *can* be done, not that anybody would find it.
- In the big fights use `human: true`: it decides late and does not know the machine's next idea.
- When a stage fails, look at where and in what state before touching the rules. Often the player only ran out of health
  on a long way, and needs a rest where a person would take one.
- In water and without weight the search needs other steps: every direction, and strokes. The pilot changes over by
  itself (`wet`, room 19). A new kind of place needs its own steps, or the search quietly finds no way.
- The engine must not grow its memory during a run, or copies are no longer safe. The pilot stops if it does.
- Checks that look at the clock go wrong when the machine is busy. Wait for what should happen, counted in steps of the
  game, and not for some milliseconds. With six browsers side by side the swipes "failed" in 17 of 18 runs, and none
  of them was lost.
- Runs belong to the rules they were made with. Record again after any change to the engine. After a change to the
  pilot alone the first part still holds, and the run can go on from its last step.
- When it says that something did nothing, print its last sixty frames first. Ours pressed a button while it was still
  sliding, three pixels past the parcel. The rules were right.
- Look at the pictures too. `tour.mjs`, `small.mjs` and `devices.mjs` photograph every room and screen; a page without
  console errors can still look wrong.
