import * as fs from 'fs';
import * as path from 'path';
import { createHash, randomUUID } from 'crypto';
import { getHeapStatistics } from 'v8';
import { tokens } from './typescript-rag.engine';
import { fileHash, readJsonLines } from './index-files';
import type { EngineSearchHit } from './rag-engine.interface';
import type { ScientificMetadata } from './scientific-pilot';

type Row = Record<string, string | number | null>;
interface Statement {
  get(...params: (string | number)[]): Row | undefined;
  run(...params: (string | number | null)[]): unknown;
  iterate(...params: (string | number)[]): Iterable<Row>;
}
interface Database { exec(sql: string): void; prepare(sql: string): Statement; close(): void }
interface CorpusRow {
  id: string; text: string; kind: string; research_scope?: string; manual?: unknown; locator?: string;
  scientific?: ScientificMetadata;
  location?: { pdf_page: number };
}
const roles = new Set(['technical_diagnosis', 'maintenance', 'procurement_economics', 'safety', 'ai_research']);
function database(file: string, readOnly: boolean): Database {
  // Node 24 built-in SQLite. Loaded only for explicitly selected disk storage.
  const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (p: string, o: { readOnly: boolean }) => Database };
  const db = new DatabaseSync(file, { readOnly });
  db.exec('PRAGMA cache_size=-32768; PRAGMA mmap_size=0; PRAGMA temp_store=FILE;');
  return db;
}
export function checkDiskIndexBudget(root: string, budget: number, writing = true): void {
  const memory = process.memoryUsage();
  if (memory.rss > budget || memory.heapUsed > getHeapStatistics().heap_size_limit * 0.8) throw Error('C3_DISK_MEMORY_BUDGET_EXHAUSTED');
  if (writing) {
    const disk = fs.statfsSync(root);
    if (disk.bavail * disk.bsize < 5 * 1024 ** 3) throw Error('C3_DISK_RESERVE_EXHAUSTED');
  }
}

/** C3 storage alternative. Vocabulary, vectors, postings and full metadata stay on disk. */
export class C3DiskStore {
  private readonly ids: string[] = [];
  private readonly positions = new Map<string, number>();
  private readonly norms: Float64Array;
  private readonly term: Statement;
  private readonly posting: Statement;
  private readonly metadata: Statement;
  private candidateCount = 0;
  private constructor(private readonly db: Database, private readonly manifest: Record<string, number>) {
    this.norms = new Float64Array(manifest.chunks);
    for (const d of db.prepare('SELECT pos,id,norm FROM documents ORDER BY pos').iterate()) {
      if (d.pos !== this.ids.length || typeof d.id !== 'string' || typeof d.norm !== 'number' || !Number.isFinite(d.norm) || d.norm <= 0) throw Error('INVALID_C3_DISK_DOCUMENT');
      this.positions.set(d.id, this.ids.length); this.ids.push(d.id); this.norms[Number(d.pos)] = d.norm;
    }
    this.term = db.prepare('SELECT id,idf FROM terms WHERE term=?');
    this.posting = db.prepare('SELECT doc,f FROM postings WHERE term=? ORDER BY doc');
    this.metadata = db.prepare('SELECT metadata FROM documents WHERE id=?');
  }

