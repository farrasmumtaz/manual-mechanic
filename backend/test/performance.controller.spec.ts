import { BadRequestException, ForbiddenException } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { PerformanceController } from '../src/api/performance.controller';
import { PerformanceService } from '../src/api/performance.service';

describe('PerformanceController & PerformanceService', () => {
  const service = new PerformanceService();
  const controller = new PerformanceController(service);

  it('enforces supervisor/owner RBAC and blocks teknisi', () => {
    expect(() => controller.getPerformanceLab('teknisi')).toThrow(ForbiddenException);
    const data = controller.getPerformanceLab('supervisor');
    expect(data.supported_groups).toEqual(['A', 'B', 'C', 'D']);
    expect(data.active_comparison?.run_id).toContain('group-a-vs-b-');
  });

  it('rejects path traversal in run query parameter', () => {
    expect(() => controller.getPerformanceLab('owner', '../secret')).toThrow(BadRequestException);
    expect(() => controller.getPerformanceLab('owner', '..\\secret')).toThrow(BadRequestException);
  });

  it('serves exact numbers matching comparison.json without exposing full local paths', () => {
    const data = controller.getPerformanceLab('owner');
    const runId = data.selected_run_id!;
    const diskComparison = JSON.parse(
      fs.readFileSync(
        path.resolve(__dirname, '..', '..', 'benchmarks', 'results', 'comparison', runId, 'comparison.json'),
        'utf8',
      ),
    );

    const disk100k = diskComparison.comparisons.find((c: any) => c.scenario === 'synthetic_100000');
    const api100k = data.active_comparison.comparisons.find((c: any) => c.scenario === 'synthetic_100000');

    expect(api100k.typescript_retest.latency.meanMs).toBe(disk100k.typescript_retest.latency.meanMs);
    expect(api100k.rust_group_b.latency.meanMs).toBe(disk100k.rust_group_b.latency.meanMs);
    expect(api100k.delta.latency_speedup_x).toBe(disk100k.delta.latency_speedup_x);
    expect(api100k.delta.search_peak_rss_reduction_pct).toBe(disk100k.delta.search_peak_rss_reduction_pct);

    // Local filesystem paths must be stripped to basename only
    const binPath = api100k.rust_group_b.engine_info.nativeBinaryPath;
    expect(binPath).not.toContain('c:\\');
    expect(binPath).not.toContain('C:\\');
  });
});
