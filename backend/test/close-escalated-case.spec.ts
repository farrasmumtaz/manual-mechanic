import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Test, type TestingModule } from '@nestjs/testing';
import { AgentService } from '../src/agent/agent.service';
import { CaseStore } from '../src/agent/case.store';
import { LlmService } from '../src/agent/llm.service';
import { DbService } from '../src/db/db.service';
import { MlService } from '../src/ml/ml.service';
import { StatusStore } from '../src/monitor/status.store';
import { RagService } from '../src/rag/rag.service';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';

// Kasus lama bisa tersisa dieskalasi setelah tiketnya selesai: tiket itu milik kasus lain, jadi penutupannya tidak ikut menutup kasus ini.
let moduleRef: TestingModule, db: DbService, agent: AgentService, pumpId: string, caseId: string;

beforeAll(async () => {
  moduleRef = await Test.createTestingModule({ providers: [DbService, MlService, SimService, RagService, ToolsService, CaseStore, LlmService, AgentService, StatusStore] }).compile();
  await moduleRef.init();
  db = moduleRef.get(DbService); agent = moduleRef.get(AgentService);
});
beforeEach(async () => {
  pumpId = `close-${randomUUID()}`; caseId = `case-${pumpId}`;
  await db.client.pump.create({ data: { id: pumpId } });
  await db.client.maintenanceCase.create({ data: { id: caseId, pump_id: pumpId, status: 'dieskalasi', fault: 'valve', confidence: 0.49, risk: 'sedang', summary: 'Kasus dieskalasi ke teknisi senior.', state: { pump_id: pumpId }, trace: [], created_at: 1, updated_at: 1, mode: 'policy' } });
});
afterEach(async () => {
  await db.client.auditEvent.deleteMany({ where: { entity_id: caseId } });
  await db.client.workOrder.deleteMany({ where: { pump_id: pumpId } });
  await db.client.maintenanceCase.deleteMany({ where: { pump_id: pumpId } });
  await db.client.pump.delete({ where: { id: pumpId } });
});
afterAll(async () => { await moduleRef.close(); });

const order = (status: string) => db.client.workOrder.create({ data: { id: `wo-${pumpId}`, pump_id: pumpId, title: `Eskalasi diagnosis ${pumpId}`, status } });
const stored = () => db.client.maintenanceCase.findUniqueOrThrow({ where: { id: caseId } });

it('lets a supervisor close an escalated case once no work order is left on the machine', async () => {
  await order('selesai');
  expect(await agent.reject(caseId, 'Tiketnya sudah selesai')).toMatchObject({ status: 'ditolak', summary: expect.stringContaining('ditutup supervisor') });
  expect((await stored()).trace).toEqual([expect.objectContaining({ title: 'Kasus ditutup supervisor', detail: 'Tiketnya sudah selesai' })]);
  expect(await db.client.auditEvent.findFirst({ where: { entity_id: caseId } })).toMatchObject({ reason: 'Tiketnya sudah selesai' });
});

it('requires a reason to close an escalated case', async () => {
  expect(await agent.reject(caseId, '  ')).toEqual({ error: expect.stringContaining('alasan') });
  expect((await stored()).status).toBe('dieskalasi');
});

it('keeps an escalated case open while a technician still has work on the machine', async () => {
  await order('terbuka');
  expect(await agent.reject(caseId, 'Sudah normal')).toEqual({ error: expect.stringContaining('perintah kerja') });
  expect((await stored()).status).toBe('dieskalasi');
});

it('never closes an escalated case that carries an active danger report', async () => {
  await db.client.maintenanceCase.update({ where: { id: caseId }, data: { state: { pump_id: pumpId, danger_active: true, danger_reports: ['Ada asap'] } } });
  expect(await agent.reject(caseId, 'Sudah normal')).toEqual({ error: expect.stringContaining('bahaya') });
  expect((await stored()).status).toBe('dieskalasi');
});
