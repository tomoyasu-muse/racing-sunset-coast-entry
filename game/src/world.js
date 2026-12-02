// Race rules with no drawing and no browser in it: car physics, the AI
// drivers, lap and position tracking, boost pads, nitro and collisions.
// step() advances one fixed step and returns what happened as bit flags.
import { CAR, CAR_COUNT, LIVERIES, TOTAL_LAPS } from './config.js';
import { createTrack } from './track.js';
import { createRandom } from './random.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_BOOST = 4;
export const EVENT_OFFTRACK = 8;
export const EVENT_BUMP = 16;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function makeCar(i, track, rnd) {
  const start = track.pts[0];
  const behind = (i % 2) * 58 + Math.floor(i / 2) * 58;
  const side = i % 2 === 0 ? -30 : 30;
  const bx = start.x - Math.cos(start.heading) * behind - Math.sin(start.heading) * side;
  const by = start.y - Math.sin(start.heading) * behind + Math.cos(start.heading) * side;
  return {
    index: i, isPlayer: i === 0, name: LIVERIES[i].name, number: LIVERIES[i].number,
    body: LIVERIES[i].body, trim: LIVERIES[i].trim,
    x: bx, y: by, heading: start.heading, speed: 0,
    lap: 1, progress: -behind, totalProgress: -behind, unwrapped: -behind,
    nearest: 0, lateral: side, offTrack: false, wrongWay: false,
    nitro: CAR.nitroCharges, nitroTime: 0, boostTime: 0, padCooldown: 0,
    skill: i === 0 ? 1 : 0.93 + rnd() * 0.12, lane: (rnd() - 0.5) * 56,
    finished: false, finishMs: 0, lapStartMs: 0, lastLapMs: 0, bestLapMs: 0,
    raceMs: 0, position: i + 1, skid: 0, bumpCooldown: 0,
  };
}

// Steer one car toward a point on the road ahead. Shared by the AI drivers
// and by the screenshot / simulation autopilot for the player car.
export function driveToward(car, track, targetDist, targetLateral) {
  const target = track.pointAt(car.unwrapped + targetDist);
  const tx = target.x - Math.sin(target.heading) * targetLateral;
  const ty = target.y + Math.cos(target.heading) * targetLateral;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = wrapAngle(want - car.heading);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const ahead = track.pointAt(car.unwrapped + 260);
  const sharp = Math.abs(ahead.curve) > 0.35;
  const top = CAR.topSpeed * car.skill * (sharp ? 0.55 : 1);
  const throttle = car.speed < top ? 1 : 0;
  const brake = sharp && car.speed > CAR.topSpeed * 0.5 ? 1 : 0;
  return { steer, throttle, brake };
}

