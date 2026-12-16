import { EngineBuildStats, EngineChunkInput, EngineSearchHit, RagSearchEngine } from './rag-engine.interface';
import { tokens } from './typescript-rag.engine';

interface IndexedChunk {
  id: string;
  tf: Map<string, number>;
  norm: number;
}

export interface OptimizedIndexDiagnostics {
  chunkCount: number;
  vocabularySize: number;
  totalPostingEntries: number;
  avgPostingLength: number;
  maxPostingLength: number;
  lastCandidateCount: number;
  postingPayloadBytes?: number;
  postingRepresentation?: string;
}

/**
 * Group C (Phase C1): TypeScript retrieval engine with a simple inverted index.
 * Preserves full-corpus IDF, sublinear TF, exact cosine dot-product order,
 * threshold (> 0.01), and original corpus tie-breaking order.
 */
export class TypeScriptOptimizedRagEngine implements RagSearchEngine {
  readonly kind = 'typescript-optimized' as const;
  private chunks: IndexedChunk[] = [];
  private idf = new Map<string, number>();
  private idToPos = new Map<string, number>();
  private postings = new Map<string, number[]>();
  private lastCandidateCount = 0;
  private totalPostingEntries = 0;
  private maxPostingLength = 0;

  buildIndex(inputs: EngineChunkInput[]): EngineBuildStats {
    const df = new Map<string, number>();
    const rawTfs: Map<string, number>[] = new Array(inputs.length);
    const idToPos = new Map<string, number>();
    const postings = new Map<string, number[]>();
    let totalTokens = 0;
    let totalPostingEntries = 0;
    let maxPostingLength = 0;

    for (let i = 0; i < inputs.length; i++) {
      const c = inputs[i];
      idToPos.set(c.id, i);
      const toks = tokens(c.text);
      totalTokens += toks.length;
      const tf = new Map<string, number>();
      for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
      for (const t of tf.keys()) {
        df.set(t, (df.get(t) || 0) + 1);
        let list = postings.get(t);
        if (!list) {
          list = [];
          postings.set(t, list);
        }
        list.push(i);
        totalPostingEntries++;
        if (list.length > maxPostingLength) maxPostingLength = list.length;
      }
      rawTfs[i] = tf;
    }

    const n = Math.max(1, inputs.length);
    const idf = new Map<string, number>();
    for (const [t, d] of df) idf.set(t, Math.log((n + 1) / (d + 1)) + 1);

    const indexed: IndexedChunk[] = new Array(inputs.length);
    for (let i = 0; i < inputs.length; i++) {
      const tf = rawTfs[i];
      let norm2 = 0;
      for (const [t, f] of tf) {
        const w = (1 + Math.log(f)) * (idf.get(t) || 0);
        norm2 += w * w;
      }
      indexed[i] = { id: inputs[i].id, tf, norm: Math.sqrt(norm2) || 1 };
    }

    this.chunks = indexed;
    this.idf = idf;
    this.idToPos = idToPos;
    this.postings = postings;
    this.totalPostingEntries = totalPostingEntries;
    this.maxPostingLength = maxPostingLength;
    this.lastCandidateCount = 0;

    return {
      chunkCount: indexed.length,
      vocabularySize: idf.size,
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
    const qw = new Map<string, number>();
    let qn = 0;
    for (const [t, f] of qtf) {
      const w = (1 + Math.log(f)) * (this.idf.get(t) || 0);
      if (w > 0) {
        qw.set(t, w);
        qn += w * w;
      }
    }
    qn = Math.sqrt(qn);
    if (!qw.size || qn === 0) {
      this.lastCandidateCount = 0;
      return [];
    }

    const seen = new Uint8Array(this.chunks.length);
    const candidates: number[] = [];
    for (const term of qw.keys()) {
      const list = this.postings.get(term);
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
      for (const [t, w] of qw) {
        const f = c.tf.get(t);
        if (f) dot += w * (1 + Math.log(f)) * (this.idf.get(t) || 0);
      }
      const s = dot / (qn * c.norm);
      if (s > 0.01) scored.push([s, pos]);
    }

    // Preserve exact Group A tie-breaking by original corpus position (`pos` ascending).
    scored.sort((a, b) => (b[0] - a[0]) || (a[1] - b[1]));
    return scored.slice(0, topK).map(([score, pos]) => ({ id: this.chunks[pos].id, score }));
  }

  getChunkStats(id: string): { tf: Map<string, number>; norm: number } | undefined {
    const pos = this.idToPos.get(id);
    if (pos === undefined) return undefined;
    const chunk = this.chunks[pos];
    return { tf: chunk.tf, norm: chunk.norm };
  }

  getIdf(): Map<string, number> {
    return this.idf;
  }

  getDiagnostics(): OptimizedIndexDiagnostics {
    const vocab = this.postings.size;
    return {
      chunkCount: this.chunks.length,
      vocabularySize: vocab,
      totalPostingEntries: this.totalPostingEntries,
      avgPostingLength: vocab > 0 ? Math.round((this.totalPostingEntries / vocab) * 100) / 100 : 0,
      maxPostingLength: this.maxPostingLength,
      lastCandidateCount: this.lastCandidateCount,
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
    const qw = new Map<string, number>();
    let qn = 0;
    let lookupMs = 0;
    for (const [t, f] of qtf) {
      const tLk0 = performance.now();
      const idfVal = this.idf.get(t) || 0;
      lookupMs += performance.now() - tLk0;
      const w = (1 + Math.log(f)) * idfVal;
      if (w > 0) {
        qw.set(t, w);
        qn += w * w;
      }
    }
    qn = Math.sqrt(qn);
    const queryVectorMs = performance.now() - tQv0;
    if (!qw.size || qn === 0) {
      return { hits: [], maskMs, queryVectorMs, termLookupMs: lookupMs, candidateGenMs: 0, cosineScoreMs: 0, candidateCount: 0 };
    }

    const tCand0 = performance.now();
    const seen = new Uint8Array(this.chunks.length);
    const candidates: number[] = [];
    for (const term of qw.keys()) {
      const list = this.postings.get(term);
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
      for (const [t, w] of qw) {
        const tLk0 = performance.now();
        const f = c.tf.get(t);
        const idfVal = f ? (this.idf.get(t) || 0) : 0;
        lookupMs += performance.now() - tLk0;
        if (f) dot += w * (1 + Math.log(f)) * idfVal;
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
