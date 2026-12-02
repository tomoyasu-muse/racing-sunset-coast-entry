// Synthesised sound only — no audio files. A low engine oscillator follows
// the player's speed, and short blips mark the countdown, laps, boosts and
// the finish. Created lazily on the first user gesture, so browsers that
// block audio before interaction stay silent instead of erroring.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 55;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, seconds, when = 0, type = 'sine', vol = 0.16) {
    if (!ctx || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.05);
    } catch { /* sound is decoration; never break the race for it */ }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    engine(speed, top, racing) {
      if (!ctx || muted || !engine) return;
      const target = racing ? 0.045 + (speed / top) * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engine.frequency.setTargetAtTime(52 + (speed / top) * 190, ctx.currentTime, 0.08);
    },
    count(final) {
      this.unlock();
      blip(final ? 880 : 440, final ? 0.5 : 0.22, 0, 'square', 0.12);
    },
    lap() { blip(660, 0.14); blip(880, 0.2, 0.12); blip(1320, 0.28, 0.24); },
    boost() { blip(300, 0.3, 0, 'sawtooth', 0.1); blip(900, 0.25, 0.08, 'sawtooth', 0.08); },
    bump() { blip(140, 0.12, 0, 'triangle', 0.2); },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.35, i * 0.16, 'triangle', 0.16));
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    isMuted() { return muted; },
  };
}
