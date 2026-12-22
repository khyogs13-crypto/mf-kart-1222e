// audio.js — every sound is a WebAudio oscillator: pickup chimes, item whooshes,
// countdown beeps, a little engine hum whose pitch follows your speed. No audio files.

export function makeSfx() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'square', vol = 0.12, slideTo = null) {
    if (muted || !ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq * (0.97 + Math.random() * 0.06), t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    engine(speedRatio, racing) {
      if (!ctx || muted) return;
      engine.frequency.value = 58 + speedRatio * 165;
      engineGain.gain.value = racing ? 0.028 + speedRatio * 0.02 : 0;
    },
    pickup() { tone(880, 0.09, 'square', 0.1); setTimeout(() => tone(1318, 0.12, 'square', 0.1), 70); },
    fire(id) { tone(id === 'seeker' ? 1200 : 520, 0.22, 'sawtooth', 0.1, id === 'ember' ? 1500 : 180); },
    hit() { tone(190, 0.28, 'sawtooth', 0.16, 55); },
    boost() { tone(440, 0.3, 'sawtooth', 0.09, 1180); },
    count(final) { tone(final ? 1046 : 587, final ? 0.5 : 0.18, 'square', 0.14); },
    lap() { tone(784, 0.12, 'square', 0.11); setTimeout(() => tone(1046, 0.16, 'square', 0.11), 110); },
    finish(win) { [523, 659, 784, win ? 1046 : 622].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.15), i * 150)); },
  };
}
