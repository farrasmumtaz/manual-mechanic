export type RagEngineKind = 'typescript' | 'rust' | 'typescript-optimized' | 'typescript-c2' | 'typescript-c3';

export interface EngineChunkInput {
  id: string;
  text: string;
}

export interface EngineSearchHit {
  id: string;
  score: number;
}

export interface EngineBuildStats {
  chunkCount: number;
  vocabularySize: number;
  totalTokens: number;
}

export interface RagEngineRuntimeInfo {
  requestedEngine: RagEngineKind;
  activeEngine: RagEngineKind;
  nativeInitMs: number | null;
  nativeBinaryPath: string | null;
  nativeBinarySizeBytes: number | null;
}

export interface RagSearchEngine {
  readonly kind: RagEngineKind;
  buildIndex(chunks: EngineChunkInput[]): EngineBuildStats;
  search(query: string, eligibleChunkIds: string[], topK: number): EngineSearchHit[];
}
