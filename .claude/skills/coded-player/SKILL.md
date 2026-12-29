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
node tools/play/replay.mjs out/runs/story.json   # watch it on the page
```

## When you add something

Give it a stage: a save to start from in `STAGES`, and a method that does it and throws if it did not work. Add the name
to the list in `all.sh`, and the call to the `whole` run, where the player should come to it. A stage says what it found
in its last line, so read those, not only whether it ended.

## What to watch for

- The pilot knows where things are. That a stage finishes proves that it *can* be done, not that anybody would find it.
- In the big fights use `human: true`: it decides late and does not know the machine's next idea.
- When a stage fails, look at where and in what state before touching the rules. Often the player only ran out of health
  on a long way, and needs a rest where a person would take one.
- The engine must not grow its memory during a run, or copies are no longer safe. The pilot stops if it does.
- Runs belong to the rules they were made with. Record again after any change to the engine.
- Look at the pictures too. `tour.mjs`, `small.mjs` and `devices.mjs` photograph every room and screen; a page without
  console errors can still look wrong.
