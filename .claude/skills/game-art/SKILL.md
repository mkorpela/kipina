---
name: game-art
description: Order, check, cut and pack the game's pictures and music from generative models, within a budget and in one style. Use when a machine, room, item or tune needs new art, when a picture looks out of place next to the others, or when repacking the sprite atlas.
---

# Pictures and music to order

Every order is a file in `tools/art/*.json`, so the art can be made again and the reader can see what was asked for.

```sh
node tools/art/gen.mjs tools/art/<file>.json     # needs GEMINI_API_KEY, costs money, keeps what exists
python tools/art/pack.py sprites                 # cuts the sheets into web/art/sprites.webp and web/js/atlas.js
node tools/art/audio.mjs tools/art/<file>.json   # music
sh tools/art/master.sh                           # trims it and evens out the loudness
```

The key is read from the environment and sent in a header. Never print it, write it to a file or put it in a URL.
`tools/ledger.mjs` counts a high guess for every order and stops at the budget. It is a guess, not a bill.

## Orders that work

- **One sheet for one creature.** Ask for all poses in a grid on flat `#00FF00`, "exactly N drawings, one per cell, the
  same scale, facing RIGHT, no floor, no shadow, no glow". Describe each pose in the order of the cells.
- **Send a finished picture along** (`refs`) for style. It does more than any description.
- **Variants by repainting.** Send the finished sheet and ask to redraw it *exactly*, changing only the paint. The poses
  land in the same places, so the same anchor points work for both (`X` names in `poses.js`).
- **Say what must not be there:** text, numbers, logos, watermarks, other props.
- **Small things need big shapes.** Something drawn 14 pixels wide wants two colours, one eye and thick lines.
- Describe looks. Do not name other games, artists or brands, here or in the code.

## Look before you keep

1. Look at the sheet: poses in the right cells, nothing cut off, the same scale, facing the right way.
2. Pack it, then photograph it **in the room, next to the old art** (`node tools/play/tour.mjs out/tour carrier`). Most
   faults only show there: it floats, its shadow hangs in the air, its outline is thinner, it is too large.
3. Look at it small as well, on a phone's screen.
4. If a picture needs two or more corrections, order it again with a better description.

Things that stand on a floor are held by their feet, flying ones by their middle. `node tools/play/props.mjs` measures
that everything that stands in the ship has floor under it.
