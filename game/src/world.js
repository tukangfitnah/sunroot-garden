// Sunroot Garden — world.js
// The simulation: one central state object, pure action functions, fixed-step update.
// Rendering (render.js) and input (input.js) only read or call these actions.

import { CROPS, CROP_ORDER, DAY_SECONDS, DAYS_PER_SEASON, ECONOMY, GARDEN, ORDER_POOL, PLOTS_COLS, PLOTS_ROWS, PLOT_COUNT, SEASONS, TOOLS } from './config.js';
import { makeStreams, pick, rollRange } from './random.js';

export function plotRect(i) {
  const col = i % PLOTS_COLS;
  const row = Math.floor(i / PLOTS_COLS);
  return {
    x: GARDEN.x + col * (GARDEN.plotW + GARDEN.gapX),
    y: GARDEN.y + row * (GARDEN.plotH + GARDEN.gapY),
    w: GARDEN.plotW,
    h: GARDEN.plotH,
    cx: GARDEN.x + col * (GARDEN.plotW + GARDEN.gapX) + GARDEN.plotW / 2,
    cy: GARDEN.y + row * (GARDEN.plotH + GARDEN.gapY) + GARDEN.plotH / 2,
  };
}

export function plotAtPoint(x, y) {
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

export function emptyPlot() {
  return { crop: null, growth: 0, moisture: 55, weed: false, pest: false, fertilized: false };
}

export function createWorld(seed = 1) {
  const streams = makeStreams(seed);
  const state = {
    seed,
    phase: 'title', // 'title' | 'playing' | 'market' | 'paused' | 'gameover'
    seasonIdx: 0,
    day: 1,
    dayTime: 0, // seconds into the current day
    time: 0,
    coins: ECONOMY.startCoins,
    score: 0,
    earnedThisSeason: 0,
    water: ECONOMY.waterTankMax,
    spray: ECONOMY.sprayStart,
    fertilizer: 2,
    energy: ECONOMY.energyMax,
    upgrades: { can: false, hoe: false },
    plots: Array.from({ length: PLOT_COUNT }, () => emptyPlot()),
    seeds: { lettuce: 4, carrot: 3, tomato: 2, pumpkin: 1 },
    harvest: { lettuce: 0, carrot: 0, tomato: 0, pumpkin: 0 },
    orders: [],
    selectedTool: 'water',
    selectedSeed: 'lettuce',
    player: { x: 640, y: 620, tx: 640, ty: 620, facing: 'up', moving: false, actT: 0, pending: null },
    log: ['Selamat datang di Sunroot Garden!', 'Tanam benih, siram, dan panen sebelum musim berganti.'],
    stats: { planted: 0, watered: 0, harvested: 0, weedsCleared: 0, pestsSprayed: 0, ordersDone: 0, targetsMet: 0, coinsEarned: 0 },
    weather: { rain: false, dry: false },
    fx: [],
    popups: [],
    events: [], // sound events drained by main.js each frame
    orderSeq: 0,
    gameOver: null,
    demo: false,
    muted: false,
    paused: false,
    // transient UI flags (not saved)
    frozen: false, // true only for staged ?shot= screenshots; real play never freezes
    marketTab: 'sell',
    shopMsg: '',
    shopMsgT: 0,
  };
  state.rng = streams;
  rollWeather(state);
  addOrder(state);
  return state;
}

// ---- helpers ---------------------------------------------------------------

export function season(state) {
  return SEASONS[state.seasonIdx];
}

export function cropOf(plot) {
  return plot.crop ? CROPS[plot.crop] : null;
}

export function isMature(plot) {
  return plot.crop !== null && plot.growth >= CROPS[plot.crop].growDays;
}

// Visual growth stage 0..3 (seed, sprout, growing, mature).
export function growthStage(plot) {
  if (!plot.crop) return -1;
  const def = CROPS[plot.crop];
  if (plot.growth >= def.growDays) return 3;
  return Math.min(2, Math.floor((plot.growth / def.growDays) * 3));
}

export function sellPrice(state, cropId) {
  const base = CROPS[cropId].sell;
  return season(state).favorite === cropId ? Math.round(base * 1.5) : base;
}

export function addLog(state, msg) {
  state.log.unshift(msg);
  if (state.log.length > 5) state.log.length = 5;
}

export function addCoins(state, n, why) {
  state.coins += n;
  state.score += n;
  state.earnedThisSeason += n;
  state.stats.coinsEarned += n;
  if (why) addLog(state, `+${n} koin — ${why}`);
  emit(state, 'coin');
}

function emit(state, type) {
  if (!state.events) state.events = [];
  state.events.push(type);
  if (state.events.length > 32) state.events.shift();
}

export function addPopup(state, x, y, text, color = '#ffd94d') {
  state.popups.push({ x, y, text, color, life: 1.4 });
  if (state.popups.length > 24) state.popups.shift();
}

export function burst(state, x, y, color, n, speed = 60) {
  const rng = state.rng.fx;
  for (let i = 0; i < n; i += 1) {
    const a = rng() * Math.PI * 2;
    const v = speed * (0.4 + rng() * 0.8);
    state.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + rng() * 0.5, max: 1, color, size: 2 + rng() * 3 });
  }
  if (state.fx.length > 300) state.fx.splice(0, state.fx.length - 300);
}

