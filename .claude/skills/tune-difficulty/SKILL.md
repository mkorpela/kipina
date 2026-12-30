---
name: tune-difficulty
description: Find difficulty numbers for enemies, bosses and timed rooms by search instead of by feel, with made-up players and CMA-ES. Use when a fight is too easy or too hard, when adding an enemy, a tougher version or a room against the clock, or when somebody asks for automatic balancing.
---

# Difficulty by search

First write down how a fight should go. Then let made-up people fight it thousands of times, and let a search move
the numbers. This happens while the game is built. Nothing adapts while somebody plays.

```sh
node tools/play/tune.mjs check          # is everything about as hard as it should be? (a minute)
node tools/play/tune.mjs "wisp,warden"  # look for numbers and say what they would do
node tools/play/tune.mjs all write      # keep the ones that are clearly better (long, uses every core)
node tools/play/tune.mjs sense          # are hammering and stickers worth what they should be? (a minute)
```

## The parts

1. **All the numbers in one row.** Health, warning, speed, rest, how long it stands open: `engine/skills.blood`. If a
   number that decides a fight is somewhere else, move it there first.
2. **A small arena.** `kip_duel` empties the ship and sets one machine and the player down.
3. **Made-up people** (`duel.mjs`). They plan a few short button sequences in a copy of the game and take the best. What
   makes them people is what they lack: they react 200, 300 or 400 ms late, press the wrong thing 3, 10 or 20 % of the
   time, look at fewer plans, and the dice are thrown again in their heads so that they cannot see what comes.
4. **A table of wishes** (`WANT`). For ordinary machines: knocks taken by each person, and seconds. For guardians and
   timed rooms: how many first tries are won, and seconds. Three people matter, because a fight that only gets the
   average right can still be hopeless for a beginner.
5. **Limits** (`REACH`). The least warning is what a person needs to see it and move, about a quarter of a second.
   Without limits the search finds unfair answers that fit the table.
6. **CMA-ES** (`cma.mjs`), because results are noisy, there is no slope to follow, and five numbers pull on each other.
7. **A check on fights the search never saw.** New numbers are kept only if they beat the old ones there by a margin.
   In our first run six of twelve machines were better left as they were set by hand.

## What we learned

- Measure before searching. Every ordinary machine was already won by everybody; only the guardians were far too easy.
- Look at *what the machine does* after tuning, not only at the score. Count its attacks: a search can make a fight fit
  the table by making the interesting attack rare.
- A test that breaks after tuning may have been in step with the old timing. Find out which before changing either.
- Beginners and experts pull apart. If more health helps one wish and hurts another, the answer is not a number but a
  gentle mode. Give that mode a wish of its own and check it: here a beginner should win most first tries.
- Give timed rooms a real way to win first, by a player that follows the best route, then tune how much slack is left.
- A search has no taste. Asked for a flooding room that beginners can win, ours chose water so slow that it had not
  reached the floor when the last valve turned: right numbers, no flood. Put what the player must see into the limits.
  And no number helps a room whose rules people do not like: that one has no clock at all now.
- If the best answer sits on a limit, find out what the limit is for before moving it.
- Tougher versions should know one more trick. More health alone only makes them longer.

- **One real game outranks all of it.** The made-up people called the ship about right. The first person to finish it
  found it too easy, because they know the rules by heart and still play each fight as if it were the only one. After
  that game every wish past the first deck was raised by half, and the damage of the night shift doubled.
- When people get a new way to win (a stronger sticker, a longer dash), make a made-up person who uses it. If that one
  comes out better off than somebody who fights, cut the new thing back, not the fights. Numbers do not settle it alone:
  going dark by holding a button passed that check, and still felt too powerful to play with, so it went.
- Try the laziest player too. Somebody who only runs forward and hammers one button must lose.
- Things that get harder deeper in need a floor: measure the last deck as well, so that there is still time to dodge.
- Fairness is not only in the fights. A blow in the middle of a jump over spikes costs twice, and the numbers of the
  machine say nothing about it. `node tools/play/cross.mjs` measures each pit with the machines that live there. What
  helped was to soften what follows a blow (half the push, the dash back in hand, a moment without shots after getting
  up again), not to weaken the machine.
- Fight a machine where it lives. One that hangs from a ceiling, or swims, tells nothing in an empty arena.

## What it does not tell you

The made-up people know the rules by heart. They say that one fight is harder than another, not that it is fun, fair to
look at, or easy to read. Say so when reporting numbers, and ask for a few real first tries.

Sources: CMA-ES from [Hansen's tutorial](https://arxiv.org/abs/1604.00772); simulated players for pass rates, for example
[2107.12061](https://arxiv.org/abs/2107.12061).
