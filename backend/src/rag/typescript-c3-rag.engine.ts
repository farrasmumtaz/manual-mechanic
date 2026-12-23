import * as fs from 'fs';
import * as path from 'path';
import { createHash, randomUUID } from 'crypto';
import { getHeapStatistics } from 'v8';
import { readJsonLines, fileHash } from './index-files';
import { C3DiskStore } from './c3-disk-store';
import { EngineBuildStats, EngineChunkInput, EngineSearchHit, RagSearchEngine } from './rag-engine.interface';
import { OptimizedIndexDiagnostics } from './typescript-optimized-rag.engine';
import { tokens } from './typescript-rag.engine';

const MAX_UINT32 = 0xffffffff;

interface NumericIndexedChunk {
  id: string;
  tf: CompactTf;
  norm: number;
}

/** Preserve insertion order for exact norm accumulation; compact retained frequencies. */
class CompactTf {
  private readonly terms: Uint32Array;
  private readonly frequencies: Uint32Array;
  constructor(tf: Map<number, number>) {
    for (const [term, f] of tf) {
      if (!Number.isInteger(term) || term < 0 || term > MAX_UINT32 || !Number.isInteger(f) || f < 1 || f > MAX_UINT32) throw new Error('INVALID_C3_UINT32_VECTOR');
    }
    this.terms = Uint32Array.from(tf.keys());
    this.frequencies = Uint32Array.from(tf.values());
  }
  get(term: number): number | undefined {
    const i = this.terms.indexOf(term);
    return i < 0 ? undefined : this.frequencies[i];
  }
  has(term: number): boolean { return this.terms.indexOf(term) >= 0; }
  *keys(): Generator<number> { yield* this.terms; }
  *[Symbol.iterator](): Generator<[number, number]> {
    for (let i = 0; i < this.terms.length; i++) yield [this.terms[i], this.frequencies[i]];
  }
}

/**
 * Group C (Phase C3): TypeScript inverted index with numeric term IDs and
 * compact `Uint32Array` posting lists per term (2-pass exact allocation).
 * Preserves C2's term frequencies, IDF, cosine dot-product order, threshold (> 0.01),
 * and original corpus tie-breaking order.
 */
export class TypeScriptC3RagEngine implements RagSearchEngine {
  private disk: C3DiskStore | undefined;
  get diskBacked(): boolean { return this.disk !== undefined; }
  closeDiskIndex(): void { this.disk?.close(); this.disk = undefined; }
  diskProjections(): Iterable<unknown> { if (!this.disk) throw Error('DISK_INDEX_REQUIRED'); return this.disk.projections(); }
  diskMetadata(id: string): unknown { return this.disk?.materialize(id); }
  readonly kind = 'typescript-c3' as const;
  private chunks: NumericIndexedChunk[] = [];
  private termToId = new Map<string, number>();
  private idf: number[] = [];
  private idToPos = new Map<string, number>();
  private postings: Uint32Array[] = [];
  private lastCandidateCount = 0;
  private totalPostingEntries = 0;
  private maxPostingLength = 0;
  private postingPayloadBytes = 0;

  static validateRange(chunkCount: number, totalEntries: number): void {
    if (!Number.isSafeInteger(chunkCount) || chunkCount < 0 || chunkCount > MAX_UINT32) {
      throw new RangeError(`Chunk count exceeds Uint32 range: ${chunkCount}`);
    }
    if (!Number.isSafeInteger(totalEntries) || totalEntries < 0 || totalEntries > MAX_UINT32) {
      throw new RangeError(`Posting entries exceed Uint32 range: ${totalEntries}`);
    }
  }

  static validatePostingBounds(list: Uint32Array, chunkCount: number): void {
    for (let i = 0; i < list.length; i++) {
      if (list[i] >= chunkCount) {
        throw new RangeError(`Posting entry out of bounds: ${list[i]} >= ${chunkCount}`);
      }
    }
  }

  buildIndex(inputs: EngineChunkInput[]): EngineBuildStats {
    return this.buildFrom(() => inputs);
  }

