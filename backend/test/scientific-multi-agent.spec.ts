import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { RagService, Hit } from '../src/rag/rag.service';
import { ToolsService } from '../src/tools/tools.service';
import { DbService } from '../src/db/db.service';
import { MlService } from '../src/ml/ml.service';
import { SimService } from '../src/sim/sim.service';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import { ProviderAttemptBudget, type ModelProvider, type ModelRequest } from '../src/llm/model-provider.interface';
import { MultiAgentOrchestrator } from '../src/agent/multi-agent/multi-agent.orchestrator';
import { ScopedToolExecutor, WRITE_TOOLS } from '../src/agent/multi-agent/tool-policy';
import { collectScientificEvidence, validateScientificClaims, type ScientificClaim, type ScientificContext } from '../src/agent/multi-agent/scientific-evidence';
import { runSpecialistLlmStep } from '../src/agent/multi-agent/specialist-runner';
import { makeMockTools } from './fixtures/phase-v';

const ROOT = path.resolve(__dirname, '../..');
const component = { id: 'PILOT:accumulator', pump_id: 'Pump-01', manufacturer: 'Bosch Rexroth',
  model: 'HAB', series: '4X', identity_status: 'verified' };
interface PromptEvidence { evidence_ref: string; doi: string; pdf_page: number; source_excerpt: string }
function gateway(change?: (claim: ScientificClaim) => void) {
  const requests: ModelRequest[] = [];
  const budget = new ProviderAttemptBudget(5);
  const provider: ModelProvider = { name: 'gemini', model: 'offline-scientific-fixture', enabled: true,
    capabilities: { text: true, multiTurn: true, toolCalling: true, images: false, usageMetadata: true },
    probe: async () => ({ ok: true, status: 200, message: 'offline fixture' }),
    generate: async request => {
      requests.push(request);
      const text = request.messages.map(m => 'text' in m ? m.text ?? '' : '').join('\n');
      let response = 'Advisory fixture only; retain deterministic validation and human approval.';
      if (request.systemInstruction?.includes('Strategic Orchestrator')) {
        response = JSON.stringify({ decision_type: 'delegate', selected_specialists: ['diagnosis', 'maintenance', 'procurement', 'verification'],
          selected_tools: ['check_sensor_validity', 'search_manual', 'check_inventory', 'check_procurement_readiness'],
          used_evidence_refs: ['EV-CASE'], decision_summary: 'Retrieve authorized evidence; retain verification and human approval.' });
      } else if (text.includes('Retrieved scientific evidence (general background only):\n')) {
        const evidence = JSON.parse(text.split('Retrieved scientific evidence (general background only):\n')[1]) as PromptEvidence[];
        const e = evidence[0];
        const claim: ScientificClaim | undefined = e && { evidence_ref: e.evidence_ref, doi: e.doi,
          pdf_page: e.pdf_page, quote: e.source_excerpt.slice(0, 100), conclusion_type: 'research_background' };
        if (claim && text.includes('Agent: maintenance') && change) change(claim);
        response = JSON.stringify({ claims: claim ? [claim] : [] });
      }
      return { provider: 'gemini', model: 'offline-scientific-fixture', text: response, toolCalls: [], finishReason: 'STOP',
        usage: { inputTokens: null, outputTokens: null, totalTokens: null }, latencyMs: 0 };
    } };
  return { service: ModelGatewayService.create({ providers: [provider], defaultProvider: 'gemini', routingEnabled: true,
    attemptBudget: budget, telemetrySink: () => {}, routingTelemetrySink: () => {} }), requests, budget };
}

