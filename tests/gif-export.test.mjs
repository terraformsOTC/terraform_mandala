// The search that fits a GIF just under X's 15 MB (2026-12-17).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextPass } from '../src/lib/gifExporter.js';

// A parcel whose file grows with its width and frame count, as measured on real ones.
const parcel = (mbAt776, power) => ({ width, stepMs }) => mbAt776 * 1e6 * (width / 776) ** power * (80 / stepMs);

function search(bytesOf) {
  let pass = { width: 776, stepMs: 80 };
  const seen = [];
  while (pass && seen.length < 6) {
    seen.push({ ...pass, bytes: bytesOf(pass) });
    pass = nextPass(seen.at(-1));
  }
  return seen.filter((p) => p.bytes <= 15e6).sort((a, b) => b.bytes - a.bytes)[0];
}

test('light and heavy parcels both end under the limit, the heavy ones close to it', () => {
  for (const [mb, power] of [[8.5, 1.1], [9.9, 1.2], [13.1, 1.3], [14.8, 0.83], [22, 1.1], [30, 1]]) {
    const best = search(parcel(mb, power));
    assert.ok(best, `${mb} MB found no fit`);
    if (mb > 13) assert.ok(best.bytes > 13.5e6, `${mb} MB left room: ${best.bytes}`);
    else assert.equal(best.width, 886);
  }
});

test('never wider than 1280 px of height allows, nor narrower than the live preview', () => {
  assert.equal(nextPass({ width: 886, stepMs: 60, bytes: 5e6 }), null);
  assert.equal(nextPass({ width: 776, stepMs: 80, bytes: 1e6 }).width, 886);
  assert.equal(nextPass({ width: 400, stepMs: 80, bytes: 90e6 }).width, 388);
  assert.equal(nextPass({ width: 388, stepMs: 80, bytes: 90e6 }), null);
});
