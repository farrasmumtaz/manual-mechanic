import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';

export interface ScientificPilotOptions { sourceDir: string; reviewFile: string; localResearch?: boolean }
export interface ScientificMetadata {
  doi: string; title: string; authors: string[]; year: number; publisher: string; license: string;
  registry_endpoint: string; verified_at: string;
  acceptance_policy?: 'local_research'; source_id?: string;
  evidence_role?: 'technical_diagnosis' | 'maintenance' | 'procurement_economics' | 'safety' | 'ai_research';
  source_sha256: string; chunk_id: string; text_sha256: string;
  source_spans: { start: number; end: number; raw_sha256: string }[];
  offset_unit: string;
}
interface StagedChunk {
  chunk_id: string; source_sha256: string; doi: string; pdf_page: number; printed_page: string;
  source_heading: string; text: string; text_sha256: string;
  source_spans: ScientificMetadata['source_spans']; offset_unit: string;
}
interface LedgerEntry {
  acceptance_policy?: string;
  doi: string; sha256: string; slug: string; pages: number; chunks: number;
  artifact_sha256: Record<string, string>;
}
interface ChunkReview {
  chunk_id: string; text_sha256: string; pdf_page: number; source_spans_verified: boolean;
  decision: 'include_narrative' | 'quarantine'; reasons: string[];
}
interface DocumentReview {
  acceptance_policy?: string;
  doi: string; source_sha256: string; slug: string; verification_file: string; verification_sha256: string;
  chunks: ChunkReview[];
}
interface Review { schema_version: number; source_ledger_sha256: string; documents: DocumentReview[] }
interface Manifest {
  title: string; source_sha256: string; scope: string; applicability: unknown[]; rights_status: string;
  bibliography: Omit<ScientificMetadata, 'source_sha256' | 'chunk_id' | 'text_sha256' | 'source_spans' | 'offset_unit'>;
}
interface RegistryRecord {
  response: { message: { DOI: string; title: string[]; publisher: string;
    author: { given?: string; family: string }[]; published: { 'date-parts': number[][] };
    license: { URL: string; 'content-version': string; 'delay-in-days': number }[] } };
}
export interface ScientificPilotReport {
  candidate_chunks: number; indexed_chunks: number; duplicates_skipped: number;
  quarantined: { chunk_id: string; reason: string }[];
}
export interface ScientificChunk {
  id: string; source: string; file: string; locator: string; heading: string; text: string;
  kind: 'scientific'; scientific: ScientificMetadata;
  location: { pdf_page: number; printed_page: string };
}

const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
const sha = (value: string) => /^[a-f0-9]{64}$/.test(value);
const LICENSE = 'https://creativecommons.org/licenses/by/4.0/';
function requireValid(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}
function childFile(root: string, name: string): string {
  const resolved = fs.realpathSync(path.resolve(root, name));
  const relative = path.relative(fs.realpathSync(root), resolved);
  requireValid(relative && !relative.startsWith('..') && !path.isAbsolute(relative), 'PATH_OUTSIDE_PILOT');
  return resolved;
}

