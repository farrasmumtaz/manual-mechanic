// Uses previously validated metadata export; never opens PDFs or preprocesses a corpus.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { C3DiskStore } = require('../dist/rag/c3-disk-store.js');
const { fileHash } = require('../dist/rag/index-files.js');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return [a.slice(2, i), a.slice(i + 1)]; }));
if (!args.corpus || !args.out) throw Error('Required --corpus=... --out=...');
const out = path.resolve(args.out), source = path.resolve(args.corpus);
for (let p = out; ; p = path.dirname(p)) {
  if (fs.existsSync(path.join(p, '.git'))) throw Error('OUTPUT_INSIDE_GIT');
  if (p === path.dirname(p)) break;
}
if (out === path.dirname(source) || fs.existsSync(out)) throw Error('UNSAFE_OR_EXISTING_DESTINATION');
const pending = out + '.pending-' + process.pid;
fs.mkdirSync(pending, { recursive: true });
const manifest = C3DiskStore.build(source, path.join(pending, 'engine'), 2 * 1024 ** 3, args.limit ? Number(args.limit) : Infinity,
  measurement => console.log(JSON.stringify({ progress: measurement })));
fs.writeFileSync(path.join(pending, 'corpus-manifest.json'), JSON.stringify({ version: 1, storage: 'sqlite-c3',
  chunks: manifest.chunks, scientific_chunks: manifest.scientific_chunks, scientific_documents: manifest.scientific_documents,
  manual_chunks: manifest.chunks - manifest.scientific_chunks, memory_budget_bytes: 2 * 1024 ** 3,
  engine_manifest_sha256: fileHash(path.join(pending, 'engine/manifest.json')), build_ms: manifest.build_ms,
  peak_rss_bytes: manifest.peak_rss_bytes, profiles: manifest.profiles }, null, 2));
fs.renameSync(pending, out);
console.log(JSON.stringify(manifest));
