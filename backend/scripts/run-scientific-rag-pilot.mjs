// Functional isolated rehearsal only: no database, provider, benchmark or production ingestion.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { RagService } = require('../dist/rag/rag.service.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = Object.fromEntries(process.argv.slice(2).map(arg => {
  const at = arg.indexOf('=');
  if (!arg.startsWith('--') || at < 0) throw new Error('Use --name=value arguments.');
  return [arg.slice(2, at), arg.slice(at + 1)];
}));
if (!args.source || !args.review || !args['out-dir']) throw new Error('--source, --review and --out-dir required.');
const source = fs.realpathSync(args.source);
const manuals = fs.realpathSync(path.join(root, 'backend/knowledge'));
const out = path.resolve(args['out-dir']);
for (const input of [source, manuals]) {
  const relative = path.relative(input, out);
  if (!relative || (!relative.startsWith('..') && !path.isAbsolute(relative))) throw new Error('Output overlaps input corpus.');
}
function inventory(dir) {
  return Object.fromEntries(fs.readdirSync(dir).sort().flatMap(name => {
    const file = path.join(dir, name);
    return fs.statSync(file).isDirectory()
      ? Object.entries(inventory(file)).map(([key, value]) => [`${name}/${key}`, value])
      : [[name, createHash('sha256').update(fs.readFileSync(file)).digest('hex')]];
  }));
}
const original = inventory(manuals);
const originalScience = inventory(source);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-scientific-isolated-'));
try {
  const copy = path.join(temp, 'knowledge');
  fs.cpSync(manuals, copy, { recursive: true });
  const emptyHistory = { q: async () => [] };
  const baseline = new RagService(emptyHistory, { engine: 'typescript-c3', knowledgeDir: copy });
  const manualCount = await baseline.build();
  const rag = new RagService(emptyHistory, { engine: 'typescript-c3', knowledgeDir: copy,
    scientificPilot: { sourceDir: source, reviewFile: path.resolve(args.review), localResearch: args['local-research'] === 'true' } });
  const total = await rag.build();
  const report = rag.getScientificPilotReport();
  const research = await rag.retrieveEvidence('sensor faults hydraulic machinery', { purpose: 'research' });
  const technical = await rag.retrieveEvidence('sensor faults hydraulic machinery', { purpose: 'asset_technical',
    component: { id: 'ISOLATED-PILOT:unmapped', manufacturer: 'Bosch Rexroth', model: 'HAB', series: '4X', identity_status: 'verified' } });
  const unsupported = await rag.retrieveEvidence('zzqxunsupportedtokennn', { purpose: 'research' });
  const rebuiltCount = await rag.build();
  const manualsUnchanged = JSON.stringify(original) === JSON.stringify(inventory(manuals));
  const sourceUnchanged = JSON.stringify(originalScience) === JSON.stringify(inventory(source));
  const result = { type: 'ISOLATED_FUNCTIONAL_SCIENTIFIC_C3_PILOT', engine: rag.getEngineInfo().activeEngine,
    history_mode: 'empty read-only adapter; no database connection', production_ingestion: false, provider_calls: 0,
    original_manual_chunks: manualCount, indexed_total: total, scientific: report,
    research: { query: 'sensor faults hydraulic machinery', abstained: research.abstained,
      hits: research.hits.map(h => ({ kind: h.kind, citation: h.citation, pdf_page: h.location?.pdf_page, scientific: h.scientific })) },
    technical: { abstained: technical.abstained, reason: technical.abstention_reason,
      applicable_manual_hits: technical.hits.length, supporting_scientific_hits: technical.supporting_research.length },
    unsupported: { abstained: unsupported.abstained, reason: unsupported.abstention_reason },
    idempotent_rebuild: rebuiltCount === total && new Set(rag.chunks.map(c => c.id)).size === total,
    original_manufacturer_kb_unchanged: manualsUnchanged, original_scientific_staging_unchanged: sourceUnchanged };
  if (research.abstained || !technical.abstained || !unsupported.abstained || !result.idempotent_rebuild
    || !manualsUnchanged || !sourceUnchanged || total !== manualCount + report.indexed_chunks) throw new Error('Pilot verification failed.');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'integration-results.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ engine: result.engine, manual_chunks: manualCount, total_chunks: total,
    scientific_candidates: report.candidate_chunks, indexed_scientific: report.indexed_chunks,
    quarantined: report.quarantined.length, research_abstained: research.abstained,
    technical_abstained: technical.abstained, unsupported_abstained: unsupported.abstained,
    idempotent_rebuild: result.idempotent_rebuild, originals_unchanged: manualsUnchanged && sourceUnchanged }));
} finally {
  const relative = path.relative(fs.realpathSync(os.tmpdir()), fs.realpathSync(temp));
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Unsafe pilot cleanup');
  fs.rmSync(temp, { recursive: true, force: true });
}
