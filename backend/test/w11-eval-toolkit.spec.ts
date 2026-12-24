import * as fs from 'fs';
import * as path from 'path';

describe('W.11 manual scientific RAG evaluation toolkit', () => {
  const rootDir = path.resolve(__dirname, '..', '..');
  const libPath = path.join(rootDir, 'backend', 'scripts', 'w11-eval-lib.mjs');
  const queriesPath = path.join(rootDir, 'docs', 'ai-architecture', 'w11-eval', 'pilot-queries.v1.json');

  it('has 30 pilot queries with the required category counts', () => {
    const queries = JSON.parse(fs.readFileSync(queriesPath, 'utf8')) as Array<{ query_id: string; category: string }>;
    expect(queries).toHaveLength(30);
    const counts: Record<string, number> = {};
    for (const q of queries) counts[q.category] = (counts[q.category] ?? 0) + 1;
    expect(counts).toEqual({
      diagnosis: 8,
      maintenance: 5,
      procurement: 4,
      safety: 4,
      manufacturer_manual_priority: 3,
      cross_role_contamination: 3,
      abstention: 3,
    });
  });

  it('supports RFC-4180 CSV round-trip, resumable merge, and deterministic metrics', async () => {
    const lib = await import(libPath);
    const sample = [
      {
        query_id: 'Q-1',
        query_text: 'pump "cavitation", noise',
        category: 'diagnosis',
        agent_role: 'diagnosis',
        rank: 1,
        document_id: '10.1/a',
        chunk_id: 'c-1',
        document_title: 'Pump Paper',
        source_reference: 'DOI 10.1/a',
        domain: 'technical_diagnosis',
        chunk_text: 'line1\nline2',
        retrieval_score: 0.9,
        retrieval_latency_ms: 12.5,
        human_relevance: '3',
        human_citation_validity: '1',
        human_applicability: '0',
        human_notes: 'clear',
      },
      {
        query_id: 'Q-1',
        query_text: 'pump "cavitation", noise',
        category: 'diagnosis',
        agent_role: 'diagnosis',
        rank: 2,
        document_id: '10.1/b',
        chunk_id: 'c-2',
        document_title: 'Unrelated AI',
        source_reference: 'DOI 10.1/b',
        domain: 'ai_research',
        chunk_text: 'transformer weights',
        retrieval_score: 0.4,
        retrieval_latency_ms: 12.5,
        human_relevance: '0',
        human_citation_validity: '0',
        human_applicability: '0',
        human_notes: 'contaminated',
      },
      {
        query_id: 'AB-1',
        query_text: 'unknown torque',
        category: 'abstention',
        agent_role: 'diagnosis',
        rank: 1,
        document_id: '10.1/c',
        chunk_id: 'c-3',
        document_title: 'Some Paper',
        source_reference: 'DOI 10.1/c',
        domain: 'technical_diagnosis',
        chunk_text: 'general text',
        retrieval_score: 0.2,
        retrieval_latency_ms: 8.0,
        human_relevance: '',
        human_citation_validity: '',
        human_applicability: '',
        human_notes: '',
      },
    ];

    const parsed = lib.parseCsv(lib.serializeCsv(sample));
    expect(parsed).toHaveLength(3);
    expect(parsed[0].query_text).toBe('pump "cavitation", noise');
    expect(parsed[0].chunk_text).toBe('line1\nline2');

    const refreshed = parsed.map((r: Record<string, string>) => ({
      ...r,
      human_relevance: '',
      human_citation_validity: '',
      human_applicability: '',
      human_notes: '',
    }));
    const merged = lib.mergeResumableRows(refreshed, parsed);
    expect(merged.preservedCount).toBe(2);
    expect(merged.rows[0].human_relevance).toBe('3');
    expect(merged.rows[0].human_notes).toBe('clear');

    const metrics = lib.calculateMetrics(merged.rows, { k: 5 });
    expect(metrics.counts.total_queries).toBe(2);
    expect(metrics.counts.judged_queries).toBe(1);
    expect(metrics.retrieval_metrics.precision_at_5).toBe(0.2);
    expect(metrics.retrieval_metrics.mrr).toBe(1);
    expect(metrics.retrieval_metrics.ndcg_at_5_pooled).toBe(1);
    expect(metrics.retrieval_metrics.citation_validity_rate).toBe(0.5);
    expect(metrics.retrieval_metrics.domain_contamination_rate).toBeCloseTo(1 / 3, 4);
    expect(metrics.methodology_notes.corpus_wide_recall_claimed).toBe(false);
    expect(metrics.abstention_retrieval_check[0]).toEqual({
      query_id: 'AB-1',
      retrieval_returned_candidates: true,
      candidate_count: 1,
      agent_level_abstention_evaluated: false,
    });
  });
});
