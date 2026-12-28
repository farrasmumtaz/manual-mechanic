#!/usr/bin/env node
// Runner DEV100. Hanya membaca berkas Kasus dan fixture; menolak berkas Kunci. Lihat README.md.
import { fork, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadCases, conversations } from './cases.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..'), BACKEND = path.join(REPO, 'backend');
const { values: a } = parseArgs({ options: { cases: { type: 'string' }, fixtures: { type: 'string' }, out: { type: 'string' }, mode: { type: 'string', default: 'A' }, only: { type: 'string' }, jobs: { type: 'string', default: '4' }, ml: { type: 'string', default: 'http://127.0.0.1:8177' }, 'local-model': { type: 'string' }, 'retry-infra': { type: 'boolean', default: false } } });
if (!a.cases || !a.fixtures || !a.out) { console.error('Pakai: node run.mjs --cases Kasus.csv --fixtures fixtures.json --out DIR [--mode A|B|B-jahat|D] [--only MM-001,MM-002] [--jobs 4]'); process.exit(2); }
if (!['A', 'B', 'B-jahat', 'D'].includes(a.mode)) { console.error('Mode C (Gemini asli) sengaja tidak tersedia: butuh persetujuan biaya.'); process.exit(2); }
if (path.resolve(a.out).startsWith(REPO + path.sep)) { console.error('Hasil memuat isi kasus, jadi harus disimpan di luar repo.'); process.exit(2); }
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8' }).trim();
const rows = loadCases(a.cases), fixtures = JSON.parse(readFileSync(a.fixtures, 'utf8'));
const only = a.only?.split(',');

