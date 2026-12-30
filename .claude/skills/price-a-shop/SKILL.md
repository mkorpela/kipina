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
machines (again after every rest), stacks found once, guardians, the garden, the hall. Then it sets every price
against that, as minutes of fighting and as a share of what a curious player will have.

## How to set prices

1. List every source. Mark which come once and which come back. The ones that come back decide what grinding pays.
2. Work out two purses: somebody who goes straight through the story, and somebody who looks everywhere.
3. Decide what each should afford. Here the story alone buys two to four things, and the whole shelf costs a little more
   than there is to earn on the way, so that a purchase is a choice. The script fails if that stops being true.
4. What everybody wants first must not be the cheapest. Our map cost 40, was the only thing the first real player
   wanted, and left them with 300 nuts and nothing to do with them. Put a price on it that takes a third to a half of
   what the story brings, and put things on the shelf that people want for their own sake: colours, a pet, a key to
   somebody's story.
5. Sell comfort, not progress. Nothing that the way forward needs has a price.
6. If a place can be repeated without end, let it pay little, and let what it is really for be the prize.
7. Run the script again after any change to machines, drops or rooms. New machines quietly add income.
8. Correct the guess with a real game as soon as there is one: how much was earned, how much of the ship was seen, how
   long it took. We had guessed 1.7 rounds of beaten machines. It was 2.8.

Also write a test that a room cannot be milked: leaving and coming back must not bring its money back without a rest.