// ---- weather & orders ------------------------------------------------------

export function rollWeather(state) {
  const r = state.rng.weather();
  state.weather.rain = r < ECONOMY.rainChance;
  state.weather.dry = !state.weather.rain && r < ECONOMY.rainChance + ECONOMY.dryChance;
  if (state.weather.rain) {
    for (const p of state.plots) p.moisture = Math.min(100, p.moisture + 40);
    addLog(state, 'Hujan turun — semua bed tersiram gratis!');
  } else if (state.weather.dry) {
    addLog(state, 'Hari kering: tanah cepat mengering. Siram lebih sering!');
  }
}

function orderReward(state, items) {
  let sum = 0;
  for (const [id, qty] of Object.entries(items)) sum += sellPrice(state, id) * qty;
  return Math.round(sum * 1.3) + ECONOMY.orderBonus;
}

export function addOrder(state) {
  if (state.orders.length >= 2) return;
  const items = { ...pick(state.rng.order, ORDER_POOL) };
  state.orderSeq += 1;
  state.orders.push({ id: state.orderSeq, items, reward: orderReward(state, items), daysLeft: 2 });
  const desc = Object.entries(items).map(([id, q]) => `${q} ${CROPS[id].name}`).join(' + ');
  addLog(state, `Pesanan baru: ${desc} (hadiah ${orderReward(state, items)} koin)`);
}

export function checkOrders(state) {
  for (let i = state.orders.length - 1; i >= 0; i -= 1) {
    const o = state.orders[i];
    const ok = Object.entries(o.items).every(([id, q]) => state.harvest[id] >= q);
    if (!ok) continue;
    for (const [id, q] of Object.entries(o.items)) state.harvest[id] -= q;
    state.orders.splice(i, 1);
    state.stats.ordersDone += 1;
    addCoins(state, o.reward, `pesanan #${o.id} selesai`);
    emit(state, 'order');
    const r = plotRect(12);
    addPopup(state, r.cx, r.cy - 40, `PESANAN SELESAI +${o.reward}`, '#7dff8a');
    burst(state, 640, 300, '#7dff8a', 24, 90);
  }
}

// ---- plot actions (each returns {ok, reason}) ------------------------------

function needEnergy(state, toolId) {
  const cost = TOOLS[toolId].energy;
  if (state.energy < cost) return { ok: false, reason: 'Energi habis — tidur untuk memulihkan (N)' };
  state.energy -= cost;
  return { ok: true };
}

