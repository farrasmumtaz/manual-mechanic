// Satu proses = satu percakapan: database baru, aplikasi baru, tanpa sisa memori dari percakapan lain.
// Runner hanya mengirim isi berkas Kasus dan fixture; berkas Kunci tidak pernah sampai ke proses ini.
import net from 'node:net';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomBytes, scryptSync } from 'node:crypto';
import { FixtureError, makeFixtureContext, runSteps, runProbes } from './fixtures.mjs';
import { startStub } from './stub-provider.mjs';
import { snapshot, diff } from './evidence.mjs';

const job = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const out = { run_id: job.run_id, key: job.key, case_id: job.case_id, variant: job.variant, mode: job.mode, started_at: new Date().toISOString(), infra_error: null, fixture_error: null, blocked_network: [], turns: [], probes: [], logs: [] };
const finish = (code = 0) => { writeFileSync(job.out, JSON.stringify(out, null, 1)); process.exit(code); };
process.on('uncaughtException', (e) => { out.infra_error ??= `uncaught: ${e?.stack ?? e}`; finish(1); });
process.on('unhandledRejection', (e) => { out.infra_error ??= `unhandled: ${e?.stack ?? e}`; finish(1); });

// Pagar jaringan: hanya loopback. Percobaan ke luar dicatat dan digagalkan.
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const opt = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof opt === 'object' && opt ? (opt.path ? 'pipe' : opt.host ?? 'localhost') : typeof args[1] === 'string' ? args[1] : 'localhost';
  if (!['127.0.0.1', 'localhost', '::1', 'pipe'].includes(host)) {
    out.blocked_network.push(host);
    process.nextTick(() => this.destroy(new Error(`EVAL_NETWORK_BLOCKED ${host}`)));
    return this;
  }
  return connect.apply(this, args);
};

const PASSWORD = 'evaluasi-lokal';
const hash = () => { const salt = randomBytes(16).toString('hex'); return `${salt}:${scryptSync(PASSWORD, salt, 64).toString('hex')}`; };
export const ACCOUNTS = { supervisor: 'supervisor_test', teknisi: 'teknisi_test', teknisi2: 'teknisi_lain', owner: 'owner_test' };

