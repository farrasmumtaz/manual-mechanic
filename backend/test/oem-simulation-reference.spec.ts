import 'reflect-metadata';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AgentService } from '../src/agent/agent.service';
import { analyzeEvidence, type EvidenceAnalysisInput } from '../src/agent/evidence.analyzer';
import { ApiController } from '../src/api/api.controller';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { DEMO_SIMULATION_REFERENCES } from '../src/db/v2-seed';
import { FAULT_QUERY, MANUAL_REVIEW, manualAdvice } from '../src/domain';
import type { Analysis } from '../src/ml/ml.service';
import { ComponentsService } from '../src/procurement/components.service';
import { MIN_EVIDENCE_SCORE, RagService, type ManualComponent } from '../src/rag/rag.service';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';

/** Referensi simulasi hanya untuk dibaca; manual pabrikan terverifikasi diuji dengan dokumen buatan di folder sementara. */
const ID = 'Pump-01:pump';
const reference = DEMO_SIMULATION_REFERENCES[ID] as Record<string, unknown> & { product: Record<string, string> };
const simulated = (public_evidence: unknown = reference, extra = {}) =>
  ({ id: ID, manufacturer: null, model: null, series: null, identity_status: 'simulated', public_evidence, ...extra });

let app: INestApplication, db: DbService, rag: RagService, tools: ToolsService, components: ComponentsService;
beforeAll(async () => {
  CONFIG.SIM_ENABLED = false;
  CONFIG.AUTO_AGENT = false;
  app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication();
  await app.init();
  db = app.get(DbService); rag = app.get(RagService); tools = app.get(ToolsService); components = app.get(ComponentsService);
  await rag.build();
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => { await app?.close(); });

async function rolledBack<T>(work: () => Promise<T>): Promise<T> {
  const rollback = new Error('ROLLBACK');
  let result!: T;
  try { await db.transaction(async () => { result = await work(); throw rollback; }); }
  catch (error) { if (error !== rollback) throw error; }
  return result;
}

describe('referensi simulasi Pump-01', () => {
  it('terlihat dengan sumber lengkap, sementara identitas aset tetap simulasi dan kosong', async () => {
    const detail = await components.getComponentDetail(ID, 'supervisor');
    expect(detail).toMatchObject({ manufacturer: null, model: null, series: null, installed_part_number: null, identity_status: 'simulated' });
    expect(detail.simulation_reference).toMatchObject({
      provenance: 'SIMULATION_REFERENCE',
      product: { manufacturer: 'Bosch Rexroth', model: 'A10VSO', series: '52' },
      document: { manufacturer: 'Bosch Rexroth', document_number: 'RE 92703-01-B', revision: '04.2018', url: expect.stringMatching(/^https:/) },
      coverage_source: expect.stringContaining('1.1'),
    });
    const { sections } = detail.simulation_reference!;
    expect(sections.length).toBeGreaterThan(0);
    for (const section of sections) {
      expect(section).toMatchObject({ provenance: 'SIMULATION_REFERENCE', citation: expect.stringContaining('referensi simulasi'), location: { section: expect.any(String), pdf_page: expect.any(Number) } });
      expect(section.score).toBeGreaterThanOrEqual(MIN_EVIDENCE_SCORE);
    }
    expect(detail.manual_references.length).toBeGreaterThan(0);
    expect(detail.manual_references.every((ref) => ref.provenance === 'GENERAL_KNOWLEDGE')).toBe(true);
  });

  it('tidak bocor ke komponen atau unit lain, dan tidak pernah keluar dari pencarian bukti', async () => {
    for (const other of await db.client.assetComponent.findMany({ where: { id: { not: ID } } })) {
      expect(await rag.simulationReference(FAULT_QUERY.pump, other)).toBeNull();
    }
    const row = await db.client.assetComponent.findUniqueOrThrow({ where: { id: ID } });
    expect((await rag.search(`A10VSO ${FAULT_QUERY.pump}`, 50, 'manual', row)).some((hit) => hit.scope === 'specific')).toBe(false);
    expect((await rag.retrieveEvidence(FAULT_QUERY.pump, { purpose: 'asset_technical', component: row }))).toMatchObject({ abstained: true, abstention_reason: 'asset_identity_unverified' });
    expect(await tools.call('simulationReference', { pump_id: 'Pump-01' })).toHaveProperty('error');
  });

  it.each<[string, unknown]>([
    ['produsen salah', simulated({ ...reference, product: { ...reference.product, manufacturer: 'Parker' } })],
    ['model salah', simulated({ ...reference, product: { ...reference.product, model: 'A4VSO' } })],
    ['seri 53 yang tidak dicakup untuk A10VSO', simulated({ ...reference, product: { ...reference.product, series: '53' } })],
    ['nomor dokumen salah', simulated({ ...reference, document: 'RE 00000' })],
    ['revisi salah', simulated({ ...reference, revision: '01.2001' })],
    ['revisi kosong', simulated({ ...reference, revision: null })],
    ['bukti unit terpasang', simulated({ ...reference, kind: 'installed_unit' })],
    ['tanpa produk acuan', simulated({ ...reference, product: undefined })],
    ['tanpa bukti publik', simulated(null)],
    ['identitas bukan simulasi', simulated(reference, { identity_status: 'verified' })],
  ])('ditolak: %s', async (_name, component) => {
    expect(await rag.simulationReference(FAULT_QUERY.pump, component as ManualComponent)).toBeNull();
  });

  it('tidak mengubah kecukupan bukti, keyakinan, celah, atau izin tindakan', () => {
    const base: EvidenceAnalysisInput = {
      pumpId: 'Pump-01', sensorValid: true, technicianText: 'pompa berisik',
      ml: { label: 'pump', is_anomaly: true, confidence: 0.93, probs: { pump: 0.93, normal: 0.07 } } as EvidenceAnalysisInput['ml'],
      manualHits: [{ source: 'Panduan', locator: 'bagian 1', citation: 'Panduan, bagian 1', scope: 'general', provenance: 'GENERAL_KNOWLEDGE' }],
    };
    const withReference = analyzeEvidence({ ...base, manualHits: [
      { source: 'A10VSO', locator: 'bagian 14.2', citation: 'A10VSO, referensi simulasi', scope: 'specific', provenance: 'SIMULATION_REFERENCE' }, ...base.manualHits!,
    ] });
    expect({ ...withReference, assessed_at: 0 }).toEqual({ ...analyzeEvidence(base), assessed_at: 0 });
  });

  it('diagnosis, persetujuan, dan pengadaan sama persis dengan dan tanpa referensi', async () => {
    const analysis = {
      ready: true, label: 'pump', confidence: 0.93, probs: { normal: 0.07, pump: 0.93, valve: 0, cooler: 0, accumulator: 0 },
      components: Object.fromEntries(['pump', 'valve', 'cooler', 'accumulator'].map((key) => [key, { level: 0, severity: key === 'pump' ? 0.5 : 0, confidence: 0.93, p_degraded: key === 'pump' ? 0.93 : 0.02, probs: {} }])),
      flags: [], source: 'test', is_anomaly: true, anomaly_score: -0.7, threshold: -0.5,
    } as unknown as Analysis;
    jest.spyOn(tools, 'analyze').mockResolvedValue(analysis);
    jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: true, suspect_sensors: [] } as never);
    const run = (present: boolean) => rolledBack(async () => {
      // Database tes dipakai bersama: kasus Pump-01 yang masih terbuka dari berkas lain akan dilanjutkan, bukan dimulai baru.
      await db.q("UPDATE cases SET status = 'ditolak', state = '{}' WHERE pump_id = 'Pump-01'");
      if (!present) await db.q('UPDATE asset_components SET public_evidence = NULL WHERE id = $1', [ID]);
      await app.get(SimService).init(['Pump-01']);
      const counts = async () => ({
        orders: await db.client.workOrder.count(), assigned: await db.client.workOrder.count({ where: { technician_id: { not: null } } }),
        purchases: await db.client.purchaseRequest.count(), purchaseOrders: await db.client.purchaseOrder.count(),
        reservations: await db.client.inventoryReservation.count(), compatibilities: await db.client.componentPartCompatibility.count({ where: { approved: true } }),
      });
      const before = await counts();
      const kase = (await app.get(AgentService).chat('Pump-01 mohon ditangani', null, false)).case;
      const context = await app.get(ApiController).caseContext(kase.id, { user: { role: 'supervisor' } } as never);
      const after = await counts();
      const scrub = (value: unknown) => JSON.parse(JSON.stringify(value ?? null).replaceAll(kase.id, 'CASE').replace(/"(assessed_at|checked_at|ts|created_at|timestamp)":[^,}]+/g, '"$1":0'));
      return {
        reference: context.simulation_reference, before, after, stored: JSON.stringify(kase),
        outcome: scrub({ status: kase.status, fault: kase.fault, confidence: kase.confidence, risk: kase.risk, plan: kase.plan, evidence: kase.evidence_summary, summary: kase.summary, readiness: context.procurement_readiness, next: context.next_action }),
      };
    });
    CONFIG.SIM_ENABLED = true;
    const [shown, hidden] = await (async () => [await run(true), await run(false)])().finally(() => { CONFIG.SIM_ENABLED = false; });
    expect(shown.reference).toMatchObject({ provenance: 'SIMULATION_REFERENCE', product: { model: 'A10VSO' } });
    expect(hidden.reference).toBeNull();
    expect(shown.outcome).toEqual(hidden.outcome);
    expect(shown.outcome).toMatchObject({ status: 'menunggu_persetujuan', fault: 'pump', confidence: 0.93, evidence: { evidence_sufficiency: 'insufficient', action_authorization: 'approval_required' }, readiness: { status: 'blocked' } });
    expect(shown.after).toEqual(shown.before);
    expect(shown.stored).not.toMatch(/A10VSO|SIMULATION_REFERENCE/);
  });

  it('memperbarui catatan dokumen yang sama tidak menghapus acuan dan tidak memverifikasi aset', async () => {
    await rolledBack(async () => {
      const actor = { username: 'supervisor-uji', role: 'supervisor' } as never;
      const dto = { evidence_kind: 'public_product', evidence_document: 'RE 92703-01-B', evidence_revision: '04.2018', evidence_url: reference.url, evidence_location: 'Bagian 1.1', evidence_review: 'Dibaca ulang' } as never;
      await components.updateIdentity(ID, dto, actor);
      const row = await db.client.assetComponent.findUniqueOrThrow({ where: { id: ID } });
      expect(row).toMatchObject({ identity_status: 'simulated', manufacturer: null, model: null, public_evidence: { product: reference.product } });
      await components.updateIdentity(ID, { ...(dto as object), evidence_revision: '01.2001' } as never, actor);
      expect((await db.client.assetComponent.findUniqueOrThrow({ where: { id: ID } })).public_evidence).not.toHaveProperty('product');
    });
  });
});

