// Sunroot Garden — audio.js
// Procedural Web Audio only: no audio files, no network. Oscillators + one
// seeded noise buffer, buses (music/sfx → master → limiter), first-gesture
// unlock, pitch variation so repeated SFX never fatigue.

import { mulberry32 } from './random.js';

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let noiseBuf = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

function ensureCtx() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.ratio.value = 12;
  master.connect(limiter);
  limiter.connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.8;
  sfxBus.connect(master);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.32;
  musicBus.connect(master);
  // Seeded white-noise buffer, reused by every noise SFX.
  const rng = mulberry32(20261202);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = rng() * 2 - 1;
  return ctx;
}

export function unlockAudio() {
  ensureCtx();
  startMusic();
}

export function setMuted(m) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.02);
}

export function isMuted() {
  return muted;
}

// One synth voice: oscillator sweep + gain envelope that starts and ends at 0.
function tone({ type = 'sine', f0 = 440, f1 = null, dur = 0.15, vol = 0.4, when = 0, bus = null, detune = 1 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f0 * detune, t0);
  if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * detune), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(bus || sfxBus);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.2, vol = 0.3, filterType = 'lowpass', f0 = 1200, f1 = null, when = 0 }) {
  if (!ctx || muted || !noiseBuf) return;
  const t0 = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(f0, t0);
  if (f1) filter.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(sfxBus);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

function jitter() {
  return 1 + (Math.random() - 0.5) * 0.16; // presentation-only variation
}

export const sfx = {
  plant() { tone({ type: 'sine', f0: 300, f1: 520, dur: 0.12, vol: 0.35, detune: jitter() }); },
  water() { noise({ dur: 0.35, vol: 0.28, filterType: 'bandpass', f0: 900, f1: 500 }); },
  harvest() {
    tone({ type: 'square', f0: 880, dur: 0.08, vol: 0.22, detune: jitter() });
    tone({ type: 'sine', f0: 1320, dur: 0.14, vol: 0.3, when: 0.07, detune: jitter() });
  },
  coin() { tone({ type: 'sine', f0: 988, f1: 1319, dur: 0.12, vol: 0.25, detune: jitter() }); },
  hoe() { tone({ type: 'sine', f0: 150, f1: 55, dur: 0.15, vol: 0.4 }); noise({ dur: 0.08, vol: 0.2, f0: 400 }); },
  spray() { noise({ dur: 0.25, vol: 0.22, filterType: 'highpass', f0: 2400 }); },
  error() { tone({ type: 'sawtooth', f0: 160, f1: 110, dur: 0.16, vol: 0.18 }); },
  click() { tone({ type: 'square', f0: 1000, dur: 0.03, vol: 0.15 }); },
  order() {
    [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'sine', f0: f, dur: 0.16, vol: 0.28, when: i * 0.09 }));
  },
  season() {
    [392, 523, 659].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.3, vol: 0.25, when: i * 0.12 }));
  },
  sleep() { tone({ type: 'sine', f0: 440, f1: 220, dur: 0.4, vol: 0.2 }); },
};

// Gentle pentatonic music: one bass note + arpeggio per bar, lookahead scheduler.
function startMusic() {
  if (!ctx || musicTimer) return;
  const roots = [220, 196, 174.61, 164.81]; // A3 G3 F3 E3 — one per season
  let nextTime = ctx.currentTime + 0.1;
  musicTimer = setInterval(() => {
    if (muted) { nextTime = Math.max(nextTime, ctx.currentTime + 0.05); return; }
    while (nextTime < ctx.currentTime + 0.15) {
      const bar = Math.floor(musicStep / 8);
      const root = roots[bar % 4];
      const stepInBar = musicStep % 8;
      if (stepInBar === 0) {
        tone({ type: 'triangle', f0: root / 2, dur: 1.6, vol: 0.22, when: nextTime - ctx.currentTime, bus: musicBus });
      }
      const deg = PENTA[(musicStep * 2 + bar) % PENTA.length];
      tone({ type: 'sine', f0: root * Math.pow(2, deg / 12), dur: 0.35, vol: 0.14, when: nextTime - ctx.currentTime, bus: musicBus, detune: 1 });
      musicStep += 1;
      nextTime += 0.42;
    }
  }, 40);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
