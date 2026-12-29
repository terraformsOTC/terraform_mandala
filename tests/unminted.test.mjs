import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  parseParcelId,
  parseUnmintedCoords,
  isUnmintedSlug,
  isMintedTokenId,
  formatParcelHeading,
} from '../src/lib/parcelId.js';
import { patchV2Template, patchV0Template } from '../src/lib/unmintedPatch.js';
import { parseClassAnimations, parseIsBold, parseBaseFontPx } from '../src/lib/canvasRenderer.js';

const v2Fixture = JSON.parse(
  fs.readFileSync(new URL('fixtures/parcels/9052-v2.json', import.meta.url), 'utf8'),
);
const v0Fixture = JSON.parse(
  fs.readFileSync(new URL('fixtures/parcels/9052-v0.json', import.meta.url), 'utf8'),
);

const UNMINTED_1_0_3 = {
  traits: {
    id: 1, level: 1, x: 0, y: 3, biome: 35, zone: 'Kairo', chroma: 'Hyper', seed: 6664,
  },
  animData: {
    colors: {
      a: '#ffe596', b: '#ffad3b', c: '#ffad3b', d: '#c57938', e: '#c57938',
      f: '#975330', g: '#975330', h: '#574729', i: '#574729', bg: '#313638',
    },
    chars: { a: '🏔', b: '█', c: '█', d: '█', e: '█', f: '█', g: '█', h: '█', i: '🏔' },
    fontSize: 24,
    fontWeight: 'bold',
    easing: 'steps(1)',
    animClasses: [
      { cls: 'b', duration: 300, delay: 0 },
      { cls: 'c', duration: 300, delay: 42 },
      { cls: 'd', duration: 300, delay: 84 },
      { cls: 'e', duration: 300, delay: 126 },
      { cls: 'f', duration: 300, delay: 168 },
      { cls: 'g', duration: 300, delay: 210 },
      { cls: 'h', duration: 300, delay: 252 },
    ],
  },
};

const UNMINTED_PULSE_LINEAR = {
  traits: {
    id: 10, level: 3, x: 0, y: 7, biome: 0, zone: '[BLOOD]', chroma: 'Pulse', seed: 5723,
  },
  animData: {
    colors: {
      a: '#ff0000', b: '#ff0000', c: '#ff0000', d: '#ff0000', e: '#ff0000',
      f: '#ff0000', g: '#ff0000', h: '#ff0000', i: '#ff0000', bg: '#111111',
    },
    chars: { a: '█', b: '█', c: '█', d: '█', e: '█', f: '█', g: '█', h: '█', i: '█' },
    fontSize: 27,
    fontWeight: 'bold',
    easing: 'linear alternate both',
    animClasses: [
      { cls: 'b', duration: 800, delay: 0 },
      { cls: 'c', duration: 800, delay: 114 },
    ],
  },
};

test('parseParcelId parses minted IDs, coordinate strings, and legacy 9912–11104 fallbacks', () => {
  assert.deepEqual(parseParcelId('1955'), {
    kind: 'minted', tokenId: 1955, value: 1955, param: '1955', isUnminted: false,
  });
  assert.deepEqual(parseParcelId('1-0-3'), {
    kind: 'unminted-coords', level: 1, x: 0, y: 3, slug: '1-0-3', key: '1/0/3',
    value: '1-0-3', param: '1-0-3', isUnminted: true,
  });
  assert.deepEqual(parseParcelId('Level 1 at {0, 3}'), {
    kind: 'unminted-coords', level: 1, x: 0, y: 3, slug: '1-0-3', key: '1/0/3',
    value: '1-0-3', param: '1-0-3', isUnminted: true,
  });
  assert.deepEqual(parseParcelId('9912'), {
    kind: 'unminted-legacy', tokenId: 9912, unmintedId: 1, value: 9912, param: '9912', isUnminted: true,
  });
  assert.equal(parseParcelId('1-4-0'), null);
  assert.equal(parseParcelId('11105'), null);
  assert.equal(parseUnmintedCoords('L13/X36/Y44')?.slug, '13-36-44');
  assert.equal(isUnmintedSlug('1-0-3'), true);
  assert.equal(isUnmintedSlug('01-0-3'), false);
  assert.equal(isMintedTokenId(1955), true);
  assert.equal(isMintedTokenId('1-0-3'), false);
  assert.equal(isMintedTokenId(9912), false);
});

test('formatParcelHeading renders Level L at {x, y} (unminted) for unminted parcels', () => {
  assert.equal(
    formatParcelHeading({ isUnminted: true, level: 1, x: 0, y: 3, tokenId: '1-0-3' }),
    'Level 1 at {0, 3} (unminted)',
  );
  assert.equal(formatParcelHeading({ isUnminted: false, tokenId: 1955 }), '#1955');
});

test('patchV2Template and patchV0Template apply exact easing, animClasses, font-size, and bold weight', () => {
  for (const [label, html] of [
    ['v2', patchV2Template(v2Fixture.html, UNMINTED_1_0_3)],
    ['v0', patchV0Template(v0Fixture.html, UNMINTED_1_0_3)],
  ]) {
    const anims = parseClassAnimations(html);
    assert.deepEqual(anims.b, { dur: 300, delay: 0, timing: 'steps', direction: 'normal' }, `${label} .b`);
    assert.deepEqual(anims.h, { dur: 300, delay: 252, timing: 'steps', direction: 'normal' }, `${label} .h`);
    assert.equal(parseIsBold(html), true, `${label} bold`);
    assert.equal(parseBaseFontPx(html), 24, `${label} fontSize`);
    assert.ok(!html.includes('linear alternate both'), `${label} must not retain template linear rule`);
  }

  const pulseV2 = patchV2Template(v2Fixture.html, UNMINTED_PULSE_LINEAR);
  const pulseAnims = parseClassAnimations(pulseV2);
  assert.deepEqual(pulseAnims.b, { dur: 800, delay: 0, timing: 'linear', direction: 'alternate' });
  assert.deepEqual(pulseAnims.c, { dur: 800, delay: 114, timing: 'linear', direction: 'alternate' });
  assert.equal(parseBaseFontPx(pulseV2), 27);
  assert.ok(pulseV2.includes("let ZONE='[BLOOD]'"), 'bracketed zone names must be preserved');
});
