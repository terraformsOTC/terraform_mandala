// What a parcel's page shows, and what the GIF exporter draws, cell by cell, so the two can be
// compared (gif-matches-page.test.mjs). The page side is the parcel's own on-chain script, run here on a
// stand-in for the few browser objects it uses: nothing in it is a second copy of our own formulas.
import vm from 'node:vm';

const decode = (s) => s
  .replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&amp;/g, '&');
// A blank cell is a space on the page and a no-break space in some glyph sets.
const glyph = (s) => (s.trim() === '' ? ' ' : s);

// The page for this HTML. at(ms) gives its 1,024 cells, row by row, as they stand that long after
// loading: { glyph, px }, px being the font size (null: the parcel's own).
export function openParcel(html) {
  const cells = [...html.matchAll(/<p class='([a-j])'>([^<]*)<\/p>/g)].map(([, cls, text]) => ({
    className: cls,
    textContent: decode(text),
    style: { fontSize: 'own' },
    setAttribute(name, value) { if (name === 'class') this.className = value; },
  }));
  if (cells.length !== 1024) throw new Error(`expected 1,024 cells, found ${cells.length}`);

  const patches = {};   // CSS the script changes, by selector
  const rule = (selectorText) => ({
    selectorText,
    style: { setProperty(name, value) { (patches[selectorText] ??= {})[name] = value; } },
  });
  const other = () => ({ style: {}, appendChild() {}, setAttribute() {}, addEventListener() {}, insertAdjacentHTML() {} });
  const document = {
    ...other(),
    head: other(),
    body: other(),
    documentElement: { namespaceURI: null },
    styleSheets: [{ cssRules: ['p', ...'abcdefghij'].map((s, i) => rule(i ? `.${s}` : s)) }],
    createElementNS: other,
    querySelectorAll: () => cells,
    querySelector: (sel) => (/^\.[a-j]$/.test(sel) ? cells.find((c) => c.className === sel[1]) ?? null : other()),
  };
  const timers = [];
  const window = { getComputedStyle: () => ({ getPropertyValue: () => 'own' }), addEventListener() {}, parent: { postMessage() {} } };
  const context = vm.createContext({
    document,
    window,
    navigator: { userAgent: '' },
    console: { log() {}, error() {} },
    requestAnimationFrame() {},
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); },
    setInterval: (fn) => { context.tick = fn; },
  });
  const script = decode(html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
  // v0 resizes a few glyphs at random (seeds above 5000), which the GIF leaves out: off here.
  vm.runInContext('Math.random = () => 1', context);
  vm.runInContext(script, context);
  for (const { fn, ms } of timers) if (ms <= 100) fn();
  if (!context.tick) vm.runInContext('var tick = terraLoop', context);

  return {
    patches,
    at(ms) {
      // Both renderers move their clock, airship, 0.1 a millisecond.
      vm.runInContext(`airship = 0.1 * ${ms}`, context);
      context.tick();
      return cells.map((c) => ({ glyph: glyph(c.textContent), px: c.style.fontSize === 'own' ? null : parseFloat(c.style.fontSize) }));
    },
  };
}

// The same cells as the exporter paints them, read off its canvas calls.
export function drawnCells(renderFrame, state, heightmap, ms) {
  const [width, height] = [388, 560];
  const cells = Array.from({ length: 1024 }, () => ({ glyph: ' ', px: null }));
  const ctx = {
    canvas: { width, height },
    fillRect() {},
    measureText() {},
    fillText(text, x, y) {
      const col = Math.floor((x - 24) / ((width - 48) / 32));
      const row = Math.floor((y - 24) / 16);
      const px = Number(this.font.match(/(\d+)px/)[1]);
      cells[row * 32 + col] = { glyph: glyph(text), px: px === state.baseFontPx ? null : px };
    },
  };
  renderFrame(ctx, state, heightmap, ms, { width, height });
  return cells;
}

// How many cells differ, and the first of them, over the given moments.
export function mismatches(page, renderFrame, state, heightmap, times) {
  let count = 0, first = null;
  for (const ms of times) {
    const want = page.at(ms), got = drawnCells(renderFrame, state, heightmap, ms);
    for (let i = 0; i < 1024; i++) {
      // A blank has no size to compare.
      const same = want[i].glyph === got[i].glyph && (want[i].glyph === ' ' || (want[i].px ?? state.baseFontPx) === (got[i].px ?? state.baseFontPx));
      if (same) continue;
      count++;
      first ??= `at ${ms} ms, row ${i >> 5}, column ${i & 31}, height ${heightmap[i]}: page ${JSON.stringify(want[i])}, GIF ${JSON.stringify(got[i])}`;
    }
  }
  return { count, first };
}
