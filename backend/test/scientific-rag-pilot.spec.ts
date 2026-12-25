import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { createHash } from 'crypto';
import { RagService, ManualComponent } from '../src/rag/rag.service';
import { loadScientificPilot } from '../src/rag/scientific-pilot';
import { KnowledgeService } from '../src/api/knowledge.service';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { DbService } from '../src/db/db.service';

const ROOT = path.resolve(__dirname, '../..');
const SOURCE = path.join(ROOT, 'output/scientific-pilot');
const REVIEW = path.join(ROOT, 'output/scientific-rag-pilot/review.json');
const MANUALS = path.join(ROOT, 'backend/knowledge');
const digest = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');
const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file: string, data: unknown) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const db = { q: async () => [] } as unknown as DbService;
const options = { sourceDir: SOURCE, reviewFile: REVIEW };
const component: ManualComponent = { id: 'ISOLATED-PILOT:accumulator', manufacturer: 'Bosch Rexroth',
  model: 'HAB', series: '4X', identity_status: 'verified' };

function inventory(root: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const name of fs.readdirSync(root)) {
    const file = path.join(root, name);
    if (fs.statSync(file).isDirectory()) {
      for (const [key, value] of Object.entries(inventory(file))) result[`${name}/${key}`] = value;
    } else result[name] = digest(fs.readFileSync(file));
  }
  return result;
}

