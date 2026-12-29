import { publicHit } from '../agent/material';
import { Injectable, Logger, Optional } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { trustedHistorySql } from '../agent/history-trust';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { RagEngineKind, RagEngineRuntimeInfo, RagSearchEngine } from './rag-engine.interface';
import { RustRagEngine } from './rust-rag.engine';
import { TypeScriptC2RagEngine } from './typescript-c2-rag.engine';
import { TypeScriptC3RagEngine } from './typescript-c3-rag.engine';
import { OptimizedIndexDiagnostics, TypeScriptOptimizedRagEngine } from './typescript-optimized-rag.engine';
import { STOP, tokens, TypeScriptRagEngine } from './typescript-rag.engine';
import { loadScientificPilot, ScientificMetadata, ScientificPilotOptions, ScientificPilotReport } from './scientific-pilot';
import { fileHash, readJsonLines } from './index-files';
import { createHash } from 'crypto';

export { STOP, tokens };
export const MIN_EVIDENCE_SCORE = 0.08;

function researchRoles(query: string): string[] {
  if (/procure|supplier|inventory|pricing|econom|purchas/i.test(query)) return ['procurement_economics', 'safety'];
  if (/maintenan|repair|fault|hydraul|sensor|pump|diagnos/i.test(query)) return ['technical_diagnosis', 'maintenance', 'safety'];
  if (/\bAI\b|LLM|neural|language.model|learning|agent|retrieval/i.test(query)) return ['ai_research', 'safety'];
  return ['technical_diagnosis', 'maintenance', 'procurement_economics', 'safety'];
}

/** Asal bukti manual. Kosong bila manual pabrikan hanya dibaca tanpa kecocokan aset (eksplorasi). */
export type ManualProvenance = 'VERIFIED_OEM' | 'SIMULATION_REFERENCE' | 'GENERAL_KNOWLEDGE';

export interface Hit {
  source: string; locator: string; heading: string; score: number; kind: string; citation: string; text: string;
  pump_id?: string; fault?: string;
  scope?: 'general' | 'specific';
  provenance?: ManualProvenance;
  document?: Omit<ManualMetadata, 'applicability'>;
  location?: CitationLocation;
  scientific?: ScientificMetadata;
  /** Hanya untuk halaman manual unggahan (src/manuals). Tinjauannya tersimpan di database, bukan di PASSAGE_REVIEWS. */
  upload_id?: string;
  page_review?: { label: 'informasional'; sha256: string; reviewer: string; reviewed_at: string } | null;
}
type CitationLocation = { section?: string; pdf_page?: number; printed_page?: string };
interface ManualMetadata {
  scope: 'general' | 'specific';
  manufacturer?: string;
  publisher?: string;
  source_host?: string;
  document_number?: string;
  revision?: string;
  url?: string;
  source_sha256?: string;
  rights_status?: string;
  covered_model?: string;
  /** Nama produk yang dipakai chat untuk menemukan manual ini. Bukan bukti kecocokan aset. */
  product_names?: string[];
  covered_series?: string;
  /** Produk yang tertulis dicakup dokumen aslinya. Bukan bukti kecocokan aset. */
  coverage?: { model: string; series: string[]; source: string }[];
  applicability?: { component_id: string; model: string; series: string; source: string; reviewed_by: string }[];
}

export interface KnowledgeExploreFilters {
  k?: number;
  document_number?: string;
  manufacturer?: string;
  model?: string;
  series?: string;
  scope?: 'general' | 'specific';
  source_kind?: 'manual' | 'scientific';
}

export interface KnowledgeDocumentSummary {
  file: string;
  title: string;
  scope: 'general' | 'specific';
  manufacturer: string | null;
  publisher: string | null;
  source_host: string | null;
  document_number: string | null;
  revision: string | null;
  url: string | null;
  source_sha256: string | null;
  product_names: string[];
  rights_status: string | null;
  applicability_count: number;
  applicability_status: 'unverified_runtime_empty' | 'mapping_unverified' | 'verified_assets_mapped' | 'general_reference';
  applicability: NonNullable<ManualMetadata['applicability']>;
  chunk_count: number;
  sections: { section: string; heading: string; pdf_page?: number; printed_page?: string }[];
  uploaded?: true;
}
export interface ManualComponent {
  id: string;
  manufacturer: string | null;
  model: string | null;
  series: string | null;
  identity_status: string;
}
/** Manual acuan untuk aset simulasi. Tidak pernah menjadi bukti diagnosis atau kecocokan aset. */
export interface SimulationReference {
  provenance: 'SIMULATION_REFERENCE';
  product: { manufacturer: string; model: string; series: string };
  document: { title: string; manufacturer: string; document_number: string; revision: string; url: string };
  coverage_source: string;
  sections: Hit[];
}
interface Chunk {
  research_scope?: 'general';
  id: string;
  source: string; file: string; locator: string; heading: string; text: string; kind: 'manual' | 'history' | 'scientific';
  pump_id?: string; fault?: string;
  component_id?: string;
  manual?: ManualMetadata;
  location?: CitationLocation;
  scientific?: ScientificMetadata;
}

