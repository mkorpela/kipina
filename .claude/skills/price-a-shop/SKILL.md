---
name: price-a-shop
description: Set prices in a game's shop from what a player can earn, instead of guessing. Use when things feel too cheap or too dear, when adding an item, a currency source or an enemy that drops money, or when asked how game economies are priced.
---

# Prices from earnings

There is no standard price list for games like this; we looked and found none. What designers do is balance *sources*
(where money comes from) against *sinks* (where it goes) and count prices in play time. `tools/play/purse.mjs` does the
counting here.

```sh
node tools/play/purse.mjs
```

It walks the map with each set of moves, the way the search in the engine does, and adds up what is within reach:
machines (full the first time, half the second, then nothing), stacks and hidden purses found once, guardians, the
garden, the hall. Then it sets every price against that, as minutes of play and as a share of what looking everywhere
brings. Last it counts what somebody gets who stays to break everything again and again.

## How to set prices

1. List every source. Mark which come once and which come back. The ones that come back decide what grinding pays.
2. Work out two purses: somebody who goes straight through the story, and somebody who looks everywhere.
3. Decide what each should afford. Here the story alone buys two or three things, so that a purchase is a choice, and
   looking everywhere buys the whole shelf with little left over. The script fails if that stops being true.
4. What everybody wants first must not be the cheapest. Our map cost 40, was the only thing the first real player
   wanted, and left them with 300 nuts and nothing to do with them. Put a price on it that takes a third to a half of
   what the story brings, and put things on the shelf that people want for their own sake: colours, a pet, a key to
   somebody's story.
5. One small thing must be within reach on the first visit, and it should make nobody stronger: ours is dye for the
   scarf. A new player who could buy nothing forgot that there was a shop. The game also has the fox think of the shop
   once there is enough for something new.
6. Sell comfort, not progress. Nothing that the way forward needs has a price.
7. If something can be repeated without end, let it stop paying. Machines that come back after a rest made our first
   shop worthless, however the prices were set: somebody will always find the room where breaking the same three pays
   best. Pay half the second time and nothing after that, show it as an empty shell with dust falling out, and hide the
   money that this takes away in places worth finding.
8. Run the script again after any change to machines, drops or rooms. New machines quietly add income.
9. Correct the guess with a real game as soon as there is one: how much was earned, how much of the ship was seen, how
   long it took. We had guessed 1.7 rounds of beaten machines. It was 2.8.

Also write a test that a room cannot be milked: leaving and coming back must not bring its money back without a rest.
