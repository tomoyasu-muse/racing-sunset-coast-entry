// Sunset Coast Grand Prix — every tuning number and colour in one place.
// The camera follows the player over a fixed world; the renderer scales the
// 1280x720 view to the window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const CAR_COUNT = 8;

export const CAR = {
  length: 44,
  width: 22,
  accel: 340,
  brake: 560,
  reverseMax: 120,
  topSpeed: 380,
  drag: 0.55,
  steerRate: 2.9,
  offTrackAccel: 0.45,
  offTrackTop: 0.58,
  nitroBoost: 1.55,
  nitroSeconds: 2.6,
  nitroCharges: 3,
};

// Distinct liveries: player is #1 sunset orange; rivals get their own hues.
export const LIVERIES = [
  { body: '#ff6b1a', trim: '#ffd23f', name: 'YOU', number: 1 },
  { body: '#1e90ff', trim: '#bfe6ff', name: 'AZUL', number: 7 },
  { body: '#e63946', trim: '#ffd6d6', name: 'ROSA', number: 12 },
  { body: '#ffd23f', trim: '#222222', name: 'SOL', number: 23 },
  { body: '#7b2fbe', trim: '#e0b3ff', name: 'VIO', number: 31 },
  { body: '#00b894', trim: '#c8ffe9', name: 'JADE', number: 44 },
  { body: '#f5f5f5', trim: '#e63946', name: 'BLANC', number: 55 },
  { body: '#222831', trim: '#00d2ff', name: 'NOIR', number: 88 },
];

export const PALETTE = {
  grass: '#4da154',
  grassDark: '#438f4b',
  sand: '#e9cd8f',
  water: '#2b7fb8',
  waterDeep: '#1d5f8f',
  asphalt: '#3b4048',
  asphaltEdge: '#2c3038',
  kerbRed: '#e63946',
  kerbWhite: '#f5f5f5',
  line: '#ffd23f',
  panel: 'rgba(16, 20, 32, 0.88)',
  panelEdge: '#ff6b1a',
  text: '#f7f3ea',
  muted: '#c9c2b2',
  gold: '#ffd23f',
  boost: '#00e5ff',
  tree: '#2c6e33',
  treeLight: '#57a85a',
};

export const BEST_KEY = 'sunset-coast-gp.best-ms';
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
