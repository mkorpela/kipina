---
name: release-game
description: Check and publish a new version of the game to GitHub Pages, so that what goes out is what was tested. Use when asked to publish, push, release or deploy, or to find out whether the public page is up to date.
---

# From a finished change to the public page

Publishing is public and hard to take back. Do it when the person who owns the page has asked for it.

1. **Everything passes on the version that goes out**, not on an earlier one:
   ```sh
   blood test --release engine && blood lint
   sh tools/fresh.sh
   sh tools/play/all.sh && sh tools/play/all.sh 3000 whole
   node tools/play/tune.mjs check
   for s in small devices corners props slow music tour monkey friends words folder; do node tools/play/$s.mjs || echo "$s FAILED"; done
   ```
   Look at the pictures from `tour` and `small`. If something fails and cannot be mended, do not publish; say what fails.
2. **The words are still true.** The numbers behind "How it was made" (`K.BACKSTAGE` in `web/js/story.js`) and in the
   README come from counting: tests, lines, pictures, rooms, the length of the full run. Count again.
3. **Nothing private goes along.** Read `git diff origin/main` for names, addresses, machine names, keys and local paths.
4. **A clean copy works.** Unpack `git archive HEAD` in an empty folder and open its page there. This finds files that
   were never committed.
5. **Push, then start the workflow** "Publish the game" by hand. Find the run that belongs to your commit and wait for it.
6. **Check the public address**, not the workflow: `node tools/play/site.mjs https://pabot.org/kipina/` asks for every file
   and starts the game.
7. **Say what was not checked.** Simulated phones and controllers are not real ones, and a coded player is not a person.
