import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { ROOT } from '../config';

const SAFE_RUN_ID = /^[a-zA-Z0-9._-]+$/;

function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function sanitizeComparisonPayload(comparison: any, environment: any) {
  if (environment && typeof environment === 'object') {
    delete environment.env;
  }
  if (Array.isArray(comparison?.comparisons)) {
    for (const row of comparison.comparisons) {
      if (row?.rust_group_b?.engine_info?.nativeBinaryPath) {
        row.rust_group_b.engine_info.nativeBinaryPath = path.basename(
          row.rust_group_b.engine_info.nativeBinaryPath,
        );
      }
    }
  }
  return { comparison, environment };
}

@Injectable()
export class PerformanceService {
  private readonly resultsRoot = path.resolve(ROOT, '..', 'benchmarks', 'results');

  getDashboardData(requestedRunId?: string) {
    if (requestedRunId !== undefined && requestedRunId !== '' && !SAFE_RUN_ID.test(requestedRunId)) {
      throw new BadRequestException('Format run ID tidak valid.');
    }

    const comparisonDir = path.join(this.resultsRoot, 'comparison');
    const availableRunIds = fs.existsSync(comparisonDir)
      ? fs
          .readdirSync(comparisonDir, { withFileTypes: true })
          .filter((d) => d.isDirectory() && SAFE_RUN_ID.test(d.name))
          .map((d) => d.name)
          .sort()
          .reverse()
      : [];

    const selectedRunId = requestedRunId || availableRunIds[0] || null;
    if (requestedRunId && !availableRunIds.includes(requestedRunId)) {
      throw new NotFoundException(`Benchmark run "${requestedRunId}" tidak ditemukan.`);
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
      const runPath = path.join(comparisonDir, selectedRunId);
      const rawComparison = readJsonIfExists<any>(path.join(runPath, 'comparison.json'));
      const rawEnv = readJsonIfExists<any>(path.join(runPath, 'environment.json'));
      const corpus = readJsonIfExists<any>(path.join(runPath, 'corpus.json'));
      const correctness = readJsonIfExists<any>(path.join(runPath, 'correctness.json'));
      const { comparison, environment } = sanitizeComparisonPayload(rawComparison, rawEnv);
      activeComparison = {
        run_id: selectedRunId,
        environment,
        corpus,
        correctness,
        comparisons: comparison?.comparisons ?? [],
      };
    }

    const rev1Dir = path.join(this.resultsRoot, 'baseline', '2026-12-15T15-10-20-733Z-7fba5f5');
    const rev2Dir = path.join(this.resultsRoot, 'baseline', 'rev2-2026-12-15T15-29-03-920Z-c79aad5');
    const rev1Metrics = readJsonIfExists<any>(path.join(rev1Dir, 'metrics.json'));
    const rev1Env = readJsonIfExists<any>(path.join(rev1Dir, 'environment.json'));
    const rev2Metrics = readJsonIfExists<any>(path.join(rev2Dir, 'metrics.json'));
    const rev2Env = readJsonIfExists<any>(path.join(rev2Dir, 'environment.json'));

    const investigation = readJsonIfExists<any>(
      path.join(this.resultsRoot, 'investigations', 'rev1-vs-rev2-investigation.json'),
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
}
