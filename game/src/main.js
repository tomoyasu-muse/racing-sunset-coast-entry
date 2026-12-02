// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, countdown, race, paused and finish screens.
// ?seed=N fixes the race. ?shot=start|play|boost|finish (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CAR, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOOST, EVENT_BUMP, EVENT_FINISH, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_NITRO, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private windows: best lasts one visit */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { bestMs: scene.best, shotCam: scene.shotCam, elapsedMs: scene.elapsedMs });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let raceMs = 0;
  let lastCount = 4;
  let message = '';
  let messageUntil = 0;

  function announce(msg) { status.textContent = msg; }

  function startRace() {
    world.reset();
    raceMs = 0;
    accumulator = 0;
    lastCount = 4;
    message = '';
    world.startRace();
    screen = SCREEN_COUNTDOWN;
    announce('Sunset Coast Grand Prix. Countdown.');
  }

  function finishRace() {
    screen = SCREEN_FINISH;
    audio.finish();
    const p = world.state.player;
    if (p.bestLapMs > 0 && (best === 0 || p.bestLapMs < best)) {
      best = p.bestLapMs;
      saveBest(best);
    }
    announce(`Finished ${p.position === 1 ? 'first' : `in position ${p.position}`}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      message = muted ? 'Muted' : 'Sound on';
      messageUntil = now + 1200;
    }
    if (actions & ACTION_NITRO) {
      const p = world.state.player;
      if (screen === SCREEN_PLAY && p.nitro > 0 && p.nitroTime <= 0) {
        p.nitro -= 1;
        p.nitroTime = CAR.nitroSeconds;
        audio.boost();
      }
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) {
      audio.unlock();
      startRace();
    } else if (screen === SCREEN_FINISH && (actions & (ACTION_CONFIRM | ACTION_RESTART))) {
      audio.unlock();
      startRace();
    } else if (screen === SCREEN_PLAY && (actions & ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    } else if ((actions & ACTION_RESTART) && screen !== SCREEN_TITLE && screen !== SCREEN_COUNTDOWN) {
      startRace();
    }

    if (screen === SCREEN_COUNTDOWN) {
      world.state.countdownMs -= accumulator * 1000;
      const n = Math.ceil(world.state.countdownMs / 1000);
      if (n !== lastCount && n >= 0) {
        lastCount = n;
        audio.count(n === 0);
      }
      if (world.state.countdownMs <= 0) {
        world.go();
        screen = SCREEN_PLAY;
        announce('Go! Race!');
      }
    }

    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        raceMs += STEP * 1000;
        const pedals = input.pedals();
        const events = world.step(STEP, pedals, raceMs);
        if (events & EVENT_LAP) {
          audio.lap();
          message = world.state.player.lap > 3 ? '' : `LAP ${Math.min(world.state.player.lap, 3)}/3`;
          messageUntil = now + 1800;
        }
        if (events & EVENT_BOOST) { audio.boost(); message = 'BOOST!'; messageUntil = now + 1200; }
        if (events & EVENT_BUMP) audio.bump();
        if (events & EVENT_FINISH) finishRace();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }

    const p = world.state.player;
    audio.engine(p.speed, CAR.topSpeed, screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, {
      bestMs: best,
      countdownMs: Math.max(0, world.state.countdownMs),
      muted: audio.isMuted(),
      message: now < messageUntil ? message : (p.wrongWay ? '' : ''),
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Coast Grand Prix. Press Space or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
