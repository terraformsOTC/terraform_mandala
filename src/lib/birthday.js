// The fifth-birthday drawing on the private /flowers page (the maintainer, 2026-12-15): the HyperCastle as a
// cake. One row per level, each as wide as the level really is, with a 5 for a candle on top.
// Round it: terraces that step down from the cake like contours, then a grainy background.
//
// Everything here is a pure function of the params, so the page, the commit and the previews in
// ~/ops/mandala-explore/birthday all get the same 1024 digits.
const N = 32;
const ROW_H = 1.5;                       // a row is 1.5 columns tall on the parcel
const LEVELS = [4, 8, 8, 16, 16, 24, 24, 24, 16, 32, 32, 16, 48, 48, 24, 24, 16, 8, 8, 4]; // 1 to 20
export const BANDS = 8;
const CANDLE = [
  '11111111',
  '11111111',
  '11......',
  '1111111.',
  '......11',
  '......11',
  '11....11',
  '.111111.',
];
const FLAME = [
  '.f..',
  '.ff.',
  'fhhf',
  '.ff.',
];

// Part per cell: 0-7 a castle band, 'c' candle, 'f' flame, 'h' flame heart, null outside the cake.
const PARTS = (() => {
  const g = Array.from({ length: N }, () => Array(N).fill(null));
  LEVELS.forEach((w, i) => {
    const half = Math.max(1, Math.round((w / 48) * 15));
    for (let c = 16 - half; c < 16 + half; c++) g[N - 1 - i][c] = Math.floor((i * BANDS) / LEVELS.length);
  });
  CANDLE.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') g[4 + r][12 + c] = 'c'; }));
  FLAME.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') g[r][14 + c] = ch; }));
  return g;
})();

// Distance from each cell to the nearest cell that passes the test, in column widths.
function distances(test) {
  const on = [];
  PARTS.forEach((row, r) => row.forEach((p, c) => { if (test(p)) on.push([c, r]); }));
  return PARTS.map((row, r) => row.map((_, c) => Math.min(...on.map(([x, y]) => Math.hypot(x - c, (y - r) * ROW_H)))));
}
const DIST = distances((p) => p !== null);               // to the cake or its candle
const CASTLE = distances((p) => typeof p === 'number');  // to the castle alone
const CANDLE_D = distances((p) => p === 'c' || p === 'f' || p === 'h');

// A fixed noise value in [0, 1) per cell, grain pattern and use (murmur3's finaliser).
function noise(c, r, seed, use) {
  let h = (c + N * r + N * N * (use + 2 * seed) + 1) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The heights, as the page's sliders set them (9 = an empty cell on-chain):
//   bands [8]          the castle's layers, foot first
//   candle flame heart the 5, its flame and the flame's centre
//   rim                a gap drawn round the castle (null = none)
//   near far           the terrace against the cake and the last one out; one height per step (near null = none)
//   step rough         terrace width in columns; how far the grain breaks up the terrace edges (0-9)
//   low high           the background grain's lowest and highest height (equal = flat)
//   pattern            which grain
const all = (h) => Array(BANDS).fill(h);
const PLAIN = { bands: [1, 2, 3, 4, 5, 6, 7, 8], candle: 1, flame: 5, heart: 1, rim: null, near: null, far: 1, step: 1.5, rough: 0, low: 0, high: 0, pattern: 0 };
const TERRACED = { ...PLAIN, bands: all(8), flame: 1, heart: 5, near: 7 };
export const CAKE_PRESETS = {
  'terraces + grain': { ...TERRACED, far: 4, low: 1, high: 3 },
  terraces: TERRACED,
  'grainy terraces': { ...TERRACED, far: 2, rough: 4, high: 1 },
  grain: { ...TERRACED, near: null, candle: 5, flame: 8, heart: 1, low: 1, high: 2 },
  plain: PLAIN,
};
export const CAKE_DEFAULTS = CAKE_PRESETS['terraces + grain'];
export const STEP = { min: 0.5, max: 4 };   // in halves
export const PATTERNS = 100;

const HEIGHTS = ['candle', 'flame', 'heart', 'far', 'rough', 'low', 'high'];
const OPTIONAL = ['rim', 'near'];
const URL_NAMES = { bands: 'layers', rim: 'gap', step: 'width' };
const urlName = (k) => URL_NAMES[k] ?? k;
export const CAKE_URL_KEYS = Object.keys(CAKE_DEFAULTS).map(urlName);

const isHeight = (v) => Number.isInteger(v) && v >= 0 && v <= 9;
const isStep = (v) => Number.isInteger(v * 2) && v >= STEP.min && v <= STEP.max;
const isPattern = (v) => Number.isInteger(v) && v >= 0 && v < PATTERNS;

// Any input -> params that always draw: a value out of range falls back to the default's.
export function cleanCake(raw) {
  const d = CAKE_DEFAULTS, p = { ...d };
  if (Array.isArray(raw?.bands) && raw.bands.length === BANDS && raw.bands.every(isHeight)) p.bands = [...raw.bands];
  HEIGHTS.forEach((k) => { if (isHeight(raw?.[k])) p[k] = raw[k]; });
  OPTIONAL.forEach((k) => { if (raw?.[k] === null || isHeight(raw?.[k])) p[k] = raw[k]; });
  if (isStep(raw?.step)) p.step = raw.step;
  if (isPattern(raw?.pattern)) p.pattern = raw.pattern;
  return p;
}

export function cakeFromUrl(searchParams) {
  const raw = {};
  const num = (k) => {
    const v = searchParams?.get(urlName(k));
    return v != null && /^\d{1,2}(\.5)?$/.test(v) ? Number(v) : undefined;
  };
  const layers = searchParams?.get(urlName('bands'));
  if (layers && /^\d{8}$/.test(layers)) raw.bands = [...layers].map(Number);
  [...HEIGHTS, 'step', 'pattern'].forEach((k) => { raw[k] = num(k); });
  OPTIONAL.forEach((k) => { raw[k] = searchParams?.get(urlName(k)) === 'off' ? null : num(k); });
  return cleanCake(raw);
}

// Writes only what differs from the defaults.
export function writeCakeUrl(next, cake) {
  const text = (k, v) => (k === 'bands' ? v.join('') : v === null ? 'off' : String(v));
  Object.keys(CAKE_DEFAULTS).forEach((k) => {
    const v = text(k, cake[k]);
    if (v !== text(k, CAKE_DEFAULTS[k])) next.set(urlName(k), v);
  });
}

// The 1024-digit heightmap.
export function cakeHeightmap(raw) {
  const p = cleanCake(raw);
  let out = '';
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) out += cell(p, c, r);
  }
  return out;
}

