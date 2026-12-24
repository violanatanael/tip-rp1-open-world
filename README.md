# Tip: Rp1 — 4,213 m, 1 Egg, 2 Islands, 3 Deliveries

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/violanatanael/tip-rp1-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/violanatanael/tip-rp1-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An open-world courier game in the browser. You are the courier. The app says:

> Deliver 1 package. Distance: 4,213 m. Tip: Rp1.

Cross two islands — Pulau Kurir and Pulau Struk — by motor, on foot, or by
boat (SS Rp1) under the bridge, past the giant Receipt Tower whose printed
total is, of course, Rp1. Your tank starts at 3%.

## The three deliveries

1. **1 egg** (`FRAGILE: 1 EGG`) to the blue house across the bridge.
   Bonks cost egg integrity. Tip: Rp1.
2. **1 ice cube** back to Warung Es before it melts (150 s). Tip: Rp0.
3. **1 receipt** to the Receipt Tower. Ending: "Delivered. Tip received:
   Rp1. Rating: 5 stars."

## Play

Serve `game/` with any static server, or from this repo:

```sh
node serve.ts        # then open http://localhost:8080
```

- **WASD / arrows** — drive, walk, sail
- **Hold mouse** — steer toward the cursor; **wheel** — zoom
- **E** — mount/dismount motor and boat (boat at the dermaga)
- **Shift** — boost (drinks fuel) · **M** — ping the job · **R** — new shift

Fuel cans (+34%) are scattered along the route; the tank starts at 3%.
NPC walkers, bridge traffic, a ferry under the bridge, and a slow
day-to-dusk cycle keep the islands alive. No network, no assets — every
pixel is canvas code in `game/src/` (`world.js` the map, `render.js` the
drawing, `main.js` the play).

Entry for the make.fun best-open-world-game bounty. MIT licensed.