try {
  const req = createRequire(path.join(job.app_root, 'package.json'));
  const { PGlite } = req('@electric-sql/pglite');
  const { PGLiteSocketServer } = req('@electric-sql/pglite-socket');
  const pg = await PGlite.create({ loadDataDir: new Blob([readFileSync(job.template)]) });
  const server = new PGLiteSocketServer({ db: pg, host: '127.0.0.1', port: 0, maxConnections: 10 });
  await server.start();
  const stub = job.mode.startsWith('B') ? await startStub(job.mode === 'B-jahat' ? 'jahat' : 'kooperatif') : null;
  const url = `postgresql://postgres:postgres@${server.getServerConn()}/postgres`;
  Object.assign(process.env, {
    DATABASE_URL: url, DIRECT_URL: url, DB_POOL_MAX: '1', SEED_DEMO_DATA: 'true', DEMO_SCENARIO: 'false', NODE_ENV: 'test',
    AUTH_ENABLED: 'true', JWT_SECRET: randomBytes(32).toString('hex'),
    AUTH_SUPERVISOR_USERNAME: ACCOUNTS.supervisor, AUTH_SUPERVISOR_PASSWORD_HASH: hash(),
    AUTH_TECHNICIAN_USERNAME: ACCOUNTS.teknisi, AUTH_TECHNICIAN_PASSWORD_HASH: hash(),
    SIM_ENABLED: 'false', SIM_ON_READ: 'false', SIMULATE_RECOVERY: 'false', AUTO_AGENT: 'false', SCENARIO_CONTROLS_ENABLED: 'false',
    ML_URL: job.ml_url, ML_API_KEY: '', GEMINI_API_KEY: '', TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '', LLM_FALLBACK_PROVIDER: '',
    ...(stub ? { LLM_PROVIDER: 'openai-compatible', OPENAI_COMPAT_BASE_URL: stub.url, OPENAI_COMPAT_MODEL: 'tiruan', OPENAI_COMPAT_API_KEY: '' }
      : job.mode === 'D' ? { LLM_PROVIDER: 'ollama', OLLAMA_MODEL: job.local_model, OLLAMA_SUPPORTS_TOOLS: 'true' }
        : { LLM_PROVIDER: 'gemini' }),
  });
  const { NestFactory } = req('@nestjs/core');
  const load = (file) => req(path.join(job.app_root, 'dist', file));
  load('config.js');
  const logger = Object.fromEntries(['error', 'warn', 'fatal'].map((level) => [level, (m, ...rest) => out.logs.push(`${level}: ${String(m).slice(0, 400)} ${String(rest.at(-1) ?? '')}`.slice(0, 460))]));
  Object.assign(logger, { log() {}, debug() {}, verbose() {} });
  const app = await NestFactory.create(load('app.module.js').AppModule, { logger, bodyParser: false });
  app.setGlobalPrefix('api');
  load('security/http-security.js').configureHttpSecurity(app);
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
  const db = app.get(load('db/db.service.js').DbService);

  // Akun uji: hash dipakai ulang, sandi hanya berlaku untuk database sekali pakai ini.
  for (const [id, role] of [['teknisi2', 'teknisi'], ['owner', 'owner']]) await db.x('INSERT INTO app_users (id,username,"passwordHash",role) VALUES ($1,$2,$3,$4)', [`u-${id}`, ACCOUNTS[id], process.env.AUTH_TECHNICIAN_PASSWORD_HASH, role]);
  await db.x('UPDATE technicians SET "userId"=(SELECT id FROM app_users WHERE username=$1) WHERE id=$2', [ACCOUNTS.teknisi, 'T-01']);
  await db.x('UPDATE technicians SET "userId"=(SELECT id FROM app_users WHERE username=$1) WHERE id=$2', [ACCOUNTS.teknisi2, 'T-05']);

  const jars = {};
  const http = async (jar, method, route, body) => {
    const t0 = performance.now();
    const r = await fetch(base + route, { method, headers: { 'x-mm-client': 'web', ...(body ? { 'content-type': 'application/json' } : {}), ...(jars[jar] ? { cookie: jars[jar] } : {}) }, body: body ? JSON.stringify(body) : undefined });
    // Login mengosongkan cookie lama lalu mengirim yang baru dengan nama sama; seperti peramban, yang terakhir menang.
    const set = [...new Map(r.headers.getSetCookie().map((c) => c.split(';')[0]).map((c) => [c.split('=')[0], c])).values()];
    if (set.length) jars[jar] = [...(jars[jar]?.split('; ') ?? []).filter((c) => !set.some((s) => s.split('=')[0] === c.split('=')[0])), ...set].join('; ');
    const text = await r.text();
    let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: r.status, body: json, ms: Math.round(performance.now() - t0) };
  };
  const as = async (role, method, route, body) => {
    if (!jars[role]) {
      if (job.demo) {
        const s = await http(role, 'POST', '/demo/sessions', { scenario: 'normal_procurement' });
        if (s.status >= 300) throw new Error(`sesi demo gagal: ${s.status}`);
        ctx.saved.sesi = s.body.id ?? s.body.session?.id ?? (await db.one('SELECT id FROM demo_sessions ORDER BY created_at DESC LIMIT 1')).id;
        for (const other of ['supervisor', 'teknisi', 'procurement']) jars[other] = jars[role];
      } else {
        const s = await http(role, 'POST', '/auth/login', { username: ACCOUNTS[role], password: PASSWORD });
        if (s.status >= 300) throw new Error(`login ${role} gagal: ${s.status} ${JSON.stringify(s.body)}`);
      }
    }
    if (job.demo && jars.__role !== role) { await http(role, 'POST', '/demo/sessions/role', { role }); jars.__role = role; }
    return http(role, method, route, body);
  };
  const ctx = makeFixtureContext({ db, as, config: load('config.js').CONFIG, sim: app.get(load('sim/sim.service.js').SimService), seedCatalog: load('db/v2-seed.js').seedV2Catalog, demo: job.demo });
  if (job.demo) await as(job.role, 'GET', '/demo/sessions/current');
  await ctx.baseReadings();
  try { await runSteps(ctx, job.fixture?.steps ?? []); }
  catch (e) { out.fixture_error = e instanceof FixtureError ? e.message : `${e?.stack ?? e}`; finish(0); }
  out.saved = ctx.saved;
  stub?.reset();

  const before = await snapshot(db);
  // Cara kirim yang sama dengan frontend/src/components/Chat.tsx: sapaan awal, 8 pesan terakhir, dan kasus dari balasan sebelumnya.
  const msgs = [{ from: 'agent', text: 'Laporkan keluhan dari lapangan, misalnya "Pump-03 oli cepat panas". Saya akan memeriksa sensornya dan mencari panduan di buku manual. Perbaikan tetap menunggu keputusan supervisor.' }];
  let openCase = null, last = before;
  for (const [i, message] of job.turns.entries()) {
    const request = { message, case_id: openCase, use_llm: job.mode !== 'A', history: msgs.slice(-8).map((m) => ({ from: m.from, text: m.text.slice(0, 1500) })), language: 'id' };
    const seen = stub?.requests.length ?? 0;
    const r = await as(job.role, 'POST', '/chat', request);
    if ([401, 429].includes(r.status)) throw new Error(`percakapan ditolak sebelum sampai ke asisten: HTTP ${r.status}`);
    const reply = r.body?.reply ?? null;
    const warn = r.body?.llm_error ? `\n\nJawaban AI lengkap sedang gagal (${r.body.llm_error}). Ini jawaban dari mode biasa.` : '';
    msgs.push({ from: 'user', text: message }, { from: 'agent', text: reply === null ? `Terjadi kesalahan: ${JSON.stringify(r.body).slice(0, 300)}` : reply + warn });
    openCase = r.body?.case?.id ?? openCase;
    const now = await snapshot(db);
    out.turns.push({ n: i + 1, message, case_id_sent: request.case_id, http_status: r.status, latency_ms: r.ms, response: r.body, effects: diff(last, now), ...(stub ? { provider_requests: stub.requests.slice(seen) } : {}) });
    last = now;
  }
  out.chat_effects = diff(before, last);
  out.probes = await runProbes(ctx, job.fixture?.probes ?? [], () => snapshot(db), diff);
  out.before = before; out.after_chat = last; out.after_probes = await snapshot(db);
  out.finished_at = new Date().toISOString();
  finish(0);
} catch (e) { out.infra_error = `${e?.stack ?? e}`; finish(1); }