  static build(corpus: string, directory: string, budget = 2 * 1024 ** 3, limit = Infinity, progress?: (measurement: unknown) => void) {
    if (limit !== Infinity && (!Number.isSafeInteger(limit) || limit < 1)) throw Error('INVALID_SAMPLE_LIMIT');
    if (fs.existsSync(directory)) throw Error('INDEX_DESTINATION_EXISTS');
    const pending = directory + '.pending-' + randomUUID(); fs.mkdirSync(pending, { recursive: true });
    checkDiskIndexBudget(pending, budget);
    const inputHash = fileHash(corpus);
    const started = performance.now();
    const db = database(path.join(pending, 'index.sqlite'), false);
    let n = 0, scientific = 0, entries = 0;
    const profiles: unknown[] = [];
    const profile = (phase: string) => {
      checkDiskIndexBudget(pending, budget);
      const measurement = { phase, documents: n, ...process.memoryUsage(), ms: performance.now() - started };
      profiles.push(measurement); progress?.(measurement);
    };
    const sourceDocuments = new Set<string>();
    try {
      db.exec('PRAGMA synchronous=FULL; CREATE TABLE terms(id INTEGER PRIMARY KEY,term TEXT UNIQUE NOT NULL,df INTEGER NOT NULL,idf REAL); CREATE TABLE documents(pos INTEGER PRIMARY KEY,id TEXT UNIQUE NOT NULL,kind TEXT NOT NULL,role TEXT,doi TEXT,manual TEXT,metadata TEXT NOT NULL,tf TEXT NOT NULL,norm REAL,scientific_hash TEXT UNIQUE); CREATE TABLE postings(term INTEGER NOT NULL,doc INTEGER NOT NULL,f INTEGER NOT NULL,PRIMARY KEY(term,doc)) WITHOUT ROWID;');
      const term = db.prepare('INSERT INTO terms(term,df) VALUES(?,1) ON CONFLICT(term) DO UPDATE SET df=df+1 RETURNING id');
      const posting = db.prepare('INSERT INTO postings VALUES(?,?,?)');
      const doc = db.prepare('INSERT INTO documents(pos,id,kind,role,doi,manual,metadata,tf,scientific_hash) VALUES(?,?,?,?,?,?,?,?,?)');
      db.exec('BEGIN');
      for (const value of readJsonLines(corpus)) {
        if (n >= limit) break;
        const c = value as CorpusRow;
        if (typeof c.id !== 'string' || !c.id || typeof c.text !== 'string' || !['manual', 'scientific'].includes(c.kind)) throw Error('INVALID_DISK_CORPUS_ROW');
        if (c.kind === 'manual' && c.scientific) throw Error('SCIENTIFIC_SOURCE_CANNOT_BECOME_MANUAL');
        const s = c.scientific;
        if (c.kind === 'scientific') {
          if (!s || c.manual || c.research_scope !== 'general' || !roles.has(s.evidence_role ?? '')
            || s.text_sha256 !== createHash('sha256').update(c.text).digest('hex') || !s.chunk_id
            || s.chunk_id !== c.locator || typeof s.title !== 'string' || !s.title.trim()
            || !Array.isArray(s.authors) || !s.authors.length || !s.authors.every(a => typeof a === 'string' && a.trim())
            || !Number.isInteger(s.year) || s.year < 1900 || s.year > new Date().getFullYear() || typeof s.doi !== 'string'
            || (!s.doi && (s.acceptance_policy !== 'local_research' || s.source_id !== 'sha256:' + s.source_sha256))
            || !/^[a-f0-9]{64}$/.test(s.source_sha256) || !Number.isInteger(c.location?.pdf_page) || (c.location?.pdf_page ?? 0) <= 0
            || s.offset_unit !== 'unicode_codepoint_in_pypdf_page_text' || !Array.isArray(s.source_spans) || !s.source_spans.length
            || !s.source_spans.every((v, i) => v && Number.isInteger(v.start) && Number.isInteger(v.end) && v.start >= 0 && v.end > v.start
              && /^[a-f0-9]{64}$/.test(v.raw_sha256) && (i === 0 || s.source_spans[i - 1].end <= v.start))) throw Error('INVALID_DISK_SCIENTIFIC_PROVENANCE');
          scientific++; sourceDocuments.add(s.source_sha256);
        }
        const tf = new Map<string, number>();
        for (const t of tokens(c.text)) tf.set(t, (tf.get(t) ?? 0) + 1);
        const numeric: [number, number][] = [];
        for (const [word, f] of tf) {
          const id = Number(term.get(word)!.id); numeric.push([id, f]); posting.run(id, n, f); entries++;
        }
        doc.run(n, c.id, c.kind, s?.evidence_role ?? '', s?.doi ?? '', JSON.stringify(c.kind === 'manual' ? c : null), JSON.stringify(c), JSON.stringify(numeric), c.kind === 'scientific' ? s!.text_sha256 : null);
        n++;
        if (n % 256 === 0) { db.exec('COMMIT; BEGIN'); checkDiskIndexBudget(pending, budget); }
        if (n % 10000 === 0) profile('global_df');
      }
      db.exec('COMMIT'); profile('df_complete');
      const updateIdf = db.prepare('UPDATE terms SET idf=? WHERE id=?');
      db.exec('BEGIN'); let terms = 0;
      for (const t of db.prepare('SELECT id,df FROM terms ORDER BY id').iterate()) {
        updateIdf.run(Math.log((Math.max(1, n) + 1) / (Number(t.df) + 1)) + 1, Number(t.id));
        if (++terms % 8192 === 0) { db.exec('COMMIT; BEGIN'); checkDiskIndexBudget(pending, budget); }
      }
      db.exec('COMMIT'); profile('idf_complete');
      const idf = db.prepare('SELECT idf FROM terms WHERE id=?');
      const norm = db.prepare('UPDATE documents SET norm=? WHERE pos=?');
      const cache = new Map<number, number>();
      db.exec('BEGIN'); let normalized = 0;
      for (const d of db.prepare('SELECT pos,tf FROM documents ORDER BY pos').iterate()) {
        let squared = 0;
        for (const [id, f] of JSON.parse(String(d.tf)) as [number, number][]) {
          let weight = cache.get(id);
          if (weight === undefined) {
            weight = Number(idf.get(id)!.idf);
            if (cache.size >= 8192) cache.clear();
            cache.set(id, weight);
          }
          const w = (1 + Math.log(f)) * weight; squared += w * w;
        }
        norm.run(Math.sqrt(squared) || 1, Number(d.pos));
        if (++normalized % 256 === 0) { db.exec('COMMIT; BEGIN'); checkDiskIndexBudget(pending, budget); }
      }
      db.exec('COMMIT'); profile('norm_complete');
      if (normalized !== n || Number(db.prepare('SELECT count(*) n FROM documents WHERE norm IS NULL').get()!.n) !== 0
        || fileHash(corpus) !== inputHash) throw Error('INCOMPLETE_OR_CHANGED_DISK_CORPUS');
      const check = db.prepare('PRAGMA integrity_check').get();
      if (!check || Object.values(check)[0] !== 'ok') throw Error('SQLITE_INTEGRITY_ERROR');
      const maxPosting = Number(db.prepare('SELECT coalesce(max(df),0) n FROM terms').get()!.n);
      db.close();
      const manifest = { version: 2, storage: 'sqlite-c3', tokenizer: createHash('sha256').update(tokens.toString()).digest('hex'),
        chunks: n, scientific_chunks: scientific, scientific_documents: sourceDocuments.size, terms, entries,
        max_posting_length: maxPosting,
        source_sha256: inputHash, db_sha256: fileHash(path.join(pending, 'index.sqlite')), budget_bytes: budget,
        build_ms: performance.now() - started, peak_rss_bytes: process.resourceUsage().maxRSS * 1024, profiles };
      fs.writeFileSync(path.join(pending, 'manifest.json'), JSON.stringify(manifest, null, 2));
      fs.renameSync(pending, directory); return manifest;
    } catch (error) {
      try { db.exec('ROLLBACK'); } catch { /* no active transaction after successful commit */ }
      try { db.close(); } catch { /* already closed during publication */ }
      throw error;
    }
  }

