// The permanent link of one drawing: /seal/decode/<parcel>/<block>.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const decoder = fs.readFileSync(new URL('../src/components/SealDecoder.js', import.meta.url), 'utf8');

test('the decoder takes a parcel/block pair, its link, and nothing that looks like digits or a parcel', () => {
  const re = new RegExp(decoder.match(/const past = \/(.+)\/\.exec\(v\);/)[1]);
  assert.deepEqual(re.exec('1955/26650344').slice(1), ['1955', '26650344']);
  assert.deepEqual(re.exec('https://www.terraformmandala.xyz/seal/decode/1955/26650344').slice(1), ['1955', '26650344']);
  for (const bad of ['1955', '1955/2', '12345/26650344', '1955/26650344/x', '0'.repeat(1024)]) assert.equal(re.exec(bad), null);
});
