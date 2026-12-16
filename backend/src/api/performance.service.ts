import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { CONFIG, ROOT } from '../config';

const SAFE_RUN_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;

function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

export function stripToBasename(rawPath: string): string {
  return rawPath.split(/[\\/]/).pop() ?? rawPath;
}

export function sanitizeAndEnrichComparison(comparison: any, environment: any) {
  if (environment && typeof environment === 'object') {
    delete environment.env;
  }
  if (Array.isArray(comparison?.comparisons)) {
    for (const row of comparison.comparisons) {
      if (row?.rust_group_b?.engine_info?.nativeBinaryPath) {
        row.rust_group_b.engine_info.nativeBinaryPath = stripToBasename(
          row.rust_group_b.engine_info.nativeBinaryPath,
        );
      }
      const tsRss = row?.typescript_retest?.memory?.search_peak_rss_bytes;
      const rustRss = row?.rust_group_b?.memory?.search_peak_rss_bytes;
      if (row?.delta && typeof tsRss === 'number' && tsRss > 0 && typeof rustRss === 'number') {
        const memReductionPct = Math.round(((tsRss - rustRss) / tsRss) * 10000) / 100;
        const memUsageChangePct = Math.round(((rustRss - tsRss) / tsRss) * 10000) / 100;
        row.delta.memory_reduction_pct = memReductionPct;
        row.delta.memory_usage_change_pct = memUsageChangePct;
      }
    }
  }
  return { comparison, environment };
}

export function validateRunIdFormat(requestedRunId?: string): string | undefined {
  if (requestedRunId === undefined || requestedRunId === '') return undefined;
  if (
    requestedRunId === '.' ||
    requestedRunId === '..' ||
    requestedRunId.includes('..') ||
    requestedRunId.includes('/') ||
    requestedRunId.includes('\\') ||
    requestedRunId.includes('%') ||
    requestedRunId.includes('\0') ||
    !SAFE_RUN_ID.test(requestedRunId)
  ) {
    throw new BadRequestException('Format run ID tidak valid.');
  }
  return requestedRunId;
}