export function plant(state, i) {
  const p = state.plots[i];
  const seedId = state.selectedSeed;
  if (p.crop) return { ok: false, reason: 'Bed sudah ditanami' };
  if (p.weed) return { ok: false, reason: 'Bersihkan gulma dulu (Cangkul)' };
  if (state.seeds[seedId] <= 0) return { ok: false, reason: `Benih ${CROPS[seedId].name} habis — beli di Pasar (M)` };
  const e = needEnergy(state, 'plant');
  if (!e.ok) return e;
  state.seeds[seedId] -= 1;
  p.crop = seedId;
  p.growth = 0;
  p.fertilized = false;
  state.stats.planted += 1;
  emit(state, 'plant');
  const r = plotRect(i);
  burst(state, r.cx, r.cy, '#9be15d', 10, 40);
  return { ok: true };
}

export function water(state, i) {
  const p = state.plots[i];
  const cost = state.upgrades.can ? 8 : ECONOMY.waterPerPlot;
  if (state.water < cost) return { ok: false, reason: 'Tangki air kosong — isi di Sumur (klik sumur)' };
  if (p.moisture >= 100) return { ok: false, reason: 'Tanah sudah basah' };
  const e = needEnergy(state, 'water');
  if (!e.ok) return e;
  state.water -= cost;
  p.moisture = Math.min(100, p.moisture + 45);
  state.stats.watered += 1;
  emit(state, 'water');
  const r = plotRect(i);
  for (let k = 0; k < 12; k += 1) {
    state.fx.push({ x: r.cx - 30 + state.rng.fx() * 60, y: r.cy - 46, vx: (state.rng.fx() - 0.5) * 20, vy: 90 + state.rng.fx() * 60, life: 0.5, max: 0.5, color: '#6ec6ff', size: 2.5 });
  }
  return { ok: true };
}

export function hoe(state, i) {
  const p = state.plots[i];
  if (!p.weed) return { ok: false, reason: 'Tidak ada gulma di bed ini' };
  const e = needEnergy(state, 'hoe');
  if (!e.ok) return e;
  const cleared = [i];
  if (state.upgrades.hoe) {
    // Golden Hoe clears weeds in the 8 neighbouring plots too.
    const col = i % PLOTS_COLS;
    const row = Math.floor(i / PLOTS_COLS);
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || c >= PLOTS_COLS || r < 0 || r >= PLOTS_ROWS) continue;
        const j = r * PLOTS_COLS + c;
        if (state.plots[j].weed) cleared.push(j);
      }
    }
  }
  for (const j of cleared) state.plots[j].weed = false;
  state.stats.weedsCleared += cleared.length;
  emit(state, 'hoe');
  const r = plotRect(i);
  burst(state, r.cx, r.cy, '#8a6d3b', 10, 50);
  return { ok: true, cleared: cleared.length };
}

export function spray(state, i) {
  const p = state.plots[i];
  if (!p.pest) return { ok: false, reason: 'Tidak ada hama di bed ini' };
  if (state.spray <= 0) return { ok: false, reason: 'Semprotan habis — isi ulang di Pasar (M)' };
  const e = needEnergy(state, 'spray');
  if (!e.ok) return e;
  state.spray -= 1;
  p.pest = false;
  state.stats.pestsSprayed += 1;
  emit(state, 'spray');
  const r = plotRect(i);
  burst(state, r.cx, r.cy, '#c9f27a', 12, 55);
  return { ok: true };
}

export function harvest(state, i) {
  const p = state.plots[i];
  if (!p.crop) return { ok: false, reason: 'Bed kosong' };
  if (!isMature(p)) return { ok: false, reason: `${CROPS[p.crop].name} belum matang` };
  const e = needEnergy(state, 'harvest');
  if (!e.ok) return e;
  const id = p.crop;
  state.harvest[id] += 1;
  state.stats.harvested += 1;
  emit(state, 'harvest');
  p.crop = null;
  p.growth = 0;
  p.moisture = Math.max(30, p.moisture - 10);
  const r = plotRect(i);
  addPopup(state, r.cx, r.cy - 30, `+1 ${CROPS[id].name}`, '#ffd94d');
  burst(state, r.cx, r.cy, CROPS[id].color, 16, 70);
  checkOrders(state);
  return { ok: true };
}

