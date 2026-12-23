import { createHash } from 'crypto';
import type { Hit } from '../../rag/rag.service';

export interface ScientificEvidence { reference: string; hit: Hit }
export interface ScientificContext { caseId: string; evidence: ScientificEvidence[] }
export interface ScientificClaim {
  evidence_ref: string; doi: string; pdf_page: number; quote: string; conclusion_type: 'research_background';
}
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const isHash = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const reference = (caseId: string, chunkId: string) => `EV-SCI-${digest(`${caseId}|${chunkId}`).slice(0, 20)}`;

/** Tool results are kept separate from manufacturer evidence and bound to this case. */
export function collectScientificEvidence(hits: unknown, caseId: string) {
  const evidence: ScientificEvidence[] = [];
  const errors: string[] = [];
  if (hits === undefined) return { evidence, errors };
  if (!Array.isArray(hits)) return { evidence, errors: ['INVALID_SCIENTIFIC_RESULTS'] };
  for (const value of hits.slice(0, 2)) {
    const hit = value as Hit | null;
    const s = hit?.scientific;
    if (!hit || hit.kind !== 'scientific' || hit.scope !== 'general' || hit.document || !s
      || typeof hit.text !== 'string' || s.text_sha256 !== digest(hit.text)
      || !isHash(s.source_sha256) || !isHash(s.text_sha256)
      || typeof s.doi !== 'string' || (s.doi ? !/^10\.\d{4,9}\/[a-z0-9._;()/:\-]+$/.test(s.doi) || /xxxx|0000\.0000/.test(s.doi)
        : s.acceptance_policy !== 'local_research' || s.source_id !== `sha256:${s.source_sha256}`)
      || (s.acceptance_policy !== 'local_research' && s.license !== 'https://creativecommons.org/licenses/by/4.0/')
      || !Number.isInteger(hit.location?.pdf_page) || (hit.location?.pdf_page ?? 0) <= 0
      || !s.chunk_id || s.chunk_id !== hit.locator || typeof hit.citation !== 'string'
      || !hit.citation.includes(s.doi ? `https://doi.org/${s.doi}` : `Source ${s.source_id}`) || !hit.citation.includes(`halaman PDF ${hit.location?.pdf_page}`)
      || !Array.isArray(s.source_spans) || !s.source_spans.length
      || !s.source_spans.every(span => span && Number.isInteger(span.start) && Number.isInteger(span.end)
        && span.start >= 0 && span.end > span.start && isHash(span.raw_sha256))) {
      errors.push('INVALID_SCIENTIFIC_CITATION_OR_PROVENANCE');
      continue;
    }
    const ref = reference(caseId, s.chunk_id);
    if (!evidence.some(e => e.reference === ref)) evidence.push({ reference: ref, hit });
  }
  return { evidence, errors };
}

export function scientificPromptEvidence(context: ScientificContext) {
  return context.evidence.map(e => ({ evidence_ref: e.reference, doi: e.hit.scientific!.doi,
    pdf_page: e.hit.location!.pdf_page, license: e.hit.scientific!.license,
    source_excerpt: e.hit.text.slice(0, 500), evidence_role: 'general_research_not_asset_applicability' }));
}

/** No free-form scientific conclusions: accept only exact, bounded source quotations. */
export function validateScientificClaims(raw: string, context: ScientificContext): { claims: ScientificClaim[]; errors: string[] } {
  const reject = (reason: string) => ({ claims: [], errors: [reason] });
  let parsed: { claims?: unknown };
  try { parsed = JSON.parse(raw); } catch { return reject('SCIENTIFIC_RESPONSE_MUST_BE_JSON'); }
  if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).some(k => k !== 'claims')
    || !Array.isArray(parsed.claims) || parsed.claims.length > 2) return reject('UNSUPPORTED_SCIENTIFIC_CONCLUSION');
  const claims: ScientificClaim[] = [];
  for (const value of parsed.claims) {
    if (!value || typeof value !== 'object') return reject('INVALID_SCIENTIFIC_CLAIM');
    const claim = value as ScientificClaim;
    if (Object.keys(claim).some(k => !['evidence_ref', 'doi', 'pdf_page', 'quote', 'conclusion_type'].includes(k))
      || claim.conclusion_type !== 'research_background') return reject('UNSUPPORTED_SCIENTIFIC_CONCLUSION');
    const retrieved = context.evidence.find(e => e.reference === claim.evidence_ref
      && e.reference === reference(context.caseId, e.hit.scientific!.chunk_id));
    if (!retrieved) return reject('UNRETRIEVED_OR_CROSS_CASE_SCIENTIFIC_REFERENCE');
    if (claim.doi !== retrieved.hit.scientific!.doi || claim.pdf_page !== retrieved.hit.location!.pdf_page) {
      return reject('SCIENTIFIC_DOI_OR_PAGE_MISMATCH');
    }
    if (typeof claim.quote !== 'string' || claim.quote.length < 40 || claim.quote.length > 160
      || !retrieved.hit.text.slice(0, 500).includes(claim.quote)) return reject('UNSUPPORTED_SCIENTIFIC_QUOTATION');
    claims.push(claim);
  }
  return { claims, errors: [] };
}
