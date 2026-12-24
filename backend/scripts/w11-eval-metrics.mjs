import fs from 'node:fs';
import path from 'node:path';
import { calculateMetrics, parseCsv } from './w11-eval-lib.mjs';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

const csvPath = arg('csv', '');
if (!csvPath) {
  console.error('Usage: node backend/scripts/w11-eval-metrics.mjs --csv <path> [--out <json>] [--k 5]');
  process.exit(1);
}

const resolvedCsv = path.resolve(csvPath);
const outPath = arg('out', '');
const k = Math.max(1, Number(arg('k', '5')));

const rows = parseCsv(fs.readFileSync(resolvedCsv, 'utf8'));
const metrics = calculateMetrics(rows, { k });
const json = JSON.stringify(metrics, null, 2);

if (outPath) {
  const resolvedOut = path.resolve(outPath);
  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  fs.writeFileSync(resolvedOut, `${json}\n`, 'utf8');
}

console.log(json);