  /** Reopenable input: two global passes, retaining no source text or first-pass TF maps. */
  buildFrom(source: () => Iterable<EngineChunkInput>, budgetBytes = 2 * 1024 ** 3): EngineBuildStats {
    const termToId = new Map<string, number>();
    const df: number[] = [];
    const ids: string[] = [];
    const contentHashes: string[] = [];
    const idToPos = new Map<string, number>();
    let totalTokens = 0;
    let entries = 0;
    const startRss = process.memoryUsage().rss;
    const check = () => {
      if (process.memoryUsage().rss - startRss > budgetBytes) throw new Error('C3_MEMORY_BUDGET_EXHAUSTED');
      if (process.memoryUsage().heapUsed > getHeapStatistics().heap_size_limit * 0.8) throw new Error('C3_HEAP_BUDGET_EXHAUSTED');
    };
    for (const c of source()) {
      if (!c.id || idToPos.has(c.id)) throw new Error('DUPLICATE_OR_EMPTY_CHUNK_ID');
      idToPos.set(c.id, ids.length);
      ids.push(c.id);
      contentHashes.push(createHash('sha256').update(c.text).digest('hex'));
      const unique = new Set<number>();
      const words = tokens(c.text);
      totalTokens += words.length;
      for (const t of words) {
        let id = termToId.get(t);
        if (id === undefined) { id = termToId.size; termToId.set(t, id); df.push(0); }
        unique.add(id);
      }
      for (const id of unique) { df[id]++; entries++; }
      if (ids.length % 128 === 0) check();
    }
    TypeScriptC3RagEngine.validateRange(ids.length, entries);
    check();
    // Reserve posting payload before allocation. TF maps remain subject to the RSS guard.
    if (entries * 12 + (process.memoryUsage().rss - startRss) > budgetBytes) throw new Error('C3_MEMORY_BUDGET_EXHAUSTED');
    const postings = df.map(n => new Uint32Array(n));
    const cursors = new Uint32Array(df.length);
    const idf = df.map(n => Math.log((Math.max(1, ids.length) + 1) / (n + 1)) + 1);
    const indexed: NumericIndexedChunk[] = [];
    for (const c of source()) {
      const pos = indexed.length;
      if (c.id !== ids[pos] || createHash('sha256').update(c.text).digest('hex') !== contentHashes[pos]) throw new Error('C3_SOURCE_CHANGED_BETWEEN_PASSES');
      const tf = new Map<number, number>();
      for (const word of tokens(c.text)) {
        const id = termToId.get(word);
        if (id === undefined) throw new Error('C3_SOURCE_CHANGED_BETWEEN_PASSES');
        tf.set(id, (tf.get(id) ?? 0) + 1);
      }
      let norm2 = 0;
      for (const [id, f] of tf) {
        if (cursors[id] >= postings[id].length) throw new Error('C3_SOURCE_CHANGED_BETWEEN_PASSES');
        postings[id][cursors[id]++] = pos;
        const w = (1 + Math.log(f)) * idf[id]; norm2 += w * w;
      }
      indexed.push({ id: c.id, tf: new CompactTf(tf), norm: Math.sqrt(norm2) || 1 });
      if (indexed.length % 128 === 0) check();
    }
    if (indexed.length !== ids.length || df.some((n, id) => n !== cursors[id])) throw new Error('C3_SOURCE_CHANGED_BETWEEN_PASSES');
    check();
    this.disk?.close(); this.disk = undefined;
    this.chunks = indexed; this.termToId = termToId; this.idf = idf;
    this.idToPos = idToPos; this.postings = postings;
    this.totalPostingEntries = entries; this.postingPayloadBytes = entries * 4;
    this.maxPostingLength = df.reduce((a, b) => Math.max(a, b), 0); this.lastCandidateCount = 0;
    return { chunkCount: indexed.length, vocabularySize: df.length, totalTokens };
  }

