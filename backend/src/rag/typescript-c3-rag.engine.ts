import { EngineBuildStats, EngineChunkInput, EngineSearchHit, RagSearchEngine } from './rag-engine.interface';
import { OptimizedIndexDiagnostics } from './typescript-optimized-rag.engine';
import { tokens } from './typescript-rag.engine';

const MAX_UINT32 = 0xffffffff;

interface NumericIndexedChunk {
  id: string;
  tf: Map<number, number>;
  norm: number;
}

/**
 * Group C (Phase C3): TypeScript inverted index with numeric term IDs and
 * compact `Uint32Array` posting lists per term (2-pass exact allocation).
 * Preserves C2's TF maps, IDF, cosine dot-product order, threshold (> 0.01),
 * and original corpus tie-breaking order.
 */
export class TypeScriptC3RagEngine implements RagSearchEngine {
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
    if (inputs.length > MAX_UINT32) {
      throw new RangeError(`Chunk count exceeds Uint32 range: ${inputs.length}`);
    }

    const termToId = new Map<string, number>();
    const df: number[] = [];
    const rawTfs: Map<number, number>[] = new Array(inputs.length);
    const idToPos = new Map<string, number>();
    let totalTokens = 0;
    let totalPostingEntries = 0;

    // Pass 1: tokenize, assign deterministic term IDs, and count df[termId]
    for (let i = 0; i < inputs.length; i++) {
      const c = inputs[i];
      idToPos.set(c.id, i);
      const toks = tokens(c.text);
      totalTokens += toks.length;
      const tf = new Map<number, number>();

      for (let k = 0; k < toks.length; k++) {
        const t = toks[k];
        let termId = termToId.get(t);
        if (termId === undefined) {
          termId = termToId.size;
          termToId.set(t, termId);
          df.push(0);
        }
        tf.set(termId, (tf.get(termId) || 0) + 1);
      }

      for (const termId of tf.keys()) {
        df[termId] += 1;
        totalPostingEntries++;
      }
      rawTfs[i] = tf;
    }

    TypeScriptC3RagEngine.validateRange(inputs.length, totalPostingEntries);

    // Pass 2: allocate exact-sized Uint32Array per term and fill deterministically in corpus order
    const vocabSize = termToId.size;
    const postings: Uint32Array[] = new Array(vocabSize);
    const cursors = new Uint32Array(vocabSize);
    let maxPostingLength = 0;
    let postingPayloadBytes = 0;

    for (let termId = 0; termId < vocabSize; termId++) {
      const len = df[termId];
      const arr = new Uint32Array(len);
      postings[termId] = arr;
      postingPayloadBytes += arr.byteLength;
      if (len > maxPostingLength) maxPostingLength = len;
    }

    for (let i = 0; i < rawTfs.length; i++) {
      for (const termId of rawTfs[i].keys()) {
        postings[termId][cursors[termId]++] = i;
      }
    }

    const n = Math.max(1, inputs.length);
    const idf = new Array<number>(vocabSize);
    for (let termId = 0; termId < vocabSize; termId++) {
      idf[termId] = Math.log((n + 1) / (df[termId] + 1)) + 1;
    }

    const indexed: NumericIndexedChunk[] = new Array(inputs.length);
    for (let i = 0; i < inputs.length; i++) {
      const tf = rawTfs[i];
      let norm2 = 0;
      for (const [termId, f] of tf) {
        const w = (1 + Math.log(f)) * idf[termId];
        norm2 += w * w;
      }
      indexed[i] = { id: inputs[i].id, tf, norm: Math.sqrt(norm2) || 1 };
    }

    this.chunks = indexed;
    this.termToId = termToId;
    this.idf = idf;
    this.idToPos = idToPos;
    this.postings = postings;
    this.totalPostingEntries = totalPostingEntries;
    this.maxPostingLength = maxPostingLength;
    this.postingPayloadBytes = postingPayloadBytes;
    this.lastCandidateCount = 0;

    return {
      chunkCount: indexed.length,
      vocabularySize: vocabSize,
      totalTokens,
    };
  }

  search(query: string, eligibleChunkIds: string[], topK: number): EngineSearchHit[] {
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
    return this.termToId.get(term);
  }

  getPostingList(termId: number): Uint32Array | undefined {
    return this.postings[termId];
  }

  getDiagnostics(): OptimizedIndexDiagnostics {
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
