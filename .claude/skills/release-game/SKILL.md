---
name: release-game
description: Check and publish a new version of the game to GitHub Pages, so that what goes out is what was tested. Use when asked to publish, push, release or deploy, or to find out whether the public page is up to date.
---

# From a finished change to the public page

Publishing is public and hard to take back. Do it when the person who owns the page has asked for it.

What has to pass is written down in `tools/gate.mjs` and not here. Git calls it before every commit and every push, so
it does not depend on who remembers what. Never go around it with `--no-verify`: if a gate is wrong, mend the gate.

1. **The gates are on.** `git config core.hooksPath` must say `.githooks`. If not: `node tools/gate.mjs hooks`.
2. **Commit.** The first gate takes about two seconds. It refuses private words, keys and paths, broken files, an old
   `wasm.js`, and numbers on the page "How it was made" that are not true any more.
3. **Run the second gate before pushing**: `node tools/gate.mjs push`. It tests a clean copy of the commit from end to
   end. Afterwards `git push` finds that everything has passed, and is quick. If something fails and cannot be mended,
   do not publish; say what fails.
4. **Look.** No script sees that a picture is ugly. `node tools/play/tour.mjs` and `small.mjs` photograph every room and
   screen.
5. **Push, then start the workflow** "Publish the game" by hand. Find the run that belongs to your commit and wait for it.
6. **Check the public address**, not the workflow: `node tools/play/site.mjs https://pabot.org/kipina/` asks for every file
   and starts the game. Run it in a clean copy of the commit that was published.
7. **Say what was not checked.** Simulated phones and controllers are not real ones, and a coded player is not a person.

What goes online is not `web/` but what `tools/publish.mjs` makes of it: every file has a mark of its content in its
name. Browsers keep files one by one, and once somebody got a new sheet of pictures with the old list of what is where on
it. So ask for files only through `K.file()`, and never publish a file that changes under a name that stays the same.
`tools/play/cached.mjs` plays through a release that comes while somebody is loading or playing.

## When a new kind of mistake gets through

Put it into the gate, not into this list. A step that somebody has to remember is one that will be forgotten. Quick
checks go into `quick()`. Slow ones go into `GROUPS`, with every file that they read, since a group is only run again
when one of its files has changed. Then break something on purpose, and see that the gate says so.
