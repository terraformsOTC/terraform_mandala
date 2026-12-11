import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { parseTokenUriJson } = await import(path.join(ROOT, 'src/lib/tokenUriJson.js'));
const { clientIp, rateLimit } = await import(path.join(ROOT, 'src/lib/rateLimit.js'));
const seal = await import(path.join(ROOT, 'src/lib/seal.js'));
const { parseClassAnimations, parseIsBold } = await import(path.join(ROOT, 'src/lib/canvasRenderer.js'));

test('parseTokenUriJson handles valid JSON and post-2026-12-17 unescaped v2 animation_url', () => {
  const clean = JSON.stringify({ name: 'Parcel #1', image: 'data:image/svg+xml;base64,abc', attributes: [] });
  assert.deepEqual(parseTokenUriJson(clean), { name: 'Parcel #1', image: 'data:image/svg+xml;base64,abc', attributes: [] });

  const broken = '{"name":"Level 1","image":"data:image/svg+xml;base64,abc","animation_url":"<!DOCTYPE html><html lang="en"><body><div class="r">x</div></body></html>","attributes":[{"trait_type":"Zone","value":"[BOSS]"}]}';
  assert.throws(() => JSON.parse(broken));
  const parsed = parseTokenUriJson(broken);
  assert.equal(parsed.name, 'Level 1');
  assert.equal(parsed.image, 'data:image/svg+xml;base64,abc');
  assert.equal(parsed.attributes[0].value, '[BOSS]');
  assert.match(parsed.animation_url, /^<!DOCTYPE html>.*<\/html>$/);

  assert.throws(() => parseTokenUriJson('{"broken": }'));
});

test('rateLimit clientIp resists leftmost XFF spoofing and enforces max key cap', () => {
  const mkReq = (hdrs) => ({ headers: new Headers(hdrs) });
  assert.equal(clientIp(mkReq({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2', 'x-real-ip': '9.9.9.9' })), '9.9.9.9');
  assert.equal(clientIp(mkReq({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' })), '2.2.2.2');
  assert.equal(clientIp(mkReq({ 'x-vercel-forwarded-for': '3.3.3.3, 4.4.4.4' })), '4.4.4.4');

  const key = `test-limit-${Date.now()}`;
  assert.equal(rateLimit(key, { max: 2, windowMs: 60_000 }).limited, false);
  assert.equal(rateLimit(key, { max: 2, windowMs: 60_000 }).limited, false);
  assert.equal(rateLimit(key, { max: 2, windowMs: 60_000 }).limited, true);
});

test('seal.js decodes and verifies every published vector in public/seal/vectors.json', async () => {
  const vectors = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/seal/vectors.json'), 'utf8'));
  assert.ok(vectors.length >= 8);
  for (const v of vectors) {
    const found = await seal.findSeal(v.heightmap);
    assert.ok(found, `failed to find seal for ${v.carrier || 'digit'}/${v.mode}`);
    assert.equal(found.mode, v.mode);
    if (v.mode === 'inscription') {
      assert.equal(found.text, v.text);
    } else if (v.mode === 'sealed') {
      assert.equal(await seal.openSeal(found, v.secret), v.text);
    } else if (v.mode === 'commitment') {
      assert.equal(await seal.verifyCommitment(found, { text: v.text }, v.salt), true);
      assert.equal(await seal.verifyCommitment(found, { text: v.text + '!' }, v.salt), false);
    } else if (v.mode === 'hash') {
      assert.equal(await seal.verifyHash(found, { text: v.text }), true);
      assert.equal(await seal.verifyHash(found, { text: v.text + '!' }), false);
    } else if (v.mode === 'list') {
      for (let i = 0; i < v.item_tokens.length; i++) {
        const res = await seal.verifyListItem(found, v.item_tokens[i]);
        assert.equal(res.ok, true);
        assert.equal(res.index, i);
        assert.equal(res.text, v.items[i]);
      }
    }
  }
});

test('repo rules: public/seal/seal.mjs matches src/lib/seal.js and no raw JSON.parse on tokenURI', () => {
  const srcSeal = fs.readFileSync(path.join(ROOT, 'src/lib/seal.js'), 'utf8');
  const pubSeal = fs.readFileSync(path.join(ROOT, 'public/seal/seal.mjs'), 'utf8');
  assert.equal(pubSeal, srcSeal, 'public/seal/seal.mjs drifted from src/lib/seal.js');

  const route = fs.readFileSync(path.join(ROOT, 'src/app/api/image/[tokenId]/route.js'), 'utf8');
  assert.match(route, /parseTokenUriJson/, 'image route must use parseTokenUriJson (Dec 17, 2026 v2 tokenURI JSON breakage)');
  assert.doesNotMatch(route, /JSON\.parse\s*\(/, 'image route must not call raw JSON.parse on tokenURI');
});

test('canvasRenderer parses Hyper/stepped-Pulse steps(1) animations and bold biomes', () => {
  const hyperCss = '.b{animation:x 300ms 0ms steps(1) infinite;}.c{animation:x 300ms 42ms steps(1) infinite;}';
  assert.deepEqual(parseClassAnimations(hyperCss), {
    b: { dur: 300, delay: 0, timing: 'steps', direction: 'normal' },
    c: { dur: 300, delay: 42, timing: 'steps', direction: 'normal' },
  });

  const flowCss = '.b{animation:x 8000ms 2000ms linear alternate both infinite;}';
  assert.deepEqual(parseClassAnimations(flowCss), {
    b: { dur: 8000, delay: 2000, timing: 'linear', direction: 'alternate' },
  });

  assert.equal(parseIsBold('.r{padding:24px;font-size:18px;font-weight:bold;}'), true);
  assert.equal(parseIsBold('.r{padding:24px;font-size:12px;}'), false);
});