export function buildPerformancePayloadFromDisk(resultsRoot: string, requestedRunId?: string) {
  const validRunId = validateRunIdFormat(requestedRunId);
  const comparisonDir = path.join(resultsRoot, 'comparison');

  const availableRunIds = fs.existsSync(comparisonDir)
    ? fs
        .readdirSync(comparisonDir, { withFileTypes: true })
        .filter((d) => !d.isSymbolicLink() && d.isDirectory() && SAFE_RUN_ID.test(d.name) && !d.name.includes('..'))
        .map((d) => d.name)
        .sort()
        .reverse()
    : [];

  const selectedRunId = validRunId ?? availableRunIds[0] ?? null;
  if (validRunId && !availableRunIds.includes(validRunId)) {
    throw new NotFoundException(`Benchmark run "${validRunId}" tidak ditemukan.`);
  }

  const availableRuns = availableRunIds.map((id) => {
    const env = readJsonIfExists<any>(path.join(comparisonDir, id, 'environment.json'));
    return {
      run_id: id,
      timestamp: env?.timestamp ?? null,
      experiment: env?.experiment ?? 'Comparative Benchmark',
      commit_sha: env?.git?.sha ?? null,
    };
  });

  let activeComparison: any = null;
  if (selectedRunId) {
    const realBase = fs.realpathSync(comparisonDir);
    const runPath = fs.realpathSync(path.join(comparisonDir, selectedRunId));
    if (!runPath.startsWith(realBase + path.sep)) {
      throw new BadRequestException('Path benchmark run berada di luar direktori yang diizinkan.');
    }
    const rawComparison = readJsonIfExists<any>(path.join(runPath, 'comparison.json'));
    const rawEnv = readJsonIfExists<any>(path.join(runPath, 'environment.json'));
    const corpus = readJsonIfExists<any>(path.join(runPath, 'corpus.json'));
    const correctness = readJsonIfExists<any>(path.join(runPath, 'correctness.json'));
    const { comparison, environment } = sanitizeAndEnrichComparison(rawComparison, rawEnv);
    activeComparison = {
      run_id: selectedRunId,
      environment,
      corpus,
      correctness,
      comparisons: comparison?.comparisons ?? [],
    };
  }

  const rev1Dir = path.join(resultsRoot, 'baseline', '2026-12-15T15-10-20-733Z-7fba5f5');
  const rev2Dir = path.join(resultsRoot, 'baseline', 'rev2-2026-12-15T15-29-03-920Z-c79aad5');
  const rev1Metrics = readJsonIfExists<any>(path.join(rev1Dir, 'metrics.json'));
  const rev1Env = readJsonIfExists<any>(path.join(rev1Dir, 'environment.json'));
  const rev2Metrics = readJsonIfExists<any>(path.join(rev2Dir, 'metrics.json'));
  const rev2Env = readJsonIfExists<any>(path.join(rev2Dir, 'environment.json'));
  const investigation = readJsonIfExists<any>(
    path.join(resultsRoot, 'investigations', 'rev1-vs-rev2-investigation.json'),
  );

  return {
    schema_version: '3.0.0',
    supported_groups: ['A', 'B', 'C', 'D'],
    selected_run_id: selectedRunId,
    available_runs: availableRuns,
    active_comparison: activeComparison,
    historical_baselines: {
      rev1: rev1Metrics ? { run_id: rev1Metrics.run_id, environment: rev1Env, scenarios: rev1Metrics.scenarios } : null,
      rev2: rev2Metrics
        ? {
            run_id: rev2Metrics.run_id,
            environment: rev2Env,
            scenarios: rev2Metrics.scenarios,
            instrumentation_overhead: rev2Metrics.instrumentation_overhead ?? null,
            known_limitations: rev2Metrics.known_limitations ?? [],
          }
        : null,
    },
    investigation: investigation
      ? {
          ...investigation,
          conclusion: [
            'Perlambatan Rev2 tidak berhasil direproduksi pada pengujian terkontrol. Kondisi host sementara merupakan kemungkinan penyebab, tetapi CPU throttling, background workload, dan penyebab spesifik lainnya belum terkonfirmasi.',
            'Untuk comparative benchmark final, gunakan corpus dan query hash yang sama, independent process runs, release build, serta urutan pengujian TypeScript dan Rust yang bergantian.',
          ],
        }
      : null,
  };
}

@Injectable()
export class PerformanceService {
  private readonly resultsRoot = path.resolve(ROOT, '..', 'benchmarks', 'results');
  private readonly snapshotPath = path.join(CONFIG.ASSETS_DIR, 'performance-lab-snapshot.json');

  getDashboardData(requestedRunId?: string, resultsRootOverride?: string) {
    const rootDir = resultsRootOverride ?? this.resultsRoot;
    if (fs.existsSync(path.join(rootDir, 'comparison'))) {
      return buildPerformancePayloadFromDisk(rootDir, requestedRunId);
    }

    const validRunId = validateRunIdFormat(requestedRunId);
    const snapshot = readJsonIfExists<any>(this.snapshotPath);
    if (!snapshot) {
      return {
        schema_version: '3.0.0',
        supported_groups: ['A', 'B', 'C', 'D'],
        selected_run_id: null,
        available_runs: [],
        active_comparison: null,
        historical_baselines: { rev1: null, rev2: null },
        investigation: null,
      };
    }

    if (validRunId && snapshot.runs?.[validRunId]) {
      return {
        ...snapshot.base,
        selected_run_id: validRunId,
        active_comparison: snapshot.runs[validRunId],
      };
    }
    if (validRunId) {
      throw new NotFoundException(`Benchmark run "${validRunId}" tidak ditemukan.`);
    }
    return {
      ...snapshot.base,
      selected_run_id: snapshot.default_run_id ?? null,
      active_comparison: snapshot.default_run_id ? snapshot.runs?.[snapshot.default_run_id] ?? null : null,
    };
  }
}
