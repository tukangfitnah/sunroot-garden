// Sunroot Garden — input.js
// Keyboard + mouse → commands. No simulation logic here: every action goes
// through world.js functions, and every UI click through render.js hit regions.

import { CROP_ORDER, PLOT_COUNT, TOOLS, TOOL_ORDER } from './config.js';
import { hitUi } from './render.js';
import { plotAtPoint, plotRect, refillWater, sellHarvest, sleepEarly, useTool, walkAndUse } from './world.js';

export function createInput(state, hooks) {
  // hooks: { onStart, onRestart, onToggleMute, onTogglePause, onMarket, onShop }
  const keys = new Set();
  let mouse = { x: 0, y: 0 };

  function nearestPlotInFront() {
    const pl = state.player;
    let best = -1;
    let bestD = 110;
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const r = plotRect(i);
      const dx = r.cx - pl.x;
      const dy = r.cy - pl.y;
      const d = Math.hypot(dx, dy);
      if (d > bestD) continue;
      // Prefer the plot the gardener faces.
      const facingOk =
        (pl.facing === 'up' && dy < -10) || (pl.facing === 'down' && dy > 10) ||
        (pl.facing === 'left' && dx < -10) || (pl.facing === 'right' && dx > 10);
      if (d < 70 || facingOk) { best = i; bestD = d; }
    }
    return best;
  }

  function useToolHere() {
    const i = nearestPlotInFront();
    if (i < 0) return;
    useTool(state, state.selectedTool, i);
    state.player.actT = 0.25;
  }

  function cycleSeed() {
    const idx = CROP_ORDER.indexOf(state.selectedSeed);
    state.selectedSeed = CROP_ORDER[(idx + 1) % CROP_ORDER.length];
    state.selectedTool = 'plant';
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) { keys.add(k); return; }
    keys.add(k);
    hooks.onGesture();
    if (k === 'enter') {
      if (state.phase === 'title') hooks.onStart();
      else if (state.phase === 'gameover') hooks.onRestart();
      return;
    }
    if (k === 'c' && state.phase === 'title' && state.hasSave) { hooks.onContinue(); return; }
    if (k === '0') { hooks.onToggleMute(); return; }
    if (state.phase === 'title' || state.phase === 'gameover') return;
    if (k === 'p') { hooks.onTogglePause(); return; }
    if (k === 'escape') {
      if (state.phase === 'market') hooks.onMarket(false);
      else hooks.onTogglePause();
      return;
    }
    if (state.phase === 'market') {
      if (k === 'm') hooks.onMarket(false);
      return;
    }
    if (state.phase !== 'playing') return;
    if (k === 'm') { hooks.onMarket(true); return; }
    if (k === 'n') { sleepEarly(state); return; }
    if (k === 'q') { cycleSeed(); return; }
    if (k === ' ') { useToolHere(); return; }
    const toolIdx = TOOL_ORDER.findIndex((id) => TOOLS[id].key === k);
    if (toolIdx >= 0) state.selectedTool = TOOL_ORDER[toolIdx];
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  function onClick(e) {
    const rect = e.target.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (1280 / rect.width);
    const y = (e.clientY - rect.top) * (720 / rect.height);
    mouse = { x, y };
    hooks.onGesture();
    const hit = hitUi(state, x, y);
    if (hit) {
      handleUiClick(state, hit, hooks);
      return;
    }
    if (state.phase === 'title') { hooks.onStart(); return; }
    if (state.phase === 'gameover') { hooks.onRestart(); return; }
    if (state.phase !== 'playing') return;
    const plot = plotAtPoint(x, y);
    if (plot >= 0) {
      walkAndUse(state, state.selectedTool, plot);
      return;
    }
    // Click elsewhere: just walk there.
    state.player.tx = Math.max(20, Math.min(1260, x));
    state.player.ty = Math.max(150, Math.min(620, y));
    state.player.pending = null;
  }

  // WASD / arrow movement, applied every frame from main.js.
  function applyMovement(state, dt) {
    if (state.phase !== 'playing') return;
    const pl = state.player;
    let dx = 0;
    let dy = 0;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (dx === 0 && dy === 0) {
      if (!pl.pending) pl.moving = false;
      return;
    }
    pl.pending = null; // keyboard steering overrides walk-to-act
    const len = Math.hypot(dx, dy);
    const speed = 270 * dt;
    pl.x = Math.max(20, Math.min(1260, pl.x + (dx / len) * speed));
    pl.y = Math.max(150, Math.min(625, pl.y + (dy / len) * speed));
    pl.moving = true;
    pl.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }

  return { keys, applyMovement, onKeyDown, onKeyUp, onClick, get mouse() { return mouse; } };
}

function handleUiClick(state, hit, hooks) {
  switch (hit.id) {
    case 'mute': hooks.onToggleMute(); return;
    case 'pause': hooks.onTogglePause(); return;
    case 'start': hooks.onStart(); return;
    case 'restart': hooks.onRestart(); return;
    case 'continue': hooks.onContinue(); return;
    case 'tool': state.selectedTool = hit.data; return;
    case 'seed':
      state.selectedSeed = hit.data;
      state.selectedTool = 'plant';
      return;
    case 'harvest-sell': {
      const res = sellHarvest(state, hit.data, 1);
      if (!res.ok) state.log.unshift(res.reason);
      return;
    }
    case 'well': refillWater(state); return;
    case 'stall': hooks.onMarket(true); return;
    case 'sleep': sleepEarly(state); return;
    case 'market-open': hooks.onMarket(true); return;
    case 'market-close': hooks.onMarket(false); return;
    case 'market-tab-sell': state.marketTab = 'sell'; return;
    case 'market-tab-buy': state.marketTab = 'buy'; return;
    case 'market-tab-up': state.marketTab = 'up'; return;
    case 'sell': {
      const res = sellHarvest(state, hit.data);
      hooks.onShop(res.ok ? `Terjual ${res.n} ${hit.data} — +${res.total} koin` : res.reason);
      return;
    }
    case 'buy-seed': hooks.onShopBuy('seed', hit.data); return;
    case 'buy-fert': hooks.onShopBuy('fert'); return;
    case 'buy-spray': hooks.onShopBuy('spray'); return;
    case 'buy-can': hooks.onShopBuy('can'); return;
    case 'buy-hoe': hooks.onShopBuy('hoe'); return;
    default: return;
  }
}
