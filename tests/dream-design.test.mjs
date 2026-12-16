import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGURES, OPTIONS } from '../src/lib/dreamFigures.js';
import { DESIGN_KEYS, cleanMessage, designFromUrl, drawDesign, sameDesign, sealDesign, writeDesignUrl } from '../src/lib/dreamDesign.js';
import { findSeal } from '../src/lib/seal.js';

const TEXT = 'a short test message';

test('every option draws, carries a message, and only speckled cells move', async () => {
  for (const [i, o] of OPTIONS.entries()) {
    const { heightmap, alt } = drawDesign(o);
    assert.match(heightmap, /^[0-9]{1024}$/);
    const sealed = await sealDesign(o, TEXT);
    assert.equal((await findSeal(sealed)).text, TEXT, `option ${i + 1}`);
    assert.ok([...sealed].every((h, c) => h === heightmap[c] || Number(h) === alt[c]), `option ${i + 1}`);
    assert.equal(await sealDesign(o, TEXT), sealed);
  }
});

test('a design comes back from its link', () => {
  const odd = { shape: 'pen', figure: 9, figureSpeckle: null, back: 0, backSpeckle: 8, amount: 95, pattern: 99 };
  for (const d of [...OPTIONS, odd]) {
    const q = new URLSearchParams();
    writeDesignUrl(q, d);
    assert.deepEqual(designFromUrl(new URLSearchParams(q.toString())), d);
  }
});

test('anything wrong in a link falls back to the first option', () => {
  for (const bad of ['', '10', '-1', '2.5', 'x', 'constructor', '<b>']) {
    const d = designFromUrl(new URLSearchParams(DESIGN_KEYS.map((k) => [k, bad])));
    assert.ok(Object.hasOwn(FIGURES, d.shape));
    const { heightmap } = drawDesign(d);
    assert.match(heightmap, /^[0-9]{1024}$/, bad);
  }
  assert.ok(sameDesign(designFromUrl(new URLSearchParams()), OPTIONS[0]));
});

test('the message needs speckles between an odd and an even height', async () => {
  const none = /no room for the message/;
  await assert.rejects(sealDesign({ ...OPTIONS[0], figureSpeckle: null }, TEXT), none);
  await assert.rejects(sealDesign({ ...OPTIONS[0], figureSpeckle: 4 }, TEXT), none);
  await assert.rejects(sealDesign({ ...OPTIONS[0], figure: 8, figureSpeckle: 9 }, TEXT), none);
  assert.equal(cleanMessage('x'.repeat(500)).length, 101);
});
