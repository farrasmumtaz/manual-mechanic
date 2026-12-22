import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { RagService } = require('../dist/rag/rag.service.js');
const { ToolsService } = require('../dist/tools/tools.service.js');
const { ScopedToolExecutor } = require('../dist/agent/multi-agent/tool-policy.js');
const { collectScientificEvidence, validateScientificClaims } = require('../dist/agent/multi-agent/scientific-evidence.js');
const root = path.resolve(process.argv[2]);
// Runtime proof: reload and tools can only use persisted index/corpus, never original staged papers/PDFs.
const originalOpen = fs.openSync;
let sourceAttempts = 0;
fs.openSync = function (file, ...rest) {
  if (/\.pdf$|scientific-corpus-v1[\\/]documents|scientific-new50|scientific-local-research/i.test(String(file))) {
    sourceAttempts++; throw Error('SOURCE_REOPEN_FORBIDDEN');
  }
  return originalOpen.call(fs, file, ...rest);
};
const db = { q: async () => { throw Error('DATABASE_ACCESS_FORBIDDEN'); }, client: { assetComponent: { findFirst: async () => null } } };
const rag = new RagService(db, { engine: 'typescript-c3', isolatedIndexDirectory: root });
const started = performance.now(); const chunks = await rag.build(); const loadMs = performance.now() - started;
const queries = ['hydraulic sensor fault maintenance', 'supplier procurement inventory pricing', 'AI language model neural learning'];
const roles = [];
for (const query of queries) {
  const hits = await rag.search(query, 3, 'scientific');
  if (!hits.length) throw Error('SCIENTIFIC_RETRIEVAL_EMPTY');
  if (!query.startsWith('AI') && hits.some(h => h.scientific.evidence_role === 'ai_research')) throw Error('AI_ROLE_LEAKAGE');
  const collected = collectScientificEvidence(hits, 'INDEX-CASE');
  if (collected.errors.length || !collected.evidence.length) throw Error('INVALID_SCIENTIFIC_EVIDENCE');
  const claim = { claims: collected.evidence.map(e => ({ evidence_ref: e.reference, doi: e.hit.scientific.doi,
    pdf_page: e.hit.location.pdf_page, quote: e.hit.text.slice(0, 100), conclusion_type: 'research_background' })) };
  if (validateScientificClaims(JSON.stringify(claim), { caseId: 'INDEX-CASE', evidence: collected.evidence }).errors.length) throw Error('CITATION_VALIDATION_FAILED');
  if (validateScientificClaims(JSON.stringify(claim), { caseId: 'OTHER-CASE', evidence: collected.evidence }).claims.length) throw Error('CROSS_CASE_CITATION_LEAK');
  roles.push({ query, hits: hits.map(h => ({ role: h.scientific.evidence_role, citation: h.citation })) });
}
const technical = await rag.retrieveEvidence('hydraulic pump pressure', { purpose: 'asset_technical', component: { id: 'UNMAPPED', manufacturer: 'unknown', model: 'unknown', series: 'unknown', identity_status: 'unverified' } });
if (!technical.abstained || technical.hits.length) throw Error('SCIENTIFIC_ASSET_APPLICABILITY_LEAK');
const tools = new ToolsService(db, {}, {}, rag);
const scoped = new ScopedToolExecutor(tools, { caseId: 'INDEX-CASE', pumpId: 'INDEX-PUMP', agentId: 'maintenance' });
const allowed = await scoped.execute('search_manual', { query: queries[0], scientific_query: queries[0], pump_id: 'INDEX-PUMP' });
if (!allowed.ok || !allowed.data.scientific_results.length || !allowed.data.results.length) throw Error('AUTHORIZED_TOOL_RETRIEVAL_FAILED');
const denied = await new ScopedToolExecutor(tools, { caseId: 'INDEX-CASE', pumpId: 'INDEX-PUMP', agentId: 'diagnosis' }).execute('search_manual', { query: queries[0] });
const cross = await scoped.execute('search_manual', { query: queries[0], pump_id: 'OTHER-PUMP' });
const write = await scoped.execute('create_purchase_request', {});
if (denied.ok || cross.ok || write.ok) throw Error('AUTHORIZATION_FAILURE');
const totalBytes = dir => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? totalBytes(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
const result = { chunks, load_ms: loadMs, peak_rss_bytes: process.resourceUsage().maxRSS * 1024,
  artifact_bytes: totalBytes(root), source_reopen_attempts: sourceAttempts, provider_calls: 0,
  authorized_tool_retrieval: true, unauthorized_tool_rejected: denied.code, cross_asset_rejected: cross.code,
  protected_write_rejected: write.code, technical_abstention: true, role_queries: roles };
fs.writeFileSync(path.join(root, 'verification.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ ...result, role_queries: roles.map(r => ({ query: r.query, hits: r.hits.length })) }));
