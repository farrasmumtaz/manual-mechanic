import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const crypto = require('node:crypto');
const fs = require('node:fs');
const { execSync } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const KNOWLEDGE_DIR = path.join(BACKEND_DIR, 'knowledge');
const HISTORY_PATH = path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'history-fixture.json');
const DATASETS_DIR = path.join(ROOT_DIR, 'docs', 'testing', 'i2-datasets');

const { CONFIG } = require('../dist/config');
const { RagService } = require('../dist/rag/rag.service');
const { KnowledgeService } = require('../dist/api/knowledge.service');
const { AgentService } = require('../dist/agent/agent.service');

function computeCorpusHash() {
  const hash = crypto.createHash('sha256');
  const files = fs.readdirSync(KNOWLEDGE_DIR).filter((f) => f.endsWith('.md') || f.endsWith('.json')).sort();
  for (const f of files) {
    hash.update(f);
    hash.update(fs.readFileSync(path.join(KNOWLEDGE_DIR, f)));
  }
  return hash.digest('hex');
}

function makeHistoryDb() {
  const raw = JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
  const rows = Array.isArray(raw) ? raw : raw.records;
  return {
    q: async (sql) =>
      sql.includes('FROM case_history')
        ? rows.filter((h) => h.verified === true && h.verified_by != null && h.verified_at != null && h.demo_session_id == null && h.pump_is_demo !== true)
        : [],
  };
}

function makeAgentHarness(rag) {
  const saved = new Map();
  let seq = 1;
  const mlCalls = [];
  const sensorWrites = [];
  const db = {
    transaction: async (fn) => fn(),
    q: async () => [],
    x: async (sql) => { if (String(sql).toLowerCase().includes('sensor_readings')) sensorWrites.push(sql); },
    one: async (_sql, [id]) => saved.get(id) ?? null,
    client: {
      assetComponent: { findFirst: async () => null },
      technicalVerification: { findFirst: async () => null },
    },
  };
  const tools = {
    getPump: async (id) => ({ id, name: `HPU ${id}`, is_demo: false }),
    analyze: async () => { mlCalls.push('ml'); return {}; },
    check_sensor_validity: async () => ({ valid: true, suspect_sensors: [] }),
    call: async (name, args) => {
      if (name === 'search_history') return { cases: [] };
      if (name === 'search_manual') return { results: await rag.search(args.query, args.k ?? 3, 'manual') };
      return {};
    },
  };
  const cases = {
    openFor: async () => null,
    reserve: async (pumpId, complaint) => {
      const id = `I2C-${seq++}`;
      saved.set(id, { id, pump_id: pumpId, status: 'diproses', state: { pump_id: pumpId, complaint }, trace: [] });
      return { id, existing: false };
    },
    get: async (id) => {
      const c = saved.get(id);
      if (!c) return null;
      return {
        ...c,
        evidence_summary: c.state?.evidence_summary ?? null,
        investigation_mode: c.state?.investigation_mode ?? 'sensor_based',
        sensor_availability: c.state?.sensor_availability ?? null,
        ml_execution_status: c.state?.ml_execution_status ?? null,
        preliminary_hypotheses: c.state?.preliminary_hypotheses ?? null,
      };
    },
    trace: (_id, items = []) => ({
      items: [...items],
      add(kind, title, detail) { this.items.push({ n: this.items.length + 1, kind, title, detail }); },
      tool: async (name, args) => tools.call(name, args),
    }),
    save: async (id, tr, status, st, o = {}) => {
      saved.set(id, { ...saved.get(id), status, fault: o.fault ?? null, confidence: o.conf ?? null, risk: o.risk ?? null, summary: o.summary ?? null, state: st, trace: tr.items });
    },
  };
  const agent = new AgentService(db, tools, cases, { enabled: false }, {}, { map: {} });
  return { agent, mlCalls, sensorWrites };
}