// Where a message can hide (cakeSeal.js): for each cell the neighbouring height it may take instead,
// or null where the drawing must stay as it is. The background grain always counts; `terraces` adds
// that many terraces from the outside in, for a grain too small on its own. A cell moves within the
// grain's own heights, or one height towards them.
export function cakeGrain(raw, terraces = 0) {
  const p = cleanCake(raw);
  const lo = Math.min(p.low, p.high), hi = Math.min(Math.max(p.low, p.high), 8);
  return Array.from({ length: N * N }, (_, i) => {
    const c = i % N, r = Math.floor(i / N);
    const out = terrace(p, c, r);
    if (out === null || out > terraces) return null;
    const h = cell(p, c, r);
    if (h === 9) return null;   // an empty cell stays empty
    if (h > hi) return h - 1;
    if (h < lo) return h + 1;
    const near = [h - 1, h + 1].filter((v) => v >= lo && v <= hi);
    return near.length ? near[Math.floor(noise(c, r, p.pattern, 2) * near.length)] : null;
  });
}
export const terraceCount = (p) => (p.near === null ? 0 : Math.abs(p.near - p.far) + 1);

const inGap = (p, c, r) => p.rim !== null && CASTLE[r][c] < 1.9 && CANDLE_D[r][c] > 1.9;

// How far in a cell's terrace lies: 1 the outermost, 0 the background past them all, null the cake or its gap.
function terrace(p, c, r) {
  if (PARTS[r][c] !== null || inGap(p, c, r)) return null;
  if (p.near === null) return 0;
  const jitter = (p.rough / 9) * 3 * (noise(c, r, p.pattern, 1) - 0.5);
  const k = Math.max(0, Math.floor((DIST[r][c] - 1) / p.step + jitter));
  return Math.max(0, terraceCount(p) - k);
}

function cell(p, c, r) {
  const part = PARTS[r][c];
  if (part === 'c') return p.candle;
  if (part === 'f') return p.flame;
  if (part === 'h') return p.heart;
  if (part !== null) return p.bands[part];
  if (inGap(p, c, r)) return p.rim;
  const out = terrace(p, c, r);
  if (out > 0) return p.far + Math.sign(p.near - p.far) * (out - 1);
  const lo = Math.min(p.low, p.high), hi = Math.max(p.low, p.high);
  return lo + Math.floor(noise(c, r, p.pattern, 0) * (hi - lo + 1));
}
