import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const native = require('./index.js');

assert.equal(native.add(2, 3), 5);
assert.equal(native.add(-4, 10), 6);
assert.ok(native.engineVersion().startsWith('manualmechanic-rag-engine-poc/'));
assert.equal(native.normalizeLabel('  Pump-01  '), 'pump-01');
assert.deepEqual(native.splitKeywords('pump cooler valve'), ['pump', 'cooler', 'valve']);
assert.equal(native.validateNonEmpty('  ok  '), 'ok');

assert.throws(
  () => native.validateNonEmpty('   '),
  (err) => err instanceof Error && err.message.includes('Input cannot be empty'),
);

assert.deepEqual(native.tokenize('Tekanan dan suhu pada pompa'), [
  'tekanan',
  'suhu',
  'pompa',
  'tekanan_suhu',
  'suhu_pompa',
]);
assert.deepEqual(native.tokenize(''), []);
assert.deepEqual(native.tokenize('yang dan di the of a'), []);

const idx = new native.NativeRagIndex();
const stats = idx.buildIndex([
  { id: 'c1', text: 'Tekanan pompa PS1 turun drastis' },
  { id: 'c2', text: 'Pendingin oli kotor suhu tinggi' },
]);
assert.equal(stats.chunkCount, 2);
assert.ok(stats.vocabularySize > 0);
assert.equal(idx.docFrequency('pompa'), 1);
assert.ok(idx.idfValue('pompa') > 1.0);
assert.ok(idx.docNorm('c1') > 1.0);
assert.ok(idx.queryVector('pompa').norm > 0);

const hits = idx.search('tekanan pompa', ['c1', 'c2'], 3);
assert.equal(hits.length, 1);
assert.equal(hits[0].id, 'c1');
assert.ok(hits[0].score > 0.01);
assert.deepEqual(idx.search('tekanan pompa', ['c2'], 3), []);
assert.deepEqual(idx.search('tekanan pompa', [], 3), []);
assert.deepEqual(idx.search('tekanan pompa', ['c1'], 0), []);
assert.throws(() => idx.search('pompa', ['invalid-id'], 3), /Invalid eligible chunk ID/);
assert.throws(() => idx.search('pompa', ['c1', 'c1'], 3), /Duplicate eligible chunk ID/);

const emptyStats = idx.buildIndex([]);
assert.equal(emptyStats.chunkCount, 0);
assert.equal(idx.queryVector('pompa').norm, 1.0);

console.log(
  JSON.stringify({
    status: 'PASS',
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    engineVersion: native.engineVersion(),
  }),
);
