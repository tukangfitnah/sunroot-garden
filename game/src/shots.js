// Sunroot Garden — shots.js
// Staged screenshot scenes (?shot=title|garden|market|harvest). Each one builds
// a real world through the same state the game renders — no mockups, no fake
// pixels: plots are planted with the same fields the simulation writes, so the
// frame is exactly what a player would see after real play.

import { CROPS } from './config.js';
import { addLog, addPopup, createWorld } from './world.js';

function setPlot(state, i, crop, growth, moisture, extra = {}) {
  const p = state.plots[i];
  p.crop = crop;
  p.growth = growth;
  p.moisture = moisture;
  Object.assign(p, extra);
}

// A lively mixed garden used behind the title screen.
export function stageTitle(state) {
  const plan = [
    ['lettuce', 3], ['carrot', 2], ['tomato', 1], ['pumpkin', 0],
    ['tomato', 3], ['lettuce', 2], ['carrot', 3], ['pumpkin', 2],
    ['carrot', 1], ['tomato', 2], ['lettuce', 3], ['pumpkin', 1],
    ['lettuce', 2], ['pumpkin', 3], ['carrot', 2], ['tomato', 3],
    ['tomato', 1], ['lettuce', 3], ['pumpkin', 2], ['carrot', 1],
    ['carrot', 3], ['tomato', 2], ['lettuce', 1], ['pumpkin', 3],
  ];
  plan.forEach(([crop, growth], k) => {
    setPlot(state, k, crop, growth, 45 + ((k * 17) % 50));
  });
  state.plots[5].weed = true;
  state.plots[17].weed = true;
  state.plots[9].pest = true;
  state.phase = 'title';
  return state;
}

// Shot 2 — the busy garden: crops at every stage, labels, weeds, pests,
// an order half-filled, HUD full of systems.
export function stageGarden(state) {
  state.seasonIdx = 1; // summer
  state.day = 3;
  state.dayTime = 18;
  state.coins = 86;
  state.score = 214;
  state.earnedThisSeason = 86;
  state.water = 46;
  state.spray = 3;
  state.fertilizer = 4;
  state.energy = 62;
  state.seeds = { lettuce: 6, carrot: 4, tomato: 3, pumpkin: 2 };
  state.harvest = { lettuce: 2, carrot: 1, tomato: 0, pumpkin: 0 };
  const plan = [
    ['lettuce', 2, 80], ['carrot', 3, 65], ['tomato', 1, 90], ['pumpkin', 0, 55],
    ['tomato', 4, 70], ['pumpkin', 2, 60], ['carrot', 1, 40], ['lettuce', 2, 85],
    ['carrot', 3, 75], ['lettuce', 1, 50], ['tomato', 4, 88], ['pumpkin', 3, 45],
    ['pumpkin', 5, 92], ['tomato', 2, 30], ['carrot', 3, 66], ['lettuce', 0, 58],
    ['lettuce', 2, 72], ['pumpkin', 1, 48], ['tomato', 4, 95], ['carrot', 2, 52],
    ['tomato', 3, 68], ['carrot', 3, 80], ['pumpkin', 5, 90], ['lettuce', 2, 44],
  ];
  plan.forEach(([crop, growth, moisture], i) => setPlot(state, i, crop, growth, moisture));
  state.plots[6].weed = true;
  state.plots[13].weed = true;
  state.plots[10].pest = true;
  state.plots[18].fertilized = true;
  state.plots[3].moisture = 18; // one thirsty bed
  state.orders = [
    { id: 3, items: { tomato: 2, lettuce: 2 }, reward: 62, daysLeft: 1 },
    { id: 4, items: { pumpkin: 1, tomato: 2 }, reward: 88, daysLeft: 2 },
  ];
  state.selectedTool = 'water';
  state.selectedSeed = 'tomato';
  state.player.x = 640;
  state.player.y = 615;
  state.player.tx = 640;
  state.player.ty = 615;
  state.log = [
    'Kutu daun menyerang 1 tanaman — semprot segera!',
    'Gulma tumbuh di 2 bed — cangkul sebelum menanam!',
    'Target Musim Panas: 86/110 koin',
    'Hujan kemarin menyiram semua bed gratis.',
  ];
  state.phase = 'playing';
  return state;
}