  saveIndex(directory: string): void {
    if (this.disk) throw new Error('DISK_INDEX_IS_ALREADY_PERSISTED');
    if (fs.existsSync(directory)) throw new Error('INDEX_DESTINATION_EXISTS');
    const temp = directory + '.pending-' + randomUUID();
    fs.mkdirSync(temp, { recursive: true });
    const write = (name: string, rows: Iterable<unknown>) => {
      const fd = fs.openSync(path.join(temp, name), 'wx');
      try { for (const row of rows) fs.writeSync(fd, JSON.stringify(row) + '\n'); fs.fsyncSync(fd); }
      finally { fs.closeSync(fd); }
    };
    const self = this;
    write('chunks.jsonl', (function* () { for (const c of self.chunks) yield { id: c.id, tf: [...c.tf], norm: c.norm }; })());
    write('terms.jsonl', (function* () { for (const [term, id] of self.termToId) yield { term, id, idf: self.idf[id], postings: Array.from(self.postings[id]) }; })());
    const files = Object.fromEntries(['chunks.jsonl', 'terms.jsonl'].map(n => [n, { sha256: fileHash(path.join(temp, n)), bytes: fs.statSync(path.join(temp, n)).size }]));
    fs.writeFileSync(path.join(temp, 'manifest.json'), JSON.stringify({ version: 1, tokenizer: createHash('sha256').update(tokens.toString()).digest('hex'), chunks: this.chunks.length, terms: this.idf.length, files }));
    fs.renameSync(temp, directory);
  }

  loadIndex(directory: string, budgetBytes = 2 * 1024 ** 3): void {
    const m = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
    if (m.storage === 'sqlite-c3') {
      const disk = C3DiskStore.open(directory, budgetBytes);
      this.disk?.close(); this.disk = disk;
      this.chunks = []; this.termToId.clear(); this.idf = []; this.postings = []; this.idToPos.clear();
      return;
    }
    if (m.version !== 1 || m.tokenizer !== createHash('sha256').update(tokens.toString()).digest('hex')) throw new Error('INCOMPATIBLE_C3_INDEX');
    for (const name of ['chunks.jsonl', 'terms.jsonl']) {
      const file = path.join(directory, name);
      if (m.files?.[name]?.sha256 !== fileHash(file) || m.files[name].bytes !== fs.statSync(file).size) throw new Error('C3_INDEX_INTEGRITY_ERROR');
    }
    const fresh = new TypeScriptC3RagEngine();
    for (const row of readJsonLines(path.join(directory, 'chunks.jsonl'))) {
      const c = row as { id: string; tf: [number, number][]; norm: number };
      if (!c.id || fresh.idToPos.has(c.id) || !Number.isFinite(c.norm) || c.norm <= 0
        || !Array.isArray(c.tf) || c.tf.some(([id, f]) => !Number.isInteger(id) || id < 0 || !Number.isInteger(f) || f <= 0)
        || new Set(c.tf.map(t => t[0])).size !== c.tf.length) throw new Error('INVALID_C3_VECTOR');
      fresh.idToPos.set(c.id, fresh.chunks.length);
      fresh.chunks.push({ id: c.id, tf: new CompactTf(new Map(c.tf)), norm: c.norm });
      if (process.memoryUsage().rss > budgetBytes) throw new Error('C3_MEMORY_BUDGET_EXHAUSTED');
    }
    for (const row of readJsonLines(path.join(directory, 'terms.jsonl'))) {
      const t = row as { term: string; id: number; idf: number; postings: number[] };
      if (t.id !== fresh.idf.length || typeof t.term !== 'string' || fresh.termToId.has(t.term)
        || !Array.isArray(t.postings) || t.idf !== Math.log((Math.max(1, fresh.chunks.length) + 1) / (t.postings.length + 1)) + 1
        || t.postings.some((pos, i) => !Number.isInteger(pos) || pos < 0 || pos >= fresh.chunks.length
          || (i > 0 && pos <= t.postings[i - 1]) || !fresh.chunks[pos].tf.has(t.id))) throw new Error('INVALID_C3_POSTING');
      fresh.termToId.set(t.term, t.id); fresh.idf.push(t.idf); fresh.postings.push(Uint32Array.from(t.postings));
      fresh.totalPostingEntries += t.postings.length; fresh.maxPostingLength = Math.max(fresh.maxPostingLength, t.postings.length);
      if (process.memoryUsage().rss > budgetBytes) throw new Error('C3_MEMORY_BUDGET_EXHAUSTED');
    }
    let total = 0;
    for (const c of fresh.chunks) {
      let norm = 0;
      for (const [id, f] of c.tf) {
        if (id >= fresh.idf.length) throw new Error('INVALID_C3_TERM');
        const w = (1 + Math.log(f)) * fresh.idf[id]; norm += w * w; total++;
      }
      if ((Math.sqrt(norm) || 1) !== c.norm) throw new Error('INVALID_C3_NORMALIZATION');
    }
    if (fresh.chunks.length !== m.chunks || fresh.idf.length !== m.terms || total !== fresh.totalPostingEntries) throw new Error('INVALID_C3_COUNTS');
    fresh.postingPayloadBytes = fresh.totalPostingEntries * 4;
    this.disk?.close(); this.disk = undefined;
    Object.assign(this, fresh);
  }

