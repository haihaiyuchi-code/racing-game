[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/haihaiyuchi-code/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/haihaiyuchi-code/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Ember Ridge Grand Prix — a top-down racing game

Race three laps of the Cinder Loop against three AI rivals. Pick one of
three cars — each with its own top speed, grip and acceleration — brake
early for the hairpin, cut the chicane, hit the cyan boost pads flat out,
and chase your best lap.

## How to play

Open `game/index.html` in a desktop browser — the game is plain static
files and plays fully offline, no network requests, no build step.

| Action | Controls |
| --- | --- |
| Drive | W / Up to accelerate, S / Down to brake, A D / Left Right to steer |
| Mouse driving | Move the mouse to steer, hold click to accelerate |
| Pick a car | 1 / 2 / 3 on the title screen, or click a card |
| Pause | P or Esc |
| Restart | R |
| Sound on/off | M |
| Start / race again | Enter or click |

## The game

- **A track with a shape to remember** — the Cinder Loop: a long northern
  straight, an eastern hairpin, a southern chicane and a chequered
  start/finish line that closes every lap.
- **Three cars that play differently** — Comet S (balanced), Falcon GT
  (fastest flat out, slides in corners), Badger R (grips hard, slower on
  the straight).
- **A real race, not a time trial** — three rivals (Pip, Moss and Juno)
  race the same line with their own skill and aggression, and the live
  position (1st–4th) is always on screen.
- **Corners that reward braking early** — the AI brakes for the bend ahead,
  and so should you: arrive too hot and you drift wide, scrape the wall
  or bleed speed onto the grass.
- **Boost pads** — cyan chevron strips on the racing line give a 1-second
  shove; they recharge after a few seconds.
- **Race feel** — drift with skid marks and tyre smoke, wall scrapes with
  sparks, car-to-car bumps, a 3-2-1-GO light start, and synthesized
  WebAudio sound (engine hum that follows your speed, skid noise,
  countdown beeps, lap chime, finish fanfare) — no audio files.
- **Lap discipline** — checkpoints at a quarter, a half and three quarters
  of the lap must be passed in order before the start line counts a lap,
  so cutting a corner never fakes a lap time. The HUD shows lap, speed,
  race time, best lap and position, plus a live minimap.
- **Results table** — places, finish times and best laps for all four cars.

## Files

- `main.ts` — the Node 22 entry point: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
- `game/` — the playable game: `index.html` plus ES modules under
  `game/src/` (`config`, `track`, `world`, `render`, `input`, `audio`,
  `shots`, `random`).
- `screenshots/` — four real renders of the game's own code: the title
  screen with the car picker, a lap-2 race, a close battle in the
  chicane, and the results table after the finish.
- `serve.ts` — a tiny static server for local play-testing (`node serve.ts`,
  then open http://localhost:8080).
- `shots.json` — the deterministic screenshot scenes (`?shot=title|race|battle|finish`).

## License

MIT — see `LICENSE`.
