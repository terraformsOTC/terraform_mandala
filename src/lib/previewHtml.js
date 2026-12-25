import { isOriginStatus } from './originGlyphs.js';

// What the contract draws for each heightmap digit: classes a-i are heights 0-8,
// and 9 is class j, which stays empty for the whole animation. tokenCharacters and
// the on-chain script both treat it that way, so the preview must too.
const HEIGHT_TO_CLASS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
const EMPTY = '&#160;';

// Renders whichever HTML the API returned (v0 or v2, chosen via ?renderer=v0|v2)
// with the mandala's cells in place of the parcel's, so it shows what tokenHTML would
// return once this heightmap is committed to a parcel that renders with that renderer.
//
// MODE is the mode a commit leaves the parcel in: terraformed (2), or origin
// terraformed (4) for an origin parcel, whose extra glyph set depends on it. On both
// renderers the HTML for these differs from the base the API fetched only in
// `let MODE=N` and the cells (and on v2 the TIME constant, which changes with every
// read). v0 is a commit preview too since 2026-11-17 (some
// owners want to keep creating in the v0 style): byte for byte the v0 renderer's own
// eth_call for the committed canvas. Its daydream mode, shown until then, animates
// the same but lets the viewer paint on the cells, which a committed parcel doesn't.
export function buildPreviewHtml(animData, heightmap) {
  const { html } = animData;
  const chars = cellChars(animData);
  const cells = new Array(1024);
  for (let i = 0; i < 1024; i++) {
    const cls = HEIGHT_TO_CLASS[heightmap.charCodeAt(i) - 48] || 'a';
    cells[i] = `<p class='${cls}'>${cls === 'j' ? EMPTY : chars[cls] ?? EMPTY}</p>`;
  }
  let out = html.replace(
    /(<div class='r'[^>]*>)[\s\S]*?(<\/div>\s*<\/div>\s*<\/foreignObject>)/,
    `$1${cells.join('')}$2`,
  );
  const origin = isOriginStatus(animData.status);
  const mode = origin ? 4 : 2;
  out = out.replace(/\blet\s+MODE\s*=\s*\d+\b/, `let MODE=${mode}`);
  return out;
}

// A preview that takes new heights while it runs, set as the parcel's own writeContractHeightmapToGrid sets them.
// It starts 3 s in, and recoloured cells join the others' colour cycle. For parcels whose script has that grid (v1, v2).
export const takesNewHeights = (animData) => /function writeContractHeightmapToGrid\(/.test(animData?.html ?? '') && /let airship\b|,airship\b/.test(animData.html);
const NEW_HEIGHTS = `<script>
airship = 300;
addEventListener('message', (e) => {
  if (e.source !== parent || !/^[0-9]{1024}$/.test(e.data)) return;
  gridEls.forEach((el, i) => {
    const h = Number(e.data[i]), cl = h === 9 ? 'j' : classIds[h];
    el.h = h; el.activeClass = cl; el.originalClass = cl;
    if (el.className !== cl) el.setAttribute('class', cl);
    if (h === 9) el.textContent = ' ';
    if (h === 0) el.style.fontSize = el.originalFontSize;
  });
  const all = document.getAnimations(), starts = all.map((a) => a.startTime).filter((t) => t !== null);
  if (starts.length) { const t0 = Math.min(...starts); all.forEach((a) => { a.startTime = t0; }); }
});
parent.postMessage('ready', '*');
</script>`;
export const withNewHeights = (html) => html.replace(/<\/body>\s*<\/html>\s*$/, (end) => NEW_HEIGHTS + end);

// The parcel's antenna as its v2 HTML sets it (`let ANTENNA=0|1`): 'on', 'off', or null
// when the HTML has none (v0). An antenna is switched on-chain (see /antenna); a v2
// parcel without one animates differently, so the designer can preview either.
export function antennaOf(animData) {
  const m = animData?.html?.match(/\blet\s+ANTENNA\s*=\s*(\d+)/);
  if (!m) return null;
  return Number(m[1]) > 0 ? 'on' : 'off';
}

// The parcel data with its antenna switched for viewing (2026-11-12). Only the
// script's ANTENNA changes — the preview and the GIF export (canvasRenderer reads ANTENNA
// from the same HTML) then animate as the parcel would with its antenna that way.
export function withAntenna(animData, antenna) {
  const own = antennaOf(animData);
  if (!own || (antenna !== 'on' && antenna !== 'off') || antenna === own) return animData;
  return {
    ...animData,
    html: animData.html.replace(/\blet\s+ANTENNA\s*=\s*\d+/, `let ANTENNA=${antenna === 'on' ? 1 : 0}`),
  };
}

// The API reads the parcel with an empty canvas on v2, whose cells are all class a, so
// only `chars.a` comes back. BIOMECODE holds the parcel's nine glyphs, a to i.
function cellChars({ chars, biomecode }) {
  if (!biomecode) return chars;
  const glyphs = Array.from(biomecode);
  if (glyphs.length !== 9) return chars;
  const out = { ...chars };
  for (let i = 0; i < 9; i++) out[HEIGHT_TO_CLASS[i]] = out[HEIGHT_TO_CLASS[i]] ?? glyphs[i];
  return out;
}