describe('Scientific C3 isolated pilot integration', () => {
  let temp: string;
  let isolatedManuals: string;
  let originals: Record<string, string>;
  let originalPapers: Record<string, string>;
  let rag: RagService;
  beforeAll(async () => {
    originals = inventory(MANUALS);
    originalPapers = inventory(SOURCE);
    temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-scientific-c3-'));
    isolatedManuals = path.join(temp, 'manuals');
    fs.cpSync(MANUALS, isolatedManuals, { recursive: true });
    rag = new RagService(db, { engine: 'typescript-c3', knowledgeDir: isolatedManuals, scientificPilot: options });
    await rag.build();
  });
  afterAll(() => {
    expect(inventory(MANUALS)).toEqual(originals);
    expect(inventory(SOURCE)).toEqual(originalPapers);
    const relative = path.relative(fs.realpathSync(os.tmpdir()), fs.realpathSync(temp));
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Unsafe test cleanup');
    fs.rmSync(temp, { recursive: true, force: true });
  });
  function copyPilot(name: string) {
    const dir = path.join(temp, name);
    fs.cpSync(SOURCE, dir, { recursive: true });
    const review = path.join(temp, name + '.review.json');
    fs.copyFileSync(REVIEW, review);
    return { sourceDir: dir, reviewFile: review };
  }

  function localPilot(name: string) {
    const pilot = copyPilot(name);
    const ledgerFile = path.join(pilot.sourceDir, 'ledger.json');
    const ledger = read(ledgerFile);
    const review = read(pilot.reviewFile);
    for (const [index, doc] of ledger.entries()) {
      const dir = path.join(pilot.sourceDir, doc.slug);
      const manifestFile = path.join(dir, 'manifest.json');
      const manifest = read(manifestFile);
      const approval = review.documents[index];
      doc.acceptance_policy = approval.acceptance_policy = manifest.bibliography.acceptance_policy = 'local_research';
      manifest.bibliography.source_id = `sha256:${doc.sha256}`;
      manifest.bibliography.license = 'Not established';
      manifest.rights_status = 'local_research_unverified';
      if (index === 0) {
        doc.doi = approval.doi = manifest.bibliography.doi = '';
        const chunksFile = path.join(dir, 'chunks.jsonl');
        const chunks = fs.readFileSync(chunksFile, 'utf8').trim().split('\n').map(line => ({ ...JSON.parse(line), doi: '' }));
        fs.writeFileSync(chunksFile, chunks.map(c => JSON.stringify(c)).join('\n') + '\n');
      }
      write(manifestFile, manifest);
      for (const name of Object.keys(doc.artifact_sha256)) doc.artifact_sha256[name] = digest(fs.readFileSync(path.join(dir, name)));
    }
    write(ledgerFile, ledger);
    review.source_ledger_sha256 = digest(fs.readFileSync(ledgerFile));
    write(pilot.reviewFile, review);
    fs.rmSync(path.join(pilot.sourceDir, 'verification'), { recursive: true });
    return { ...pilot, localResearch: true };
  }

  it('indexes local core-verified sources without DOI, registry or license while preserving scientific validation', async () => {
    const pilot = localPilot('local-policy');
    const loaded = loadScientificPilot(pilot);
    expect(loaded.report.indexed_chunks).toBe(48);
    expect(loaded.chunks.some(c => c.scientific.doi === '')).toBe(true);
    expect(loadScientificPilot({ ...pilot, localResearch: false }).chunks).toHaveLength(0);
    const local = new RagService(db, { engine: 'typescript-c3', knowledgeDir: isolatedManuals, scientificPilot: pilot });
    await local.build();
    const hits = await local.search('sensor faults hydraulic machinery', 48, 'scientific');
    const noDoi = hits.find(h => h.scientific?.doi === '')!;
    expect(noDoi.citation).toContain(`Source ${noDoi.scientific!.source_id}`);
    const { collectScientificEvidence, validateScientificClaims } = await import('../src/agent/multi-agent/scientific-evidence');
    const evidence = collectScientificEvidence([noDoi], 'local-case');
    expect(evidence.errors).toEqual([]);
    const claims = JSON.stringify({ claims: [{ evidence_ref: evidence.evidence[0].reference, doi: '',
      pdf_page: noDoi.location!.pdf_page, quote: noDoi.text.slice(0, 100), conclusion_type: 'research_background' }] });
    expect(validateScientificClaims(claims, { caseId: 'local-case', evidence: evidence.evidence }).errors).toEqual([]);
    expect(validateScientificClaims(claims, { caseId: 'other-case', evidence: evidence.evidence }).claims).toEqual([]);
    const technical = await local.retrieveEvidence('hydraulic sensor', { purpose: 'asset_technical', component });
    expect(technical.abstained).toBe(true);
  });

  it('rejects missing core metadata and changed provenance under local research policy', () => {
    const pilot = localPilot('local-invalid');
    const ledgerFile = path.join(pilot.sourceDir, 'ledger.json');
    const ledger = read(ledgerFile);
    const file = path.join(pilot.sourceDir, ledger[0].slug, 'manifest.json');
    const manifest = read(file);
    manifest.bibliography.authors = [];
    write(file, manifest);
    ledger[0].artifact_sha256['manifest.json'] = digest(fs.readFileSync(file));
    write(ledgerFile, ledger);
    const review = read(pilot.reviewFile);
    review.source_ledger_sha256 = digest(fs.readFileSync(ledgerFile));
    write(pilot.reviewFile, review);
    const loaded = loadScientificPilot(pilot);
    expect(loaded.report.quarantined.some(q => q.reason === 'CORE_SCIENTIFIC_METADATA_REQUIRED')).toBe(true);
    expect(loaded.chunks.some(c => c.scientific.source_sha256 === ledger[0].sha256)).toBe(false);
    fs.appendFileSync(path.join(pilot.sourceDir, ledger[1].slug, 'chunks.jsonl'), '\n');
    expect(loadScientificPilot(pilot).report.quarantined.some(q => q.reason === 'ARTIFACT_INTEGRITY_MISMATCH')).toBe(true);
  });

  it('deduplicates local prose by content hash while retaining the original citation', () => {
    const pilot = localPilot('local-content-dedup');
    const ledgerFile = path.join(pilot.sourceDir, 'ledger.json');
    const ledger = read(ledgerFile);
    const review = read(pilot.reviewFile);
    const doc = ledger[0];
    const approval = review.documents[0];
    const selected = approval.chunks.find((c: { decision: string }) => c.decision === 'include_narrative');
    const file = path.join(pilot.sourceDir, doc.slug, 'chunks.jsonl');
    const chunks = fs.readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line));
    const original = chunks.find(c => c.chunk_id === selected.chunk_id);
    const id = `${original.chunk_id}:duplicate`;
    chunks.push({ ...original, chunk_id: id });
    approval.chunks.push({ ...selected, chunk_id: id });
    doc.chunks++;
    fs.writeFileSync(file, chunks.map(c => JSON.stringify(c)).join('\n') + '\n');
    doc.artifact_sha256['chunks.jsonl'] = digest(fs.readFileSync(file));
    write(ledgerFile, ledger);
    review.source_ledger_sha256 = digest(fs.readFileSync(ledgerFile));
    write(pilot.reviewFile, review);
    const loaded = loadScientificPilot(pilot);
    expect(loaded.report.indexed_chunks).toBe(48);
    expect(loaded.report.duplicates_skipped).toBe(1);
    expect(loaded.chunks.some(c => c.scientific.chunk_id === original.chunk_id)).toBe(true);
    expect(loaded.chunks.some(c => c.scientific.chunk_id === id)).toBe(false);
  });

  it('accounts for all 301 candidates; indexes only 48 narrative chunks with the actual C3 engine', () => {
    expect(rag.getEngineInfo().activeEngine).toBe('typescript-c3');
    const report = rag.getScientificPilotReport()!;
    expect(report.candidate_chunks).toBe(301);
    expect(report.indexed_chunks).toBe(48);
    expect(report.quarantined).toHaveLength(253);
    const excluded = new Set(report.quarantined.map(q => q.chunk_id));
    expect(rag.chunks.filter(c => c.kind === 'scientific')).toHaveLength(48);
    expect(rag.chunks.some(c => c.scientific && excluded.has(c.scientific.chunk_id))).toBe(false);
  });

  it('keeps manufacturer/manual content identical and scientific loading disabled by default', async () => {
    const normal = new RagService(db, { engine: 'typescript-c3', knowledgeDir: isolatedManuals });
    await normal.build();
    expect(normal.getScientificPilotReport()).toBeNull();
    const project = (service: RagService) => service.chunks.filter(c => c.kind === 'manual').map(c => ({ id: c.id, text: c.text, metadata: c.manual }));
    expect(project(rag)).toEqual(project(normal));
    expect(normal.chunks.some(c => c.kind === 'scientific')).toBe(false);
  });

  it('prevents duplicate indexing across rebuilds', async () => {
    const count = rag.chunks.length;
    expect(await rag.build()).toBe(count);
    expect(new Set(rag.chunks.map(c => c.id)).size).toBe(count);
  });

  it('skips duplicate DOI/hash ledger entries without dispatching a second ingestion path', () => {
    const pilot = copyPilot('duplicate');
    const ledgerFile = path.join(pilot.sourceDir, 'ledger.json');
    const ledger = read(ledgerFile);
    ledger.push(ledger[0]);
    // Deliberately exercise duplicate identity handling without exceeding the five-doc pilot cap.
    ledger.splice(1, 1);
    write(ledgerFile, ledger);
    const review = read(pilot.reviewFile);
    review.source_ledger_sha256 = digest(fs.readFileSync(ledgerFile));
    write(pilot.reviewFile, review);
    const loaded = loadScientificPilot(pilot);
    expect(loaded.report.duplicates_skipped).toBe(77);
    expect(new Set(loaded.chunks.map(c => c.id)).size).toBe(loaded.chunks.length);
  });

  it('quarantines a changed scientific artifact', () => {
    const pilot = copyPilot('tamper');
    const ledger = read(path.join(pilot.sourceDir, 'ledger.json'));
    fs.appendFileSync(path.join(pilot.sourceDir, ledger[0].slug, 'chunks.jsonl'), '\n');
    const loaded = loadScientificPilot(pilot);
    expect(loaded.report.quarantined.some(q => q.reason === 'ARTIFACT_INTEGRITY_MISMATCH')).toBe(true);
    expect(loaded.chunks.some(c => c.scientific.doi === ledger[0].doi)).toBe(false);
  });

  it('quarantines incomplete review instead of implicitly accepting unknown chunks', () => {
    const pilot = copyPilot('missing-review');
    const review = read(pilot.reviewFile);
    const doi = review.documents[0].doi;
    review.documents[0].chunks.pop();
    write(pilot.reviewFile, review);
    const loaded = loadScientificPilot(pilot);
    expect(loaded.report.quarantined.some(q => q.reason === 'INCOMPLETE_CHUNK_REVIEW')).toBe(true);
    expect(loaded.chunks.some(c => c.scientific.doi === doi)).toBe(false);
  });

  it('rejects restrictive registry licensing even if a local proof checksum is updated', () => {
    const pilot = copyPilot('bad-license');
    const review = read(pilot.reviewFile);
    const doc = review.documents[0];
    const file = path.join(pilot.sourceDir, 'verification', doc.verification_file);
    const proof = read(file);
    proof.response.message.license = [{ URL: 'https://creativecommons.org/licenses/by-nc-nd/4.0/', 'content-version': 'vor', 'delay-in-days': 0 }];
    write(file, proof);
    doc.verification_sha256 = digest(fs.readFileSync(file));
    write(pilot.reviewFile, review);
    const loaded = loadScientificPilot(pilot);
    expect(loaded.report.quarantined.some(q => q.reason === 'UNVERIFIED_SCIENTIFIC_METADATA_OR_LICENSE')).toBe(true);
    expect(loaded.chunks.some(c => c.scientific.doi === doc.doi)).toBe(false);
  });

  it('returns scientific DOI/page/license/provenance citations and preserves them in existing KnowledgeService', async () => {
    const hits = await rag.search('sensor faults hydraulic machinery', 3, 'scientific');
    expect(hits.length).toBeGreaterThan(0);
    for (const hit of hits) {
      expect(hit.kind).toBe('scientific');
      expect(hit.document).toBeUndefined();
      expect(hit.scope).toBe('general');
      expect(hit.citation).toContain(`https://doi.org/${hit.scientific!.doi}`);
      expect(hit.citation).toContain(`halaman PDF ${hit.location!.pdf_page}`);
      expect(hit.scientific!.license).toBe('https://creativecommons.org/licenses/by/4.0/');
      expect(hit.scientific!.text_sha256).toBe(digest(hit.text));
      expect(hit.scientific!.source_spans.length).toBeGreaterThan(0);
    }
    const knowledge = new KnowledgeService(rag, ModelGatewayService.create({ providers: [] }));
    const result = await knowledge.ask('sensor faults hydraulic machinery', { source_kind: 'scientific' });
    expect(result.mode).toBe('extractive_grounded');
    expect(result.citations[0].scientific?.doi).toBeTruthy();
    expect(result.citations[0].url).toContain('https://doi.org/');
    expect(result.safety_notice).toContain('teknisi berkualifikasi');
  });

  it('explicitly abstains on unsupported scientific queries using the existing answer threshold', async () => {
    const knowledge = new KnowledgeService(rag, ModelGatewayService.create({ providers: [] }));
    const answer = await knowledge.ask('zzqxunsupportedtokennn', { source_kind: 'scientific' });
    expect(answer.abstained).toBe(true);
    expect(answer.citations).toEqual([]);
    const result = await rag.retrieveEvidence('zzqxunsupportedtokennn', { purpose: 'research' });
    expect(result.abstained).toBe(true);
  });

  it('does not allow a caller to mutate stored scientific citation metadata', async () => {
    const first = (await rag.search('sensor faults hydraulic machinery', 1, 'scientific'))[0];
    const expectedPage = first.location!.pdf_page;
    const expectedAuthor = first.scientific!.authors[0];
    first.location!.pdf_page = 999;
    first.scientific!.authors[0] = 'changed by caller';
    first.scientific!.source_spans[0].start = -1;
    const next = (await rag.search('sensor faults hydraulic machinery', 1, 'scientific'))[0];
    expect(next.location!.pdf_page).toBe(expectedPage);
    expect(next.scientific!.authors[0]).toBe(expectedAuthor);
    expect(next.scientific!.source_spans[0].start).toBeGreaterThanOrEqual(0);
  });

  it('does not substitute research for missing asset-specific manufacturer evidence', async () => {
    const result = await rag.retrieveEvidence('sensor faults hydraulic machinery', { purpose: 'asset_technical', component });
    expect(result.supporting_research.length).toBeGreaterThan(0);
    expect(result.abstained).toBe(true);
    expect(result.abstention_reason).toBe('no_asset_applicable_manual');
    expect(result.hits).toEqual([]);
    const unknown = await rag.retrieveEvidence('hydraulic', { purpose: 'asset_technical', component: { ...component, identity_status: 'unknown' } });
    expect(unknown.abstention_reason).toBe('asset_identity_unverified');
  });

  it('prioritizes reviewed asset-specific manufacturer manuals and retains case/asset isolation', async () => {
    const dir = path.join(temp, 'synthetic-approved-manual');
    fs.cpSync(MANUALS, dir, { recursive: true });
    const metadataFile = path.join(dir, 'hab_4x_re50170_b_summary.json');
    const metadata = read(metadataFile);
    metadata.applicability = [{ component_id: component.id, model: 'HAB', series: '4X',
      source: 'ISOLATED SYNTHETIC TEST BOM, not a real installation', reviewed_by: 'synthetic-test-supervisor' }];
    write(metadataFile, metadata);
    const scoped = new RagService(db, { engine: 'typescript-c3', knowledgeDir: dir, scientificPilot: options });
    await scoped.build();
    const hits = await scoped.search('nitrogen tekanan hydraulic pressure', 10, undefined, component);
    expect(hits[0].kind).toBe('manual');
    expect(hits[0].document?.document_number).toBe('RE 50170-B');
    expect(hits[0].scope).toBe('specific');
    const technical = await scoped.retrieveEvidence('nitrogen 99,99% akumulator', { purpose: 'asset_technical', component });
    expect(technical.abstained).toBe(false);
    expect(technical.hits.every(h => h.kind === 'manual' && h.scope === 'specific')).toBe(true);
    const other = await scoped.retrieveEvidence('nitrogen 99,99% akumulator', { purpose: 'asset_technical', component: { ...component, id: 'OTHER-ASSET' } });
    expect(other.abstained).toBe(true);
  });

  it('does not infer manufacturer/model applicability from scientific search filters', async () => {
    const result = await rag.exploreKnowledge('hydraulic', { source_kind: 'scientific', manufacturer: 'Bosch Rexroth' });
    expect(result.hits).toEqual([]);
    const manuals = await rag.search('tekanan', 5, 'manual');
    expect(manuals.every(h => h.kind === 'manual')).toBe(true);
  });

  it('releases only confirmed metadata identifier false positives while preserving layout and provenance gates', async () => {
    const revisedFile = path.join(ROOT, 'output/scientific-rag-pilot-v2/review.json');
    const before = read(REVIEW);
    const after = read(revisedFile);
    expect(after.source_ledger_sha256).toBe(before.source_ledger_sha256);
    const revised = loadScientificPilot({ sourceDir: SOURCE, reviewFile: revisedFile });
    expect(revised.report.candidate_chunks).toBe(301);
    expect(revised.report.indexed_chunks).toBe(64);
    expect(revised.report.quarantined).toHaveLength(237);
    const oldEntries = new Map<string, { decision: string; reasons: string[]; text_sha256: string; pdf_page: number }>(
      before.documents.flatMap((d: { chunks: { chunk_id: string }[] }) => d.chunks.map(c => [c.chunk_id, c])));
    const newEntries = new Map<string, { decision: string }>(
      after.documents.flatMap((d: { chunks: { chunk_id: string }[] }) => d.chunks.map(c => [c.chunk_id, c])));
    let released = 0;
    for (const chunk of revised.chunks) {
      const original = oldEntries.get(chunk.scientific.chunk_id)!;
      expect(chunk.scientific.text_sha256).toBe(original.text_sha256);
      expect(chunk.location.pdf_page).toBe(original.pdf_page);
      if (original.decision === 'quarantine') {
        expect(original.reasons).toEqual(['NUMERIC_ROW_LAYOUT_NOT_VERIFIED']);
        released++;
      }
    }
    expect(released).toBe(16);
    for (const [id, entry] of oldEntries) {
      if (entry.decision === 'include_narrative') expect(newEntries.get(id)!.decision).toBe('include_narrative');
      if (entry.reasons.some(r => r.startsWith('MATHEMATICAL_') || r.startsWith('TABLE_FIGURE_'))) {
        expect(newEntries.get(id)!.decision).toBe('quarantine');
      }
    }
    const service = new RagService(db, { engine: 'typescript-c3', knowledgeDir: isolatedManuals,
      scientificPilot: { sourceDir: SOURCE, reviewFile: revisedFile } });
    expect(await service.build()).toBe(216);
    expect(await service.build()).toBe(216);
    for (const hit of await service.search('sensor faults hydraulic machinery', 3, 'scientific')) {
      expect(hit.scientific!.license).toBe('https://creativecommons.org/licenses/by/4.0/');
      expect(hit.scientific!.text_sha256).toBe(digest(hit.text));
      expect(hit.citation).toContain(`halaman PDF ${hit.location!.pdf_page}`);
    }
  });

  it('requires C3 and never loads science by treating its exported Markdown as manufacturer manuals', async () => {
    expect(() => new RagService(db, { engine: 'typescript', scientificPilot: options })).toThrow('TypeScript-C3');
    const dir = path.join(temp, 'misplaced-paper');
    fs.mkdirSync(dir);
    const ledger = read(path.join(SOURCE, 'ledger.json'));
    for (const ext of ['.md', '.json']) fs.copyFileSync(path.join(SOURCE, ledger[0].slug, ledger[0].slug + ext), path.join(dir, ledger[0].slug + ext));
    const service = new RagService(db, { engine: 'typescript-c3', knowledgeDir: dir });
    expect(await service.build()).toBe(0);
  });
});
