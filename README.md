# Sunroot Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/tukangfitnah/sunroot-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/tukangfitnah/sunroot-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A complete, original gardening game built for make.fun's [Make the best gardening game bounty](https://make.fun/bounty/best-gardening-game-20261201-2200) ($100). Rin the gardener tends 24 beds through four seasons — plant, water, weed, spray and harvest — fill market orders, hit each season's coin target, and upgrade the watering can and hoe before winter ends.

<sub>Entered on [make.fun](https://make.fun/?ref=tukangfitnah&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>

## How to play

Serve `game/` with any static server and play in a desktop browser. No network requests, no build step. (Opening `game/index.html` directly from `file://` does not work — Chrome blocks ES modules over `file://` due to CORS.)

```
node serve.ts   # then open http://localhost:8080
```

- **Move:** WASD / arrow keys, or click anywhere to walk there
- **Tools (1–6):** Tanam, Siram, Cangkul, Semprot, Panen, Pupuk — click a bed to use the selected tool (Rin walks over first)
- **Seeds:** click a seed in the bottom bar, or press Q to cycle
- **Market (M):** sell harvest, buy seeds, fertilizer and spray refills, buy the Brass Can and Golden Hoe upgrades
- **Sleep (N):** end the day early and restore energy

## The systems

- **Four seasons × 7 days** with a calendar strip on screen; each season favours one crop (+50% sell price) and sets a coin target with a bonus.
- **Crops on different schedules:** Lettuce (2 days), Carrot (3), Tomato (4), Pumpkin (5) — growth only advances when the soil was watered.
- **Three hazards, three counters:** weeds (hoe), aphids (spray, limited charges), dry soil / dry days (watering can, limited tank — refill free at the well).
- **Economy with sinks:** seeds, fertilizer and spray refills cost coins; the Brass Can (160 tank, 8 water/bed) and Golden Hoe (clears weeds 3×3) are the two upgrades.
- **Market orders** with visible progress (`have/need` per item) auto-fill from your harvest and pay a bonus; orders expire after 2 days.
- **HUD shows five systems at once:** score, coins, season/day calendar, water tank, energy — plus the season target and order banner.
- **Save:** autosaves at each day change and when the tab hides; continue from the title screen (C). Best score is kept locally.

## Tech

Vanilla JS, Canvas 2D, procedural art and procedural Web Audio SFX + adaptive pentatonic music (no audio files). Seeded RNG (mulberry32, one stream per system) — `?seed=N` replays the same garden. Screenshot scenes are staged through the real simulation (`?shot=title|garden|market|harvest`, see `game/src/shots.js` and `shots.json`).

## Files

- `main.ts` — hand-in program (Node 22): copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library
- `game/index.html` + `game/src/` — the game: `config.js` (all tuning), `world.js` (simulation), `render.js` (canvas drawing + HUD), `input.js`, `audio.js`, `save.js`, `shots.js`, `main.js` (loop + wiring), `random.js` (seeded RNG)
- `vendor/makefun-game.ts` — kit copy, unchanged
- `screenshots/` — 4 real renders of the game's own code

## License

MIT — see `LICENSE`.
