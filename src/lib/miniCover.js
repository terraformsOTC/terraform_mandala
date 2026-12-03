// The small drawings' two heights in the seal maker (the maintainer, 2026-12-03: "For all remaining options add height
// sliders like the for the sunflower. Also add edge speckles with a seperate height slider ... so users can toggle
// two seperate heights for the mini seal drawings left"):
//   drawing  every cell of the figure. It moves as a whole, as the sunflower's petals do (its steps kept until they
//            reach 0 or 9), so its slider is the figure's top height.
//   speckle  the grain along the drawing's edge: the ground cells touching the figure (diagonals too). Each is
//            ground or a speckle at the edge height, about half and half, so the figure gets a speckled edge
//            (a solid band at that height swallowed thin lines such as the eye of horus's).
// Every ground cell stays grain at any heights: a grain cell takes one of two heights of opposite parity, the
// ground 8/7 and an edge cell the edge height e or the ground height of the other parity (8 for an odd e, 7 for an
// even one), so a seal's room is the same and the deployed reader, which reads every cell's parity, decodes it as
// before. A seal moves some of them: in the ground by one height, at the edge a speckle comes or goes.
// null = as drawn (the edge is ground like the rest, 8/7).
// No imports but the drawings, so mandala.js (the preview) and sealCovers.js (the covers) can both use it.
import { MINI_GLYPHS } from './miniGlyphs.js';

export const MINI_SPECKLE_P = 0.5;
const GROUND = 8;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const partsCache = new Map();
function miniParts(id) {
  if (!partsCache.has(id)) {
    const g = MINI_GLYPHS[id].rows.join('');
    const ground = [...g].map((h) => h === '8');
    const edge = ground.map((isGround, i) => {
      if (!isGround) return false;
      const r = i >> 5, c = i & 31;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const y = r + dy, x = c + dx;
        if ((dy || dx) && y >= 0 && y < 32 && x >= 0 && x < 32 && !ground[32 * y + x]) return true;
      }
      return false;
    });
    let top = 0;
    for (let i = 0; i < 1024; i++) if (!ground[i]) top = Math.max(top, Number(g[i]));
    partsCache.set(id, { g, ground, edge, top });
  }
  return partsCache.get(id);
}

/** What the seal maker's sliders show "as drawn": the figure's top height, and the ground's (8). */
export const miniTops = (id) => ({ drawing: miniParts(id).top, speckle: GROUND });
/** How many cells a small drawing's edge speckle has. */
export const miniEdgeCells = (id) => miniParts(id).edge.filter(Boolean).length;

/**
 * Small drawing `id` (a key of MINI_GLYPHS) at the heights asked for ({ drawing, speckle }, null = as drawn), its
 * ground speckled: rnd() < p moves a ground cell to its speckle (7 in the ground, the edge height at the edge).
 * Returns { heightmap, alt, drawing }: alt[c] is the digit ground cell c may become (the other of its pair), null
 * for every figure cell; drawing is the heightmap before the speckle.
 */
export function miniCover(id, rnd, heights = {}) {
  const { g, ground, edge, top } = miniParts(id);
  const shift = heights.drawing == null ? 0 : clamp(heights.drawing, 0, 9) - top;
  const speckle = heights.speckle == null ? GROUND : clamp(heights.speckle, 0, GROUND);
  const base = new Array(1024), low = new Array(1024).fill(null);
  for (let i = 0; i < 1024; i++) {
    if (!ground[i]) { base[i] = clamp(Number(g[i]) + shift, 0, 9); continue; }
    const e = edge[i] && speckle < GROUND - 1 ? speckle : GROUND - 1;
    [base[i], low[i]] = [e % 2 ? GROUND : GROUND - 1, e];
  }
  const hm = base.map((b, i) => (low[i] != null && rnd() < MINI_SPECKLE_P ? low[i] : b));
  return {
    heightmap: hm.join(''),
    alt: hm.map((v, i) => (low[i] == null ? null : v === base[i] ? low[i] : base[i])),
    drawing: base.join(''),
  };
}
