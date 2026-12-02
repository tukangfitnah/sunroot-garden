// Sunroot Garden — config.js
// All tunable numbers, crop data, seasons, prices and orders live here.
// Nothing in the simulation hardcodes a balance number.

export const VIEW = { W: 1280, H: 720 };
export const STEP = 1 / 60;
export const DAY_SECONDS = 45;
export const DAYS_PER_SEASON = 7;
export const PLOTS_COLS = 6;
export const PLOTS_ROWS = 4;
export const PLOT_COUNT = PLOTS_COLS * PLOTS_ROWS;

// Garden bed layout (canvas pixels). Paths run between the beds.
export const GARDEN = { x: 150, y: 150, plotW: 132, plotH: 96, gapX: 18, gapY: 16 };
export const WELL = { x: 52, y: 330, r: 44 };
export const STALL = { x: 1168, y: 330, w: 96, h: 120 };

export const SEASONS = [
  { id: 'spring', name: 'Musim Semi',  icon: 'leaf',  favorite: 'lettuce', target: 60,  sky: ['#bfe8ff', '#dff3c8'], soil: '#6b4a2f', grass: '#7ec850' },
  { id: 'summer', name: 'Musim Panas', icon: 'sun',   favorite: 'tomato',  target: 110, sky: ['#8fd4ff', '#ffe9a8'], soil: '#7a5233', grass: '#69b844' },
  { id: 'autumn', name: 'Musim Gugur', icon: 'acorn', favorite: 'pumpkin', target: 160, sky: ['#ffd9a0', '#ffc98a'], soil: '#6e4527', grass: '#c98f3d' },
  { id: 'winter', name: 'Musim Dingin', icon: 'snow', favorite: 'carrot',  target: 90,  sky: ['#cfe4f5', '#eef6fb'], soil: '#5d4030', grass: '#8fae7a' },
];

// Crops: growDays = day-ends with water needed to mature. Visual stage = 0..3.
export const CROPS = {
  lettuce: { id: 'lettuce', name: 'Selada',   color: '#58b368', dark: '#2f7d3d', seedCost: 3,  sell: 8,  growDays: 2, emoji: '🥬' },
  carrot:  { id: 'carrot',  name: 'Wortel',   color: '#f28c2e', dark: '#b85c14', seedCost: 5,  sell: 14, growDays: 3, emoji: '🥕' },
  tomato:  { id: 'tomato',  name: 'Tomat',    color: '#e5484d', dark: '#a32428', seedCost: 8,  sell: 24, growDays: 4, emoji: '🍅' },
  pumpkin: { id: 'pumpkin', name: 'Labu',     color: '#f5a524', dark: '#b06f0e', seedCost: 12, sell: 40, growDays: 5, emoji: '🎃' },
};
export const CROP_ORDER = ['lettuce', 'carrot', 'tomato', 'pumpkin'];

export const TOOLS = {
  plant:     { id: 'plant',     name: 'Tanam',   key: '1', energy: 3 },
  water:     { id: 'water',     name: 'Siram',   key: '2', energy: 4 },
  hoe:       { id: 'hoe',       name: 'Cangkul', key: '3', energy: 3 },
  spray:     { id: 'spray',     name: 'Semprot', key: '4', energy: 4 },
  harvest:   { id: 'harvest',   name: 'Panen',   key: '5', energy: 2 },
  fertilize: { id: 'fertilize', name: 'Pupuk',   key: '6', energy: 3 },
};
export const TOOL_ORDER = ['plant', 'water', 'hoe', 'spray', 'harvest', 'fertilize'];

export const ECONOMY = {
  startCoins: 40,
  waterTankMax: 100,
  waterPerPlot: 12,
  sprayStart: 5,
  sprayRefillCost: 10, // per 5 charges
  sprayRefillQty: 5,
  fertilizerCost: 6,
  canUpgradeCost: 60, // Brass Can: tank 160, water 8/plot
  hoeUpgradeCost: 50, // Golden Hoe: clears weeds in a 3x3 area
  orderBonus: 15,
  seasonTargetBonus: 25,
  energyMax: 100,
  moistureDryDay: 45, // extra moisture lost on a dry day
  moisturePerDay: 35, // normal daily moisture loss
  moistureNeed: 25,   // moisture at day-end needed to grow
  rainChance: 0.18,
  dryChance: 0.25,
};

// Order templates: {cropId: qty, ...}. Reward = sum(sell) + bonus, x1.3 rounded.
export const ORDER_POOL = [
  { lettuce: 3, carrot: 2 },
  { tomato: 2, lettuce: 2 },
  { carrot: 3 },
  { pumpkin: 1, tomato: 2 },
  { lettuce: 4 },
  { tomato: 3, carrot: 1 },
  { pumpkin: 2 },
  { carrot: 2, lettuce: 2, tomato: 1 },
];

export const PLAYER = { speed: 270, radius: 20 };
export const SAVE_KEY = 'sunroot-garden-save-v1';
export const SETTINGS_KEY = 'sunroot-garden-settings-v1';
export const HISCORE_KEY = 'sunroot-garden-hiscores-v1';
