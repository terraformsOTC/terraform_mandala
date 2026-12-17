import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_OPTION, FIGURES, OPTIONS } from '../src/lib/dreamFigures.js';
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
  const odd = { shape: 'logoclose', figure: 9, figureSpeckle: null, clear: 4, back: 0, backSpeckle: 8, border: 0, amount: 95, pattern: 99 };
  for (const d of [...OPTIONS, odd]) {
    const q = new URLSearchParams();
    writeDesignUrl(q, d);
    assert.deepEqual(designFromUrl(new URLSearchParams(q.toString())), d);
  }
});

test('anything wrong in a link falls back to the option the page opens with', () => {
  for (const bad of ['', '10', '-1', '2.5', 'x', 'constructor', '<b>']) {
    const d = designFromUrl(new URLSearchParams(DESIGN_KEYS.map((k) => [k, bad])));
    assert.ok(Object.hasOwn(FIGURES, d.shape));
    const { heightmap } = drawDesign(d);
    assert.match(heightmap, /^[0-9]{1024}$/, bad);
  }
  assert.ok(sameDesign(designFromUrl(new URLSearchParams()), DEFAULT_OPTION));
});

test('a border is the outer cells alone, at its own height, and never carries the message', async () => {
  for (const [i, o] of OPTIONS.entries()) {
    const plain = drawDesign({ ...o, border: null }).heightmap;
    const d = { ...o, border: 0 };
    const { heightmap, alt } = drawDesign(d);
    const edge = (c) => c % 32 === 0 || c % 32 === 31 || c < 32 || c >= 992;
    assert.equal([...heightmap].filter((_, c) => edge(c)).length, 124);
    assert.ok([...heightmap].every((h, c) => (edge(c) ? h === '0' && alt[c] === null : h === plain[c])), `option ${i + 1}`);
  }
});

test('the space inside the figure is one height, and never carries the message', async () => {
  for (const [i, o] of OPTIONS.entries()) {
    const a = drawDesign({ ...o, clear: 9 });
    const b = drawDesign({ ...o, clear: 1 });
    const moved = [...a.heightmap].map((h, c) => (h === b.heightmap[c] ? -1 : c)).filter((c) => c >= 0);
    assert.ok(moved.length > 50, `option ${i + 1}`);
    assert.ok(moved.every((c) => a.heightmap[c] === '9' && b.heightmap[c] === '1' && a.alt[c] === null), `option ${i + 1}`);
  }
});

test('the message needs speckles between an odd and an even height', async () => {
  const none = /no room for the message/;
  await assert.rejects(sealDesign({ ...DEFAULT_OPTION, backSpeckle: null }, TEXT), none);
  await assert.rejects(sealDesign({ ...DEFAULT_OPTION, back: 2, backSpeckle: 4 }, TEXT), none);
  await assert.rejects(sealDesign({ ...DEFAULT_OPTION, back: 8, backSpeckle: 9 }, TEXT), none);
  assert.equal(cleanMessage('x'.repeat(500)).length, 101);
});
