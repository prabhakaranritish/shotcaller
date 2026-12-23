// Every sound is made from code, so there are no audio files to download or license.
const KEY = "shotcaller-muted";
let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === "1"; } catch { /* storage is unavailable, so start with sound on */ }

export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch { /* the choice lasts until the page closes */ }
  return muted;
}

/** Starting audio can freeze the page for 0.3 seconds, so do it on the title screen and never during play. */
export function prepare() {
  try {
    context = new AudioContext({ latencyHint: "interactive" });
    noise = context.createBuffer(1, context.sampleRate * 0.4, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  } catch { /* no audio on this device, and the game doesn't need it */ }
}

/** Browsers only allow sound after a click or tap, so call this from one. */
export function unlock() {
  if (context && context.state !== "running") context.resume().catch(() => { /* stays silent */ });
}

const ready = () => !muted && context?.state === "running";

/** Fades a sound in and out, so it never clicks. */
function envelope(c: AudioContext, start: number, seconds: number, volume: number) {
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  gain.connect(c.destination);
  return gain;
}

function tone(from: number, to: number, seconds: number, volume: number, type: OscillatorType = "sine", delay = 0) {
  if (!ready() || !context) return;
  const start = context.currentTime + delay;
  const source = context.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(from, start);
  source.frequency.exponentialRampToValueAtTime(to, start + seconds);
  source.connect(envelope(context, start, seconds, volume));
  source.start(start);
  source.stop(start + seconds);
}

export const sound = {
  tick: () => tone(880, 880, 0.06, 0.08),
  refuse: () => tone(160, 120, 0.15, 0.12, "square"),
  spotted: () => tone(220, 110, 0.18, 0.12, "sawtooth"),
  round: (share: number) => { if (share > 0.5) { tone(523, 523, 0.14, 0.1); tone(784, 784, 0.22, 0.1, "sine", 0.1); } else tone(392, 330, 0.25, 0.1); },
  finish: () => [523, 659, 784, 1047].forEach((note, i) => tone(note, note, 0.25, 0.1, "triangle", i * 0.09)),
  smoke: () => {
    if (!ready() || !context || !noise) return;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    source.buffer = noise;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, context.currentTime);
    filter.frequency.exponentialRampToValueAtTime(200, context.currentTime + 0.35);
    source.connect(filter).connect(envelope(context, context.currentTime, 0.35, 0.3));
    source.start();
  },
};
