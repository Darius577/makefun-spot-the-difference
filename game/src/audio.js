// Synthesised sound: no audio files, just WebAudio oscillators.
// A find is a bright two-note chime that climbs with your streak;
// a crack is a short noise snap; the firefly hums.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  const ac = ensure(); if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + at);
  amp.gain.setValueAtTime(gain, ac.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + at);
  osc.stop(ac.currentTime + at + dur + 0.02);
}

export function playFound(streak = 1) {
  const base = 620 * Math.pow(1.059, Math.min(streak - 1, 8));
  tone(base, 0, 0.16, 'sine', 0.14);
  tone(base * 1.5, 0.07, 0.22, 'sine', 0.12);
}
export function playWrong() {
  tone(140, 0, 0.18, 'sawtooth', 0.07);
  tone(96, 0.05, 0.24, 'square', 0.05);
}
export function playHint() {
  tone(1180, 0, 0.12, 'triangle', 0.08);
  tone(1560, 0.1, 0.18, 'triangle', 0.07);
}
export function playClear() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.12));
}
export function playShatter() {
  [880, 660, 440, 220].forEach((f, i) => tone(f, i * 0.09, 0.25, 'sawtooth', 0.05));
}
export function playClick() { tone(440, 0, 0.06, 'triangle', 0.05); }
