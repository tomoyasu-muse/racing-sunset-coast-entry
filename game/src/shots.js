// Screenshot scenes behind ?shot=start|play|boost|finish. Each one plays
// the real rules forward from a fresh world with the autopilot driving the
// player car, so the frame is what a real race looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { driveToward } from './world.js';
import { SCREEN_FINISH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function autopilotInput(world, dt) {
  const p = world.state.player;
  const d = driveToward(p, world.track, 150 + p.speed * 0.35, 0);
  return { steer: d.steer, throttle: d.throttle, brake: d.brake, nitro: false };
}

function simulate(world, seconds, nitroAt, stopOnFinish = true) {
  const steps = Math.floor(seconds / STEP);
  let ms = world.state.elapsedMs;
  world.go();
  for (let i = 0; i < steps; i += 1) {
    ms += STEP * 1000;
    const input = autopilotInput(world, STEP);
    if (nitroAt !== undefined && Math.abs(ms - nitroAt) < STEP * 1000) {
      const p = world.state.player;
      if (p.nitro > 0 && p.nitroTime <= 0) { p.nitro -= 1; p.nitroTime = 2.6; }
    }
    world.step(STEP, input, ms);
    if (stopOnFinish && world.state.finished) break;
  }
  return ms;
}

export function stageShot(name, world) {
  world.reset();
  const shotCam = null;
  const best = 20649;
  if (name === 'start') {
    // Grid lineup on the start straight, title panel over the track; the
    // camera is offset so the grid cars show at the top-left of the panel.
    return { screen: SCREEN_TITLE, best, shotCam: { zoom: 0.5, ox: 640 - 1500 * 0.5, oy: 360 - 900 * 0.5 } };
  }
  if (name === 'boost') {
    // Race to the first boost pad (~2 s in) and fire nitro right on it.
    simulate(world, 2.4, 2000);
    return { screen: SCREEN_PLAY, best, shotCam };
  }
  if (name === 'finish') {
    // A full 3-lap autopilot race, then let the pack catch up so the top
    // four all have real finish times for the results panel.
    simulate(world, 240);
    const finishMs = world.state.player.finishMs;
    simulate(world, 60, undefined, false);
    return { screen: SCREEN_FINISH, best: world.state.player.bestLapMs || best, elapsedMs: finishMs, shotCam };
  }
  // play: mid-race at speed, with rivals close by — step in 1 s chunks
  // until the player is fast and in traffic, so the cover is a real battle.
  for (let t = 0; t < 70; t += 1) {
    simulate(world, 1);
    const p = world.state.player;
    const near = world.state.cars.filter((c) => !c.isPlayer && Math.hypot(c.x - p.x, c.y - p.y) < 260).length;
    if (p.lap >= 2 && p.speed > 280 && near >= 1) break;
  }
  return { screen: SCREEN_PLAY, best, shotCam };
}
