// The private /flowers page (the maintainer, 2026-12-07): the weekly flower drawings for parcel #7800,
// riffs on the rose and the tulip, each part's height set by a slider before the commit.
// Imported only by FlowersApp, so none of this reaches the public pages' bundles.
//
// A drawing is a part map (flowerDesigns.js, generated from ~/ops/mandala-explore/flowers):
// '.' ground, 'L' line, 'E' soft line end / vein / thorn, and a letter for the inside of each
// fillable part. Lines, ends and ground always have a height; a fillable part is either
// unfilled (null: it follows the ground, as drawn) or filled at its own height.
import { FLOWER_DESIGNS } from './flowerDesigns.js';
import { CAKE_DEFAULTS, CAKE_URL_KEYS, cakeFromUrl, cakeHeightmap, writeCakeUrl } from './birthday.js';
import { cleanMessage, hasMessage, sealKey } from './cakeSeal.js';
import { validate } from './heightmap.js';

export { FLOWER_DESIGNS };
export const FLOWER_KEYS = Object.keys(FLOWER_DESIGNS);
export const CAKE = 'cake';   // the fifth-birthday drawing (birthday.js, 2026-12-15), with its own params under `cake`
export const DEFAULT_FLOWER = 'rose';
export const DEFAULT_TOKEN = 7800;

// Cell code -> param key, in the order the sliders appear.
export const BASE_PARTS = [
  { code: 'L', key: 'line', label: 'lines', def: 8 },
  { code: 'E', key: 'ends', label: 'veins', def: 6 },   // labelled per drawing (leaf veins, thorns, stamens)
  { code: '.', key: 'ground', label: 'background', def: 0 },
];
export const FILL_PARTS = [
  { code: 'P', key: 'petals' },
  { code: 'R', key: 'middle' },
  { code: 'Q', key: 'inner' },
  { code: 'B', key: 'bud' },
  { code: 'S', key: 'sepals' },
  { code: 'F', key: 'leaves' },
];
export const FLOWER_URL_KEYS = ['flower', ...BASE_PARTS.map((p) => p.key), ...FILL_PARTS.map((p) => p.key), ...CAKE_URL_KEYS, 'message'];

// The "filled" preset: the heights of the first filled previews (2026-12-07).
export const FILLED_PRESET = { petals: 5, middle: 4, inner: 3, bud: 2, sepals: 1, leaves: 1 };

export function flowerKey(raw) {
  return raw === CAKE || Object.prototype.hasOwnProperty.call(FLOWER_DESIGNS, raw) ? raw : DEFAULT_FLOWER;
}

// The line, detail and background heights one drawing has (a drawing without details has no
// slider for them), labelled as that drawing names them.
export function basePartsOf(flower) {
  const d = FLOWER_DESIGNS[flowerKey(flower)];
  return BASE_PARTS.filter((b) => b.code !== 'E' || d.labels.E).map((b) => (b.code === 'E' ? { ...b, label: d.labels.E } : b));
}

// The fillable parts of one drawing, labelled as that drawing names them.
export function fillPartsOf(flower) {
  const d = FLOWER_DESIGNS[flowerKey(flower)];
  return FILL_PARTS.filter((p) => d.labels[p.code]).map((p) => ({ ...p, label: d.labels[p.code] }));
}

export function defaultFlowerParams(flower = DEFAULT_FLOWER) {
  const p = { algorithm: 'flowers', flower: flowerKey(flower) };
  BASE_PARTS.forEach((b) => { p[b.key] = b.def; });
  FILL_PARTS.forEach((f) => { p[f.key] = null; });
  p.cake = CAKE_DEFAULTS;
  p.message = '';      // the cake's public message, and the drawing that carries it:
  p.sealed = null;     // { key, heightmap, changed } or { key, error }, made by MessageControls
  return p;
}

const digit = (v, fallback) => (Number.isInteger(v) && v >= 0 && v <= 9 ? v : fallback);

function partHeightmap(d, params) {
  const h = {};
  BASE_PARTS.forEach((b) => { h[b.code] = digit(params?.[b.key], b.def); });
  FILL_PARTS.forEach((f) => { h[f.code] = digit(params?.[f.key], h['.']); });
  return d.map.map((row) => [...row].map((ch) => h[ch] ?? h['.']).join('')).join('');
}

// The 1024-digit heightmap for the params.
export function flowerHeightmap(params) {
  const key = flowerKey(params?.flower);
  const out = key === CAKE ? cakeHeightmap(params.cake) : partHeightmap(FLOWER_DESIGNS[key], params);
  const v = validate(out);
  if (!v.lengthOk || !v.allDigits) throw new Error(`flower heightmap is not 1024 digits (${v.length})`);
  return out;
}

// With a message, the drawing is the one that carries it, and only that one can be committed: until
// it is made for exactly these settings, the plain drawing shows and the commit waits.
export function generateFlower(params) {
  const heightmap = flowerHeightmap(params);
  if (params.flower !== CAKE || !hasMessage(params.message)) return { heightmap };
  const { sealed } = params;
  if (sealed?.heightmap && sealed.key === sealKey(params.cake, params.message)) return { heightmap: sealed.heightmap };
  return { heightmap, blocked: 'The message is not in this drawing yet.' };
}

export function flowerParamsFromUrl(searchParams) {
  const p = defaultFlowerParams(searchParams?.get('flower'));
  if (p.flower === CAKE) {
    p.cake = cakeFromUrl(searchParams);
    p.message = cleanMessage(searchParams?.get('message'));
    return p;
  }
  const num = (k) => {
    const raw = searchParams?.get(k);
    return raw != null && /^[0-9]$/.test(raw) ? Number(raw) : null;
  };
  BASE_PARTS.forEach((b) => { p[b.key] = num(b.key) ?? b.def; });
  FILL_PARTS.forEach((f) => { p[f.key] = num(f.key); });
  return p;
}

// Writes only what differs from the defaults (an unfilled part is left out).
export function writeFlowerUrl(next, params) {
  if (params.flower !== DEFAULT_FLOWER) next.set('flower', params.flower);
  if (params.flower === CAKE) {
    writeCakeUrl(next, params.cake);
    // The message is public once committed, so the link may carry it and bring back the same drawing.
    if (hasMessage(params.message)) next.set('message', params.message);
    return;
  }
  BASE_PARTS.forEach((b) => { if (params[b.key] !== b.def) next.set(b.key, String(params[b.key])); });
  FILL_PARTS.forEach((f) => { if (params[f.key] != null) next.set(f.key, String(params[f.key])); });
}
