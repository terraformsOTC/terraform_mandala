// The birthday cake on /flowers: whatever the sliders or a link say, it draws 1024 digits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAKE_DEFAULTS, CAKE_PRESETS, cakeFromUrl, cakeHeightmap, cleanCake, writeCakeUrl } from '../src/lib/birthday.js';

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
