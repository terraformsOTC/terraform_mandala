// A drawing in parts, in a link: /dream?token=<parcel>&parts=<drawing>&back=…: the link carries the drawing and the
// height of each part, and the page has a slider for each height. In `parts` (written as in dreamLink.js) a cell is
// 0 for empty space, 8 for the drawing's outline or 1 for the inside.
import { drawingFromParam, drawingToParam } from './dreamLink.js';

const SIDE = 32;
const EMPTY = '0', OUTLINE = '8';

export function partsFromParam(param) {
  const cells = drawingFromParam(param);
  return cells && /^[018]+$/.test(cells) && /[18]/.test(cells) ? cells : null;
}
export const partsToParam = drawingToParam;

// back: empty space. edge, gap: borders one cell wide, along the parcel's edge and around the drawing. outline: off
// joins the inside. from, to, shift: the inside climbs one height a row from `from` to `to` and starts again, `shift`
// rows on. `null` is off.
const DEFAULTS = { back: 0, edge: 0, gap: 0, outline: 8, from: 1, to: 7, shift: 0 };
const OPTIONAL = ['edge', 'gap', 'outline'];
export const PART_KEYS = Object.keys(DEFAULTS);

export function partHeightsFromUrl(params) {
  return Object.fromEntries(PART_KEYS.map((k) => {
    const raw = params.get(k);
    if (raw === 'off' && OPTIONAL.includes(k)) return [k, null];
    return [k, /^\d$/.test(raw ?? '') ? Number(raw) : DEFAULTS[k]];
  }));
}

export function writePartHeights(params, heights) {
  for (const k of PART_KEYS) params.set(k, heights[k] === null ? 'off' : String(heights[k]));
}

export function drawParts(cells, { back, edge, gap, outline, from, to, shift }) {
  const drawn = (r, c) => r >= 0 && c >= 0 && r < SIDE && c < SIDE && cells[r * SIDE + c] !== EMPTY;
  const touches = (r, c) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => drawn(r + a, c + b)));
  const steps = Math.abs(to - from) + 1, up = Math.sign(to - from);
  let heightmap = '';
  for (let i = 0; i < cells.length; i++) {
    const r = Math.floor(i / SIDE), c = i % SIDE;
    if (cells[i] === OUTLINE && outline !== null) heightmap += outline;
    else if (cells[i] !== EMPTY) heightmap += from + up * ((SIDE - 1 - r + shift) % steps);
    else if (edge !== null && (r === 0 || c === 0 || r === SIDE - 1 || c === SIDE - 1)) heightmap += edge;
    else heightmap += gap !== null && touches(r, c) ? gap : back;
  }
  return heightmap;
}
