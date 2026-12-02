# Sunset Coast Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/tomoyasu-muse/racing-sunset-coast-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/tomoyasu-muse/racing-sunset-coast-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original top-down racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

Race three laps around a winding coastal circuit at sunset — sea on one
side, pine trees and grandstands on the other — against seven rival drivers
with their own skill and racing lines. Hit the glowing cyan boost pads,
save your nitro for the straights, stay off the grass, and don't let the
chequered flag catch you in 8th.

## How to play

- **Accelerate:** ↑ / W · **Brake / reverse:** ↓ / S
- **Steer:** ← → / A D, or hold and drag with the mouse
- **Nitro:** Space — 3 charges, one refills every lap
- **Pause:** P · **Restart:** R · **Mute:** M · **Start:** Enter / Space / click

## Rules

- 3 laps, 8 cars. Your position, lap, speed, race time and best lap are
  always on screen, with a live minimap and a position tower.
- Laps count only by driving the whole loop — cutting across the grass is
  slower than staying on the asphalt, and going the wrong way is flagged.
- Boost pads give a free burst; nitro charges refill one per lap.
- Car-to-car contact shoves both cars and costs speed. The first car over
  the line after 3 laps wins; the finish screen shows the top four.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests, no libraries — plain Canvas 2D and
synthesised WebAudio, all in `game/`. Screenshots live in `screenshots/`
(the first by name is the cover). `main.ts` hands the entry in for make.fun.
