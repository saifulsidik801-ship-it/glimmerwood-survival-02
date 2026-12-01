# Glimmerwood: Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/saifulsidik801-ship-it/glimmerwood-survival-02/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/saifulsidik801-ship-it/glimmerwood-survival-02/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original top-down survival game for the **best-survival-game-20261130-2200**
bounty on make.fun. It runs offline in a desktop browser from its own static files —
no network, no build step, no copied art, names or sounds.

## The game

You are Wren, a hooded forager alone in the Glimmerwood. Gather wood, stone, berries,
fiber and mushrooms by day. Craft campfires, torches, spike walls, shelters and
bandages. Keep your health and hunger up. When dusk falls the wolves come out — stay
in the firelight, swing your axe, and live to see dawn. Survive **three nights** and
the forest lets you go.

Two moods ship in one engine (`?theme=ember` switches to the Emberwood siege mode,
where ember imps hunt your campfire itself instead of you):

| | Glimmerwood (default) | Emberwood (`?theme=ember`) |
|---|---|---|
| World | Lush green forest, pond, deer and rabbits | Autumn ember-wood, ash and rust |
| Threat | Wolves, plus a dire alpha from night 3 | Ember imps that chew your campfire |
| Rhythm | Balanced gather / craft / survive | Siege nights — defend the fire |

## What the screenshots show

All six required elements are on screen in every shot: a character on a world with
day **and** night, health and hunger readouts, a small inventory, something gathered,
something built, and a threat.

1. **Day gathering** — Wren chopping an oak by the pond, deer grazing, butterflies out.
2. **Night at the campfire** — firelight, torches, fireflies, wolves closing in.
3. **Building at dusk** — campfire, spike walls, shelter and torch, materials in hand.
4. **Night combat** — axe mid-swing, a wolf going down, the dire alpha behind it.

## How to play

| Key | Action |
|---|---|
| WASD / arrows | Move (Shift to sprint — sprinting burns hunger faster) |
| E (hold) | Gather / chop / mine the nearest tree, rock or bush |
| Space | Swing the axe — chops trees and rocks, fights wolves |
| 1–5 | Craft: 1 campfire, 2 torch, 3 spike wall, 4 shelter, 5 bandage |
| X | Eat the best food on hand (meat, then berry, then mushroom) |
| E by a fire | Feed it wood to keep it burning, or relight it |
| P / M | Pause / mute |

A campfire's light keeps wolves at bay, its warmth heals you while you are fed, and
its fuel burns down — feed it, or relight it with a piece of wood. A shelter heals
faster and pauses hunger while you rest inside. Wolves drop meat. Eat before you
starve: at zero hunger your health drains.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open the page in desktop Chrome and press Enter. Screenshots are staged from the
game's own code: `?shot=day|night|build|fight` (add `&theme=ember` for the ember
shots, `&seed=N` for a different forest).

## Structure

- `game/index.html` — the page; `game/src/main.js` — loop and screens
- `game/src/world.js` — generation, simulation and rules (clock, needs, threats)
- `game/src/render.js` — all art, drawn in code; day/night lighting; HUD
- `game/src/config.js` — tuning, recipes, and the two themes
- `game/src/shots.js` — the four screenshot scenes, staged from real game state
- `game/src/input.js` — keyboard input; `game/src/audio.js` — synthesised sounds
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)

Original idea, art, sounds and names — nothing copied from a commercial game.
