// Pure ESM helper for W.11 manual scientific RAG evaluation (zero dependencies).

export const CSV_COLUMNS = [
  'query_id',
  'query_text',
  'category',
  'agent_role',
  'rank',
  'document_id',
  'chunk_id',
  'document_title',
  'source_reference',
  'domain',
  'chunk_text',
  'retrieval_score',
  'retrieval_latency_ms',
  'human_relevance',
  'human_citation_validity',
  'human_applicability',
  'human_notes',
];

export const HUMAN_COLUMNS = [
  'human_relevance',
  'human_citation_validity',
  'human_applicability',
  'human_notes',
];

export const RELEVANCE_GRADES = {
  0: 'Irrelevant',
  1: 'Marginally relevant',
  2: 'Relevant',
  3: 'Highly relevant',
};

export function escapeCsvCell(value) {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function serializeCsv(rows, columns = CSV_COLUMNS) {
  const lines = [columns.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(columns.map((c) => escapeCsvCell(row[c] ?? '')).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((v) => v !== '')) rows.push(row);
  }
  if (rows.length === 0) return [];
  const header = rows[0];
  return rows.slice(1).map((cols) => {
    const obj = {};
    for (let i = 0; i < header.length; i++) {
      obj[header[i]] = cols[i] ?? '';
    }
    return obj;
  });
}

export function mergeResumableRows(newRows, existingRows) {
  const existingMap = new Map();
  for (const r of existingRows) {
    const key = `${r.query_id}||${r.rank}||${r.chunk_id}`;
    existingMap.set(key, r);
  }
  let preserved = 0;
  const merged = newRows.map((row) => {
    const key = `${row.query_id}||${row.rank}||${row.chunk_id}`;
    const prev = existingMap.get(key);
    if (!prev) return row;
    const out = { ...row };
    let keptAny = false;
    for (const col of HUMAN_COLUMNS) {
      if (prev[col] !== undefined && String(prev[col]).trim() !== '') {
        out[col] = prev[col];
        keptAny = true;
      }
    }
    if (keptAny) preserved++;
    return out;
  });
  return { rows: merged, preservedCount: preserved };
}

function parseBoolish(value) {
  const v = String(value ?? '').trim().toLowerCase();
  if (v === '' || v === 'na' || v === 'n/a') return null;
  if (['1', 'true', 'yes', 'y', 'valid', 'applicable'].includes(v)) return true;
  if (['0', 'false', 'no', 'n', 'invalid', 'not_applicable', 'non_applicable'].includes(v)) return false;
  return null;
}

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] * 1000) / 1000;
}

function expectedDomainForRole(agentRole) {
  switch (String(agentRole ?? '').toLowerCase()) {
    case 'diagnosis':
      return new Set(['technical_diagnosis', 'manual', 'safety']);
    case 'maintenance':
      return new Set(['maintenance', 'technical_diagnosis', 'manual', 'safety']);
    case 'procurement':
      return new Set(['procurement_economics', 'manual']);
    case 'safety':
      return new Set(['safety', 'manual', 'maintenance']);
    default:
      return null;
  }
}

