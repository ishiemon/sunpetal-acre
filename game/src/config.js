// Configuration, shared layout geometry, palette, and season goal definitions for Sunpetal Acre.

export const CANVAS = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const SEASON_DAYS = 10;
export const DAY_DURATION = 75;

export const GRID = { cols: 4, rows: 3, count: 12 };

export const STARTING_COINS = 40;
export const CAN_CAPACITY = 6;
export const BONK_REWARD = 10;
export const SCRIPTED_SEASON_BENCHMARK = { harvests: 53, coinsEarned: 1566 };

export const TOOLS = {
  SEED: 'seed',
  WATER: 'water',
  HARVEST: 'harvest',
  TROWEL: 'trowel',
};

export const TOOL_LIST = [
  { id: TOOLS.SEED, key: '1', label: 'Seed Pouch', short: 'Plant' },
  { id: TOOLS.WATER, key: '2', label: 'Water Can', short: 'Water' },
  { id: TOOLS.HARVEST, key: '3', label: 'Basket', short: 'Harvest' },
  { id: TOOLS.TROWEL, key: '4', label: 'Trowel', short: 'Clear' },
];

export const PHASES = {
  PLAYING: 'playing',
  DAY_SUMMARY: 'day_summary',
  SEASON_END: 'season_end',
};

export const SCREENS = {
  TITLE: 'title',
  PLAYING: 'playing',
  DAY_SUMMARY: 'day_summary',
  ALMANAC: 'almanac',
  SEASON_END: 'season_end',
};

export const WEATHER = {
  SUN: 'sun',
  RAIN: 'rain',
  CLOUD: 'cloud',
};

export const WEATHER_INFO = {
  [WEATHER.SUN]: { label: 'Sunny', growthMult: 1.25, dryMult: 1.35 },
  [WEATHER.CLOUD]: { label: 'Breezy', growthMult: 1.0, dryMult: 0.85 },
  [WEATHER.RAIN]: { label: 'Rainy', growthMult: 1.15, dryMult: 0 },
};

export const PALETTE = {
  creamSky: '#FBF3DF',
  skyHorizon: '#F6E6BF',
  warmSun: '#F6C945',
  sunGlow: '#FFE799',
  sageMeadow: '#8DB66B',
  cloverHill: '#75A358',
  deepGrass: '#5B8742',
  terracotta: '#C9653B',
  terracottaLight: '#E38356',
  terracottaDark: '#9B4524',
  ink: '#3E2723',
  inkSoft: '#63433A',
  drySoil: '#B88B61',
  moistSoil: '#6D4226',
  wetSoil: '#4A2B17',
  parchment: '#FFF7E6',
  parchmentShade: '#F2E2C2',
  waterBlue: '#49A6E8',
  waterLight: '#A8DCFA',
  gold: '#F2B729',
  leafGreen: '#549C45',
  leafLight: '#7EC459',
  creamWhite: '#FFFDF7',
  crimson: '#D64545',
};

export const GOAL_DEFS = [
  { id: 'coins_300', label: 'Earn 300 Coins', target: 300 },
  { id: 'harvest_25', label: 'Harvest 25 Produce', target: 25 },
  { id: 'variety_6', label: 'Harvest 6 Crop Types', target: 6 },
  { id: 'bonk_3', label: 'Bonk Bramble 3 Times', target: 3 },
];

// Shared geometry for both rendering and input hit-testing.
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 64 },
  dayBadge: { x: 14, y: 8, w: 236, h: 48 },
  calendar: { x: 262, y: 7, cellW: 68, cellH: 50, gap: 3 },
  almanacBtn: { x: 984, y: 12, w: 120, h: 40 },
  coinPill: { x: 1112, y: 12, w: 102, h: 40 },
  muteBtn: { x: 1222, y: 12, w: 46, h: 40 },

  field: { x: 0, y: 64, w: 976, h: 584 },
  scarecrow: { x: 92, y: 274 },
  well: { x: 24, y: 410, w: 136, h: 130, cx: 92, cy: 475 },
  beds: { x0: 204, y0: 196, w: 164, h: 110, gapX: 22, gapY: 20 },

  toolbar: { x0: 204, y: 582, w: 130, h: 56, gap: 12 },
  endDayBtn: { x: 774, y: 582, w: 152, h: 56 },

  panel: { x: 980, y: 68, w: 292, h: 578 },
  panelRows: { x: 988, y0: 108, w: 276, h: 50, gap: 3, buyX: 1196, buyW: 62 },
  panelGoals: { x: 988, y: 536, w: 276, h: 104 },

  narration: { x: 0, y: 652, w: 1280, h: 68 },

  titlePlayBtn: { x: 780, y: 572, w: 186, h: 72 },
  almanacCloseBtn: { x: 1068, y: 60, w: 148, h: 42 },
  summaryNextBtn: { x: 495, y: 554, w: 290, h: 58 },
  summaryStall: { x0: 210, y0: 320, w: 206, h: 96, gapX: 14, gapY: 14, cols: 4 },
  reportPlayBtn: { x: 970, y: 584, w: 226, h: 54 },
};

export function getBedRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: LAYOUT.beds.x0 + col * (LAYOUT.beds.w + LAYOUT.beds.gapX),
    y: LAYOUT.beds.y0 + row * (LAYOUT.beds.h + LAYOUT.beds.gapY),
    w: LAYOUT.beds.w,
    h: LAYOUT.beds.h,
  };
}

export function getBedCenter(index) {
  const r = getBedRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

export function getToolRect(index) {
  return {
    x: LAYOUT.toolbar.x0 + index * (LAYOUT.toolbar.w + LAYOUT.toolbar.gap),
    y: LAYOUT.toolbar.y,
    w: LAYOUT.toolbar.w,
    h: LAYOUT.toolbar.h,
  };
}

export function getPanelRowRect(index) {
  const y = LAYOUT.panelRows.y0 + index * (LAYOUT.panelRows.h + LAYOUT.panelRows.gap);
  return {
    x: LAYOUT.panelRows.x,
    y,
    w: LAYOUT.panelRows.w,
    h: LAYOUT.panelRows.h,
    buyRect: {
      x: LAYOUT.panelRows.buyX,
      y: y + 7,
      w: LAYOUT.panelRows.buyW,
      h: LAYOUT.panelRows.h - 14,
    },
  };
}

export function getSummaryStallRect(index) {
  const col = index % LAYOUT.summaryStall.cols;
  const row = Math.floor(index / LAYOUT.summaryStall.cols);
  return {
    x: LAYOUT.summaryStall.x0 + col * (LAYOUT.summaryStall.w + LAYOUT.summaryStall.gapX),
    y: LAYOUT.summaryStall.y0 + row * (LAYOUT.summaryStall.h + LAYOUT.summaryStall.gapY),
    w: LAYOUT.summaryStall.w,
    h: LAYOUT.summaryStall.h,
  };
}

export function getViewportTransform(canvas) {
  const cw = canvas.width || CANVAS.width;
  const ch = canvas.height || CANVAS.height;
  const scale = Math.min(cw / CANVAS.width, ch / CANVAS.height);
  const offsetX = (cw - CANVAS.width * scale) / 2;
  const offsetY = (ch - CANVAS.height * scale) / 2;
  return { scale, offsetX, offsetY };
}
