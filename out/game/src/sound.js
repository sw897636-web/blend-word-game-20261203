// Tiny WebAudio bleeps, no audio files: a key click, a wrong buzz, a solve chime,
// a fail sigh and a hint ping. The context is created on the first real gesture,
// so a screenshot run (which never gestures) stays silent.

let context = null;
let muted = false;

export function unlockSound() {
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
  } catch {
    // No audio here (headless runs): the game plays on silently.
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, delay) {
  if (!context || muted) return;
  try {
    const when = context.currentTime + (delay ?? 0);
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = freq;
    envelope.gain.setValueAtTime(gain, when);
    envelope.gain.exponentialRampToValueAtTime(0.001, when + dur);
    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.start(when);
    oscillator.stop(when + dur + 0.02);
  } catch {
    // A tone that cannot start is not worth stopping the game over.
  }
}

export const sfx = {
  key() {
    tone(660, 0.06, 'sine', 0.08);
  },
  wrong() {
    tone(160, 0.18, 'square', 0.06);
  },
  solve() {
    tone(523, 0.12, 'sine', 0.1);
    tone(659, 0.12, 'sine', 0.1, 0.1);
    tone(784, 0.2, 'sine', 0.1, 0.2);
  },
  fail() {
    tone(220, 0.25, 'sawtooth', 0.05);
    tone(165, 0.3, 'sawtooth', 0.05, 0.15);
  },
  hint() {
    tone(880, 0.08, 'sine', 0.07);
  },
};
