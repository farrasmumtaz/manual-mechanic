import { fork, type ChildProcess } from 'node:child_process';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { resolve } from 'node:path';
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DANGER, POTENTIAL } from '../src/agent/danger';
import { ESCALATION_FAILED } from '../src/agent/decision.policy';
import { CONFIG } from '../src/config';

/**
 * Database lokal sungguhan milik tes ini, lewat perantara TCP: bisa menggantung (menerima koneksi tanpa menjawab), lalu dimatikan prosesnya.
 * Seluruh lapisan HTTP dipakai, karena pembatas permintaan juga membaca database.
 */
let app: INestApplication, child: ChildProcess, proxy: Server, hanging = false;
const sockets = new Set<Socket>();
const post = (path: string, body: object) => request(app.getHttpServer()).post(path).set('x-mm-client', 'web').send(body);
const chat = (message: string, history: object[] = []) => post('/api/chat', { message, use_llm: false, history });
const NO_FALSE_SUCCESS = /tercatat|terkirim|antrean|diberi tahu/i;

beforeAll(async () => {
  child = fork(resolve('test/postgres-server.mts'), [], { execArgv: ['--experimental-strip-types'], stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const url = new URL(await new Promise<string>((ok, fail) => { child.once('message', (m: any) => ok(m.url)); child.once('exit', () => fail(new Error('database tes berhenti'))); }));
  const port = Number(url.port);
  proxy = createServer((socket) => {
    sockets.add(socket); socket.on('error', () => {});
    const upstream = connect(port, '127.0.0.1');
    upstream.on('error', () => socket.destroy()); upstream.on('close', () => { if (!hanging) socket.destroy(); });
    socket.on('close', () => { sockets.delete(socket); upstream.destroy(); });
    socket.on('data', (data) => { if (!hanging) upstream.write(data); }); upstream.on('data', (data) => { if (!hanging) socket.write(data); });
  });
  await new Promise<void>((ok) => proxy.listen(0, '127.0.0.1', ok));
  url.port = String((proxy.address() as { port: number }).port); url.hostname = '127.0.0.1';
  process.env.DATABASE_URL = process.env.DIRECT_URL = CONFIG.DATABASE_URL = url.toString();
  process.env.SIM_ENABLED = 'false'; process.env.AUTO_AGENT = 'false';
  const { AppModule } = require('../src/app.module');
  const { configureHttpSecurity } = require('../src/security/http-security');
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = mod.createNestApplication({ bodyParser: false });
  configureHttpSecurity(app); app.setGlobalPrefix('api');
  await app.init();
}, 60000);
afterAll(async () => {
  for (const socket of sockets) socket.destroy();
  await Promise.race([app?.close(), new Promise((ok) => setTimeout(ok, 3000))]);
  proxy?.close(); child?.kill();
}, 15000);

it('database hidup: laporan tercatat', async () => {
  const chatted = await chat('Pump-01 keluar asap').expect(201);
  expect(chatted.body.reply.startsWith(DANGER)).toBe(true);
  expect(chatted.body.danger_report).toEqual([expect.objectContaining({ recorded: true, pump_id: 'Pump-01' })]);
  const button = await post('/api/danger-reports', { kind: 'selang', location: 'Line 4', note: 'selang pecah' }).expect(201);
  expect(button.body.danger_report).toEqual([expect.objectContaining({ recorded: true, pump_id: null, level: 'aktif' })]);
  await post('/api/danger-reports', { kind: 'salah' }).expect(400);
  await post('/api/danger-reports', { kind: 'selang', approved: true }).expect(400);
});

it('kuota AI habis: laporan bahaya tetap membawa peringatan, dan tombolnya tidak ikut dibatasi', async () => {
  let limited;
  for (let i = 0; i < 25 && limited?.status !== 429; i++) limited = await chat('Berapa stok seal kit pompa?');
  expect(limited!.status).toBe(429);
  const blocked = await chat('Pump-02 keluar asap').expect(429);
  expect(blocked.body.message).toBe(`${DANGER} ${ESCALATION_FAILED}`);
  expect((await post('/api/danger-reports', { kind: 'api_asap', pump_id: 'Pump-02' }).expect(201)).body.danger_report[0].recorded).toBe(true);
}, 30000);

/** Dikirim bersamaan supaya tes tetap singkat walau tiap permintaan menunggu batas waktunya. */
async function failsHonestly() {
  await Promise.all(([
    [() => chat('Pump-03 keluar asap'), DANGER], [() => chat('Smoke is coming out of Pump-03'), DANGER],
    [() => post('/api/danger-reports', { kind: 'cedera', pump_id: 'Pump-03' }), DANGER], [() => post('/api/danger-reports', { kind: 'tidak_yakin' }), POTENTIAL],
    [() => chat('Berapa stok seal kit pompa?'), null],
  ] as [() => ReturnType<typeof chat>, string | null][]).map(async ([send, warning]) => {
    const start = Date.now(), { status, body } = await send();
    expect(status).toBeGreaterThanOrEqual(500);
    if (warning) expect(body.message).toBe(`${warning} ${ESCALATION_FAILED}`);
    else expect(body.message).not.toContain(DANGER);
    expect(body.message).not.toMatch(NO_FALSE_SUCCESS);
    expect(Date.now() - start).toBeLessThan(12000);
  }));
}
it('database menggantung: peringatan tetap muncul dan gagalnya disebut', async () => { hanging = true; await failsHonestly(); }, 20000);
it('proses database mati: peringatan tetap muncul dan gagalnya disebut', async () => {
  hanging = false;
  for (const socket of sockets) socket.destroy();
  await new Promise<void>((ok) => { child.once('exit', () => ok()); child.kill(); });
  await failsHonestly();
}, 20000);
