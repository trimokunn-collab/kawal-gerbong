# KAWAL GERBONG

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261211-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261211-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261211-1600)
[![rank](https://make.fun/badge/trimokunn-collab/kawal-gerbong/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261211-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261211-1600)
[![reward](https://make.fun/badge/trimokunn-collab/kawal-gerbong/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261211-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261211-1600)

Entry for the make.fun bounty "Make the best roguelike deckbuilder game".

You are the conductor of a haunted night train. Fight through 15 stations of
ghost passengers and station staff, build your deck from 31 cards, collect 12
relics and 3 potions, and face the Masinis Terakhir at the end of the line.
Every room raises the Korupsi Rel meter: at 25/50/75/100 all enemies gain
permanent strength, thorns, or regeneration, and elites carry named modifiers.
Some enemies react to how you play — stack too much block and they pierce it;
attack too often and they enrage. Between runs, the Buku Perjalanan records
six milestones that unlock new cards, relics, and starting bonuses.

## Play

Open `game/index.html` in a browser (or serve the `game/` folder). Click cards
or press 1–9, Space ends the turn, H shows help, M mutes. Fully offline, no
dependencies, deterministic seed shown in the corner.

## Structure

- `main.ts` — dossier builder for the make.fun kit
- `serve.ts` — tiny static server for local play
- `game/src/` — per-system modules: config, random, cards, enemies, relics,
  state, combat, map, events, meta, render, input, audio, shots, main
- `screenshots/` — real-render screenshots (`?shot=…&seed=7` states)