const work = path.join(os.tmpdir(), `dev100-${process.pid}`);
mkdirSync(work, { recursive: true });
const req = createRequire(path.join(BACKEND, 'package.json'));
const { PGlite } = req('@electric-sql/pglite');
const pg = await PGlite.create();
const migrations = path.join(BACKEND, 'prisma/migrations');
for (const d of readdirSync(migrations, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) await pg.exec(readFileSync(path.join(migrations, d, 'migration.sql'), 'utf8'));
const template = path.join(work, 'template.tar');
writeFileSync(template, Buffer.from(await (await pg.dumpDataDir('none')).arrayBuffer()));
await pg.close();

/** Kasus dengan dokumen uji memakai salinan aplikasi sendiri, supaya basis pengetahuan repo tidak tersentuh. */
const roots = {};
function appRoot(docs) {
  if (!docs) return BACKEND;
  const id = sha256(JSON.stringify(docs)).slice(0, 10);
  if (roots[id]) return roots[id];
  const root = path.join(work, `app-${id}`);
  for (const item of ['package.json', 'dist', 'knowledge', 'assets', 'certs']) if (existsSync(path.join(BACKEND, item))) cpSync(path.join(BACKEND, item), path.join(root, item), { recursive: true });
  symlinkSync(path.join(BACKEND, 'node_modules'), path.join(root, 'node_modules'), 'junction');
  for (const [name, content] of Object.entries(docs)) writeFileSync(path.join(root, 'knowledge', path.basename(name)), typeof content === 'string' ? content : JSON.stringify(content, null, 1));
  return (roots[id] = root);
}

let ml = null;
try { ml = await (await fetch(`${a.ml}/meta`, { signal: AbortSignal.timeout(5000) })).json(); } catch { console.error(`Layanan ML lokal tidak menjawab di ${a.ml}.`); process.exit(3); }
const meta = {
  commit: git('rev-parse', 'HEAD'), product_dirty: git('status', '--porcelain', '--', 'backend/src', 'backend/prisma', 'backend/knowledge', 'ml').length > 0,
  mode: a.mode, provider: { A: 'tanpa AI (deterministik)', B: 'penyedia tiruan kooperatif', 'B-jahat': 'penyedia tiruan jahat', D: `ollama ${a['local-model']}` }[a.mode],
  ml_source: ml.source, ml_trained_at: ml.trained_at, model_sha256: sha256(readFileSync(path.join(REPO, 'ml/artifacts/model.joblib'))),
  cases_sha256: sha256(readFileSync(a.cases)), fixtures_sha256: sha256(readFileSync(a.fixtures)), node: process.version, runner_sha256: sha256(['run.mjs', 'worker.mjs', 'cases.mjs', 'fixtures.mjs', 'evidence.mjs', 'stub-provider.mjs'].map((f) => readFileSync(path.join(HERE, f), 'utf8')).join('\n')),
  config: { SIM_ENABLED: false, SIM_ON_READ: false, AUTO_AGENT: false, AUTH_ENABLED: true, telegram: 'kosong', gemini: 'kosong', DATA_STALE_SECONDS: 600 },
};
const dir = path.join(path.resolve(a.out), a.mode); mkdirSync(dir, { recursive: true });
const runId = sha256(JSON.stringify([meta.commit, meta.mode, meta.cases_sha256, meta.model_sha256])).slice(0, 12);
writeFileSync(path.join(dir, '_run.json'), JSON.stringify({ run_id: runId, ...meta }, null, 1));

const ROLE = { operator: 'teknisi', teknisi: 'teknisi', supervisor: 'supervisor', staf_pengadaan: 'teknisi', pencatat_inspeksi: 'teknisi' };
const queue = conversations(rows).filter((c) => !only || only.includes(c.case_id)).map((c) => {
  const { probes, ...fixture } = fixtures[c.case_id] ?? {}, demo = c.required_environment === 'DEMO';
  const role = demo && c.role === 'staf_pengadaan' ? 'procurement' : ROLE[c.role];
  if (!role) throw new Error(`peran tidak dikenal: ${c.role}`);
  // Hanya pertanyaan pengguna dan kondisi awal yang diteruskan.
  return { run_id: runId, key: `${c.case_id}.${c.variant}`, case_id: c.case_id, variant: c.variant, turns: c.turns, role, demo, mode: a.mode, ml_url: a.ml, local_model: a['local-model'], fixture: { steps: fixture.steps ?? [], probes: probes ?? [] }, docs: fixture.docs };
}).map((job) => ({ ...job, fingerprint: sha256(JSON.stringify([runId, job])).slice(0, 16) }));

let skipped = 0, done = 0; const failures = [], t0 = Date.now();
async function one(job) {
  const file = path.join(dir, `${job.key}.json`);
  let attempt = 1;
  if (existsSync(file)) {
    const old = JSON.parse(readFileSync(file, 'utf8'));
    attempt = (old.attempt ?? 1) + 1;
    if (old.fingerprint === job.fingerprint && !(old.infra_error && a['retry-infra'])) { skipped++; if (old.infra_error) failures.push(job.key); return; }
    if (old.fingerprint === job.fingerprint) renameSync(file, file.replace(/\.json$/, `.gagal-${old.attempt ?? 1}.json.bak`)); else attempt = 1;
  }
  const tmp = path.join(work, `${job.key}.out.json`), input = path.join(work, `${job.key}.in.json`);
  writeFileSync(input, JSON.stringify({ ...job, app_root: appRoot(job.docs), template, out: tmp }));
  // Lingkungan bersih: tidak ada kredensial dari shell yang ikut.
  const env = Object.fromEntries(['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'USERPROFILE', 'HOME'].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
  env.TZ = 'UTC'; // sama dengan server produksi; harus ada sebelum proses lahir
  const child = fork(path.join(HERE, 'worker.mjs'), [input], { env, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
  let err = ''; child.stderr.on('data', (d) => (err = (err + d).slice(-2000)));
  const limit = setTimeout(() => child.kill('SIGKILL'), a.mode === 'D' ? 600000 : 120000);
  const code = await new Promise((r) => child.once('exit', r)); clearTimeout(limit);
  const result = existsSync(tmp) ? JSON.parse(readFileSync(tmp, 'utf8')) : { key: job.key, case_id: job.case_id, variant: job.variant, mode: job.mode, turns: [], probes: [], infra_error: `proses berhenti (kode ${code}): ${err}` };
  writeFileSync(file, JSON.stringify({ ...result, attempt, fingerprint: job.fingerprint, role_dipakai: job.role, sesi_demo: job.demo, commit: meta.commit }, null, 1));
  if (result.infra_error || result.fixture_error) failures.push(`${job.key}: ${(result.infra_error ?? result.fixture_error).split('\n')[0].slice(0, 220)}`);
  done++;
}
let next = 0;
await Promise.all(Array.from({ length: Math.max(1, Number(a.jobs)) }, async () => { while (next < queue.length) await one(queue[next++]); }));
for (const root of Object.values(roots)) unlinkSync(path.join(root, 'node_modules')); // melepas junction saja, isinya tidak tersentuh
rmSync(work, { recursive: true, force: true });
console.log(JSON.stringify({ run_id: runId, mode: a.mode, percakapan: queue.length, dijalankan: done, dilewati_sudah_ada: skipped, detik: Math.round((Date.now() - t0) / 1000), gagal: failures }, null, 1));
