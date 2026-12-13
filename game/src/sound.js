// sound.js — every noise the lake makes, synthesised with WebAudio.
// No audio files: cast whooshes, plops, reel clicks and the catch jingle
// are all oscillators and filtered noise, so the game loads nothing.

let ctx = null;
let master = null;
let muted = false;

export function wakeAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startAmbience();
  } catch (e) { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', gain = 0.2, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.2, from = 1200, to = 300, delay = 0, q = 1 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// A soft looping wash of water and far-off birdsong, mixed very low.
function startAmbience() {
  if (!ctx) return;
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; data[i] = last * 3; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
  const g = ctx.createGain(); g.gain.value = 0.16;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.05;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start(); lfo.start();
}

export const sfx = {
  cast: () => noise(0.42, { gain: 0.16, from: 500, to: 2400, q: 2 }),
  plop: () => { tone(320, 0.16, { gain: 0.22, slide: -210 }); noise(0.14, { gain: 0.1, from: 900, to: 250 }); },
  nibble: () => tone(880, 0.07, { type: 'triangle', gain: 0.1 }),
  bite: () => { noise(0.3, { gain: 0.3, from: 1600, to: 350 }); tone(520, 0.18, { type: 'triangle', gain: 0.16, slide: 260 }); },
  hook: () => { tone(660, 0.12, { type: 'square', gain: 0.07 }); tone(990, 0.16, { type: 'square', gain: 0.06, delay: 0.07 }); },
  reelClick: () => noise(0.03, { gain: 0.07, from: 3200, to: 2400, q: 6 }),
  splash: (big = false) => noise(big ? 0.55 : 0.3, { gain: big ? 0.34 : 0.2, from: 1400, to: 280 }),
  jump: () => { noise(0.4, { gain: 0.26, from: 900, to: 2200, q: 1.4 }); },
  snap: () => { noise(0.12, { gain: 0.3, from: 3600, to: 900, q: 4 }); tone(180, 0.3, { gain: 0.14, slide: -110, delay: 0.05 }); },
  slip: () => tone(440, 0.35, { type: 'triangle', gain: 0.14, slide: -260 }),
  coin: () => { tone(1320, 0.09, { type: 'square', gain: 0.05 }); tone(1760, 0.16, { type: 'square', gain: 0.05, delay: 0.07 }); },
  buy: () => { sfx.coin(); tone(880, 0.14, { type: 'triangle', gain: 0.1, delay: 0.05 }); },
  denied: () => tone(196, 0.18, { type: 'square', gain: 0.06 }),
  catchJingle: (rare = 0) => {
    const base = [523, 659, 784, 1047];
    base.forEach((f, i) => tone(f, 0.34, { type: 'triangle', gain: 0.16, delay: i * 0.11 }));
    if (rare >= 2) [1319, 1568].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.15, delay: 0.46 + i * 0.13 }));
  },
  dayEnd: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.6, { type: 'triangle', gain: 0.13, delay: i * 0.18 })),
};