export function fertilize(state, i) {
  const p = state.plots[i];
  if (!p.crop) return { ok: false, reason: 'Tidak ada tanaman di bed ini' };
  if (isMature(p)) return { ok: false, reason: 'Tanaman sudah matang' };
  if (p.fertilized) return { ok: false, reason: 'Bed ini sudah dipupuk' };
  if (state.fertilizer <= 0) return { ok: false, reason: 'Pupuk habis — beli di Pasar (M)' };
  const e = needEnergy(state, 'fertilize');
  if (!e.ok) return e;
  state.fertilizer -= 1;
  p.fertilized = true;
  p.growth = Math.min(CROPS[p.crop].growDays, p.growth + 1);
  emit(state, 'plant');
  const r = plotRect(i);
  burst(state, r.cx, r.cy, '#d9a441', 12, 50);
  return { ok: true };
}

export const ACTIONS = { plant, water, hoe, spray, harvest, fertilize };

export function useTool(state, toolId, i) {
  if (i < 0 || i >= PLOT_COUNT) return { ok: false, reason: '' };
  const res = ACTIONS[toolId](state, i);
  if (!res.ok && res.reason) { addLog(state, res.reason); emit(state, 'error'); }
  return res;
}

// ---- market ----------------------------------------------------------------

export function sellHarvest(state, cropId, qty = Infinity) {
  const have = state.harvest[cropId];
  if (have <= 0) return { ok: false, reason: `Tidak ada ${CROPS[cropId].name} untuk dijual` };
  const n = Math.min(have, qty);
  const price = sellPrice(state, cropId);
  state.harvest[cropId] -= n;
  addCoins(state, price * n, `jual ${n} ${CROPS[cropId].name}`);
  return { ok: true, n, total: price * n };
}

export function buySeed(state, cropId, qty = 1) {
  const cost = CROPS[cropId].seedCost * qty;
  if (state.coins < cost) return { ok: false, reason: 'Koin tidak cukup' };
  state.coins -= cost;
  state.seeds[cropId] += qty;
  return { ok: true };
}

export function buyFertilizer(state, qty = 1) {
  const cost = ECONOMY.fertilizerCost * qty;
  if (state.coins < cost) return { ok: false, reason: 'Koin tidak cukup' };
  state.coins -= cost;
  state.fertilizer += qty;
  return { ok: true };
}

export function buySprayRefill(state) {
  const cost = ECONOMY.sprayRefillCost;
  if (state.coins < cost) return { ok: false, reason: 'Koin tidak cukup' };
  state.coins -= cost;
  state.spray += ECONOMY.sprayRefillQty;
  return { ok: true };
}

export function buyCanUpgrade(state) {
  if (state.upgrades.can) return { ok: false, reason: 'Sudah punya Kendi Kuningan' };
  if (state.coins < ECONOMY.canUpgradeCost) return { ok: false, reason: 'Koin tidak cukup' };
  state.coins -= ECONOMY.canUpgradeCost;
  state.upgrades.can = true;
  state.water = 160;
  return { ok: true };
}

export function buyHoeUpgrade(state) {
  if (state.upgrades.hoe) return { ok: false, reason: 'Sudah punya Cangkul Emas' };
  if (state.coins < ECONOMY.hoeUpgradeCost) return { ok: false, reason: 'Koin tidak cukup' };
  state.coins -= ECONOMY.hoeUpgradeCost;
  state.upgrades.hoe = true;
  return { ok: true };
}

export function refillWater(state) {
  const max = state.upgrades.can ? 160 : ECONOMY.waterTankMax;
  if (state.water >= max) return { ok: false, reason: 'Tangki sudah penuh' };
  state.water = max;
  addLog(state, 'Tangki air terisi penuh di sumur.');
  emit(state, 'water');
  burst(state, 52, 330, '#6ec6ff', 14, 60);
  return { ok: true };
}

// ---- day / season flow ------------------------------------------------------