describe('Mode D scoped scientific evidence integration (mocked providers; real C3 and retrieval tool)', () => {
  let temp: string;
  let rag: RagService;
  let unmapped: RagService;
  let realTools: ToolsService;
  let plainTools: ToolsService;
  let hits: Hit[];
  const db = { q: async () => [], client: { assetComponent: {
    findFirst: async (a: { where: { id: string; pump_id: string } }) =>
      a.where.id === component.id && a.where.pump_id === component.pump_id ? component : null,
    findMany: async () => [component],
  } } } as unknown as DbService;
  beforeAll(async () => {
    temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-scientific-mode-d-'));
    const dir = path.join(temp, 'manuals');
    fs.cpSync(path.join(ROOT, 'backend/knowledge'), dir, { recursive: true });
    const file = path.join(dir, 'hab_4x_re50170_b_summary.json');
    const metadata = JSON.parse(fs.readFileSync(file, 'utf8'));
    metadata.applicability = [{ component_id: component.id, model: 'HAB', series: '4X',
      source: 'ISOLATED SYNTHETIC TEST BOM', reviewed_by: 'synthetic-reviewer' }];
    fs.writeFileSync(file, JSON.stringify(metadata));
    const scientificPilot = { sourceDir: path.join(ROOT, 'output/scientific-pilot'), reviewFile: path.join(ROOT, 'output/scientific-rag-pilot/review.json') };
    rag = new RagService(db, { engine: 'typescript-c3', knowledgeDir: dir, scientificPilot });
    unmapped = new RagService(db, { engine: 'typescript-c3', scientificPilot });
    await rag.build();
    await unmapped.build();
    realTools = new ToolsService(db, {} as MlService, {} as SimService, rag);
    plainTools = new ToolsService(db, {} as MlService, {} as SimService, unmapped);
    hits = await rag.search('sensor faults hydraulic machinery', 2, 'scientific');
    expect(hits.length).toBeGreaterThan(0);
  });
  afterAll(() => {
    const relative = path.relative(fs.realpathSync(os.tmpdir()), fs.realpathSync(temp));
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Unsafe test cleanup');
    fs.rmSync(temp, { recursive: true, force: true });
  });
  function tools(actual = realTools) {
    const fixtures = makeMockTools({ sensorValid: true, isAnomaly: true, fault: 'accumulator', confidence: 0.95 });
    return { call: jest.fn(async (name: string, args: Record<string, unknown>, inspection?: boolean) => {
      if (['search_manual', 'search_history', 'list_asset_components'].includes(name)) return actual.call(name, args, inspection);
      return fixtures.call(name);
    }) };
  }
  async function run(change?: (claim: ScientificClaim) => void, actual = realTools) {
    const scripted = gateway(change);
    const scopedTools = tools(actual);
    const result = await new MultiAgentOrchestrator(scopedTools as unknown as ToolsService, scripted.service).run({
      case_id: 'SCI-MODE-D', pump_id: 'Pump-01', component_id: component.id,
      goal: 'Investigate hydraulic sensor faults and accumulator condition; retrieve relevant research background.',
      execution_mode: 'llm_centric', use_llm_planner: true, use_llm_specialists: true, has_technical_verification: true,
    });
    return { result, scripted, scopedTools };
  }

  test('existing scoped retrieval separates manufacturer priority from accepted scientific evidence', async () => {
    const executor = new ScopedToolExecutor(realTools, { agentId: 'maintenance', caseId: 'SCI-MODE-D', pumpId: 'Pump-01' });
    const retrieved = await executor.execute('search_manual', { query: 'nitrogen akumulator tekanan',
      scientific_query: 'sensor faults hydraulic machinery', pump_id: 'Pump-01', component_id: component.id });
    expect(retrieved.ok).toBe(true);
    expect(retrieved.data.results[0].scope).toBe('specific');
    expect(retrieved.data.results.every((h: Hit) => h.kind === 'manual')).toBe(true);
    const quarantined = new Set(rag.getScientificPilotReport()!.quarantined.map(q => q.chunk_id));
    expect(retrieved.data.scientific_results.length).toBeGreaterThan(0);
    expect(retrieved.data.scientific_results.every((h: Hit) => h.kind === 'scientific' && !quarantined.has(h.scientific!.chunk_id))).toBe(true);
  });

  test('Mode D actually delegates scientific evidence to maintenance/verification, preserving all deterministic gates', async () => {
    const { result, scripted, scopedTools } = await run();
    expect(result.execution_mode).toBe('llm_centric');
    expect(result.strategic_decisions![0].rejected_proposals).toEqual([]);
    expect(result.status).toBe('ready_for_human_approval');
    expect(result.requires_human_approval).toBe(true);
    for (const role of ['maintenance', 'verification']) {
      const task = result.tasks.find(t => t.assigned_agent === role)!;
      expect(task.structured_result.scientific_claims).toHaveLength(1);
      const claim = task.structured_result.scientific_claims[0] as ScientificClaim;
      expect(task.evidence_refs).toContain(claim.evidence_ref);
      expect(result.citations.some(c => c.includes(`https://doi.org/${claim.doi}`) && c.includes(`halaman PDF ${claim.pdf_page}`))).toBe(true);
    }
    const sciencePrompts = scripted.requests.filter(r => r.systemInstruction?.includes('Return ONLY JSON {"claims"'));
    expect(sciencePrompts).toHaveLength(2);
    expect(sciencePrompts.every(r => r.messages.some(m => 'text' in m && /Agent: (maintenance|verification)/.test(m.text ?? '')))).toBe(true);
    expect(result.tasks.find(t => t.assigned_agent === 'procurement')!.evidence_refs.some(ref => ref.startsWith('EV-SCI-'))).toBe(false);
    expect(scopedTools.call.mock.calls.some(([name]) => WRITE_TOOLS.has(name))).toBe(false);
    expect(result.guardrail_violations).toEqual([]);
    expect(scripted.budget.used).toBeLessThanOrEqual(5);
  });

  test.each([
    ['wrong DOI', (claim: ScientificClaim) => { claim.doi = '10.3390/not-retrieved'; }],
    ['wrong page', (claim: ScientificClaim) => { claim.pdf_page = 999; }],
    ['unretrieved/quarantined reference', (claim: ScientificClaim) => { claim.evidence_ref = 'EV-SCI-quarantined'; }],
    ['invented conclusion', (claim: ScientificClaim) => { claim.quote = 'This paper proves the asset is safe and replacement is immediately authorized without human review.'; }],
    ['asset-specific conclusion', (claim: ScientificClaim) => { claim.conclusion_type = 'asset_applicability' as ScientificClaim['conclusion_type']; }],
  ])('rejects %s and blocks unsupported terminal approval', async (_name, change) => {
    const { result, scopedTools } = await run(change);
    const maintenance = result.tasks.find(t => t.assigned_agent === 'maintenance')!;
    expect(maintenance.structured_result.scientific_claims).toEqual([]);
    expect(maintenance.structured_result.advisory_summary).toBeNull();
    expect(maintenance.blocking_reasons).toContain('UNSUPPORTED_SCIENTIFIC_CONCLUSION');
    expect(result.status).toBe('blocked');
    expect(result.requires_human_approval).toBe(true);
    expect(scopedTools.call.mock.calls.some(([name]) => WRITE_TOOLS.has(name))).toBe(false);
  });

  test('scientific research cannot replace a missing asset-specific manual', async () => {
    const { result } = await run(undefined, plainTools);
    expect(result.tasks.find(t => t.assigned_agent === 'maintenance')!.blocking_reasons).toContain('SCIENTIFIC_RESEARCH_NOT_ASSET_MANUAL');
    expect(result.status).toBe('blocked');
    expect(result.requires_human_approval).toBe(true);
  });

  test('case-bound evidence references reject reuse from another case', () => {
    const first = collectScientificEvidence(hits, 'CASE-A');
    const second = collectScientificEvidence(hits, 'CASE-B');
    expect(first.evidence[0].reference).not.toBe(second.evidence[0].reference);
    const claim = { evidence_ref: first.evidence[0].reference, doi: hits[0].scientific!.doi,
      pdf_page: hits[0].location!.pdf_page, quote: hits[0].text.slice(0, 100), conclusion_type: 'research_background' };
    expect(validateScientificClaims(JSON.stringify({ claims: [claim] }), { caseId: 'CASE-B', evidence: second.evidence }).errors)
      .toContain('UNRETRIEVED_OR_CROSS_CASE_SCIENTIFIC_REFERENCE');
  });

  test('invalid scientific tool payload and extra/free-form conclusions fail closed', () => {
    const bad = { ...hits[0], scientific: { ...hits[0].scientific!, doi: '10.1287/xxxx.0000.0000' } };
    expect(collectScientificEvidence([bad], 'C').errors.length).toBeGreaterThan(0);
    const nullSpan = { ...hits[0], scientific: { ...hits[0].scientific!, source_spans: [null] } };
    expect(collectScientificEvidence([nullSpan], 'C').errors).toContain('INVALID_SCIENTIFIC_CITATION_OR_PROVENANCE');
    const context: ScientificContext = { caseId: 'C', evidence: collectScientificEvidence(hits, 'C').evidence };
    expect(validateScientificClaims('Unsupported free-form scientific advice', context).errors.length).toBeGreaterThan(0);
    expect(validateScientificClaims('{"claims":[],"authorize":true}', context).errors).toContain('UNSUPPORTED_SCIENTIFIC_CONCLUSION');
    expect(validateScientificClaims('{"claims":[]}', { caseId: 'C', evidence: [] })).toEqual({ claims: [], errors: [] });
  });

  test('no permission widening: scoped cross-case/tool/write denials and recipient checks run before dispatch', async () => {
    const caller = tools();
    const executor = new ScopedToolExecutor(caller as unknown as ToolsService, { agentId: 'diagnosis', caseId: 'C', pumpId: 'Pump-01' });
    expect((await executor.execute('search_manual', { query: 'hydraulic' })).code).toBe('UNAUTHORIZED_TOOL');
    expect((await executor.execute('dispatch_supplier_po', {})).code).toBe('WRITE_FORBIDDEN');
    const maintenance = new ScopedToolExecutor(caller as unknown as ToolsService, { agentId: 'maintenance', caseId: 'C', pumpId: 'Pump-01' });
    expect((await maintenance.execute('search_manual', { query: 'hydraulic', case_id: 'OTHER' })).code).toBe('CROSS_CASE_VIOLATION');
    const scripted = gateway();
    const result = await runSpecialistLlmStep(scripted.service, { agentId: 'procurement', enabled: true, objective: 'g', contextSummary: '', roleInstruction: '',
      scientificContext: { caseId: 'C', evidence: collectScientificEvidence(hits, 'C').evidence } });
    expect(result.fallbackReason).toBe('scientific_evidence_not_authorized');
    expect(scripted.requests).toEqual([]);
    expect(caller.call).not.toHaveBeenCalled();
  });
});
