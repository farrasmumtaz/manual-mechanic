// Membaca keluaran /predict dari stdin, lalu menjalankan fungsi keputusan backend yang asli. Tidak ada jaringan atau database.
// node backend_decision.mjs <folder backend/node_modules>
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const modules = path.resolve(process.argv[2]);
const require = createRequire(path.join(modules, 'x.js'));
const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../backend/src').replaceAll('\\', '/');
const dir = mkdtempSync(path.join(tmpdir(), 'mm-v2-'));
try {
  require('esbuild').buildSync({
    stdin: { contents: `export { MlService } from '${src}/ml/ml.service';
      export { multipleFaults, nextStep } from '${src}/agent/decision.policy';
      export { classifyStatusState } from '${src}/monitor/status.store';
      export { assessRisk } from '${src}/domain';`, resolveDir: src, loader: 'ts' },
    bundle: true, platform: 'node', format: 'cjs', outfile: path.join(dir, 'b.cjs'), nodePaths: [modules], logLevel: 'error',
    external: ['class-validator', 'class-transformer', '@nestjs/microservices', '@nestjs/websockets', '@nestjs/platform-express'],
    tsconfigRaw: { compilerOptions: { experimentalDecorators: true } },
  });
  const { MlService, multipleFaults, nextStep, classifyStatusState, assessRisk } = require(path.join(dir, 'b.cjs'));
  const ml = new MlService();
  const result = JSON.parse(readFileSync(0, 'utf8')).map((raw) => {
    // /predict membulatkan empat desimal sebelum dikirim.
    for (const c of Object.values(raw.components)) { c.p_degraded = Number(c.p_degraded.toFixed(4)); c.confidence = Number(c.confidence.toFixed(4)); }
    const an = ml.toAnalysis(raw, {});
    const multi = multipleFaults(an.components);
    const risk = assessRisk(an.label, an.components, an.flags);
    // Tanpa keluhan teknisi dan tanpa celah bukti: hanya keputusan yang berasal dari model.
    const next = nextStep({ probs: an.probs, risk, complaint: '', clarified: false, isAnomaly: an.is_anomaly, multi, evidence: { gaps: [], has_significant_conflict: false } });
    return { label: an.label, label_confidence: an.confidence, multiple_faults: multi, risk, state: classifyStatusState(an), next_step: next };
  });
  process.stdout.write(JSON.stringify(result));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
