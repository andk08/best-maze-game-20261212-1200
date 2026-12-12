# Lantern Deep — a maze of light and stone

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/andk08/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/andk08/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze game for the [make.fun bounty "Make the best maze game"](https://make.fun/bounty/best-maze-game-20261212-1200).

Deep below the hill, a procedurally-carved maze guards three gems and a brass
key. Your lantern is the only light: corridors beyond its radius fall into fog,
while the minimap fills in everywhere you have explored. Collect the gems and
the key to unlock the glowing exit portal — but stone sentries hunt you through
the loops, and every touch costs 10 seconds. Each level is a bigger, darker
maze with faster sentries; runs are timed and step-counted, with score bonuses
for lean, fast escapes.

## Play

Serve `game/` with any static server and open it in a desktop browser:

```sh
python3 -m http.server -d game 8080
# open http://localhost:8080
```

- **WASD / arrows** walk · **click** a corridor to pathfind there · **Shift** sprint
- **R** restart level · **P** pause · three difficulties (Ember / Flame / Inferno)
- No network requests: all art is drawn in code, all sound is WebAudio oscillators.

## Layout

- `game/maze.js` — maze carving (recursive backtracker + loops), BFS pathfinding
- `game/render.js` — canvas rendering: lantern fog, portal, sentries, minimap
- `game/game.js` — state, input, sentry AI, scoring, level loop
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes the dossier)
