# LANTERN TIDE — The Night the River Sang

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/davidwara/lantern-tide/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/davidwara/lantern-tide/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Entered in the [make.fun best fishing game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200).

An original lantern-lit fishing game that runs from static files in a desktop browser — no libraries, no image or audio files, no network requests. Every fish, reed, ripple and sound is generated in code.

Cast from a jetty on a slow night river: charge your throw, read the nibbles, strike the instant the bobber dives, then fight each fish home on a live tension line — hold to reel, ease off in the red, lean against its surges, and never let the line go slack. Sell every catch, chase day goals and streaks, upgrade rod, line, lantern, basket and charm in the shop, and fill a 14-species catch log across three spots (Moonlit Jetty, Reed Hollow, Sunken Chapel), three baits and four weathers. Two legendary fish — the Old Riverking and the Starfall Sturgeon — rise only in the deepest water.

## How to play

- **Cast:** hold `SPACE` / mouse to charge, release to throw (farther = deeper, rarer)
- **Strike:** `SPACE` / click the instant the ❗ appears — under 0.3 s is a PERFECT strike (+25%)
- **Reel:** hold to reel; keep tension in the sweet zone to drain stamina, ease off in the red or the line snaps
- **Lean:** `A` / `D` (or ←/→) against surge arrows; slack line lets the hook slip
- **Spots & bait:** `1`/`2`/`3` change spot, `Q` cycles bait
- **Shop & log:** `B` shop, `L` catch log, `H` help, `M` mute, `P` pause
- Days last 3 minutes; progress (coins, upgrades, log) saves in your browser.

## Run locally

```sh
node serve.ts   # then open http://localhost:8080
```

Screenshots are real renders staged with `?shot=reel|title|catch|shop&seed=7` (see `shots.json`).
