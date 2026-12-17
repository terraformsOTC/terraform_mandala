// A drawing made on /dream: a figure and its background, each at one height or speckled with a second, the space
// the figure encloses at a height of its own,
// an optional border one cell wide at a height of its own, and a public message hidden in the speckles (a grain seal, seal.js, so /seal/decode and the on-chain
// reader open it).
import { DEFAULT_OPTION, FIGURES } from './dreamFigures.js';

const CELLS = 1024;
export const PATTERNS = 100;
export const AMOUNT = { min: 5, max: 95, step: 5 };
export const MESSAGE_MAX = 101;   // bytes in the largest grain frame

const SIDE = 32;
const onEdge = (i) => i < SIDE || i >= CELLS - SIDE || i % SIDE === 0 || i % SIDE === SIDE - 1;

const unpack = (bits) => [...bits].flatMap((h) => [8, 4, 2, 1].map((b) => (parseInt(h, 16) & b) !== 0));
const cells = Object.fromEntries(Object.entries(FIGURES).map(([name, { bits, clear }]) => [name, { inside: unpack(bits), around: unpack(clear) }]));

// 0-1 for a cell: the same pattern always gives the same speckles.
function noise(cell, pattern) {
  let h = (cell + CELLS * pattern + 1) | 0;
  for (const k of [0x85ebca6b, 0xc2b2ae35]) {
    h = Math.imul(h ^ (h >>> 16), k);
    h = Math.imul(h ^ (h >>> 13), k);
  }
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The drawing without a message, and for every cell the other height it may take (null: it must stay).
// A cell can carry the message only between an odd and an even height, and never when empty (9).
export function drawDesign(d) {
  const { inside, around } = cells[d.shape];
  const alt = new Array(CELLS).fill(null);
  let heightmap = '';
  for (let i = 0; i < CELLS; i++) {
    if (d.border !== null && onEdge(i)) { heightmap += d.border; continue; }
    if (around[i]) { heightmap += d.clear; continue; }
    const base = inside[i] ? d.figure : d.back;
    const speckle = inside[i] ? d.figureSpeckle : d.backSpeckle;
    const speckled = speckle !== null && noise(i, d.pattern) < d.amount / 100;
    heightmap += speckled ? speckle : base;
    if (speckle !== null && base < 9 && speckle < 9 && (base + speckle) % 2 === 1) alt[i] = speckled ? base : speckle;
  }
  return { heightmap, alt };
}

export const cleanMessage = (raw) => (typeof raw === 'string' ? raw.slice(0, MESSAGE_MAX) : '');

// The same design and message always give the same drawing.
export async function sealDesign(d, message) {
  const { encodeGrain, findSeal, normalizeText } = await import('./seal.js');
  const { heightmap, alt } = drawDesign(d);
  const text = cleanMessage(message).trim();
  let sealed;
  try {
    sealed = await encodeGrain({ heightmap, alt, mode: 'inscription', text });
  } catch (e) {
    if (/too small/.test(e.message)) throw new Error('There is no room for the message. Speckle a larger area, with one height odd and the other even (0 to 8).');
    throw e;
  }
  const back = await findSeal(sealed.heightmap);
  const kept = [...sealed.heightmap].every((v, i) => v === heightmap[i] || Number(v) === alt[i]);
  if (back?.mode !== 'inscription' || back.text !== normalizeText(text) || !kept) throw new Error('The message did not read back.');
  return sealed.heightmap;
}

const HEIGHTS = ['figure', 'clear', 'back'];
const OPTIONAL = ['figureSpeckle', 'backSpeckle', 'border'];   // a height, or off
export const DESIGN_KEYS = ['shape', ...HEIGHTS, ...OPTIONAL, 'amount', 'pattern'];
export const sameDesign = (a, b) => DESIGN_KEYS.every((k) => a[k] === b[k]);

export function designFromUrl(params) {
  const first = DEFAULT_OPTION;
  const whole = (k, lo, hi) => {
    const raw = params.get(k);
    return raw !== null && /^\d{1,2}$/.test(raw) && Number(raw) >= lo && Number(raw) <= hi ? Number(raw) : first[k];
  };
  const d = { shape: Object.hasOwn(FIGURES, params.get('shape') ?? '') ? params.get('shape') : first.shape };
  for (const k of HEIGHTS) d[k] = whole(k, 0, 9);
  for (const k of OPTIONAL) d[k] = params.get(k) === 'off' ? null : whole(k, 0, 9);
  d.amount = whole('amount', AMOUNT.min, AMOUNT.max);
  d.pattern = whole('pattern', 0, PATTERNS - 1);
  return d;
}

export function writeDesignUrl(params, d) {
  for (const k of DESIGN_KEYS) params.set(k, d[k] === null ? 'off' : String(d[k]));
}