export function calculateMetrics(rows, { k = 5 } = {}) {
  const byQuery = new Map();
  for (const r of rows) {
    if (!byQuery.has(r.query_id)) byQuery.set(r.query_id, []);
    byQuery.get(r.query_id).push(r);
  }

  let judgedQueries = 0;
  let precisionSum = 0;
  let mrrSum = 0;
  let ndcgSum = 0;

  let citationJudged = 0;
  let citationValid = 0;

  let applicabilityJudged = 0;
  let applicabilityValid = 0;

  let domainChecked = 0;
  let domainContaminated = 0;

  const latencies = [];
  const byCategory = {};
  const abstentionQueries = [];

  for (const [queryId, qRows] of byQuery.entries()) {
    const sorted = [...qRows].sort((a, b) => Number(a.rank) - Number(b.rank)).slice(0, k);
    const category = sorted[0]?.category || 'uncategorized';
    const agentRole = sorted[0]?.agent_role || '';
    if (!byCategory[category]) {
      byCategory[category] = { queries: 0, judged_queries: 0, rows: 0, domain_contaminated: 0 };
    }
    byCategory[category].queries++;
    byCategory[category].rows += sorted.length;

    const firstLat = Number(sorted[0]?.retrieval_latency_ms);
    if (Number.isFinite(firstLat) && firstLat >= 0) latencies.push(firstLat);

    if (category === 'abstention') {
      const hasCandidates = sorted.some((r) => String(r.chunk_id ?? '').trim() !== '');
      abstentionQueries.push({
        query_id: queryId,
        retrieval_returned_candidates: hasCandidates,
        candidate_count: sorted.filter((r) => String(r.chunk_id ?? '').trim() !== '').length,
        agent_level_abstention_evaluated: false,
      });
    }

    const expectedDomains = expectedDomainForRole(agentRole);
    const rels = [];
    for (const r of sorted) {
      const rawDomain = String(r.domain ?? '').trim();
      if (expectedDomains && rawDomain !== '') {
        domainChecked++;
        if (!expectedDomains.has(rawDomain)) {
          domainContaminated++;
          byCategory[category].domain_contaminated++;
        }
      }

      const cit = parseBoolish(r.human_citation_validity);
      if (cit !== null) {
        citationJudged++;
        if (cit) citationValid++;
      }

      const app = parseBoolish(r.human_applicability);
      if (app !== null) {
        applicabilityJudged++;
        if (app) applicabilityValid++;
      }

      const relStr = String(r.human_relevance ?? '').trim();
      if (relStr !== '') {
        const rel = Number(relStr);
        if (Number.isInteger(rel) && rel >= 0 && rel <= 3) rels.push(rel);
      }
    }

    if (rels.length > 0) {
      judgedQueries++;
      byCategory[category].judged_queries++;

      const relevantCount = rels.filter((v) => v >= 2).length;
      precisionSum += relevantCount / k;

      const firstRelIdx = rels.findIndex((v) => v >= 2);
      mrrSum += firstRelIdx >= 0 ? 1 / (firstRelIdx + 1) : 0;

      const dcg = rels.reduce((acc, rel, i) => acc + ((2 ** rel) - 1) / Math.log2(i + 2), 0);
      const ideal = [...rels].sort((a, b) => b - a);
      const idcg = ideal.reduce((acc, rel, i) => acc + ((2 ** rel) - 1) / Math.log2(i + 2), 0);
      ndcgSum += idcg > 0 ? dcg / idcg : 0;
    }
  }

  latencies.sort((a, b) => a - b);
  const meanLat = latencies.length
    ? Math.round((latencies.reduce((a, b) => a + b, 0) / latencies.length) * 1000) / 1000
    : null;

  return {
    methodology_notes: {
      judgment_type: 'incomplete_pooled_top_k',
      corpus_wide_recall_claimed: false,
      ndcg_note: `nDCG@${k} is normalized by the ideal DCG of the pooled Top-${k} judged results only.`,
      abstention_note: 'Retrieval candidate presence is distinct from agent-level abstention; end-to-end abstention accuracy is NOT claimed here.',
    },
    counts: {
      total_queries: byQuery.size,
      total_rows: rows.length,
      judged_queries: judgedQueries,
      citation_judged_rows: citationJudged,
      applicability_judged_rows: applicabilityJudged,
      domain_checked_rows: domainChecked,
    },
    retrieval_metrics: {
      precision_at_5: judgedQueries ? Math.round((precisionSum / judgedQueries) * 10000) / 10000 : null,
      mrr: judgedQueries ? Math.round((mrrSum / judgedQueries) * 10000) / 10000 : null,
      ndcg_at_5_pooled: judgedQueries ? Math.round((ndcgSum / judgedQueries) * 10000) / 10000 : null,
      citation_validity_rate: citationJudged ? Math.round((citationValid / citationJudged) * 10000) / 10000 : null,
      applicability_rate: applicabilityJudged ? Math.round((applicabilityValid / applicabilityJudged) * 10000) / 10000 : null,
      domain_contamination_rate: domainChecked ? Math.round((domainContaminated / domainChecked) * 10000) / 10000 : null,
    },
    latency_ms: {
      samples: latencies.length,
      min: latencies.length ? Math.round(latencies[0] * 1000) / 1000 : null,
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      max: latencies.length ? Math.round(latencies[latencies.length - 1] * 1000) / 1000 : null,
      mean: meanLat,
    },
    by_category: byCategory,
    abstention_retrieval_check: abstentionQueries,
  };
}