export function endDay(state) {
  // Season target check happens when the season ends (day 7 -> next season).
  const seasonEnding = state.day >= DAYS_PER_SEASON;
  const s = season(state);
  // 1. Growth: watered crops advance; pests eat growth; weeds block growth.
  for (const p of state.plots) {
    if (!p.crop) continue;
    const def = CROPS[p.crop];
    if (p.pest) {
      p.growth = Math.max(0, p.growth - 1);
      continue;
    }
    if (p.weed) continue;
    if (p.moisture >= ECONOMY.moistureNeed) {
      p.growth = Math.min(def.growDays, p.growth + (p.fertilized ? 2 : 1));
    }
    p.fertilized = false;
  }
  // 2. Moisture decay.
  const loss = ECONOMY.moisturePerDay + (state.weather.dry ? ECONOMY.moistureDryDay : 0);
  for (const p of state.plots) p.moisture = Math.max(0, p.moisture - (state.weather.rain ? 0 : loss));
  // 3. Hazards spawn for tomorrow (seeded).
  spawnHazards(state);
  // 4. Orders age; expired ones leave.
  for (let i = state.orders.length - 1; i >= 0; i -= 1) {
    state.orders[i].daysLeft -= 1;
    if (state.orders[i].daysLeft <= 0) {
      addLog(state, `Pesanan #${state.orders[i].id} kedaluwarsa.`);
      state.orders.splice(i, 1);
    }
  }
  addOrder(state);
  // 5. Season / day advance.
  state.dayTime = 0;
  state.energy = ECONOMY.energyMax;
  if (seasonEnding) {
    const met = state.earnedThisSeason >= s.target;
    if (met) {
      state.stats.targetsMet += 1;
      addCoins(state, ECONOMY.seasonTargetBonus, `target ${s.name} tercapai!`);
    } else {
      addLog(state, `Target ${s.name} (${state.earnedThisSeason}/${s.target} koin) tidak tercapai.`);
    }
    if (state.seasonIdx >= SEASONS.length - 1) {
      state.phase = 'gameover';
      state.gameOver = {
        score: state.score,
        orders: state.stats.ordersDone,
        targets: state.stats.targetsMet,
        harvested: state.stats.harvested,
        won: state.stats.targetsMet >= 3,
      };
      addLog(state, 'Musim Dingin berakhir — panen terakhir selesai!');
      return;
    }
    state.seasonIdx += 1;
    state.day = 1;
    state.earnedThisSeason = 0;
    emit(state, 'season');
    addLog(state, `${SEASONS[state.seasonIdx].name} tiba! Tanaman favorit: ${CROPS[SEASONS[state.seasonIdx].favorite].name} (+50%).`);
  } else {
    state.day += 1;
  }
  rollWeather(state);
  addLog(state, `Hari ${state.day} ${season(state).name} dimulai.`);
}

export function spawnHazards(state) {
  const rng = state.rng.hazard;
  const seasonBoost = state.seasonIdx === 1 ? 1 : 0; // summer: more trouble
  const weeds = rollRange(rng, 1, 2) + seasonBoost;
  const pests = rollRange(rng, 0, 1) + (state.seasonIdx >= 1 ? 1 : 0);
  let placed = 0;
  let guard = 0;
  while (placed < weeds && guard < 60) {
    guard += 1;
    const i = Math.floor(rng() * PLOT_COUNT);
    if (!state.plots[i].weed) { state.plots[i].weed = true; placed += 1; }
  }
  placed = 0;
  guard = 0;
  while (placed < pests && guard < 60) {
    guard += 1;
    const i = Math.floor(rng() * PLOT_COUNT);
    const p = state.plots[i];
    if (p.crop && !isMature(p) && !p.pest) { p.pest = true; placed += 1; }
  }
  if (weeds > 0) addLog(state, `Gulma tumbuh di ${weeds} bed — cangkul sebelum menanam!`);
  if (pests > 0) addLog(state, `Kutu daun menyerang ${pests} tanaman — semprot segera!`);
}

// ---- per-frame update ---------------------------------------------------------