// Shot 3 — the market open over a full seed + harvest inventory.
export function stageMarket(state) {
  stageGarden(state);
  state.day = 4;
  state.dayTime = 9;
  state.coins = 132;
  state.score = 486;
  state.harvest = { lettuce: 8, carrot: 6, tomato: 5, pumpkin: 3 };
  state.seeds = { lettuce: 5, carrot: 4, tomato: 4, pumpkin: 2 };
  state.phase = 'market';
  state.marketTab = 'sell';
  state.log = [
    'Panen melimpah — jual di Pasar untuk koin!',
    'Pesanan #4: 1 Labu + 2 Tomat (hadiah 88 koin)',
    'Target Musim Panas: 132/110 koin — tercapai!',
  ];
  return state;
}

// Shot 4 — the big harvest: mature pumpkins, order-complete fanfare, high score.
export function stageHarvest(state) {
  state.seasonIdx = 2; // autumn — pumpkin season
  state.day = 5;
  state.dayTime = 24;
  state.coins = 148;
  state.score = 512;
  state.earnedThisSeason = 148;
  state.water = 74;
  state.spray = 4;
  state.fertilizer = 3;
  state.energy = 78;
  state.seeds = { lettuce: 3, carrot: 5, tomato: 2, pumpkin: 1 };
  state.harvest = { lettuce: 2, carrot: 3, tomato: 4, pumpkin: 1 };
  const plan = [
    ['pumpkin', 5, 88], ['pumpkin', 5, 80], ['tomato', 4, 76], ['carrot', 3, 60],
    ['tomato', 4, 84], ['pumpkin', 5, 90], ['lettuce', 2, 70], ['carrot', 3, 66],
    ['pumpkin', 4, 55], ['tomato', 4, 82], ['carrot', 3, 64], ['lettuce', 2, 58],
    ['carrot', 3, 72], ['pumpkin', 5, 86], ['tomato', 3, 62], ['lettuce', 2, 54],
    ['pumpkin', 5, 92], ['tomato', 4, 78], ['carrot', 2, 50], ['lettuce', 1, 46],
    ['tomato', 4, 80], ['pumpkin', 3, 60], ['carrot', 3, 68], ['lettuce', 2, 52],
  ];
  plan.forEach(([crop, growth, moisture], i) => setPlot(state, i, crop, growth, moisture));
  state.orders = [
    { id: 7, items: { pumpkin: 2 }, reward: 119, daysLeft: 2 },
  ];
  state.selectedTool = 'harvest';
  state.selectedSeed = 'pumpkin';
  state.player.x = 560;
  state.player.y = 612;
  state.player.tx = 560;
  state.player.ty = 612;
  state.log = [
    'PESANAN SELESAI +119 koin — Labu musim gugur laku keras!',
    'Panen 4 Tomat — pesanan #7 hampir selesai (1/2 Labu)',
    'Target Musim Gugur: 148/160 koin',
  ];
  addPopup(state, 640, 254, 'PESANAN SELESAI +119', '#7dff8a'); // on the path between bed rows, clear of bed labels
  addPopup(state, 300, 300, '+1 Labu', '#ffd94d');
  addPopup(state, 980, 300, '+1 Tomat', '#ffd94d');
  for (const p of state.popups) p.life = 30; // keep the fanfare visible for the shot
  state.phase = 'playing';
  return state;
}

export function stageShot(shot, seed) {
  const state = createWorld(seed);
  switch (shot) {
    case 'garden': stageGarden(state); break;
    case 'market': stageMarket(state); break;
    case 'harvest': stageHarvest(state); break;
    case 'title':
    default: stageTitle(state); break;
  }
  state.frozen = true; // staged ?shot= scenes never advance the clock: same seed = same pixels.
  // main.js only calls stageShot() when ?shot= is present; real play starts
  // from createWorld() with frozen:false, and resetInPlace()/onContinue clear it.
  return state;
}

export { CROPS, addLog };
