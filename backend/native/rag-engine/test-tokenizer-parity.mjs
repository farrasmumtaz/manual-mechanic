import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');

const require = createRequire(import.meta.url);
// Direct native module load without silent fallback
const native = require('./index.js');
const { tokens: tsTokens } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));

const edgeCases = [
  ['empty', ''],
  ['whitespace', '   \t\r\n  '],
  ['punctuation_only', '--- /// !!! @@@ ###'],
  ['indonesian', 'Tekanan dan suhu pada pompa utama turun drastis'],
  ['english', 'The Hydraulic Pump of A High-Pressure System'],
  ['mixed_case', 'KEBOCORAN Internal Pompa PS1 > 145 Bar'],
  ['numbers_single_char', 'a b c 1 2 300'],
  ['stopwords_only', 'yang dan di ke dari untuk pada atau dengan itu ini the of a'],
  ['unicode_symbols', 'suhu oli ≥ 65°C ± 2°C viskositas ISO VG 46 — 10µm'],
  ['unicode_accents_kelvin', 'précision contrôle pression hydraulique K'],
  ['duplicates', 'pompa pompa pompa tekanan tekanan'],
  ['pre_joined_underscore', 'tekanan_kerja kebocoran_internal'],
];

let checked = 0;
for (const [label, input] of edgeCases) {
  const expected = tsTokens(input);
  const actual = native.tokenize(input);
  assert.deepEqual(actual, expected, `Mismatch on edge case "${label}": ${input}`);
  checked++;
}

// 30 golden queries
const queries = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'queries.json'), 'utf8'));
for (const q of queries) {
  const expected = tsTokens(q.query);
  const actual = native.tokenize(q.query);
  assert.deepEqual(actual, expected, `Mismatch on golden query "${q.id}"`);
  checked++;
}

// 9 history fixture records
const historyFixture = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'history-fixture.json'), 'utf8'),
);
for (const h of historyFixture.records) {
  const text = `Gejala: ${h.symptoms}. Jenis gangguan: ${h.fault}. Penyebab: ${h.root_cause}. Tindakan: ${h.action}.`;
  assert.deepEqual(native.tokenize(text), tsTokens(text), `Mismatch on history record "${h.id}"`);
  checked++;
}

// All markdown manual chunks in backend/knowledge
const knowledgeDir = path.join(BACKEND_DIR, 'knowledge');
for (const f of fs.readdirSync(knowledgeDir).filter((x) => x.endsWith('.md')).sort()) {
  const raw = fs.readFileSync(path.join(knowledgeDir, f), 'utf8');
  const parts = raw.split(/^## /m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf('\n');
    const head = (nl < 0 ? p : p.slice(0, nl)).trim();
    const body = nl < 0 ? '' : p.slice(nl + 1).trim();
    const m = head.match(/^([\d.]+)\s+(.*)/);
    const chunkText = `${m ? m[2] : head}. ${body}`;
    assert.deepEqual(native.tokenize(chunkText), tsTokens(chunkText), `Mismatch on manual chunk "${f}:${head}"`);
    checked++;
  }
}

console.log(
  JSON.stringify({
    status: 'PASS',
    cases_checked: checked,
    mismatches: 0,
    node: process.version,
    platform: process.platform,
    arch: process.arch,
  }),
);