export function update(state, dt) {
  state.time += dt;
  if (state.phase !== 'playing' && state.phase !== 'market') return;
  // Day clock pauses while the market panel is open.
  if (state.phase === 'playing') {
    state.dayTime += dt;
    if (state.dayTime >= DAY_SECONDS) endDay(state);
  }
  // Player walk-to-act.
  const pl = state.player;
  if (pl.pending) {
    const dx = pl.tx - pl.x;
    const dy = pl.ty - pl.y;
    const dist = Math.hypot(dx, dy);
    const speed = 270 * dt;
    if (dist <= Math.max(speed, 6)) {
      pl.x = pl.tx;
      pl.y = pl.ty;
      pl.moving = false;
      const { tool, plot } = pl.pending;
      pl.pending = null;
      pl.actT = 0.25;
      useTool(state, tool, plot);
    } else {
      pl.x += (dx / dist) * speed;
      pl.y += (dy / dist) * speed;
      pl.moving = true;
      pl.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }
  }
  if (pl.actT > 0) pl.actT -= dt;
  // Particles & popups.
  for (let i = state.fx.length - 1; i >= 0; i -= 1) {
    const f = state.fx[i];
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 40 * dt;
    f.life -= dt;
    if (f.life <= 0) state.fx.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i -= 1) {
    const p = state.popups[i];
    p.y -= 22 * dt;
    p.life -= dt;
    if (p.life <= 0) state.popups.splice(i, 1);
  }
  if (state.shopMsgT > 0) state.shopMsgT -= dt;
}

export function sleepEarly(state) {
  if (state.phase !== 'playing') return;
  addLog(state, 'Rin tidur lebih awal — hari berakhir.');
  emit(state, 'sleep');
  endDay(state);
}

// Walk the gardener to a plot and use a tool there when arrived.
export function walkAndUse(state, toolId, plotIndex) {
  const r = plotRect(plotIndex);
  // Stand just below the plot.
  state.player.tx = r.cx;
  state.player.ty = Math.min(620, r.y + r.h + 26);
  state.player.pending = { tool: toolId, plot: plotIndex };
}

// Serialize for save (plain data only — streams rebuilt on load).
export function captureState(state) {
  return {
    version: 1,
    seed: state.seed,
    seasonIdx: state.seasonIdx,
    day: state.day,
    coins: state.coins,
    score: state.score,
    earnedThisSeason: state.earnedThisSeason,
    water: state.water,
    spray: state.spray,
    fertilizer: state.fertilizer,
    energy: state.energy,
    upgrades: { ...state.upgrades },
    plots: state.plots.map((p) => ({ ...p })),
    seeds: { ...state.seeds },
    harvest: { ...state.harvest },
    orders: state.orders.map((o) => ({ ...o, items: { ...o.items } })),
    orderSeq: state.orderSeq,
    stats: { ...state.stats },
    weather: { ...state.weather },
  };
}

export function applyState(state, data) {
  state.seed = data.seed;
  state.seasonIdx = data.seasonIdx;
  state.day = data.day;
  state.coins = data.coins;
  state.score = data.score;
  state.earnedThisSeason = data.earnedThisSeason;
  state.water = data.water;
  state.spray = data.spray;
  state.fertilizer = data.fertilizer;
  state.energy = data.energy;
  state.upgrades = { ...data.upgrades };
  state.plots = data.plots.map((p) => ({ ...p }));
  state.seeds = { ...data.seeds };
  state.harvest = { ...data.harvest };
  state.orders = data.orders.map((o) => ({ ...o, items: { ...o.items } }));
  state.orderSeq = data.orderSeq;
  state.stats = { ...data.stats };
  state.weather = { ...data.weather };
  state.rng = makeStreams(data.seed);
  state.dayTime = 0;
  state.fx = [];
  state.popups = [];
  state.player.x = 640;
  state.player.y = 620;
  state.player.tx = 640;
  state.player.ty = 620;
  state.player.pending = null;
  addLog(state, 'Simpanan dimuat — selamat berkebun lagi!');
}
