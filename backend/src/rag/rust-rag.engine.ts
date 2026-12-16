import * as fs from 'fs';
import * as path from 'path';
import { performance } from 'perf_hooks';
import { ROOT } from '../config';
import { EngineBuildStats, EngineChunkInput, EngineSearchHit, RagSearchEngine } from './rag-engine.interface';

interface NativeIndexInstance {
  buildIndex(chunks: EngineChunkInput[]): EngineBuildStats;
  search(query: string, eligibleChunkIds: string[], topK: number): EngineSearchHit[];
  searchTimed?(query: string, eligibleChunkIds: string[], topK: number): { hits: EngineSearchHit[]; internalUs: number };
}

interface NativeRagAddon {
  NativeRagIndex: new () => NativeIndexInstance;
  engineVersion?: () => string;
}

function resolveDefaultModulePath(): string {
  const candidates = [
    path.join(ROOT, 'native', 'rag-engine', 'index.js'),
    path.resolve(__dirname, '..', '..', 'native', 'rag-engine', 'index.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return candidates[0];
}

function findBinaryInfo(moduleDir: string): { path: string | null; sizeBytes: number | null } {
  if (!fs.existsSync(moduleDir)) return { path: null, sizeBytes: null };
  const nodeFiles = fs.readdirSync(moduleDir).filter((f) => f.endsWith('.node'));
  if (!nodeFiles.length) return { path: null, sizeBytes: null };
  const preferred = nodeFiles.find((f) => f.includes(process.platform)) ?? nodeFiles[0];
  const full = path.join(moduleDir, preferred);
  try {
    return { path: full, sizeBytes: fs.statSync(full).size };
  } catch {
    return { path: full, sizeBytes: null };
  }
}

/** Adapter NAPI-RS Rust (conditional loading: hanya dimuat bila RAG_ENGINE=rust). */
export class RustRagEngine implements RagSearchEngine {
  readonly kind = 'rust' as const;
  readonly initDurationMs: number;
  readonly binaryPath: string | null;
  readonly binarySizeBytes: number | null;
  private readonly nativeIndex: NativeIndexInstance;

  constructor(modulePath?: string) {
    const targetPath = modulePath || resolveDefaultModulePath();
    const t0 = performance.now();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const addon = require(targetPath) as NativeRagAddon;
    if (!addon || typeof addon.NativeRagIndex !== 'function') {
      throw new Error(`Invalid NAPI-RS addon at ${targetPath}: NativeRagIndex export missing`);
    }
    this.nativeIndex = new addon.NativeRagIndex();
    this.initDurationMs = Math.round((performance.now() - t0) * 10000) / 10000;
    const binInfo = findBinaryInfo(path.dirname(targetPath));
    this.binaryPath = binInfo.path;
    this.binarySizeBytes = binInfo.sizeBytes;
  }

  buildIndex(chunks: EngineChunkInput[]): EngineBuildStats {
    return this.nativeIndex.buildIndex(chunks);
  }

  search(query: string, eligibleChunkIds: string[], topK: number): EngineSearchHit[] {
    return this.nativeIndex.search(query, eligibleChunkIds, topK);
  }

  searchTimed(query: string, eligibleChunkIds: string[], topK: number): { hits: EngineSearchHit[]; internalUs: number } {
    if (typeof this.nativeIndex.searchTimed !== 'function') {
      throw new Error('Native addon does not export searchTimed()');
    }
    return this.nativeIndex.searchTimed(query, eligibleChunkIds, topK);
  }
}
