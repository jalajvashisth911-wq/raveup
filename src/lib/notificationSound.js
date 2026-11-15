// Short alert sounds, synthesised on the device with the Web Audio API so there
// is no audio file to download and the compass-style offline rule still holds.
//
// Two useful distinctions only: a message and a request. Everything else shares
// one quiet tone. Playing is a courtesy — the OS silent switch and the browser's
// autoplay rules always win, and nothing here can bypass them.

let context = null;

function audioContext() {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  return context;
}

// iOS only allows audio after a gesture, so the first tap anywhere unlocks it.
export function primeNotificationAudio() {
  const ctx = audioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
}

const PATTERNS = {
  // Two quick, bright notes.
  message: [
    { freq: 880, at: 0 },
    { freq: 1320, at: 0.09 },
  ],
  // Three rising notes, softer.
  request: [
    { freq: 620, at: 0 },
    { freq: 784, at: 0.11 },
    { freq: 988, at: 0.22 },
  ],
  default: [{ freq: 740, at: 0 }],
};

export function playNotificationSound(kind = "default") {
  const ctx = audioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});

  const notes = PATTERNS[kind] || PATTERNS.default;
  const now = ctx.currentTime;

  for (const note of notes) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + note.at;
    const end = start + 0.16;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(note.freq, start);
    // A soft attack and a short decay: audible, never startling.
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(end);
  }
}