describe('manual pabrikan terverifikasi (dokumen buatan)', () => {
  const verified: ManualComponent = { id: 'uji:pompa', manufacturer: 'Fixture', model: 'P100', series: 'S1', identity_status: 'verified' };
  const metadata = {
    scope: 'specific', manufacturer: 'Fixture', document_number: 'DOC-100', revision: '1', url: 'https://example.com/manual',
    locations: { '4.1 Kebocoran': { pdf_page: 8, printed_page: '6' } },
    applicability: [{ component_id: 'uji:pompa', model: 'P100', series: 'S1', source: 'Register fixture', reviewed_by: 'Peninjau fixture' }],
  };
  // Panduan umum sengaja lebih mirip dengan pertanyaan supaya manual pabrikan kalah peringkat.
  const query = 'kebocoran internal pompa tekanan turun';
  let folder: string, fixture: RagService;
  const write = async (sidecar: object) => {
    await writeFile(join(folder, 'oem.json'), JSON.stringify(sidecar));
    await fixture.build();
  };
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'mm-oem-'));
    for (let i = 1; i <= 4; i++) {
      await writeFile(join(folder, `umum${i}.md`), `# Panduan umum ${i}\n\n## ${i}.1 Kebocoran\nKebocoran internal pompa tekanan turun.`);
      await writeFile(join(folder, `umum${i}.json`), '{"scope":"general"}');
    }
    const others = ['Pendingin oli', 'Filter hisap', 'Tegangan motor', 'Nitrogen akumulator', 'Kabel sensor', 'Label tangki', 'Kopling karet', 'Baut fondasi'];
    await writeFile(join(folder, 'lain.md'), `# Panduan lain\n\n${others.map((name, i) => `## ${i + 1}.1 ${name}\nBersihkan ${name.toLowerCase()} secara berkala.`).join('\n\n')}`);
    await writeFile(join(folder, 'lain.json'), '{"scope":"general"}');
    await writeFile(join(folder, 'oem.md'), '# Manual P100\n\n## 4.1 Kebocoran\nKebocoran internal pompa ini terlihat dari aliran buang. Periksa seal poros sebelum membongkar rumah. Catat hasilnya pada lembar servis.\n\n## 9.1 Penyimpanan\nSimpan di ruang kering.');
    fixture = new RagService(db, { knowledgeDir: folder });
    await write(metadata);
  });
  afterAll(async () => { await rm(folder, { recursive: true, force: true }); });

  it('ikut tampil walau kalah peringkat, tanpa menggeser panduan umum', async () => {
    const general = await fixture.search(query, 3, 'manual');
    const hits = await fixture.search(query, 3, 'manual', verified);
    expect(general).toHaveLength(3);
    expect(hits.slice(0, 3)).toEqual(general);
    expect(hits.slice(3)).toEqual([expect.objectContaining({ scope: 'specific', provenance: 'VERIFIED_OEM', location: expect.objectContaining({ pdf_page: 8 }) })]);
    expect(manualAdvice(hits[3].text)).toContain('Periksa seal poros sebelum membongkar rumah.');
  });

  it('tidak dipaksakan bila isinya tidak cocok dengan pertanyaan', async () => {
    for (const unrelated of ['tekanan turun', 'harga kopi di kantin']) {
      expect((await fixture.search(unrelated, 3, 'manual', verified)).some((hit) => hit.scope === 'specific')).toBe(false);
    }
    expect(await fixture.retrieveEvidence('harga kopi di kantin', { purpose: 'asset_technical', component: verified })).toMatchObject({ abstained: true });
  });

  it.each<[string, Partial<ManualComponent>]>([
    ['produsen lain', { manufacturer: 'Lain' }], ['model lain', { model: 'P200' }], ['seri lain', { series: 'S2' }],
    ['instance lain dengan produk sama', { id: 'uji:pompa-2' }], ['komponen simulasi', { identity_status: 'simulated' }], ['identitas belum ditinjau', { identity_status: 'pending' }],
  ])('ditolak untuk %s', async (_name, change) => {
    const hits = await fixture.search(query, 10, 'manual', { ...verified, ...change });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((hit) => hit.scope === 'specific')).toBe(false);
  });

  it.each(['manufacturer', 'document_number', 'revision', 'url', 'applicability'])('ditolak bila metadata %s hilang', async (key) => {
    try {
      await write({ ...metadata, [key]: undefined });
      expect((await fixture.search(query, 10, 'manual', verified)).some((hit) => hit.scope === 'specific')).toBe(false);
    } finally { await write(metadata); }
  });

  it.each<[string, object]>([
    ['cakupan tanpa sumber', { coverage: [{ model: 'P100', series: ['S1'] }] }],
    ['tanpa cakupan', {}],
    ['tanpa tautan sumber', { coverage: [{ model: 'P100', series: ['S1'], source: 'Bagian 1' }], url: undefined }],
  ])('referensi simulasi ditolak bila metadata dokumen %s', async (_name, change) => {
    const component = { ...simulated({ kind: 'public_product', document: 'DOC-100', revision: '1', product: { manufacturer: 'Fixture', model: 'P100', series: 'S1' } }), id: 'uji:pompa' };
    try {
      await write({ ...metadata, coverage: [{ model: 'P100', series: ['S1'], source: 'Bagian 1' }] });
      expect(await fixture.simulationReference(query, component)).not.toBeNull();
      await write({ ...metadata, ...change });
      expect(await fixture.simulationReference(query, component)).toBeNull();
    } finally { await write(metadata); }
  });

  it('pustaka hanya menyebut terverifikasi bila komponen di database benar-benar cocok', async () => {
    const status = async () => (await fixture.listKnowledgeDocuments()).find((doc) => doc.file === 'oem.md')?.applicability_status;
    expect(await status()).toBe('mapping_unverified');
    await rolledBack(async () => {
      await db.client.pump.create({ data: { id: 'uji' } });
      const data = { ...verified, pump_id: 'uji', name: 'Pompa uji', component_key: 'pump', component_role: 'main_pump', position_code: 'pump' };
      await db.client.assetComponent.create({ data: { ...data, identity_status: 'pending' } });
      expect(await status()).toBe('mapping_unverified');
      await db.client.assetComponent.update({ where: { id: verified.id }, data: { identity_status: 'verified' } });
      expect(await status()).toBe('verified_assets_mapped');
    });
  });
});

describe('saran dari manual', () => {
  it('mengutip apa adanya, dengan atau tanpa label Tindakan', () => {
    expect(manualAdvice('Gejala: bocor. Tindakan: Ganti seal. Uji ulang. Risiko: tinggi')).toBe('Ganti seal. Uji ulang.');
    const plain = 'Tekanan kurang. Periksa arah putaran. Hubungi servis bila berlanjut.';
    expect(manualAdvice(plain)).toBe(plain);
  });
  it('meminta tinjauan teknis bila tidak ada langkah, dan tidak memotong kalimat', () => {
    expect(manualAdvice('Tekanan pompa kurang. Penyebabnya bisa keausan.')).toBe(MANUAL_REVIEW);
    expect(manualAdvice(`Periksa ${'a'.repeat(700)}.`)).toBe(MANUAL_REVIEW);
    const long = `${'Periksa baut rumah pompa. '.repeat(40)}`;
    expect(manualAdvice(long)).toMatch(/pompa\.$/);
    expect(long).toContain(manualAdvice(long));
  });
});
