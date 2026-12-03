// The "math" pattern (named "drawings" for its first hours; the maintainer, 2026-12-03: "Group the escher and experimental drawings all into
// one group, and resort by category. For example all the spirals should go together. All the
// tesselations should go together. All the trefoil and knot like ones should go together.").
// One menu entry over the two families, which keep their own engines, controls and URL keys:
//   escher        tone sliders (escher.js; ?algo=escher&escher=…&tones=…)
//   experimental  shift / flow / empty cells (experimental.js; ?algo=experimental&exp=…)
// A design is named in the menu as "<family>:<id>", so picking one sets the family and its design.
import { ESCHER_DESIGNS, ESCHER_DEFAULT } from './escher.js';
import { EXPERIMENTAL_DESIGNS, normalizeExperimental } from './experimental.js';

export const DRAWING_FAMILIES = ['escher', 'experimental'];

// Category order, and within each, the order the designs are listed.
export const DRAWING_CATEGORIES = [
  ['spirals', ['escher:whirlpools', 'escher:path-of-life', 'escher:droste', 'experimental:bz_spiral']],
  ['tessellations', ['escher:regular-division', 'escher:penrose', 'escher:cubes']],
  ['knots & curves', ['experimental:trefoil', 'experimental:cinquefoil', 'experimental:donut', 'experimental:rose']],
  ['fractals & mazes', ['experimental:newton4', 'experimental:sandpile', 'experimental:moore_wide', 'experimental:gray_scott2']],
  ['film & games', ['experimental:monolith', 'experimental:killscreen', 'experimental:octagon_field']],
];

const LABELS = { 'escher:regular-division': 'regular division' };

const designOf = (key) => {
  const [family, id] = key.split(':');
  return family === 'escher' ? ESCHER_DESIGNS[id] : EXPERIMENTAL_DESIGNS[id];
};

export const drawingLabel = (key) => LABELS[key] ?? designOf(key)?.label ?? key;

/** The menu key of the drawing params show: "<family>:<id>", resolved as the engines resolve it (an
 *  unknown or removed design, say an old link to the star gate, shows its family's default). */
export function drawingKey(params) {
  const key = params.algorithm === 'escher'
    ? `escher:${ESCHER_DESIGNS[params.escherDesign] ? params.escherDesign : ESCHER_DEFAULT}`
    : `experimental:${normalizeExperimental(params.experimentalDesign)}`;
  return DRAWING_CATEGORIES.some(([, keys]) => keys.includes(key)) ? key : DRAWING_CATEGORIES[0][1][0];
}

export const drawingCategoryOf = (key) => (DRAWING_CATEGORIES.find(([, keys]) => keys.includes(key)) ?? DRAWING_CATEGORIES[0])[0];
export const drawingsIn = (category) => (DRAWING_CATEGORIES.find(([c]) => c === category) ?? DRAWING_CATEGORIES[0])[1];

/** The params patch that shows a drawing (its family's own params; escher tones back to the design's). */
export function drawingPatch(key) {
  const [family, id] = key.split(':');
  return family === 'escher'
    ? { algorithm: 'escher', escherDesign: id, escherTones: null }
    : { algorithm: 'experimental', experimentalDesign: id };
}
