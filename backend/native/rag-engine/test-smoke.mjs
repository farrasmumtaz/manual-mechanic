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

console.log(
  JSON.stringify({
    status: 'PASS',
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    engineVersion: native.engineVersion(),
  }),
);
