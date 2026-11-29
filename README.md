# EMBERCLASH

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/jonjet155/two-player-fighting-game/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/jonjet155/two-player-fighting-game/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

A two-player fighting game on one screen and one shared keyboard: **Ember**, the bulky ash brawler, against **Frost**, the slim pale duelist. Best of 3 rounds, 99 seconds on the clock, hit-stop, guard sparks, knockback, screen shake and a slow-motion K.O.

## Controls

| | Player 1 — Ember | Player 2 — Frost |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab (fast, short) | F | Numpad 1 or `,` |
| Kick (medium) | G | Numpad 2 or `.` |
| Special (long reach, 3 s cooldown) | H | Numpad 3 or `/` |

**Enter** starts the fight, **R** restarts, **M** mutes the sound effects.

## How to play

Win a round by emptying your opponent's health bar before the 99-second timer runs out — or have more health left when time expires. Blocking stops most damage (only 1 chip damage gets through) and shows a blue guard spark, but you cannot move while guarding. The special is a long-reach fireball/ice blast with a 3-second cooldown: use it to punish from distance, not up close. First to 2 rounds takes the match; the winner screen shows the final round score.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Or hand it in with `MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22, standard library only). Screenshots are staged with `?shot=1..4` (title, mid-fight, K.O., winner).
