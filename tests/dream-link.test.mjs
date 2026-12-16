import test from 'node:test';
import assert from 'node:assert/strict';
import { drawingFromParam, drawingFromText, drawingToParam } from '../src/lib/dreamLink.js';

const made = (f) => Array.from({ length: 1024 }, (_, i) => f(i)).join('');
const DRAWINGS = {
  zeros: made(() => 0),
  empty: made(() => 9),
  'leading zeros': made((i) => (i < 700 ? 0 : i % 10)),
  mixed: made((i) => (i * i + 7 * i) % 10),
};

test('a drawing comes back from its link digit for digit', () => {
  for (const [name, hm] of Object.entries(DRAWINGS)) {
    const p = drawingToParam(hm);
    assert.match(p, /^[A-Za-z0-9_-]{567}$/, name);
    assert.equal(new URLSearchParams(`d=${p}`).get('d'), p, name);
    assert.equal(drawingFromParam(p), hm, name);
  }
});

test('anything else is refused', () => {
  const p = drawingToParam(DRAWINGS.empty);
  for (const bad of [null, undefined, '', 'a b', 'é', p.slice(0, -1), `${p}A`, '_'.repeat(567), `${p.slice(1)}%`]) assert.equal(drawingFromParam(bad), null);
  assert.throws(() => drawingToParam('123'));
  assert.throws(() => drawingToParam(DRAWINGS.empty.replace('9', 'x')));
});

test('pasted digits may be broken into lines', () => {
  const hm = DRAWINGS.mixed;
  assert.equal(drawingFromText(`\n${hm.match(/.{32}/g).join('\r\n')} `), hm);
  assert.equal(drawingFromText(hm.slice(1)), null);
  assert.equal(drawingFromText(`${hm.slice(1)}x`), null);
});