export function createWorld(seed) {
  const track = createTrack(seed);
  const rnd = createRandom(seed);
  const cars = [];
  for (let i = 0; i < CAR_COUNT; i += 1) cars.push(makeCar(i, track, rnd));
  const state = {
    track, cars, player: cars[0],
    elapsedMs: 0, countdownMs: 0, racing: false, finished: false,
    events: 0, message: '', messageMs: 0,
  };

  function reset() {
    const fresh = createWorld(seed);
    // Copy the fresh cars/track references back so callers keep one object.
    state.cars.length = 0;
    for (const c of fresh.cars) state.cars.push(c);
    state.player = state.cars[0];
    state.elapsedMs = 0; state.countdownMs = 0; state.racing = false;
    state.finished = false; state.events = 0; state.message = ''; state.messageMs = 0;
  }

  function rankCars() {
    const order = [...state.cars].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.lap !== b.lap) return b.lap - a.lap;
      return b.unwrapped - a.unwrapped;
    });
    order.forEach((c, i) => { c.position = i + 1; });
    return order;
  }

  function stepCar(car, dt, input, ms) {
    const near = track.nearest(car.x, car.y, car.nearest);
    car.nearest = near.index;
    car.lateral = near.lateral;
    car.offTrack = Math.abs(near.lateral) > 62;
    // Unwrapped progress along the loop, handling the start-line wrap.
    let delta = near.point.dist - car.progress;
    if (delta > track.total / 2) delta -= track.total;
    if (delta < -track.total / 2) delta += track.total;
    car.progress = near.point.dist;
    car.unwrapped += delta;
    car.wrongWay = delta < -0.5 && car.speed > 40;

    let steer = 0;
    let throttle = 0;
    let brake = 0;
    if (car.isPlayer && input) { steer = input.steer; throttle = input.throttle; brake = input.brake; }
    if (!car.isPlayer) {
      const d = driveToward(car, track, 150 + car.speed * 0.35, car.lane);
      steer = d.steer; throttle = d.throttle; brake = d.brake;
      // Rubber band: stragglers gain a little, runaways lose a little.
      const gap = state.player.unwrapped - car.unwrapped;
      car.skillNow = car.skill * (gap > 500 ? 1.07 : gap < -500 ? 0.94 : 1);
    } else {
      car.skillNow = 1;
    }

    const boosting = car.nitroTime > 0 || car.boostTime > 0;
    const top = CAR.topSpeed * (car.skillNow ?? 1) * (car.offTrack ? CAR.offTrackTop : 1) * (boosting ? CAR.nitroBoost : 1);
    if (throttle > 0) car.speed += CAR.accel * (car.offTrack ? CAR.offTrackAccel : 1) * (boosting ? 1.5 : 1) * dt;
    if (brake > 0) car.speed -= CAR.brake * dt;
    if (throttle === 0 && brake === 0) car.speed -= Math.sign(car.speed) * 90 * dt;
    // Drag grows with speed; cap at the (possibly boosted) top speed.
    car.speed -= car.speed * CAR.drag * dt * 0.35;
    if (car.speed > top) car.speed = Math.max(top, car.speed - 500 * dt);
    if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
    if (Math.abs(car.speed) < 4 && throttle === 0) car.speed = 0;

    const steerFactor = Math.min(1, Math.abs(car.speed) / 160);
    car.heading += steer * CAR.steerRate * steerFactor * dt * Math.sign(car.speed || 1);
    car.x += Math.cos(car.heading) * car.speed * dt;
    car.y += Math.sin(car.heading) * car.speed * dt;
    car.skid = Math.abs(steer) > 0.85 && Math.abs(car.speed) > 260 ? 1 : Math.max(0, car.skid - dt * 3);

    if (car.nitroTime > 0) car.nitroTime -= dt;
    if (car.boostTime > 0) car.boostTime -= dt;
    if (car.padCooldown > 0) car.padCooldown -= dt;
    if (car.bumpCooldown > 0) car.bumpCooldown -= dt;

    // Boost pad: crossing one fires a short free boost.
    if (car.padCooldown <= 0 && track.padNear(near.index) >= 0) {
      car.boostTime = 1.6;
      car.padCooldown = 4;
      if (car.isPlayer) state.events |= EVENT_BOOST;
    }

    // Lap counting: a full loop of unwrapped progress is a lap.
    const lapDone = Math.floor(car.unwrapped / track.total) + 1;
    if (lapDone > car.lap && !car.finished) {
      car.lastLapMs = ms - car.lapStartMs;
      if (car.bestLapMs === 0 || car.lastLapMs < car.bestLapMs) car.bestLapMs = car.lastLapMs;
      car.lapStartMs = ms;
      car.lap = lapDone;
      if (car.isPlayer) {
        state.events |= EVENT_LAP;
        if (car.nitro < CAR.nitroCharges) car.nitro += 1;
      }
      if (car.lap > TOTAL_LAPS) {
        car.finished = true;
        car.finishMs = ms;
        if (car.isPlayer) state.events |= EVENT_FINISH;
      }
    }
    car.raceMs = ms;
  }

  function collide() {
    for (let i = 0; i < state.cars.length; i += 1) {
      for (let j = i + 1; j < state.cars.length; j += 1) {
        const a = state.cars[i];
        const b = state.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 40) {
          const push = (40 - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          const avg = (a.speed + b.speed) / 2;
          a.speed = avg * 0.96; b.speed = avg * 0.96;
          if ((a.isPlayer || b.isPlayer) && a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
            state.events |= EVENT_BUMP;
            a.bumpCooldown = 0.5; b.bumpCooldown = 0.5;
          }
        }
      }
    }
  }

  // One fixed step. `input` is the player's {steer, throttle, brake, nitro}
  // (ignored while the countdown runs); `ms` is race time in milliseconds.
  function step(dt, input, ms) {
    state.events = 0;
    if (state.messageMs > 0) state.messageMs -= dt * 1000;
    if (!state.racing) return 0;
    state.elapsedMs = ms;
    for (const car of state.cars) {
      if (car.finished) continue;
      stepCar(car, dt, car.isPlayer ? input : null, ms);
    }
    collide();
    rankCars();
    if (state.player.finished) state.finished = true;
    if (state.player.offTrack && Math.abs(state.player.speed) > 120) state.events |= EVENT_OFFTRACK;
    return state.events;
  }

  function startRace() {
    state.countdownMs = 3200;
    state.racing = false;
    for (const car of state.cars) { car.lapStartMs = 0; car.raceMs = 0; }
  }

  function go() { state.racing = true; }

  return { state, track, cars, reset, step, rankCars, startRace, go, driveToward };
}
