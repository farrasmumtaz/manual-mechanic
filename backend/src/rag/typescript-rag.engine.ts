import { EngineBuildStats, EngineChunkInput, EngineSearchHit, RagSearchEngine } from './rag-engine.interface';

export const STOP = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'atau', 'dengan', 'itu', 'ini', 'the', 'of', 'a',
]);

export const tokens = (s: string): string[] => {
  const w = (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter((x) => !STOP.has(x));
  const out = [...w];
  for (let i = 0; i < w.length - 1; i++) out.push(`${w[i]}_${w[i + 1]}`);
  return out;
};

interface TsIndexedChunk {
  id: string;
  tf: Map<string, number>;
  norm: number;
}

interface TsSnapshot {
  chunks: TsIndexedChunk[];
  posById: Map<string, number>;
  idf: Map<string, number>;
}

/** Implementasi TypeScript existing untuk TF-IDF, cosine similarity, dan ranking (default engine). */
export class TypeScriptRagEngine implements RagSearchEngine {
  readonly kind = 'typescript' as const;
  private snapshot: TsSnapshot = {
    chunks: [],
    posById: new Map(),
    idf: new Map(),
  };

  get idf(): Map<string, number> {
    return this.snapshot.idf;
  }

  getChunkStats(id: string): { tf: Map<string, number>; norm: number } | undefined {
    const pos = this.snapshot.posById.get(id);
    if (pos === undefined) return undefined;
    const c = this.snapshot.chunks[pos];
    return { tf: c.tf, norm: c.norm };
  }

  buildIndex(chunks: EngineChunkInput[]): EngineBuildStats {
    const posById = new Map<string, number>();
    const df = new Map<string, number>();
    const indexed: TsIndexedChunk[] = [];
    let totalTokens = 0;

    for (let i = 0; i < chunks.length; i++) {
      const input = chunks[i];
      if (posById.has(input.id)) {
        throw new Error(`Duplicate chunk ID in corpus: ${input.id}`);
      }
      posById.set(input.id, i);
      const tf = new Map<string, number>();
      const toks = tokens(input.text);
      totalTokens += toks.length;
      for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
      for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
      indexed.push({ id: input.id, tf, norm: 0 });
    }

    const N = indexed.length;
    const idf = new Map<string, number>();
    for (const [t, d] of df) idf.set(t, Math.log((1 + N) / (1 + d)) + 1);
    for (const c of indexed) {
      let s = 0;
      for (const [t, f] of c.tf) {
        const w = (1 + Math.log(f)) * (idf.get(t) || 0);
        s += w * w;
      }
      c.norm = Math.sqrt(s) || 1;
    }

    this.snapshot = { chunks: indexed, posById, idf };
    return { chunkCount: N, vocabularySize: idf.size, totalTokens };
  }

  search(query: string, eligibleChunkIds: string[], topK: number): EngineSearchHit[] {
    const snap = this.snapshot;
    const eligibleMask = new Uint8Array(snap.chunks.length);
    for (const id of eligibleChunkIds) {
      const pos = snap.posById.get(id);
      if (pos === undefined) throw new Error(`Invalid eligible chunk ID: ${id}`);
      if (eligibleMask[pos] === 1) throw new Error(`Duplicate eligible chunk ID: ${id}`);
      eligibleMask[pos] = 1;
    }
    if (topK <= 0 || eligibleChunkIds.length === 0 || snap.chunks.length === 0) return [];

    const qt = new Map<string, number>();
    for (const t of tokens(query)) qt.set(t, (qt.get(t) || 0) + 1);
    let qn = 0;
    const qw = new Map<string, number>();
    for (const [t, f] of qt) {
      const w = (1 + Math.log(f)) * (snap.idf.get(t) || 0);
      if (w) {
        qw.set(t, w);
        qn += w * w;
      }
    }
    if (qw.size === 0) return [];
    qn = Math.sqrt(qn) || 1;

    const scored: [number, TsIndexedChunk][] = [];
    for (let pos = 0; pos < snap.chunks.length; pos++) {
      if (eligibleMask[pos] !== 1) continue;
      const c = snap.chunks[pos];
      let dot = 0;
      for (const [t, w] of qw) {
        const f = c.tf.get(t);
        if (f) dot += w * (1 + Math.log(f)) * (snap.idf.get(t) || 0);
      }
      const s = dot / (qn * c.norm);
      if (s > 0.01) scored.push([s, c]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    return scored.slice(0, topK).map(([score, c]) => ({ id: c.id, score }));
  }
}