  search(query: string, eligibleChunkIds: string[], topK: number): EngineSearchHit[] {
    if (this.disk) return this.disk.search(query, eligibleChunkIds, topK);
    const eligibleMask = new Uint8Array(this.chunks.length);
    for (const id of eligibleChunkIds) {
      const pos = this.idToPos.get(id);
      if (pos === undefined) throw new Error(`Invalid eligible chunk ID: ${id}`);
      if (eligibleMask[pos] === 1) throw new Error(`Duplicate eligible chunk ID: ${id}`);
      eligibleMask[pos] = 1;
    }
    if (!this.chunks.length || topK <= 0 || !eligibleChunkIds.length) {
      this.lastCandidateCount = 0;
      return [];
    }

    const qtf = new Map<string, number>();
    for (const t of tokens(query)) qtf.set(t, (qtf.get(t) || 0) + 1);

    const qw: Array<[number, number]> = [];
    let qn = 0;
    for (const [t, f] of qtf) {
      const termId = this.termToId.get(t);
      if (termId === undefined) continue;
      const w = (1 + Math.log(f)) * this.idf[termId];
      if (w > 0) {
        qw.push([termId, w]);
        qn += w * w;
      }
    }
    qn = Math.sqrt(qn);
    if (!qw.length || qn === 0) {
      this.lastCandidateCount = 0;
      return [];
    }

    const seen = new Uint8Array(this.chunks.length);
    const candidates: number[] = [];
    for (let j = 0; j < qw.length; j++) {
      const list = this.postings[qw[j][0]];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const pos = list[i];
        if (eligibleMask[pos] === 1 && seen[pos] === 0) {
          seen[pos] = 1;
          candidates.push(pos);
        }
      }
    }
    this.lastCandidateCount = candidates.length;

    const scored: Array<[number, number]> = [];
    for (let i = 0; i < candidates.length; i++) {
      const pos = candidates[i];
      const c = this.chunks[pos];
      if (c.norm === 0) continue;
      let dot = 0;
      for (let j = 0; j < qw.length; j++) {
        const termId = qw[j][0];
        const f = c.tf.get(termId);
        if (f) dot += qw[j][1] * (1 + Math.log(f)) * this.idf[termId];
      }
      const s = dot / (qn * c.norm);
      if (s > 0.01) scored.push([s, pos]);
    }

