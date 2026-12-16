import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PerformanceController } from '../src/api/performance.controller';
import { PerformanceService, stripToBasename } from '../src/api/performance.service';
import { assertDemoRequestAllowed } from '../src/auth/auth.guard';

describe('PerformanceController & PerformanceService', () => {
  const service = new PerformanceService();
  const controller = new PerformanceController(service);

  it('enforces supervisor/owner RBAC, blocks teknisi, and blocks demo sessions', () => {
    expect(() => controller.getPerformanceLab('teknisi')).toThrow(ForbiddenException);
    expect(() =>
      assertDemoRequestAllowed({
        originalUrl: '/api/developer/performance',
        url: '/api/developer/performance',
        method: 'GET',
      } as any),
    ).toThrow(ForbiddenException);

    const data = controller.getPerformanceLab('supervisor');
    expect(data.supported_groups).toEqual(['A', 'B', 'C', 'D']);
    expect(data.active_comparison?.run_id).toContain('group-a-vs-b-');
  });

  it('rejects invalid run IDs, dots, encoded traversal, and unknown runs', () => {
    for (const bad of ['.', '..', '../secret', '..\\secret', '%2e%2e%2fsecret', '/etc/passwd', 'C:\\Windows']) {
      expect(() => controller.getPerformanceLab('owner', bad)).toThrow(BadRequestException);
    }
    expect(() => controller.getPerformanceLab('owner', 'nonexistent-run-999')).toThrow(NotFoundException);
  });

  it('sanitizes Windows and POSIX native paths cross-platform', () => {
    expect(stripToBasename('C:\\manual-mechanic\\backend\\native\\rag-engine\\rag-engine.win32-x64-msvc.node')).toBe(
      'rag-engine.win32-x64-msvc.node',
    );
    expect(stripToBasename('/app/native/rag-engine/rag-engine.linux-x64-gnu.node')).toBe(
      'rag-engine.linux-x64-gnu.node',
    );
  });

  it('serves exact numbers matching comparison.json including +44.76% memory usage change at 100k', () => {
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
    expect(api100k.delta.memory_reduction_pct).toBe(-44.76);
    expect(api100k.delta.memory_usage_change_pct).toBe(44.76);

    const binPath = api100k.rust_group_b.engine_info.nativeBinaryPath;
    expect(binPath).not.toContain('\\');
    expect(binPath).not.toContain('/');
  });

  it('falls back cleanly to bundled performance-lab-snapshot.json when benchmarks/results is absent', () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-perf-empty-'));
    try {
      const data = service.getDashboardData(undefined, emptyDir);
      expect(data.active_comparison?.comparisons?.length).toBeGreaterThan(0);
      expect(data.historical_baselines?.rev1).toBeTruthy();
      expect(data.historical_baselines?.rev2).toBeTruthy();
    } finally {
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });
});