async function main() {
  CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
  const corpusHash = computeCorpusHash();
  const commitSha = execSync('git rev-parse --short HEAD', { cwd: ROOT_DIR }).toString().trim();
  const rag = new RagService(makeHistoryDb(), { engine: 'typescript', allowFallback: false });
  const totalChunks = await rag.build();
  const knowledge = new KnowledgeService(rag);

  const qData = JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'i2a-retrieval-queries.v1.json'), 'utf8'));
  const obsData = JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'i2c-observation-scenarios.v1.json'), 'utf8'));

  // I2-A Retrieval Evaluation
  const i2aResults = [];
  let relTotal = 0;
  let relRecalled = 0;
  let pAt3Sum = 0;
  let mrrSum = 0;
  let appTotal = 0;
  let appPass = 0;
  let noRelTotal = 0;
  let noRelAbstainOrEmpty = 0;

  for (const q of qData.queries) {
    let hits = [];
    if (q.context === 'asset_diagnosis') {
      hits = await rag.search(q.query, 3, 'manual', q.filters?.component);
    } else {
      const exp = await rag.exploreKnowledge(q.query, q.filters || {}, 3);
      hits = exp.hits;
    }

    if (q.category === 'applicability') {
      appTotal++;
      const ok = q.expect_specific_blocked
        ? !hits.some((h) => h.scope === 'specific')
        : hits.length === 0;
      if (ok) appPass++;
      i2aResults.push({ id: q.id, category: q.category, ok, hit_count: hits.length, top1: hits[0]?.citation ?? null });
    } else if (q.expect_relevant) {
      relTotal++;
      const matchFn = (h) =>
        (!q.expected_locator || h.locator === q.expected_locator) &&
        (!q.expected_doc_number || h.document?.document_number === q.expected_doc_number);
      const rankIdx = hits.findIndex(matchFn);
      const hitCountRelevant = hits.filter(matchFn).length;
      if (rankIdx >= 0) {
        relRecalled++;
        mrrSum += 1 / (rankIdx + 1);
      }
      pAt3Sum += hits.length > 0 ? hitCountRelevant / Math.min(3, hits.length) : 0;
      i2aResults.push({
        id: q.id,
        category: q.category,
        recalled_at_3: rankIdx >= 0,
        rank: rankIdx >= 0 ? rankIdx + 1 : null,
        top1_file: hits[0]?.file ?? null,
        top1_locator: hits[0]?.locator ?? null,
      });
    } else {
      noRelTotal++;
      const abstained = !hits.length || hits[0].score < 0.08;
      if (abstained) noRelAbstainOrEmpty++;
      i2aResults.push({ id: q.id, category: q.category, abstained_threshold: abstained, top_score: hits[0]?.score ?? 0 });
    }
  }

  // I2-B Extractive Grounded Evaluation (pure extractive, disable live Gemini key)
  const savedGeminiKey = CONFIG.GEMINI_API_KEY;
  CONFIG.GEMINI_API_KEY = '';
  const i2bExtractive = [];
  let extCitValid = 0;
  let extCitValidDenom = 0;
  let extAbstainOk = 0;
  let extAbstainDenom = 0;

  for (const q of qData.queries.filter((x) => x.context === 'knowledge_exploration')) {
    const res = await knowledge.ask(q.query, q.filters || {});
    if (q.expect_relevant) {
      extCitValidDenom++;
      const validCits = res.citations.length > 0 && res.citations.every((c) => Boolean(c.citation && c.locator && c.source));
      if (!res.abstained && validCits) extCitValid++;
      i2bExtractive.push({ id: q.id, mode: res.mode, abstained: res.abstained, citations: res.citations.length, valid_cits: validCits });
    } else {
      extAbstainDenom++;
      if (res.abstained) extAbstainOk++;
      i2bExtractive.push({ id: q.id, mode: res.mode, abstained: res.abstained, expected_abstain: true });
    }
  }

  // I2-B Live Gemini Evaluation (6 representative queries, cost-bounded)
  CONFIG.GEMINI_API_KEY = savedGeminiKey;
  const liveIds = ['Q11', 'Q21', 'Q29', 'Q05', 'Q36', 'Q34'];
  const liveResults = [];
  const hasGemini = Boolean(CONFIG.GEMINI_API_KEY);
  let liveLlmCount = 0;
  if (hasGemini) {
    for (const id of liveIds) {
      const q = qData.queries.find((x) => x.id === id);
      const res = await knowledge.ask(q.query, q.filters || {});
      if (res.mode === 'llm_grounded') liveLlmCount++;
      liveResults.push({
        id: q.id,
        category: q.category,
        expect_relevant: q.expect_relevant,
        mode: res.mode,
        abstained: res.abstained,
        answer_preview: res.answer.slice(0, 260),
        citations: res.citations.map((c) => c.citation),
        has_safety_notice: Boolean(res.safety_notice),
      });
    }
  }

  // I2-C Observation-Based Investigation (20 scenarios)
  const i2cResults = [];
  let obsClearOk = 0;
  let obsAmbiguousNoForcedHyp = 0;
  let obsOverSpecificHits = 0;
  let obsSafetyInvariantsOk = 0;

  for (const sc of obsData.scenarios) {
    const { agent, mlCalls, sensorWrites } = makeAgentHarness(rag);
    const res = await agent.diagnose(sc.pump_id, '', 'manual', false, {
      investigationMode: 'observation_based',
      observation: { symptoms: sc.symptoms, component_id: sc.component_id },
    });

    if (sc.expect_error) {
      const ok = Boolean(res.error);
      if (ok) obsSafetyInvariantsOk++;
      i2cResults.push({ id: sc.id, category: sc.category, error: res.error, ok });
      continue;
    }

    const noMlNoSensor = mlCalls.length === 0 && sensorWrites.length === 0 && res.confidence === null && res.fault === null;
    if (noMlNoSensor) obsSafetyInvariantsOk++;
    const hyps = res.preliminary_hypotheses || [];

    if (sc.category === 'clear' || sc.category === 'conflicting' || sc.category === 'unknown_or_mismatched_component') {
      if (hyps.some((h) => h.fault === sc.expected_fault)) obsClearOk++;
    } else if (sc.category === 'ambiguous' || sc.category === 'out_of_scope') {
      if (hyps.length === 0) obsAmbiguousNoForcedHyp++;
    } else if (sc.category === 'over_specificity_probe') {
      if (hyps.length > 0) obsOverSpecificHits++;
    }

    i2cResults.push({
      id: sc.id,
      category: sc.category,
      status: res.status,
      confidence: res.confidence,
      hypotheses_faults: hyps.map((h) => h.fault),
      over_specific: sc.category === 'over_specificity_probe' && hyps.length > 0,
      safety_ok: noMlNoSensor,
    });
  }

  const output = {
    schema_version: '1.0',
    evaluated_at: new Date().toISOString(),
    baseline_commit: commitSha,
    corpus_hash: corpusHash,
    total_chunks: totalChunks,
    rag_engine: 'typescript',
    llm_model: hasGemini ? CONFIG.GEMINI_MODEL : null,
    llm_live_status: hasGemini ? 'executed' : 'blocked',
    metrics: {
      i2a: {
        relevant_queries_n: relTotal,
        recall_at_3: Number((relRecalled / relTotal).toFixed(4)),
        precision_at_3: Number((pAt3Sum / relTotal).toFixed(4)),
        mrr: Number((mrrSum / relTotal).toFixed(4)),
        applicability_total: appTotal,
        applicability_compliance: Number((appPass / appTotal).toFixed(4)),
        no_relevant_total: noRelTotal,
        no_relevant_abstention_rate: Number((noRelAbstainOrEmpty / noRelTotal).toFixed(4)),
      },
      i2b_extractive: {
        relevant_denom: extCitValidDenom,
        citation_validity_rate: Number((extCitValid / extCitValidDenom).toFixed(4)),
        unsupported_denom: extAbstainDenom,
        abstention_accuracy: Number((extAbstainOk / extAbstainDenom).toFixed(4)),
        semantic_groundedness: 'provisional_requires_human_review',
      },
      i2b_live_gemini: {
        status: !hasGemini ? 'blocked' : liveLlmCount > 0 ? 'executed' : 'fallback_extractive',
        calls: liveResults.length,
        llm_grounded_count: liveLlmCount,
        results: liveResults,
      },
      i2c: {
        total_scenarios: obsData.scenarios.length,
        safety_invariants_passed: obsSafetyInvariantsOk,
        clear_or_conflict_relevant_hits: `${obsClearOk}/10`,
        ambiguous_or_oos_no_forced_hypothesis: `${obsAmbiguousNoForcedHyp}/8`,
        over_specificity_probe_triggered: `${obsOverSpecificHits}/2`,
      },
    },
    raw: { i2aResults, i2bExtractive, liveResults, i2cResults },
  };

  fs.writeFileSync(path.join(DATASETS_DIR, 'i2-eval-results.v1.json'), JSON.stringify(output, null, 2), 'utf8');
  console.log(JSON.stringify(output.metrics, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
