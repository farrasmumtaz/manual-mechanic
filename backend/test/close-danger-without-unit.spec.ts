import 'reflect-metadata';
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

/** Laporan bahaya tanpa nomor unit berstatus dieskalasi dan pump_id-nya kosong; hanya inspeksi dua orang yang boleh menutupnya. */
let mod: TestingModule, db: DbService, agent: AgentService, cases: CaseStore;
beforeAll(async () => {
  mod = await Test.createTestingModule({ providers: [DbService, MlService, SimService, RagService, ToolsService, CaseStore, LlmService, AgentService, StatusStore] }).compile();
  await mod.init();
  db = mod.get(DbService); agent = mod.get(AgentService); cases = mod.get(CaseStore);
});
afterAll(() => mod.close());
async function fixture(work: () => Promise<void>) {
  const rollback = new Error('ROLLBACK');
  await expect(db.transaction(async () => { await work(); throw rollback; })).rejects.toBe(rollback);
}
const report = async () => (await agent.chat('Mesin press di line 4 keluar asap', null, false)).case;

describe('kasus bahaya tanpa nomor unit', () => {
  it('tidak bisa ditutup supervisor lewat penolakan, walau alasannya diisi', async () => fixture(async () => {
    const c = await report();
    expect(c).toMatchObject({ pump_id: null, status: 'dieskalasi', state: { danger_active: true } });
    expect(await agent.reject(c.id, 'Sudah dicek, tidak ada masalah', 'spv')).toHaveProperty('error');
    expect(await cases.get(c.id)).toMatchObject({ status: 'dieskalasi', state: { danger_active: true } });
  }));
  it('tetap tertahan walau tiket inspeksinya sudah tidak terbuka', async () => fixture(async () => {
    const c = await report();
    await db.client.workOrder.updateMany({ where: { case_id: c.id }, data: { status: 'dibatalkan' } });
    expect(await agent.reject(c.id, 'Tiketnya sudah batal', 'spv')).toHaveProperty('error');
    expect((await cases.get(c.id)).status).toBe('dieskalasi');
  }));
  it('kasus tanpa unit yang masih punya perintah kerja terbuka juga tertahan', async () => fixture(async () => {
    const c = await report();
    await db.client.maintenanceCase.update({ where: { id: c.id }, data: { state: { ...c.state, danger_active: false } } });
    expect(await agent.reject(c.id, 'Tidak jadi', 'spv')).toHaveProperty('error');
  }));
  it('inspeksi oleh dua orang tetap bisa menutupnya', async () => fixture(async () => {
    const c = await report();
    const order = await db.client.workOrder.findFirstOrThrow({ where: { case_id: c.id } });
    const close = (userId: string, role: 'supervisor' | 'owner') => agent.completeWorkOrder(order.id, 'Kabel terbakar', 'Diganti', 10, { userId, role }, { postCheckResult: 'Tidak ada asap' });
    expect(await close('spv', 'supervisor')).toMatchObject({ pending_review: true });
    expect(await close('own', 'owner')).toMatchObject({ ok: true });
    expect((await cases.get(c.id)).state.danger_active).toBe(false);
  }));
});

/** Halaman kasus mengirim jawaban lewat POST cases/:id/answer, bukan lewat chat, jadi laporannya harus dibuat di sana juga. */
describe('jawaban teknisi berisi bahaya pada kasus tanpa nomor unit', () => {
  const waiting = async () => {
    const id = await db.nextId('C', 'cases');
    await db.client.maintenanceCase.create({ data: { id, pump_id: null, status: 'menunggu_klarifikasi', state: { pump_id: null, complaint: 'Ada suara aneh', investigation_mode: 'observation_based', question: 'Suaranya dari mana?' }, trace: [], created_at: Date.now() / 1000, updated_at: Date.now() / 1000 } });
    return id;
  };
  it('mencatat laporan pada kasus itu, membuka inspeksi, dan menahan penutupannya', async () => fixture(async () => {
    const id = await waiting();
    const c = await agent.continueCase(id, 'Sekarang keluar asap dan ada api dari motornya');
    expect(c).toMatchObject({ id, pump_id: null, status: 'dieskalasi', state: { danger_active: true } });
    expect(await db.client.workOrder.count({ where: { case_id: id } })).toBe(1);
    expect(await agent.reject(id, 'Tidak jadi', 'spv')).toHaveProperty('error');
  }));
  it('mengunci mesin yang disebut di jawabannya', async () => fixture(async () => {
    const id = await waiting();
    await agent.continueCase(id, 'Pump-02 keluar asap dan ada api');
    expect((await cases.get(id)).pump_id).toBe('Pump-02');
    expect(await mod.get(ToolsService).activeDanger('Pump-02')).toBeTruthy();
  }));
  it('jawaban biasa tidak membuat laporan bahaya', async () => fixture(async () => {
    const id = await waiting();
    await agent.continueCase(id, 'Dari dekat tangki, bunyinya seperti dengung pelan');
    expect((await cases.get(id)).state.danger_active).toBeUndefined();
  }));
});
