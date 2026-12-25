import test from 'node:test';
import assert from 'node:assert/strict';
import { PART_KEYS, drawParts, partHeightsFromUrl, partsFromParam, partsToParam, writePartHeights } from '../src/lib/dreamParts.js';
import { drawingToParam } from '../src/lib/dreamLink.js';

const at = (r, c) => r * 32 + c;
// a 5 x 9 box with an outline, clear of the edges
const BOX = Array.from({ length: 1024 }, (_, i) => {
  const r = Math.floor(i / 32), c = i % 32;
  if (r < 10 || r > 18 || c < 12 || c > 16) return '0';
  return r === 10 || r === 18 || c === 12 || c === 16 ? '8' : '1';
}).join('');
const SET = { back: 3, edge: 0, gap: 9, outline: 8, from: 1, to: 7, shift: 0 };

test('each part takes its own height', () => {
  const hm = drawParts(BOX, SET);
  assert.match(hm, /^\d{1024}$/);
  assert.equal(hm[at(0, 5)] + hm[at(31, 31)] + hm[at(20, 0)], '000');
  assert.equal(hm[at(9, 11)] + hm[at(19, 17)] + hm[at(14, 11)], '999');
  assert.equal(hm[at(8, 11)] + hm[at(20, 17)] + hm[at(1, 1)], '333');
  assert.equal(hm[at(10, 12)] + hm[at(18, 16)], '88');
  assert.deepEqual([17, 16, 15, 14, 13, 12, 11].map((r) => hm[at(r, 14)]), [...'1234567'].map((_, k) => String(1 + ((31 - 17 + k) % 7))));
});

test('a border or the outline can be off, and the inside can climb down, shift or stay one height', () => {
  const off = drawParts(BOX, { ...SET, edge: null, gap: null, outline: null });
  assert.equal(off[0] + off[at(9, 12)], '33');
  assert.equal(off[at(14, 12)], off[at(14, 14)]);
  const row = (set) => [17, 16, 15].map((r) => drawParts(BOX, { ...SET, ...set })[at(r, 14)]).join('');
  assert.equal(row({}), '123');
  assert.equal(row({ from: 7, to: 1 }), '765');
  assert.equal(row({ shift: 2 }), '345');
  assert.equal(row({ from: 5, to: 5, shift: 9 }), '555');
  for (let from = 0; from <= 9; from++) for (let to = 0; to <= 9; to++) assert.match(drawParts(BOX, { ...SET, from, to, shift: 9 }), /^\d{1024}$/);
});

test('a link brings back the drawing and every height', () => {
  for (const heights of [SET, { ...SET, back: 9, edge: null, gap: null, outline: null, from: 7, to: 0, shift: 9 }]) {
    const params = new URLSearchParams({ parts: partsToParam(BOX) });
    writePartHeights(params, heights);
    const back = new URLSearchParams(params.toString());
    assert.equal(partsFromParam(back.get('parts')), BOX);
    assert.deepEqual(partHeightsFromUrl(back), heights);
  }
});

test('anything else in a link is refused or falls back', () => {
  for (const bad of [null, '', partsToParam(BOX).slice(1), drawingToParam('0'.repeat(1024)), drawingToParam('2'.repeat(1024))]) assert.equal(partsFromParam(bad), null);
  const d = partHeightsFromUrl(new URLSearchParams('back=off&edge=10&gap=x&from=-1&to=&shift=99'));
  assert.deepEqual(d, partHeightsFromUrl(new URLSearchParams()));
  assert.deepEqual(Object.keys(d), PART_KEYS);
});
