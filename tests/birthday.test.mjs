// The birthday cake on /flowers: whatever the sliders or a link say, it draws 1024 digits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAKE_DEFAULTS, CAKE_PRESETS, cakeFromUrl, cakeGrain, cakeHeightmap, cleanCake, writeCakeUrl } from '../src/lib/birthday.js';
import { sealCake, sealKey } from '../src/lib/cakeSeal.js';
import { defaultFlowerParams, generateFlower } from '../src/lib/flowers.js';
import { findSeal } from '../src/lib/seal.js';

test('presets draw, and a link brings back the same drawing', () => {
  for (const [name, cake] of Object.entries(CAKE_PRESETS)) {
    assert.match(cakeHeightmap(cake), /^\d{1024}$/, name);
    const u = new URLSearchParams();
    writeCakeUrl(u, cake);
    assert.deepEqual(cakeFromUrl(new URLSearchParams(u.toString())), cake, name);
  }
});

test('each layer slider moves only that layer', () => {
  const before = cakeHeightmap(CAKE_DEFAULTS);
  const moved = CAKE_DEFAULTS.bands.map((_, i) => {
    const after = cakeHeightmap({ ...CAKE_DEFAULTS, bands: CAKE_DEFAULTS.bands.map((h, j) => (j === i ? 0 : h)) });
    return [...after].flatMap((d, k) => (d !== before[k] ? [k] : []));
  });
  moved.forEach((cells) => assert.ok(cells.length > 0));
  assert.equal(new Set(moved.flat()).size, moved.flat().length);
});

test('out-of-range values fall back to the defaults', () => {
  const bad = new URLSearchParams('layers=12&candle=12&near=x&gap=-1&width=9&pattern=100&low=1.5');
  assert.deepEqual(cakeFromUrl(bad), CAKE_DEFAULTS);
  assert.deepEqual(cleanCake({ bands: 'x', far: NaN, step: 0.3 }), CAKE_DEFAULTS);
  assert.deepEqual(cleanCake(null), CAKE_DEFAULTS);
});

// A cake whose background grain is too small on its own for a message, so a terrace joins in.
const GRAINY = cakeFromUrl(new URLSearchParams('layers=13572461&candle=2&heart=0&gap=4&near=6&far=2&width=0.5&rough=4&pattern=11'));

test('a message hides in the grain and reads back; the cake and its gap stay as drawn', async () => {
  const text = 'A message in a cake';
  const plain = cakeHeightmap(GRAINY);
  const a = await sealCake(GRAINY, ` ${text} `), b = await sealCake(GRAINY, text);
  assert.equal(a.heightmap, b.heightmap);
  const seal = await findSeal(a.heightmap);
  assert.deepEqual([seal.carrier, seal.mode, seal.text], ['grain', 'inscription', text]);
  assert.equal(await findSeal(plain), null);
  assert.ok(a.terraces > 0);
  const grain = cakeGrain(GRAINY, a.terraces);
  const marked = cakeHeightmap({ ...GRAINY, bands: Array(8).fill(9), candle: 9, flame: 9, heart: 9, rim: 9 });
  let moved = 0;
  [...a.heightmap].forEach((d, i) => {
    if (d === plain[i]) return;
    moved++;
    assert.notEqual(marked[i], '9');
    assert.equal(Number(d), grain[i]);
    assert.equal(Math.abs(Number(d) - Number(plain[i])), 1);
  });
  assert.equal(moved, a.changed);
});

test('a drawing without enough grain refuses a message', async () => {
  await assert.rejects(sealCake(CAKE_PRESETS.plain, 'hello'), /not enough grain/);
  await assert.rejects(sealCake(GRAINY, 'x'.repeat(101)), /not enough grain/);
});

test('a stale sealed drawing is never offered for the commit', async () => {
  const message = 'hello';
  const params = { ...defaultFlowerParams('cake'), cake: GRAINY, message };
  assert.ok(generateFlower(params).blocked);
  const sealed = { key: sealKey(GRAINY, message), ...(await sealCake(GRAINY, message)) };
  assert.deepEqual(generateFlower({ ...params, sealed }), { heightmap: sealed.heightmap });
  assert.ok(generateFlower({ ...params, sealed, message: 'hello!' }).blocked);
  assert.ok(generateFlower({ ...params, sealed, cake: { ...GRAINY, candle: 4 } }).blocked);
  assert.ok(generateFlower({ ...params, sealed: { key: sealed.key, error: 'x' } }).blocked);
  assert.deepEqual(generateFlower({ ...params, message: '  ' }), { heightmap: cakeHeightmap(GRAINY) });
});
