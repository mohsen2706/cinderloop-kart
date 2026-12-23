# Cinderloop Kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mohsen2706/cinderloop-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mohsen2706/cinderloop-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original, offline-first arcade kart racer built for the **make.fun** bounty `best-kart-racer-game-20261222-1600` (*Make the best kart racer game*).

## Features

- **Original Sunlit Canyon Circuit**: Closed spline asphalt track with apex kerbs, boost chevrons, a dirt hairpin **shortcut**, off-road sand drag, start/finish gantry, and live minimap.
- **4-Kart Starting Grid**: Player (`Sol`) plus 3 distinct AI rivals (`Vex`, `Kip`, `Noor`) with racing-line lookahead, corner braking, item usage, and rubber-banding comeback pacing.
- **Intentional Drifting**: Hold `Shift` or `Space` while steering to drift, leave tire skid marks, build spark charge (`Blue` → `Amber`), and release for a **Mini-Turbo** burst.
- **Comeback Item System**: Rotating `?` crates grant position-weighted items:
  - **Sunburst Turbo** — instant speed surge (great for cutting the canyon shortcut)
  - **Cinder Shell** — forward/homing projectile that spins a rival once with brief invulnerability
  - **Pebble Trap** — dropped hazard behind your kart
  - **Solar Shield** — blocks one incoming hit
- **Procedural Web Audio**: Zero external audio files. Toggle mute with `M`.
- **100% Offline**: Single static directory (`game/`), zero CDN links, zero network calls.

## Controls

| Action | Keys |
| :--- | :--- |
| Accelerate | `W` or `↑` |
| Brake / Reverse | `S` or `↓` |
| Steer | `A`/`D` or `←`/`→` |
| Drift (hold & release for Mini-Turbo) | `Shift` or `Space` |
| Use Item | `E` or `Enter` |
| Toggle Mute | `M` |
| Quick Restart | `R` |

## Pose Hooks (For Clean Screenshots)

Open `game/index.html` over any local static HTTP server with `?pose=...`:

- `?pose=grid` — Starting grid on Lap 1 with all 4 karts, start/finish gantry, and item crates ahead.
- `?pose=race` — Mid-race pack action drifting with sparks, boost chevrons, and lap counter visible.
- `?pose=item` — Player collecting/holding a Sunburst Turbo near item crates and rival karts on the track.
- `?pose=finish` — Crossing the checkered finish line in **1st Place** with celebration overlay.

You can also call `window.__KART_API__.setPose("grid" | "race" | "item" | "finish")` and inspect `window.__KART_API__.getState()` from Playwright/DevTools.

## Project Structure

```
main.ts              # Node 22.18+ entry script (copies game/ & screenshots/, writes dossier.json)
LICENSE              # MIT License (OSI-approved)
README.md            # Setup, controls, pose hooks, and submission notes
vendor/README.txt    # Place unchanged vendor/makefun-game.ts from the official kit here
game/
  index.html         # Offline HTML shell & HUD overlays
  styles.css         # Canyon-themed UI styling
  config.js          # Physics constants, racers, palette
  track.js           # Spline circuit, kerbs, boost pads, shortcut, item spawns
  physics.js         # Arcade kart physics, drift tiers, spin-out, collisions
  items.js           # Comeback item weights, projectiles, hazards, shields
  ai.js              # Rival AI steering, drifting, and item decisions
  audio.js           # Procedural Web Audio synthesizer
  renderer.js        # Canvas 2D renderer & live minimap
  main.js            # Loop, controls, state machine, pose hooks
tests/
  core.test.mjs      # Offline simulation, physics, AI, and static asset audit
screenshots/         # Place 3–4 real PNG/JPEG captures (1280x720, <= 256 KiB each) here
```

## Local Verification & Submission Steps

1. Run automated unit & offline audit tests (works on Node.js 18+ and 22+):
   ```bash
   node tests/core.test.mjs
   ```
2. Download the official bounty kit from:
   `https://make.fun/c/best-kart-racer-game-20261222-1600/kit`
   Copy `vendor/makefun-game.ts` **unchanged** into `vendor/makefun-game.ts`.
3. Capture 3–4 real screenshots (`1280×720`, each `<= 256 KiB`) into `screenshots/` (`01-grid.png`, `02-race.png`, `03-item.png`, `04-finish.png`) by serving `game/` locally:
   ```bash
   npx http-server game -p 4173 -c-1
   ```
   and visiting `?pose=grid`, `?pose=race`, `?pose=item`, and `?pose=finish`.
4. Verify deterministic output with Node.js 22.18+:
   ```bash
   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
   ```
5. Ensure your public GitHub repository (or source bundle) includes the required AI session transcript logs and Solana wallet signature per the official `make.fun` bounty instructions before submitting.
