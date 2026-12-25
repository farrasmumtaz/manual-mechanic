import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { TypeScriptC3RagEngine } from '../src/rag/typescript-c3-rag.engine';
import { TypeScriptRagEngine } from '../src/rag/typescript-rag.engine';
import { readJsonLines, fileHash } from '../src/rag/index-files';
import { C3DiskStore } from '../src/rag/c3-disk-store';
import { createHash } from 'crypto';
import { RagService } from '../src/rag/rag.service';
import { DbService } from '../src/db/db.service';

describe('Bounded global C3 and persisted index correctness', () => {
  let dir: string;
  const rows = [{ id: 'a', text: 'hydraulic sensor pressure pressure oil' },
    { id: 'b', text: 'hydraulic sensor supplier pricing' }, { id: 'c', text: 'pressure sensor maintenance' },
    { id: 'd', text: 'pressure sensor maintenance' }, { id: 'empty', text: '' }];
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-c3-fixture-'));
    // Batas memori dihitung dari RSS seluruh proses; berkas tes yang jalan lebih dulu tidak boleh ikut dihitung.
    const measure = process.memoryUsage, before = measure().rss;
    jest.spyOn(process, 'memoryUsage').mockImplementation((() => { const now = measure(); return { ...now, rss: Math.max(1024 ** 2, now.rss - before) }; }) as typeof process.memoryUsage);
  });
  afterEach(() => { jest.restoreAllMocks(); fs.rmSync(dir, { recursive: true, force: true }); });
  it('matches global reference TF-IDF, normalization, ties and eligibility across passes', () => {
    const expected = new TypeScriptRagEngine(); expected.buildIndex(rows);
    const actual = new TypeScriptC3RagEngine(); let passes = 0;
    actual.buildFrom(function* () { passes++; for (const row of rows) yield row; });
    expect(passes).toBe(2);
    for (const q of ['hydraulic sensor', 'pressure pressure', 'supplier pricing', 'unsupported']) {
      for (const ids of [rows.map(r => r.id), ['c', 'd'], ['a']]) expect(actual.search(q, ids, 10)).toEqual(expected.search(q, ids, 10));
    }
  });
  it('reloads identical rankings without source text or rebuilding', () => {
    const engine = new TypeScriptC3RagEngine(); engine.buildFrom(() => rows);
    engine.saveIndex(path.join(dir, 'index'));
    const loaded = new TypeScriptC3RagEngine();
    const spy = jest.spyOn(loaded, 'buildIndex');
    loaded.loadIndex(path.join(dir, 'index'));
    expect(spy).not.toHaveBeenCalled();
    expect(loaded.search('sensor pressure', rows.map(r => r.id), 5)).toEqual(engine.search('sensor pressure', rows.map(r => r.id), 5));
  });
  it('rejects corruption, incompatible and incomplete artifacts', () => {
    const engine = new TypeScriptC3RagEngine(); engine.buildIndex(rows);
    const root = path.join(dir, 'index'); engine.saveIndex(root);
    fs.appendFileSync(path.join(root, 'chunks.jsonl'), ' ');
    expect(() => new TypeScriptC3RagEngine().loadIndex(root)).toThrow('INTEGRITY');
    expect(() => new TypeScriptC3RagEngine().loadIndex(dir)).toThrow();
    const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')); m.version = 999;
    fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify(m));
    expect(() => new TypeScriptC3RagEngine().loadIndex(root)).toThrow('INCOMPATIBLE');
  });
  it('rejects memory exhaustion, duplicate IDs and mutation between passes without losing previous snapshot', () => {
    const engine = new TypeScriptC3RagEngine(); engine.buildIndex(rows);
    const before = engine.search('sensor', ['a', 'b'], 2);
    expect(() => engine.buildFrom(() => rows, 1)).toThrow('MEMORY_BUDGET');
    expect(() => engine.buildFrom(() => [rows[0], rows[0]])).toThrow('DUPLICATE');
    let calls = 0;
    expect(() => engine.buildFrom(() => { calls++; return calls === 1 ? rows : rows.map(r => ({ ...r, text: r.text + ' altered' })); })).toThrow('SOURCE_CHANGED');
    expect(engine.search('sensor', ['a', 'b'], 2)).toEqual(before);
  });
  it('reads UTF-8 split across bounded buffers exactly', () => {
    const file = path.join(dir, 'unicode.jsonl');
    const data = { text: 'é'.repeat(65536) };
    fs.writeFileSync(file, JSON.stringify(data) + '\n');
    expect([...readJsonLines(file)]).toEqual([data]);
  });

  it('preserves global scoring and ties with disk-backed vocabulary/postings and reload', () => {
    const source = path.join(dir, 'corpus.jsonl');
    fs.writeFileSync(source, rows.map(r => JSON.stringify({ ...r, kind: 'manual' })).join('\n') + '\n');
    const root = path.join(dir, 'disk'); C3DiskStore.build(source, root);
    const reference = new TypeScriptRagEngine(); reference.buildIndex(rows);
    const memory = new TypeScriptC3RagEngine(); memory.buildIndex(rows);
    const disk = new TypeScriptC3RagEngine(); disk.loadIndex(root);
    try {
      for (const query of ['hydraulic sensor', 'pressure pressure', 'supplier pricing', 'unsupported']) {
        for (const ids of [rows.map(r => r.id), ['c', 'd'], ['a']]) expect(disk.search(query, ids, 10)).toEqual(reference.search(query, ids, 10));
      }
      expect(disk.diskBacked).toBe(true);
      expect(disk.search('sensor', ['a'], 0)).toEqual([]);
      expect(disk.search('sensor', ['a'], -1)).toEqual([]);
      expect(disk.getTermId('hydraulic')).toBe(memory.getTermId('hydraulic'));
      expect(disk.getPostingList(disk.getTermId('hydraulic')!)).toEqual(memory.getPostingList(memory.getTermId('hydraulic')!));
      expect((disk.diskMetadata('a') as { text: string }).text).toBe(rows[0].text);
      expect(() => disk.search('sensor', ['bad'], 2)).toThrow();
      expect(() => disk.search('sensor', ['a', 'a'], 2)).toThrow();
    } finally { disk.closeDiskIndex(); }
  });

  it('rejects incomplete, corrupted and incompatible disk indexes', () => {
    const source = path.join(dir, 'corpus.jsonl'); fs.writeFileSync(source, rows.map(r => JSON.stringify({ ...r, kind: 'manual' })).join('\n'));
    const root = path.join(dir, 'disk'); C3DiskStore.build(source, root);
    fs.appendFileSync(path.join(root, 'index.sqlite'), 'corrupt');
    expect(() => new TypeScriptC3RagEngine().loadIndex(root)).toThrow('INTEGRITY');
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));manifest.version = 99;
    fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify(manifest));
    expect(() => new TypeScriptC3RagEngine().loadIndex(root)).toThrow('INCOMPATIBLE');
  });

  it('does not publish a partial disk index after budget failure or duplicate input', () => {
    const source = path.join(dir, 'corpus.jsonl'); fs.writeFileSync(source, [rows[0], rows[0]].map(r => JSON.stringify({ ...r, kind: 'manual' })).join('\n'));
    const root = path.join(dir, 'disk');
    expect(() => C3DiskStore.build(source, root)).toThrow();
    expect(fs.existsSync(root)).toBe(false);
    expect(() => C3DiskStore.build(source, root + 'budget', 1)).toThrow('MEMORY_BUDGET');
    expect(fs.existsSync(root + 'budget')).toBe(false);
  });

  it('rejects duplicate scientific content and asset-specific research without dropping rows', () => {
    const source = path.join(dir, 'science.jsonl');
    const text = 'Verified source paragraph about hydraulic sensor measurements.';
    const row = { id: 'scientific:a', locator: 'a', kind: 'scientific', research_scope: 'general', text, location: { pdf_page: 1 },
      scientific: { evidence_role: 'technical_diagnosis', text_sha256: createHash('sha256').update(text).digest('hex'),
        source_sha256: 'a'.repeat(64), source_id: 'sha256:' + 'a'.repeat(64), chunk_id: 'a', doi: '',
        title: 'Synthetic research', authors: ['Test Author'], year: 2021, acceptance_policy: 'local_research',
        offset_unit: 'unicode_codepoint_in_pypdf_page_text', source_spans: [{ start: 0, end: text.length, raw_sha256: 'b'.repeat(64) }] } };
    fs.writeFileSync(source, [row, { ...row, id: 'scientific:b', locator: 'b', scientific: { ...row.scientific, chunk_id: 'b' } }].map(r => JSON.stringify(r)).join('\n'));
    const root = path.join(dir, 'duplicates');
    expect(() => C3DiskStore.build(source, root)).toThrow();
    expect(fs.existsSync(root)).toBe(false);
    fs.writeFileSync(source, JSON.stringify({ ...row, research_scope: 'specific' }));
    expect(() => C3DiskStore.build(source, path.join(dir, 'scope'))).toThrow('PROVENANCE');
  });

  it('keeps the active snapshot coherent when a persisted corpus reload fails', async () => {
    const source = path.join(dir, 'manual.jsonl');
    fs.writeFileSync(source, rows.map(r => JSON.stringify({ ...r, kind: 'manual', source: 'Synthetic manual',
      file: 'fixture.md', locator: r.id, heading: 'Fixture', manual: { scope: 'general' } })).join('\n'));
    const root = path.join(dir, 'snapshot'); fs.mkdirSync(root);
    C3DiskStore.build(source, path.join(root, 'engine'));
    const manifest = { version: 1, storage: 'sqlite-c3', chunks: rows.length, scientific_chunks: 0,
      memory_budget_bytes: 2 * 1024 ** 3, engine_manifest_sha256: fileHash(path.join(root, 'engine/manifest.json')) };
    const header = path.join(root, 'corpus-manifest.json'); fs.writeFileSync(header, JSON.stringify(manifest));
    const rag = new RagService({ q: async () => [] } as unknown as DbService,
      { engine: 'typescript-c3', isolatedIndexDirectory: root });
    try {
      expect(await rag.build()).toBe(rows.length);
      const before = await rag.search('hydraulic sensor', 3, 'manual');
      fs.writeFileSync(header, JSON.stringify({ ...manifest, chunks: 1000 }));
      await expect(rag.build()).rejects.toThrow('COUNT_MISMATCH');
      expect(await rag.search('hydraulic sensor', 3, 'manual')).toEqual(before);
    } finally { rag.onModuleDestroy(); }
  });
});