export interface RagServiceOptions {
  engine?: RagEngineKind;
  allowFallback?: boolean;
  nativeModulePath?: string;
  knowledgeDir?: string;
  scientificPilot?: ScientificPilotOptions;
  isolatedIndexDirectory?: string;
}

interface CorpusSnapshot {
  version: number;
  chunks: Chunk[];
  chunkById: Map<string, Chunk>;
}

const normalize = (value: unknown) => typeof value === 'string' ? value.trim().toLowerCase() : '';

export function manualMatches(manual: ManualMetadata, component?: ManualComponent): boolean {
  if (manual.scope === 'general') return true;
  if (manual.scope !== 'specific' || component?.identity_status !== 'verified') return false;
  if (!normalize(manual.manufacturer) || normalize(manual.manufacturer) !== normalize(component.manufacturer)
    || !normalize(component.model) || !normalize(component.series)
    || !normalize(manual.document_number) || !normalize(manual.revision)
    || typeof manual.url !== 'string' || !/^https?:\/\//i.test(manual.url)) return false;
  return Array.isArray(manual.applicability) && manual.applicability.some((match) =>
    match?.component_id === component.id && !!normalize(match.source) && !!normalize(match.reviewed_by)
    && normalize(match.model) === normalize(component.model) && normalize(match.series) === normalize(component.series));
}

/** Cakupan dokumen untuk produk acuan sebuah aset simulasi, atau null bila tidak persis sama. */
function referencedCoverage(manual: ManualMetadata, component: ManualComponent & { public_evidence?: unknown }) {
  if (component.identity_status !== 'simulated' || manual.scope !== 'specific') return null;
  const reference = component.public_evidence as { kind?: string; document?: string; revision?: string; product?: Record<string, string> } | null | undefined;
  const product = reference?.product;
  if (reference?.kind !== 'public_product' || !product) return null;
  const same = (a: unknown, b: unknown) => !!normalize(a) && normalize(a) === normalize(b);
  if (!same(manual.manufacturer, product.manufacturer) || !same(manual.document_number, reference.document)
    || !same(manual.revision, reference.revision) || typeof manual.url !== 'string' || !/^https?:\/\//i.test(manual.url)) return null;
  return manual.coverage?.find((item) => same(item.model, product.model) && !!normalize(item.source)
    && item.series?.some((series) => same(series, product.series))) ?? null;
}

const GENERAL_MANUALS = new Set([
  '01_panduan_troubleshooting_unit_hidrolik.md', '02_keselamatan_loto_dan_pelepasan_tekanan.md',
  '03_perawatan_pompa_hidrolik.md', '04_katup_proporsional.md', '05_pendingin_oli.md',
  '06_akumulator_hidrolik.md', '07_interpretasi_sensor_dan_kebijakan_agent.md', '08_daftar_sparepart_dan_faq.md',
]);

/** RAG ringan dengan dual-engine adapter (TypeScript default, opsional Rust NAPI-RS). */
@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);
  private readonly requestedEngine: RagEngineKind;
  private engine: RagSearchEngine;
  private snapshot: CorpusSnapshot = { version: 0, chunks: [], chunkById: new Map() };
  private buildInFlight: Promise<number> | null = null;
  private scientificReport: ScientificPilotReport | null = null;

  constructor(private db: DbService, @Optional() private readonly options?: RagServiceOptions) {
    this.requestedEngine = options?.engine ?? CONFIG.RAG_ENGINE;
    const allowFallback = options?.allowFallback ?? CONFIG.RAG_ENGINE_FALLBACK;
    if ((options?.scientificPilot || options?.isolatedIndexDirectory) && this.requestedEngine !== 'typescript-c3') {
      throw new Error('Scientific pilot requires the existing TypeScript-C3 engine.');
    }

    if (this.requestedEngine === 'rust') {
      try {
        this.engine = new RustRagEngine(options?.nativeModulePath);
      } catch (err) {
        if (!allowFallback) {
          throw err;
        }
        this.logger.warn(`Gagal memuat Rust native RAG engine (${String(err)}), fallback ke TypeScript engine`);
        this.engine = new TypeScriptRagEngine();
      }
    } else if (this.requestedEngine === 'typescript-optimized') {
      this.engine = new TypeScriptOptimizedRagEngine();
    } else if (this.requestedEngine === 'typescript-c2') {
      this.engine = new TypeScriptC2RagEngine();
    } else if (this.requestedEngine === 'typescript-c3') {
      this.engine = new TypeScriptC3RagEngine();
    } else {
      this.engine = new TypeScriptRagEngine();
    }
  }

  getEngineInfo(): RagEngineRuntimeInfo {
    if (this.engine instanceof RustRagEngine) {
      return {
        requestedEngine: this.requestedEngine,
        activeEngine: 'rust',
        nativeInitMs: this.engine.initDurationMs,
        nativeBinaryPath: this.engine.binaryPath,
        nativeBinarySizeBytes: this.engine.binarySizeBytes,
      };
    }
    return {
      requestedEngine: this.requestedEngine,
      activeEngine: this.engine.kind,
      nativeInitMs: null,
      nativeBinaryPath: null,
      nativeBinarySizeBytes: null,
    };
  }

  getOptimizedDiagnostics(): OptimizedIndexDiagnostics | null {
    if (
      this.engine instanceof TypeScriptOptimizedRagEngine ||
      this.engine instanceof TypeScriptC2RagEngine ||
      this.engine instanceof TypeScriptC3RagEngine
    ) {
      return this.engine.getDiagnostics();
    }
    return null;
  }

  /** Kompatibilitas untuk benchmark/parity script: expose chunk metadata + stats TS (bila TS aktif). */
  get chunks(): Array<Chunk & { tf: Map<string, number>; norm: number }> {
    if (this.engine instanceof TypeScriptC3RagEngine && this.engine.diskBacked) throw Error('FULL_METADATA_ENUMERATION_EXCEEDS_DISK_INDEX_CONTRACT');
    const tsEngine =
      this.engine instanceof TypeScriptRagEngine || this.engine instanceof TypeScriptOptimizedRagEngine
        ? this.engine
        : null;
    return this.snapshot.chunks.map((c) => {
      const stats = tsEngine?.getChunkStats(c.id);
      return { ...c, tf: stats?.tf ?? new Map(), norm: stats?.norm ?? 1 };
    });
  }

  /** Kompatibilitas untuk benchmark/parity script: hanya terisi bila TypeScript engine aktif. */
  get idf(): Map<string, number> {
    if (this.engine instanceof TypeScriptRagEngine) return this.engine.idf;
    if (this.engine instanceof TypeScriptOptimizedRagEngine) return this.engine.getIdf();
    return new Map();
  }

  private manualChunks(): Chunk[] {
    const out: Chunk[] = [];
    const knowledgeDir = this.options?.knowledgeDir ?? CONFIG.KNOWLEDGE_DIR;
    if (!fs.existsSync(knowledgeDir)) return out;
    for (const f of fs.readdirSync(knowledgeDir).filter((x) => x.endsWith('.md')).sort()) {
      const text = fs.readFileSync(path.join(knowledgeDir, f), 'utf8');
      const sidecar = path.join(knowledgeDir, f.replace(/\.md$/, '.json'));
      let manual: ManualMetadata = { scope: 'general' };
      let locations: Record<string, CitationLocation> = {};
      if (fs.existsSync(sidecar)) {
        try {
          const metadata = JSON.parse(fs.readFileSync(sidecar, 'utf8')) as ManualMetadata & { locations?: Record<string, CitationLocation> };
          // Papers require the explicit reviewed loader; they must never masquerade as manuals.
          if ('bibliography' in metadata) continue;
          const { locations: sections, ...document } = metadata;
          manual = document;
          locations = sections ?? {};
        } catch {
          this.logger.warn(`Metadata dokumen tidak dapat dibaca: ${f}`);
          continue;
        }
      } else if (!GENERAL_MANUALS.has(f)) continue;
      const title = (text.split('\n').find((l) => l.startsWith('# ')) || f).replace(/^#\s*/, '').trim();
      const parts = text.split(/^## /m).slice(1);
      for (const p of parts) {
        const nl = p.indexOf('\n');
        const head = (nl < 0 ? p : p.slice(0, nl)).trim();
        const body = nl < 0 ? '' : p.slice(nl + 1).trim();
        const m = head.match(/^([\d.]+|[A-Z]\.\d+)\s+(.*)/);
        const locator = m ? `bagian ${m[1]}` : head;
        out.push({
          id: `manual:${out.length}:${f}:${locator}`,
          source: title, file: f, locator, heading: m ? m[2] : head,
          text: `${m ? m[2] : head}. ${body}`, kind: 'manual',
          manual, location: { section: m?.[1] ?? head, ...locations[head] },
        });
      }
    }
    return out;
  }

  async build(): Promise<number> {
    if (this.buildInFlight) return this.buildInFlight;
    const run = this.executeBuild().finally(() => {
      if (this.buildInFlight === run) this.buildInFlight = null;
    });
    this.buildInFlight = run;
    return run;
  }

  private async executeBuild(): Promise<number> {
    if (this.options?.isolatedIndexDirectory) {
      const root = this.options.isolatedIndexDirectory;
      const manifest = JSON.parse(fs.readFileSync(path.join(root, 'corpus-manifest.json'), 'utf8'));
      if (manifest.version === 1 && manifest.storage === 'sqlite-c3') {
        if (manifest.memory_budget_bytes !== 2 * 1024 ** 3
          || fileHash(path.join(root, 'engine/manifest.json')) !== manifest.engine_manifest_sha256) throw Error('CORPUS_INDEX_INTEGRITY_ERROR');
        const engine = new TypeScriptC3RagEngine();
        const chunks: Chunk[] = []; const chunkById = new Map<string, Chunk>();
        try {
          engine.loadIndex(path.join(root, 'engine'), manifest.memory_budget_bytes);
          for (const value of engine.diskProjections()) {
            const c = value as Chunk;
            if (!c.id || chunkById.has(c.id)) throw Error('INVALID_DISK_METADATA_ID');
            chunks.push(c); chunkById.set(c.id, c);
            if (process.memoryUsage().rss > manifest.memory_budget_bytes) throw Error('CORPUS_MEMORY_BUDGET_EXHAUSTED');
          }
          if (chunks.length !== manifest.chunks) throw Error('CORPUS_COUNT_MISMATCH');
        } catch (error) {
          engine.closeDiskIndex(); throw error;
        }
        if (this.engine instanceof TypeScriptC3RagEngine) this.engine.closeDiskIndex();
        this.engine = engine;
        this.snapshot = { version: this.snapshot.version + 1, chunks, chunkById };
        this.scientificReport = { candidate_chunks: manifest.scientific_chunks, indexed_chunks: manifest.scientific_chunks, duplicates_skipped: 0, quarantined: [] };
        return chunks.length;
      }
      if (manifest.version !== 1 || !Number.isSafeInteger(manifest.memory_budget_bytes) || manifest.memory_budget_bytes < 1
        || manifest.memory_budget_bytes > 2 * 1024 ** 3 || fileHash(path.join(root, 'corpus.jsonl')) !== manifest.corpus_sha256
        || fileHash(path.join(root, 'engine/manifest.json')) !== manifest.engine_manifest_sha256) throw new Error('CORPUS_INDEX_INTEGRITY_ERROR');
      const chunks: Chunk[] = []; const chunkById = new Map<string, Chunk>();
      for (const value of readJsonLines(path.join(root, 'corpus.jsonl'))) {
        const c = value as Chunk;
        if (!c.id || chunkById.has(c.id) || !['manual', 'scientific'].includes(c.kind) || typeof c.text !== 'string') throw new Error('INVALID_INDEXED_CHUNK');
        if (c.kind === 'scientific' && (c.manual || c.research_scope !== 'general' || !c.scientific || c.scientific.text_sha256 !== createHash('sha256').update(c.text).digest('hex')
          || c.scientific.chunk_id !== c.locator || !c.location?.pdf_page || !c.scientific.source_spans.length
          || !['technical_diagnosis', 'maintenance', 'procurement_economics', 'safety', 'ai_research'].includes(c.scientific.evidence_role ?? ''))) throw new Error('INVALID_SCIENTIFIC_PROVENANCE_OR_ROLE');
        chunks.push(c); chunkById.set(c.id, c);
        if (process.memoryUsage().rss > manifest.memory_budget_bytes) throw new Error('CORPUS_MEMORY_BUDGET_EXHAUSTED');
      }
      if (chunks.length !== manifest.chunks) throw new Error('CORPUS_COUNT_MISMATCH');
      const engine = new TypeScriptC3RagEngine();
      engine.loadIndex(path.join(root, 'engine'), manifest.memory_budget_bytes);
      if (engine.getDiagnostics().chunkCount !== chunks.length) throw new Error('ENGINE_CORPUS_COUNT_MISMATCH');
      if (this.engine instanceof TypeScriptC3RagEngine) this.engine.closeDiskIndex();
      this.engine = engine;
      this.snapshot = { version: this.snapshot.version + 1, chunks, chunkById };
      this.scientificReport = { candidate_chunks: manifest.scientific_chunks, indexed_chunks: manifest.scientific_chunks,
        duplicates_skipped: manifest.duplicates_skipped, quarantined: [] };
      return chunks.length;
    }
    const chunks = this.manualChunks();
    const hist = await this.db.q(`SELECT h.* FROM case_history h LEFT JOIN pumps p ON p.id = h.pump_id
      WHERE ${trustedHistorySql('h')}
        AND h.demo_session_id IS NULL AND p.is_demo IS DISTINCT FROM true`);
    for (const h of hist) {
      chunks.push({
        id: `history:${chunks.length}:${h.id}`,
        source: 'Riwayat perbaikan', file: h.id, locator: h.id, heading: `${h.pump_id} - ${h.fault}`, kind: 'history',
        text: `Gejala: ${h.symptoms}. Jenis gangguan: ${h.fault}. Penyebab: ${h.root_cause}. Tindakan: ${h.action}.`,
        pump_id: h.pump_id, fault: h.fault, component_id: h.component_id ?? undefined,
      });
    }
    const scientific = this.options?.scientificPilot ? loadScientificPilot(this.options.scientificPilot) : null;
    if (scientific) chunks.push(...scientific.chunks);

    const chunkById = new Map<string, Chunk>();
    const engineInputs = chunks.map((c) => {
      if (!c.id || chunkById.has(c.id)) {
        throw new Error(`Invalid or duplicate chunk ID during RAG build: ${c.id}`);
      }
      chunkById.set(c.id, c);
      return { id: c.id, text: c.text };
    });

    // Build engine index BEFORE swapping snapshot so a failure never desyncs metadata & engine index.
    this.engine.buildIndex(engineInputs);
    this.snapshot = {
      version: this.snapshot.version + 1,
      chunks,
      chunkById,
    };
    this.scientificReport = scientific?.report ?? null;
    return chunks.length;
  }

  getScientificPilotReport(): ScientificPilotReport | null {
    return this.scientificReport && JSON.parse(JSON.stringify(this.scientificReport)) as ScientificPilotReport | null;
  }

  onModuleDestroy(): void {
    if (this.engine instanceof TypeScriptC3RagEngine) this.engine.closeDiskIndex();
  }

  private collectEligible(snap: CorpusSnapshot, kind?: 'manual' | 'history' | 'scientific', component?: ManualComponent): { eligibleIds: string[]; eligibleSet: Set<string> } {
    const eligibleIds: string[] = [];
    const eligibleSet = new Set<string>();
    for (const c of snap.chunks) {
      if (kind && c.kind !== kind) continue;
      if (c.manual && !manualMatches(c.manual, component)) continue;
      if (c.kind === 'history' && component && c.component_id !== component.id) continue;
      eligibleIds.push(c.id);
      eligibleSet.add(c.id);
    }
    return { eligibleIds, eligibleSet };
  }

  private formatHits(snap: CorpusSnapshot, eligibleSet: Set<string>, rawHits: { id: string; score: number }[], specificProvenance?: ManualProvenance): Hit[] {
    return rawHits.map((hit) => {
      if (!eligibleSet.has(hit.id)) {
        throw new Error(`Engine returned ineligible chunk ID: ${hit.id}`);
      }
      const stored = snap.chunkById.get(hit.id);
      const c = this.engine instanceof TypeScriptC3RagEngine && this.engine.diskBacked
        ? this.engine.diskMetadata(hit.id) as Chunk | undefined : stored;
      if (!c) {
        throw new Error(`Engine returned unknown chunk ID: ${hit.id}`);
      }
      const document = c.manual && {
        scope: c.manual.scope, manufacturer: c.manual.manufacturer,
        document_number: c.manual.document_number, revision: c.manual.revision,
        url: c.manual.url,
      };
      const provenance = c.scientific || document?.scope === 'general' ? 'GENERAL_KNOWLEDGE' : document && specificProvenance;
      const citation = c.scientific ? [
        'Scientific paper (general research; not asset applicability)', c.source,
        `${c.scientific.authors.join('; ')} (${c.scientific.year})`, c.scientific.doi ? `DOI https://doi.org/${c.scientific.doi}` : `Source ${c.scientific.source_id}`,
        `halaman PDF ${c.location?.pdf_page}`, c.location?.printed_page,
        `license ${c.scientific.license}`, `chunk ${c.scientific.chunk_id}`,
      ].filter(Boolean).join(', ') : [
        c.source, document?.document_number, document?.revision && `rev. ${document.revision}`, c.locator,
        c.location?.pdf_page && `halaman PDF ${c.location.pdf_page}`,
        c.location?.printed_page && `halaman cetak ${c.location.printed_page}`,
        document?.scope === 'general' && 'referensi umum',
        provenance === 'SIMULATION_REFERENCE' && 'referensi simulasi',
      ].filter(Boolean).join(', ');
      return {
        source: c.source, locator: c.locator, heading: c.heading, score: Math.round(hit.score * 1000) / 1000, kind: c.kind,
        citation, text: c.text, pump_id: c.pump_id, fault: c.fault,
        scope: c.scientific ? 'general' : document?.scope, provenance, document,
        location: c.scientific && c.location ? { ...c.location } : c.location,
        scientific: c.scientific && { ...c.scientific, authors: [...c.scientific.authors],
          source_spans: c.scientific.source_spans.map(span => ({ ...span })) },
      };
    });
  }

  async search(query: string, k = 3, kind?: 'manual' | 'history' | 'scientific', component?: ManualComponent): Promise<Hit[]> {
    if (!this.snapshot.chunks.length) await this.build();
    const snap = this.snapshot;
    let { eligibleIds, eligibleSet } = this.collectEligible(snap, kind, component);
    if (this.options?.isolatedIndexDirectory) {
      const roles = researchRoles(query);
      eligibleIds = eligibleIds.filter(id => {
        const c = snap.chunkById.get(id)!;
        return c.kind !== 'scientific' || roles.includes(c.scientific?.evidence_role ?? '');
      });
      eligibleSet = new Set(eligibleIds);
    }
    let rawHits: { id: string; score: number }[];
    if ((this.options?.scientificPilot || this.options?.isolatedIndexDirectory) && component && kind !== 'scientific') {
      const specific = eligibleIds.filter(id => snap.chunkById.get(id)?.manual?.scope === 'specific');
      const preferred = new Set(specific);
      rawHits = this.engine.search(query, specific, k);
      rawHits.push(...this.engine.search(query, eligibleIds.filter(id => !preferred.has(id)), Math.max(0, k - rawHits.length)));
    } else {
      rawHits = this.engine.search(query, eligibleIds, k);
      // Manual pabrikan yang sudah lolos kecocokan ditambahkan bila relevan, tanpa menggeser panduan umum dan keselamatan.
      const isSpecific = (id: string) => snap.chunkById.get(id)?.manual?.scope === 'specific';
      if (component && !rawHits.some((hit) => isSpecific(hit.id))) {
        rawHits.push(...this.engine.search(query, eligibleIds.filter(isSpecific), 1).filter((hit) => hit.score >= MIN_EVIDENCE_SCORE));
      }
    }
    return this.formatHits(snap, eligibleSet, rawHits, 'VERIFIED_OEM');
  }

  /** Acuan baca-saja untuk aset simulasi, terpisah dari `search()` agar tidak pernah masuk bukti diagnosis. */
  async simulationReference(query: string, component: ManualComponent & { public_evidence?: unknown }): Promise<SimulationReference | null> {
    if (!this.snapshot.chunks.length) await this.build();
    const snap = this.snapshot;
    const chunks = snap.chunks.filter((c) => c.kind === 'manual' && c.manual && referencedCoverage(c.manual, component));
    const manual = chunks[0]?.manual;
    if (!manual) return null;
    const ids = chunks.map((c) => c.id);
    const relevant = this.engine.search(query, ids, 3).filter((hit) => hit.score >= MIN_EVIDENCE_SCORE);
    const { manufacturer, model, series } = (component.public_evidence as { product: SimulationReference['product'] }).product;
    return {
      provenance: 'SIMULATION_REFERENCE',
      product: { manufacturer, model, series },
      document: { title: chunks[0].source, manufacturer: manual.manufacturer!, document_number: manual.document_number!, revision: manual.revision!, url: manual.url! },
      coverage_source: referencedCoverage(manual, component)!.source,
      sections: this.formatHits(snap, new Set(ids), relevant, 'SIMULATION_REFERENCE').map(publicHit),
    };
  }

  /** Explicit evidence adequacy, not a technical action authorization or an entailment claim. */
  async retrieveEvidence(query: string, context: { purpose: 'research' | 'asset_technical'; component?: ManualComponent; k?: number }) {
    if (!this.snapshot.chunks.length) await this.build();
    const k = Math.min(10, Math.max(1, context.k ?? 3));
    const supportingResearch = await this.search(query, k, 'scientific');
    let hits = supportingResearch;
    let reason = 'no_verified_scientific_evidence';
    if (context.purpose === 'asset_technical') {
      const { component } = context;
      reason = component?.identity_status === 'verified' ? 'no_asset_applicable_manual' : 'asset_identity_unverified';
      const ids = component?.identity_status === 'verified' ? this.snapshot.chunks.filter(c =>
        c.kind === 'manual' && c.manual?.scope === 'specific' && manualMatches(c.manual, component)).map(c => c.id) : [];
      if (ids.length) reason = 'insufficient_relevant_asset_manual_evidence';
      hits = this.formatHits(this.snapshot, new Set(ids), this.engine.search(query, ids, k), 'VERIFIED_OEM');
    }
    hits = hits.filter(hit => hit.score >= MIN_EVIDENCE_SCORE);
    return { hits, supporting_research: context.purpose === 'asset_technical' ? supportingResearch : [],
      abstained: hits.length === 0, abstention_reason: hits.length ? null : reason,
      applicability_disclaimer: 'Scientific papers are general research only; asset-specific technical applicability requires verified manufacturer evidence. No protected action is authorized.' };
  }

  /** Pengukuran overhead NAPI (Section 7C): hanya untuk benchmark, bukan endpoint publik. */
  async searchTimedForBenchmark(query: string, k = 3, kind?: 'manual' | 'history', component?: ManualComponent): Promise<{ hits: Hit[]; internalUs: number | null }> {
    if (!this.snapshot.chunks.length) await this.build();
    const snap = this.snapshot;
    const { eligibleIds, eligibleSet } = this.collectEligible(snap, kind, component);
    if (this.engine instanceof RustRagEngine) {
      const timed = this.engine.searchTimed(query, eligibleIds, k);
      return { hits: this.formatHits(snap, eligibleSet, timed.hits), internalUs: timed.internalUs };
    }
    const rawHits = this.engine.search(query, eligibleIds, k);
    return { hits: this.formatHits(snap, eligibleSet, rawHits), internalUs: null };
  }

  /**
   * Context 2 (Read-only Knowledge Exploration): lists manual documents and provenance
   * without claiming applicability to any unverified plant asset.
   */
  async listKnowledgeDocuments(): Promise<KnowledgeDocumentSummary[]> {
    if (!this.snapshot.chunks.length) await this.build();
    const byFile = new Map<string, KnowledgeDocumentSummary>();
    const mappedIds = [...new Set(this.snapshot.chunks.flatMap((c) => (c.manual?.applicability ?? []).map((match) => match.component_id)))];
    const assets = mappedIds.length
      ? await this.db.q<ManualComponent>('SELECT id, manufacturer, model, series, identity_status FROM asset_components WHERE id = ANY($1)', [mappedIds]) : [];
    for (const c of this.snapshot.chunks) {
      if (c.kind !== 'manual') continue;
      let doc = byFile.get(c.file);
      if (!doc) {
        const m = c.manual ?? { scope: 'general' as const };
        const app = Array.isArray(m.applicability) ? m.applicability : [];
        const applicability_status =
          m.scope === 'general'
            ? 'general_reference'
            : app.length > 0
              ? assets.some((asset) => manualMatches(m, asset)) ? 'verified_assets_mapped' : 'mapping_unverified'
              : 'unverified_runtime_empty';
        doc = {
          file: c.file,
          title: c.source,
          scope: m.scope,
          manufacturer: m.manufacturer ?? null,
          publisher: m.publisher ?? null,
          source_host: m.source_host ?? null,
          document_number: m.document_number ?? null,
          revision: m.revision ?? null,
          url: m.url ?? null,
          source_sha256: m.source_sha256 ?? null,
          product_names: m.product_names ?? [],
          rights_status: m.rights_status ?? (m.scope === 'general' ? 'internal_reference' : null),
          applicability_count: app.length,
          applicability_status,
          applicability: app,
          chunk_count: 0,
          sections: [],
        };
        byFile.set(c.file, doc);
      }
      doc.chunk_count++;
      doc.sections.push({
        section: c.location?.section ?? c.locator,
        heading: c.heading,
        pdf_page: c.location?.pdf_page,
        printed_page: c.location?.printed_page,
      });
    }
    return [...byFile.values()];
  }

  /**
   * Context 2 (Read-only Knowledge Exploration): searches manual chunks by document/manufacturer/model/series
   * without modifying or bypassing `search()` (Asset Diagnosis context).
   */
  async exploreKnowledge(query: string, filters: KnowledgeExploreFilters = {}) {
    if (!this.snapshot.chunks.length) await this.build();
    const snap = this.snapshot;
    const norm = (v?: string) => (typeof v === 'string' ? v.trim().toLowerCase() : '');
    const fDoc = norm(filters.document_number);
    const fMfg = norm(filters.manufacturer);
    const fModel = norm(filters.model);
    const fSeries = norm(filters.series);

    const eligibleIds: string[] = [];
    const eligibleSet = new Set<string>();
    for (const c of snap.chunks) {
      if (filters.source_kind && c.kind !== filters.source_kind) continue;
      if (c.kind === 'scientific') {
        if (this.options?.isolatedIndexDirectory && !researchRoles(query).includes(c.scientific?.evidence_role ?? '')) continue;
        if (filters.manufacturer || filters.model || filters.series || filters.scope === 'specific') continue;
        if (fDoc && norm(c.scientific?.doi) !== fDoc) continue;
        eligibleIds.push(c.id);
        eligibleSet.add(c.id);
        continue;
      }
      if (c.kind !== 'manual') continue;
      const m = c.manual ?? { scope: 'general' as const };
      if (filters.scope && m.scope !== filters.scope) continue;
      if (fDoc && norm(m.document_number) !== fDoc) continue;
      if (fMfg && !norm(m.manufacturer).includes(fMfg)) continue;
      if (fModel) {
        const hay = `${c.source} ${m.covered_model ?? ''} ${m.document_number ?? ''}`.toLowerCase();
        const appMatch = (m.applicability ?? []).some((a) => norm(a.model) === fModel);
        if (!hay.includes(fModel) && !appMatch) continue;
      }
      if (fSeries) {
        const hay = `${c.source} ${m.covered_series ?? ''}`.toLowerCase();
        const appMatch = (m.applicability ?? []).some((a) => norm(a.series) === fSeries);
        if (!hay.includes(fSeries) && !appMatch) continue;
      }
      eligibleIds.push(c.id);
      eligibleSet.add(c.id);
    }

    const k = Math.min(10, Math.max(1, Number(filters.k) || 5));
    const rawHits = eligibleIds.length ? this.engine.search(query, eligibleIds, k) : [];
    return {
      context: 'knowledge_exploration' as const,
      read_only: true as const,
      applicability_disclaimer:
        'Mode eksplorasi referensi bersifat read-only dan tidak menyatakan kecocokan atau applicability terhadap aset pabrik sebelum identitas komponen terverifikasi.',
      hits: this.formatHits(snap, eligibleSet, rawHits),
    };
  }

  /** Seluruh bagian satu dokumen manual, urut dokumen dan tanpa skor. Baca-saja, bukan bukti kecocokan aset. */
  async readManual(file: string): Promise<Hit[]> {
    if (!this.snapshot.chunks.length) await this.build();
    const ids = this.snapshot.chunks.filter((c) => c.kind === 'manual' && c.file === file).map((c) => c.id);
    return this.formatHits(this.snapshot, new Set(ids), ids.map((id) => ({ id, score: 0 })));
  }

  /** Benchmark-only breakdown of eligibility filtering, engine search, and citation construction. */
  async searchBreakdownForBenchmark(query: string, k = 3, kind?: 'manual' | 'history', component?: ManualComponent) {
    if (!this.snapshot.chunks.length) await this.build();
    const snap = this.snapshot;

    let manualMatchesMs = 0;
    let metadataCheckMs = 0;
    const tAlloc0 = performance.now();
    const eligibleIds: string[] = [];
    const eligibleSet = new Set<string>();
    for (const c of snap.chunks) {
      const tMeta0 = performance.now();
      if (kind && c.kind !== kind) {
        metadataCheckMs += performance.now() - tMeta0;
        continue;
      }
      if (c.manual) {
        const tMm0 = performance.now();
        const ok = manualMatches(c.manual, component);
        manualMatchesMs += performance.now() - tMm0;
        if (!ok) {
          metadataCheckMs += performance.now() - tMeta0;
          continue;
        }
      }
      if (c.kind === 'history' && component && c.component_id !== component.id) {
        metadataCheckMs += performance.now() - tMeta0;
        continue;
      }
      metadataCheckMs += performance.now() - tMeta0;
      eligibleIds.push(c.id);
      eligibleSet.add(c.id);
    }
    const eligibilityTotalMs = performance.now() - tAlloc0;
    const eligibleAllocMs = Math.max(0, eligibilityTotalMs - metadataCheckMs);

    const tEng0 = performance.now();
    const rawHits = this.engine.search(query, eligibleIds, k);
    const engineSearchMs = performance.now() - tEng0;

    const tCit0 = performance.now();
    const hits = this.formatHits(snap, eligibleSet, rawHits);
    const citationMs = performance.now() - tCit0;

    const engineBreakdown =
      this.engine instanceof TypeScriptOptimizedRagEngine ||
      this.engine instanceof TypeScriptC2RagEngine ||
      this.engine instanceof TypeScriptC3RagEngine
        ? this.engine.searchWithBreakdown(query, eligibleIds, k)
        : null;

    return {
      hits,
      eligibilityTotalMs,
      manualMatchesMs,
      metadataCheckMs: Math.max(0, metadataCheckMs - manualMatchesMs),
      eligibleAllocMs,
      engineSearchMs,
      citationMs,
      engineBreakdown,
    };
  }
}