/** Read-only opt-in adapter. The existing RAG service owns the sole C3 index. */
export function loadScientificPilot(options: ScientificPilotOptions): { chunks: ScientificChunk[]; report: ScientificPilotReport } {
  const report: ScientificPilotReport = { candidate_chunks: 0, indexed_chunks: 0, duplicates_skipped: 0, quarantined: [] };
  const result: ScientificChunk[] = [];
  const root = fs.realpathSync(options.sourceDir);
  const ledgerRaw = fs.readFileSync(childFile(root, 'ledger.json'));
  const review = JSON.parse(fs.readFileSync(options.reviewFile, 'utf8')) as Review;
  requireValid(review.schema_version === 1 && review.source_ledger_sha256 === hash(ledgerRaw)
    && Array.isArray(review.documents), 'REVIEW_OR_LEDGER_INTEGRITY_MISMATCH');
  const ledger = JSON.parse(ledgerRaw.toString('utf8')) as LedgerEntry[];
  requireValid(Array.isArray(ledger) && (options.localResearch || ledger.length <= 5), 'INVALID_PILOT_LEDGER');
  const identities = new Map<string, string>();
  const sourceHashes = new Map<string, string>();
  const ids = new Set<string>();
  const textHashes = new Set<string>();
  for (const doc of ledger) {
    report.candidate_chunks += Number.isInteger(doc.chunks) ? doc.chunks : 0;
    try {
      requireValid(/^paper_[a-f0-9]{20}$/.test(doc.slug) && sha(doc.sha256), 'INVALID_DOCUMENT_IDENTITY');
      const identity = doc.doi || `sha256:${doc.sha256}`;
      if (identities.has(identity) || sourceHashes.has(doc.sha256)) {
        requireValid(identities.get(identity) === doc.sha256 && sourceHashes.get(doc.sha256) === identity, 'DUPLICATE_IDENTITY_CONFLICT');
        report.duplicates_skipped += doc.chunks;
        continue;
      }
      const dir = childFile(root, doc.slug);
      requireValid(doc.artifact_sha256?.['manifest.json'] && doc.artifact_sha256?.['chunks.jsonl'], 'MISSING_ARTIFACT_HASHES');
      for (const [name, digest] of Object.entries(doc.artifact_sha256)) {
        requireValid(sha(digest) && hash(fs.readFileSync(childFile(dir, name))) === digest, 'ARTIFACT_INTEGRITY_MISMATCH');
      }
      const manifest = JSON.parse(fs.readFileSync(childFile(dir, 'manifest.json'), 'utf8')) as Manifest;
      const approved = review.documents.filter(d => d.doi === doc.doi && d.source_sha256 === doc.sha256 && d.slug === doc.slug);
      requireValid(approved.length === 1, 'DOCUMENT_REVIEW_REQUIRED');
      const approval = approved[0];
      const bib = manifest.bibliography;
      requireValid(manifest.source_sha256 === doc.sha256 && manifest.scope === 'general'
        && Array.isArray(manifest.applicability) && manifest.applicability.length === 0
        && bib.doi === doc.doi && bib.title === manifest.title, 'INVALID_SCIENTIFIC_METADATA');
      if (options.localResearch) {
        requireValid(doc.acceptance_policy === 'local_research' && approval.acceptance_policy === 'local_research'
          && bib.acceptance_policy === 'local_research' && bib.source_id === `sha256:${doc.sha256}`
          && manifest.rights_status === 'local_research_unverified'
          && typeof bib.title === 'string' && bib.title.trim().length > 0
          && Array.isArray(bib.authors) && bib.authors.length > 0 && bib.authors.every(a => typeof a === 'string' && a.trim())
          && Number.isInteger(bib.year) && bib.year >= 1900 && bib.year <= new Date().getFullYear(), 'CORE_SCIENTIFIC_METADATA_REQUIRED');
      } else {
      requireValid(approval.verification_file === `${hash(doc.doi)}.json`, 'INVALID_VERIFICATION_PATH');
      const proofBytes = fs.readFileSync(childFile(path.join(root, 'verification'), approval.verification_file));
      requireValid(hash(proofBytes) === approval.verification_sha256, 'REGISTRY_PROOF_CHANGED');
      const registered = (JSON.parse(proofBytes.toString('utf8')) as RegistryRecord).response.message;
      requireValid(manifest.source_sha256 === doc.sha256 && manifest.scope === 'general'
        && Array.isArray(manifest.applicability) && manifest.applicability.length === 0
        && manifest.rights_status === 'licensed_full_text' && bib.license === LICENSE
        && bib.doi === doc.doi && registered.DOI.toLowerCase() === doc.doi
        && registered.title[0] === manifest.title && bib.title === manifest.title
        && registered.publisher === bib.publisher && registered.published['date-parts'][0][0] === bib.year
        && JSON.stringify(registered.author.map(a => `${a.given ?? ''} ${a.family}`.trim())) === JSON.stringify(bib.authors)
        && registered.license.some(l => l['content-version'] === 'vor' && l['delay-in-days'] === 0
          && l.URL.replace('http://', 'https://').replace(/\/$/, '') === LICENSE.replace(/\/$/, '')), 'UNVERIFIED_SCIENTIFIC_METADATA_OR_LICENSE');
      }
      const chunks = fs.readFileSync(childFile(dir, 'chunks.jsonl'), 'utf8').trim().split(/\r?\n/).map(l => JSON.parse(l) as StagedChunk);
      requireValid(chunks.length === doc.chunks && approval.chunks.length === chunks.length
        && new Set(chunks.map(c => c.chunk_id)).size === chunks.length
        && new Set(approval.chunks.map(c => c.chunk_id)).size === chunks.length, 'INCOMPLETE_CHUNK_REVIEW');
      const accepted: ScientificChunk[] = [];
      for (const chunk of chunks) {
        const entry = approval.chunks.find(c => c.chunk_id === chunk.chunk_id);
        requireValid(entry && entry.text_sha256 === chunk.text_sha256 && entry.pdf_page === chunk.pdf_page
          && entry.source_spans_verified === true && chunk.text_sha256 === hash(chunk.text)
          && chunk.source_sha256 === doc.sha256 && chunk.doi === doc.doi
          && Number.isInteger(chunk.pdf_page) && chunk.pdf_page > 0 && chunk.pdf_page <= doc.pages
          && chunk.offset_unit === 'unicode_codepoint_in_pypdf_page_text'
          && Array.isArray(chunk.source_spans) && chunk.source_spans.length > 0
          && chunk.source_spans.every((s, i) => Number.isInteger(s.start) && Number.isInteger(s.end) && s.start >= 0
            && s.end > s.start && sha(s.raw_sha256) && (i === 0 || chunk.source_spans[i - 1].end <= s.start)), 'CHUNK_CITATION_OR_REVIEW_INVALID');
        if (entry.decision === 'quarantine') {
          report.quarantined.push({ chunk_id: chunk.chunk_id, reason: entry.reasons.join(';') || 'LAYOUT_REVIEW_PENDING' });
          continue;
        }
        requireValid(entry.decision === 'include_narrative' && entry.reasons.length === 0, 'EXPLICIT_NARRATIVE_REVIEW_REQUIRED');
        if (options.localResearch && (textHashes.has(chunk.text_sha256) || accepted.some(c => c.scientific.text_sha256 === chunk.text_sha256))) {
          report.duplicates_skipped++;
          continue;
        }
        requireValid(!ids.has(chunk.chunk_id) && !accepted.some(c => c.id === `scientific:${chunk.chunk_id}`), 'DUPLICATE_CHUNK_ID');
        accepted.push({ id: `scientific:${chunk.chunk_id}`, kind: 'scientific', source: bib.title, file: `${doc.slug}/chunks.jsonl`,
          locator: chunk.chunk_id, heading: chunk.source_heading, text: chunk.text,
          location: { pdf_page: chunk.pdf_page, printed_page: chunk.printed_page },
          scientific: { ...bib, source_sha256: doc.sha256, chunk_id: chunk.chunk_id, text_sha256: chunk.text_sha256,
            source_spans: chunk.source_spans, offset_unit: chunk.offset_unit } });
      }
      identities.set(identity, doc.sha256);
      sourceHashes.set(doc.sha256, identity);
      for (const c of accepted) { ids.add(c.scientific.chunk_id); textHashes.add(c.scientific.text_sha256); }
      result.push(...accepted);
    } catch (error) {
      report.quarantined.push({ chunk_id: doc.slug, reason: error instanceof Error ? error.message : 'INVALID_SCIENTIFIC_DOCUMENT' });
    }
  }
  report.indexed_chunks = result.length;
  return { chunks: result, report };
}
