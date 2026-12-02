// Sunroot Garden — main.js
// Wiring: fixed-timestep loop, input hooks, audio unlock, autosave, and the
// CDP hooks playtests use (window.__game, window.__ready, window.__errors,
// window.__perf). No simulation logic lives here.

import { STEP, VIEW } from './config.js';
import { applyState, buyCanUpgrade, buyFertilizer, buyHoeUpgrade, buySeed, buySprayRefill, captureState, createWorld, update } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { setMuted, sfx, unlockAudio } from './audio.js';
import { deleteSave, hasSave, loadBestScore, loadGame, loadSettings, saveGame, saveSettings, submitScore } from './save.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

const state = shot ? stageShot(shot, seed) : createWorld(seed);
// Only ?shot= stages a frozen scene; real play always starts from a live
// createWorld() (frozen:false) so the clock, movement and autosave run.
state.bestScore = loadBestScore();
state.hasSave = !shot && hasSave();
const settings = loadSettings();
state.muted = !!settings.muted;
setMuted(state.muted);

// ---- playtest hooks ----------------------------------------------------------
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push(`rejection: ${e.reason}`));
window.__game = state;
window.__perf = { samples: [], avg: 0, p95: 0, frames: 0 };
window.__ready = false;

function resetInPlace(freshSeed) {
  const fresh = createWorld(freshSeed);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
  state.frozen = false; // a fresh world is never frozen (staged ?shot= scenes freeze; play must not)
  state.bestScore = loadBestScore();
  state.hasSave = false;
  state.muted = !!loadSettings().muted;
}

let scoreSubmitted = false;

const input = createInput(state, {
  onStart() {
    resetInPlace(seed);
    state.phase = 'playing';
    unlockAudio();
    sfx.season();
  },
  onRestart() {
    deleteSave();
    scoreSubmitted = false;
    resetInPlace(seed);
    state.phase = 'playing';
    unlockAudio();
    sfx.season();
  },
  onContinue() {
    const data = loadGame();
    if (!data) return;
    applyState(state, data);
    state.frozen = false; // a continued save is live play, never a frozen shot
    state.phase = 'playing';
    unlockAudio();
    sfx.season();
  },
  onToggleMute() {
    state.muted = !state.muted;
    setMuted(state.muted);
    saveSettings({ muted: state.muted });
  },
  onTogglePause() {
    if (state.phase === 'playing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'playing';
  },
  onMarket(open) {
    if (open && state.phase === 'playing') { state.phase = 'market'; sfx.click(); }
    else if (!open && state.phase === 'market') { state.phase = 'playing'; sfx.click(); }
  },
  onShop(msg) {
    state.shopMsg = msg;
    state.shopMsgT = 3;
  },
  onShopBuy(kind, id) {
    let res;
    if (kind === 'seed') res = buySeed(state, id, 1);
    else if (kind === 'fert') res = buyFertilizer(state, 1);
    else if (kind === 'spray') res = buySprayRefill(state);
    else if (kind === 'can') res = buyCanUpgrade(state);
    else if (kind === 'hoe') res = buyHoeUpgrade(state);
    else res = { ok: false, reason: 'Tidak dikenal' };
    if (res.ok) {
      state.shopMsg = kind === 'seed' ? `Benih dibeli.` : kind === 'fert' ? 'Pupuk dibeli.' : kind === 'spray' ? 'Semprotan terisi.' : kind === 'can' ? 'Kendi Kuningan dibeli!' : 'Cangkul Emas dibeli!';
      state.shopMsgT = 3;
      sfx.coin();
    } else {
      state.shopMsg = res.reason;
      state.shopMsgT = 3;
      sfx.error();
    }
  },
  onGesture() {
    unlockAudio();
    sfx.click();
  },
});

const canvas = document.getElementById('game');
canvas.width = VIEW.W;
canvas.height = VIEW.H;
const ctx = canvas.getContext('2d');
canvas.addEventListener('click', input.onClick);
window.addEventListener('keydown', input.onKeyDown);
window.addEventListener('keyup', input.onKeyUp);

// ---- sound events drained from the simulation -------------------------------
const SFX_MAP = {
  plant: () => sfx.plant(),
  water: () => sfx.water(),
  hoe: () => sfx.hoe(),
  spray: () => sfx.spray(),
  harvest: () => sfx.harvest(),
  coin: () => sfx.coin(),
  order: () => sfx.order(),
  season: () => sfx.season(),
  sleep: () => sfx.sleep(),
  error: () => sfx.error(),
};

function drainEvents() {
  if (!state.events) return;
  for (const e of state.events.splice(0)) {
    const fn = SFX_MAP[e];
    if (fn) fn();
  }
}

// ---- autosave -----------------------------------------------------------------
let lastDayKey = state.seasonIdx * 10 + state.day;
function maybeAutosave() {
  const key = state.seasonIdx * 10 + state.day;
  if (key !== lastDayKey) {
    lastDayKey = key;
    saveGame(captureState(state));
  }
  if (state.phase === 'gameover' && !scoreSubmitted) {
    scoreSubmitted = true;
    submitScore(state.score);
    state.bestScore = Math.max(state.bestScore, state.score);
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && (state.phase === 'playing' || state.phase === 'market')) {
    saveGame(captureState(state));
  }
});

// ---- fixed-timestep loop -------------------------------------------------------
let last = performance.now();
let acc = 0;
const frameSamples = [];

function frame(now) {
  const elapsed = Math.min((now - last) / 1000, 0.1);
  last = now;
  acc += elapsed;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    if (!state.frozen) {
      input.applyMovement(state, STEP);
      update(state, STEP);
      drainEvents();
      maybeAutosave();
    }
    acc -= STEP;
    steps += 1;
  }
  if (steps === 5) acc = 0;
  const t0 = performance.now();
  render(ctx, state);
  const renderMs = performance.now() - t0;
  frameSamples.push(elapsed * 1000 + renderMs);
  if (frameSamples.length > 600) frameSamples.shift();
  if (frameSamples.length >= 120) {
    const sorted = [...frameSamples].sort((a, b) => a - b);
    window.__perf.samples = frameSamples.length;
    window.__perf.avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    window.__perf.p95 = sorted[Math.floor(sorted.length * 0.95)];
    window.__perf.frames = frameSamples.length;
  }
  window.__ready = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
