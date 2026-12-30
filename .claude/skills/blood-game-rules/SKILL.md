---
name: blood-game-rules
description: How to change the rules of this game, which are written in the Blood language (engine/*.blood) and compiled to WebAssembly. Use before editing any .blood file, adding a machine, room, move or event, running the engine tests, or rebuilding web/js/wasm.js.
---

# The rules, in Blood

Everything that can happen is in `engine/`. The page never decides anything: it calls `kip_tick` sixty times
a second and reads back a flat sheet of numbers and a list of events. So a rule changes in Blood first, with a
test, and only then does the page learn to draw it.

Blood is newer than most of what a model has read. Read the skill that ships with the compiler
(`share/skill/SKILL.md` in its download) before writing any, and trust the compiler's messages: they name the
line and usually the fix. This project uses Blood 0.0.28.

## Things that cost us time

- `let` can be changed. Parameters say `mut` or `move`, or they are borrowed.
- `if x is .Some(f)` and `for f in g.foes` give a **copy**. Change `g.foes[i]`, or copy to a `let`, change that and
  write it back: `let f = g.foes[i]` … `g.foes[i] = f`.
- `priv` means private to the file. Tests are other files, so what they call must be `pub`. A `pub` that only tests
  use is a lint finding (`unwired_export`): keep such helpers `priv` in the test file. A plain `fn` in one test file can
  be called from another. Two helpers may not share a name, even if both are `priv`.
- `Vec.remove` can fail and wants handling. `retain { f => … }` is simpler.
- A list of floats needs its type on the first number: `[41.0f32, 45.0]`. Characters are `'a'`. Optional is `Option<T>`.
- There is no formatter. `blood lint` must say 0 findings.
- `blood test`, `blood lint` and `blood build` share a store and must **not** use it at the same moment. Run them in
  turn, or give each a store of its own with `--db .blood-lint`.
- Tests need `--release`. Pick some with `-k TEXT`. Searches through the whole map take long, so the route tests can run
  side by side: one process for each `-k`, each with a store of its own.
- Tests are built by the machine's own Clang, the web file by one that has `wasm-ld` for `wasm32`. If
  `BLOOD_CC` or `BLOOD_WASM_LD` point at the second, unset them for tests only.
- Do not use `--release` for the web file. Clang 23.1.6 breaks some loops at `-O2` and `-O3`; `tools/build.sh` asks
  for `--opt z`.

## The round for every change

```sh
blood test --release engine && blood lint
sh tools/build.sh            # writes web/js/wasm.js
sh tools/fresh.sh            # must say "wasm.js matches the engine"
sh tools/play/all.sh         # the coded player still gets through every part (see the coded-player skill)
```

Commit `wasm.js` and the ways in `tools/play/ways` together with the rules. The hooks look after the first, and run
the tests of the rules before a commit that changes them.

A new `.blood` file also goes into the list in `tools/fresh.sh`.

## To prove that nobody gets stuck

Blood's own model checker comes as the package `verify` (`test_deps` in `package.blood`, pinned in `package.lock`; commit
both). `engine/way_tests.blood` uses it for the way to the last guardian. When a step of the story changes:

- Change the small model first (`step_of`: what a step needs, what it gives). `explore` goes through every order, and
  the liveness check asks whether the end can still be reached from everywhere. It answers in a second.
- Then let `sp.refine` compare every step with the real rules, legal and illegal ones alike. A model that passes on its
  own proves only things about the model.
- Make a step in the real game out of a save, not out of played frames, or each run takes minutes instead of seconds.
  The price: whatever a save puts right is not proved. Ours put the second fox by the bridge, so the proof never saw
  that somebody could leave it elsewhere. The coded player's run in one go did. Such things need a test of their own.
- Give every model a mutant: a ship that is built wrong. A check that does not notice it checks nothing.
- What can be reached on foot stands in one table (`PLACES` in `route_tests.blood`), which the walks through the map
  check and the model reads.

## To add a machine

1. `foes.blood`: a number, a size, a map letter, a `Foe.step` branch, and its moves as states with a visible warning.
2. `skills.blood`: a row for its ordinary self and one for the night shift. No numbers of difficulty anywhere else.
3. `game.blood`: what it leaves (`nuts_in`), and anything special about being hit.
4. `screens.blood`: put its letter on the map, and in the legend at the top.
5. Page: `K.FOES` in `poses.js`, `foePose` and `drawFoes` in `draw.js`, its events in `main.js`.
6. `duel.mjs` and `tune.mjs`: how a fight with it should go. Then search for its numbers (tune-difficulty skill).
7. A page in the creature book (`K.BOOK` in `story.js`), and whether covering the light fools it (`words.mjs` asks for both).
8. Tests for what makes it special, and for what must never happen (it stays off spikes, it cannot be farmed).

## To add a place with laws of its own

Water and weightlessness each took the same five things: a surface or a veil that shows where it begins, moves of its
own (`body.blood`), a card in `K.CARDS` that stops the game once and says how it goes, nobody dangerous within twelve
steps of the door, and new steps for the search in `pilot.mjs`.

## To add an event or a number for the page

Events are numbers in `game.blood` and again in `K.EV` in `web/js/engine.js`. Numbers for the page go at the end of
the head in `web.blood`, and by name at the same place in `K.HEAD`. Raise `HEAD` there and `K.HEAD_LEN` here together.

## Saves

Finds, lamps and stations are saved by their order on the map. A new find therefore gets a new letter that is counted
last, so that old saves still mean the same thing. `kip_load` must go on accepting them.
