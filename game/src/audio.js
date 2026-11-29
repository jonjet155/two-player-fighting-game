// EMBERCLASH — WebAudio bleeps only, no audio files. A tiny synth: square/triangle
// oscillators with a pitch slide and a fast decay, one per game event.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx === null) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = false;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx || null;
}

export function setMuted(value) {
  muted = value;
}

function blip(freqA, freqB, duration, type, volume) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + duration);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  jab() { blip(320, 180, 0.07, 'square', 0.12); },
  kick() { blip(220, 90, 0.1, 'square', 0.16); },
  special() { blip(520, 1400, 0.22, 'sawtooth', 0.14); },
  hit() { blip(180, 60, 0.12, 'square', 0.22); },
  block() { blip(900, 700, 0.06, 'triangle', 0.14); },
  ko() { blip(400, 40, 0.7, 'sawtooth', 0.25); },
  round() { blip(440, 660, 0.15, 'triangle', 0.16); },
  win() {
    blip(523, 523, 0.12, 'triangle', 0.16);
    setTimeout(() => blip(659, 659, 0.12, 'triangle', 0.16), 120);
    setTimeout(() => blip(784, 784, 0.25, 'triangle', 0.16), 240);
  },
};