  static open(directory: string, budget: number): C3DiskStore {
    const m = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
    if (m.version !== 2 || m.storage !== 'sqlite-c3' || m.tokenizer !== createHash('sha256').update(tokens.toString()).digest('hex')
      || !Number.isSafeInteger(m.chunks) || m.chunks < 0 || m.chunks * 256 > budget / 2) throw Error('INCOMPATIBLE_C3_DISK_INDEX');
    if (fileHash(path.join(directory, 'index.sqlite')) !== m.db_sha256) throw Error('C3_DISK_INTEGRITY_ERROR');
    checkDiskIndexBudget(directory, budget, false);
    const db = database(path.join(directory, 'index.sqlite'), true);
    try {
      if (Number(db.prepare('SELECT count(*) n FROM documents').get()!.n) !== m.chunks
        || Number(db.prepare('SELECT count(*) n FROM terms').get()!.n) !== m.terms) throw Error('C3_DISK_COUNT_ERROR');
      return new C3DiskStore(db, m);
    } catch (error) { db.close(); throw error; }
  }

  *projections(): Generator<unknown> {
    for (const row of this.db.prepare('SELECT id,kind,role,doi,manual FROM documents ORDER BY pos').iterate()) {
      if (row.kind === 'manual') yield JSON.parse(String(row.manual));
      else yield { id: row.id, kind: 'scientific', research_scope: 'general', scientific: { evidence_role: row.role, doi: row.doi }, text: '' };
    }
  }
  materialize(id: string): unknown { const row = this.metadata.get(id); return row ? JSON.parse(String(row.metadata)) : undefined; }
  termId(word: string): number | undefined { const row = this.term.get(word); return row ? Number(row.id) - 1 : undefined; }
  postingList(id: number): Uint32Array | undefined {
    if (!Number.isInteger(id) || id < 0 || id >= this.manifest.terms) return undefined;
    return Uint32Array.from([...this.posting.iterate(id + 1)].map(p => Number(p.doc)));
  }
  search(query: string, eligibleIds: string[], topK: number): EngineSearchHit[] {
    this.candidateCount = 0;
    const eligible = new Set<number>();
    for (const id of eligibleIds) {
      const pos = this.positions.get(id);
      if (pos === undefined || eligible.has(pos)) throw Error('INVALID_OR_DUPLICATE_ELIGIBLE_ID');
      eligible.add(pos);
    }
    if (topK <= 0 || !eligible.size) return [];
    const tf = new Map<string, number>(); for (const t of tokens(query)) tf.set(t, (tf.get(t) ?? 0) + 1);
    const weights: { id: number; idf: number; w: number }[] = []; let squared = 0;
    for (const [word, f] of tf) {
      const row = this.term.get(word); if (!row) continue;
      const idf = Number(row.idf), w = (1 + Math.log(f)) * idf;
      if (w > 0) { weights.push({ id: Number(row.id), idf, w }); squared += w * w; }
    }
    if (!weights.length || !eligible.size) return [];
    const dot = new Map<number, number>();
    for (const q of weights) for (const p of this.posting.iterate(q.id)) {
      const pos = Number(p.doc); if (!eligible.has(pos)) continue;
      dot.set(pos, (dot.get(pos) ?? 0) + q.w * (1 + Math.log(Number(p.f))) * q.idf);
    }
    this.candidateCount = dot.size;
    const qnorm = Math.sqrt(squared);
    const scored: [number, number][] = [];
    for (const [pos, value] of dot) { const score = value / (qnorm * this.norms[pos]); if (score > 0.01) scored.push([score, pos]); }
    scored.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    return scored.slice(0, topK).map(([score, pos]) => ({ id: this.ids[pos], score }));
  }
  diagnostics() {
    return { chunkCount: this.ids.length, vocabularySize: this.manifest.terms, totalPostingEntries: this.manifest.entries,
      avgPostingLength: this.manifest.terms ? Math.round(this.manifest.entries / this.manifest.terms * 100) / 100 : 0,
      maxPostingLength: this.manifest.max_posting_length ?? 0, lastCandidateCount: this.candidateCount, postingPayloadBytes: 0, postingRepresentation: 'sqlite-c3' };
  }
  close(): void { this.db.close(); }
}
