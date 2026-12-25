// The GIF draws what the parcel's page shows: every cell of real parcels, against their own on-chain
// script. Runs before every build (package.json), so a GIF that drifts from the page cannot be deployed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { colorAtTime, prepareRenderer, renderFrame } from '../src/lib/canvasRenderer.js';
import { frameDelay, frameTime, quietestLoop } from '../src/lib/gifTiming.js';
import { isOriginStatus } from '../src/lib/originGlyphs.js';
import { antennaOf, buildPreviewHtml, withAntenna } from '../src/lib/previewHtml.js';
import { mismatches, openParcel } from './helpers/parcelPage.mjs';

// Real parcels from the animdata API (2026-12-25), without their fonts. Between them: both renderers,
// both antenna settings, origin and not, biome 0, every range of seeds, all three chromas. `colors` is what
// Chrome showed for heights 0-8 at those times (ms after loading) on the same HTML.
const DIR = new URL('fixtures/parcels/', import.meta.url);
const parcels = fs.readdirSync(DIR).map((f) => [f.replace('.json', ''), JSON.parse(fs.readFileSync(new URL(f, DIR), 'utf8'))]);

// Every height, in a pattern that is not its own mirror image in any direction.
const DRAWING = Array.from({ length: 1024 }, (_, i) => {
  const row = i >> 5, col = i & 31;
  return (3 * row + col) % 7 < 3 ? 0 : (7 * i + row) % 10;
}).join('');
const TIMES = [8000, 8066, 9111, 11050, 14400, 20000, 30017, ...Array.from({ length: 6 }, (_, k) => frameTime(150 + 41 * k))];

const stateOf = (parcel, heightmap) => prepareRenderer(parcel.html, { isOrigin: isOriginStatus(parcel.status), heightmap });

for (const [name, own] of parcels) {
  for (const antenna of antennaOf(own) ? ['on', 'off'] : [null]) {
    test(`#${name}${antenna ? `, antenna ${antenna}` : ''}: every cell of the GIF is the page's`, async () => {
      const parcel = withAntenna(own, antenna);
      const page = openParcel(buildPreviewHtml(parcel, DRAWING));
      const state = await stateOf(parcel, DRAWING);
      const { count, first } = mismatches(page, renderFrame, state, DRAWING, TIMES);
      assert.equal(count, 0, `${count} cells differ; the first is ${first}`);

      // The script makes some parcels' colours change in steps instead of smoothly.
      const stepped = page.patches['.b']?.['animation-timing-function']?.startsWith('steps');
      if (stepped) for (const a of Object.values(state.animClasses)) assert.equal(a.timing, 'steps');
    });
  }
}

for (const [name, parcel] of parcels) {
  test(`#${name}: the GIF's colours are Chrome's`, async () => {
    const state = await stateOf(parcel, DRAWING);
    for (const [ms, colors] of Object.entries(parcel.colors)) colors.forEach((want, h) => {
      const got = colorAtTime('abcdefghi'[h], Number(ms), state);
      assert.ok(got.every((v, i) => Math.abs(v - want[i]) <= 1), `at ${ms} ms, height ${h}: page ${want}, GIF ${got}`);
    });
  });
}

test('the comparison notices swapped rows and columns', async () => {
  const [, parcel] = parcels.find(([name]) => name === '9052-v2');
  const page = openParcel(buildPreviewHtml(parcel, DRAWING));
  const state = await stateOf(parcel, DRAWING);
  const swap = (hm) => Array.from(hm, (_, i) => hm[(i & 31) * 32 + (i >> 5)]).join('');
  const swapped = (ctx, s, hm, ms, opts) => {
    const cell = 340 / 32;
    renderFrame({ ...ctx, set font(f) { ctx.font = f; }, fillText: (ch, x, y) => ctx.fillText(ch, 24 + ((y - 24) / 16) * cell, 24 + ((x - 24) / cell) * 16) }, s, swap(hm), ms, opts);
  };
  assert.ok(mismatches(page, swapped, state, DRAWING, TIMES).count > 1000);
});

test('one GIF frame for each move of the glyphs, at their own speed', () => {
  const step = (frame) => Math.floor(0.1 * frameTime(frame) * 0.15);
  for (let f = 0; f < 600; f++) assert.equal(step(f + 1) - step(f), 1);
  assert.equal(frameDelay(0) + frameDelay(1) + frameDelay(2), 200);   // three moves
});

test('the loop is cut where it shows least', async () => {
  const [, parcel] = parcels.find(([name]) => name === '9052-v2');
  const state = await stateOf(parcel, DRAWING);
  const loop = quietestLoop(state, DRAWING, [8, 12]);
  assert.ok(loop.frames >= 120 && loop.frames <= 180);
  assert.ok(loop.start >= 120);   // 8 s: past every colour's starting delay
  const fixed = quietestLoop(state, DRAWING, [10, 10]);
  assert.equal(fixed.frames, 150);
  assert.ok(loop.cut <= fixed.cut);
});