    scored.sort((a, b) => (b[0] - a[0]) || (a[1] - b[1]));
    return scored.slice(0, topK).map(([score, pos]) => ({ id: this.chunks[pos].id, score }));
  }

  getTermId(term: string): number | undefined {
    if (this.disk) return this.disk.termId(term);
    return this.termToId.get(term);
  }

  getPostingList(termId: number): Uint32Array | undefined {
    if (this.disk) return this.disk.postingList(termId);
    return this.postings[termId];
  }

  getDiagnostics(): OptimizedIndexDiagnostics {
    if (this.disk) return this.disk.diagnostics();
    const vocab = this.termToId.size;
    return {
      chunkCount: this.chunks.length,
      vocabularySize: vocab,
      totalPostingEntries: this.totalPostingEntries,
      avgPostingLength: vocab > 0 ? Math.round((this.totalPostingEntries / vocab) * 100) / 100 : 0,
      maxPostingLength: this.maxPostingLength,
      lastCandidateCount: this.lastCandidateCount,
      postingPayloadBytes: this.postingPayloadBytes,
      postingRepresentation: 'uint32-per-term',
    };
  }

  /** Benchmark-only breakdown without instrumenting the primary `search()` hot path. */
  searchWithBreakdown(query: string, eligibleChunkIds: string[], topK: number) {
    if (this.disk) throw Error('TIMING_BREAKDOWN_UNAVAILABLE_FOR_DISK_STORAGE');
    const tElig0 = performance.now();
    const eligibleMask = new Uint8Array(this.chunks.length);
    for (const id of eligibleChunkIds) {
      const pos = this.idToPos.get(id);
      if (pos === undefined) throw new Error(`Invalid eligible chunk ID: ${id}`);
      if (eligibleMask[pos] === 1) throw new Error(`Duplicate eligible chunk ID: ${id}`);
      eligibleMask[pos] = 1;
    }
    const maskMs = performance.now() - tElig0;
    if (!this.chunks.length || topK <= 0 || !eligibleChunkIds.length) {
      return { hits: [], maskMs, queryVectorMs: 0, termLookupMs: 0, candidateGenMs: 0, cosineScoreMs: 0, candidateCount: 0 };
    }

    const tQv0 = performance.now();
    const qtf = new Map<string, number>();
    for (const t of tokens(query)) qtf.set(t, (qtf.get(t) || 0) + 1);
    const qw: Array<[number, number]> = [];
    let qn = 0;
    let lookupMs = 0;
    for (const [t, f] of qtf) {
      const tLk0 = performance.now();
      const termId = this.termToId.get(t);
      const idfVal = termId !== undefined ? this.idf[termId] : 0;
      lookupMs += performance.now() - tLk0;
      if (termId === undefined) continue;
      const w = (1 + Math.log(f)) * idfVal;
      if (w > 0) {
        qw.push([termId, w]);
        qn += w * w;
      }
    }
    qn = Math.sqrt(qn);
    const queryVectorMs = performance.now() - tQv0;
    if (!qw.length || qn === 0) {
      return { hits: [], maskMs, queryVectorMs, termLookupMs: lookupMs, candidateGenMs: 0, cosineScoreMs: 0, candidateCount: 0 };
    }

    const tCand0 = performance.now();
    const seen = new Uint8Array(this.chunks.length);
    const candidates: number[] = [];
    for (let j = 0; j < qw.length; j++) {
      const list = this.postings[qw[j][0]];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const pos = list[i];
        if (eligibleMask[pos] === 1 && seen[pos] === 0) {
          seen[pos] = 1;
          candidates.push(pos);
        }
      }
    }
    const candidateGenMs = performance.now() - tCand0;

    const tCos0 = performance.now();
    const scored: Array<[number, number]> = [];
    for (let i = 0; i < candidates.length; i++) {
      const pos = candidates[i];
      const c = this.chunks[pos];
      if (c.norm === 0) continue;
      let dot = 0;
      for (let j = 0; j < qw.length; j++) {
        const termId = qw[j][0];
        const tLk0 = performance.now();
        const f = c.tf.get(termId);
        const idfVal = f ? this.idf[termId] : 0;
        lookupMs += performance.now() - tLk0;
        if (f) dot += qw[j][1] * (1 + Math.log(f)) * idfVal;
      }
      const s = dot / (qn * c.norm);
      if (s > 0.01) scored.push([s, pos]);
    }
    scored.sort((a, b) => (b[0] - a[0]) || (a[1] - b[1]));
    const hits = scored.slice(0, topK).map(([score, pos]) => ({ id: this.chunks[pos].id, score }));
    const cosineScoreMs = performance.now() - tCos0;
    return { hits, maskMs, queryVectorMs, termLookupMs: lookupMs, candidateGenMs, cosineScoreMs, candidateCount: candidates.length };
  }
}
