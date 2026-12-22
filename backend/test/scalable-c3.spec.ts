import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { TypeScriptC3RagEngine } from '../src/rag/typescript-c3-rag.engine';
import { TypeScriptRagEngine } from '../src/rag/typescript-rag.engine';
import { readJsonLines } from '../src/rag/index-files';

describe('Bounded global C3 and persisted index correctness', () => {
  let dir: string;
  const rows = [{ id: 'a', text: 'hydraulic sensor pressure pressure oil' },
    { id: 'b', text: 'hydraulic sensor supplier pricing' }, { id: 'c', text: 'pressure sensor maintenance' },
    { id: 'd', text: 'pressure sensor maintenance' }, { id: 'empty', text: '' }];
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-c3-fixture-')); });
  afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); });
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
});
