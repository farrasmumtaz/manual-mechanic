import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');

const require = createRequire(import.meta.url);
const { CONFIG } = require(path.join(BACKEND_DIR, 'dist', 'config.js'));
const { RagService } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));

async function main() {
  const historyFixture = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'history-fixture.json'), 'utf8'),
  );
  const queries = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'queries.json'), 'utf8'),
  );

  const mockDb = {
    q: async (sql) => {
      if (sql.includes('FROM case_history')) {
        return historyFixture.records.filter(
          (h) =>
            h.verified === true &&
            h.verified_by != null &&
            h.verified_at != null &&
            h.demo_session_id == null &&
            h.pump_is_demo !== true,
        );
      }
      return [];
    },
  };

  const prevDir = CONFIG.KNOWLEDGE_DIR;
  let totalHitsCompared = 0;

  try {
    CONFIG.KNOWLEDGE_DIR = path.join(BACKEND_DIR, 'knowledge');

    const tsRag = new RagService(mockDb, { engine: 'typescript' });
    const rustRag = new RagService(mockDb, { engine: 'rust', allowFallback: false });

    assert.equal(tsRag.getEngineInfo().activeEngine, 'typescript');
    assert.equal(rustRag.getEngineInfo().activeEngine, 'rust');
    assert.ok(rustRag.getEngineInfo().nativeInitMs != null);

    const tsCount = await tsRag.build();
    const rustCount = await rustRag.build();
    assert.equal(rustCount, tsCount);

    // Rust mode must NOT build TypeScript TF-IDF maps
    assert.ok(tsRag.idf.size > 0);
    assert.equal(rustRag.idf.size, 0);

    // Full Hit[] parity across all 30 golden queries
    for (const q of queries) {
      const k = q.k || 3;
      const kind = q.kind || undefined;
      const component = q.component || undefined;
      const tsHits = await tsRag.search(q.query, k, kind, component);
      const rustHits = await rustRag.search(q.query, k, kind, component);
      assert.deepEqual(rustHits, tsHits, `Full Hit[] mismatch on ${q.id}`);
      totalHitsCompared += tsHits.length;
    }

    // Concurrent search + rebuild + search safety on Rust engine
    const concurrentResults = await Promise.all([
      rustRag.search('kebocoran internal pompa tekanan ps1', 3, 'manual'),
      rustRag.build(),
      rustRag.search('pre-charge nitrogen akumulator', 3, 'manual', {
        id: 'Pump-01:accumulator',
        manufacturer: 'Bosch Rexroth',
        model: 'HAB',
        series: '4X',
        identity_status: 'verified',
      }),
    ]);
    assert.equal(concurrentResults[1], tsCount);
    assert.ok(concurrentResults[0].length > 0);
    assert.ok(concurrentResults[2].length > 0);

    // Empty corpus parity
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-dual-empty-'));
    try {
      CONFIG.KNOWLEDGE_DIR = emptyDir;
      const emptyDb = { q: async () => [] };
      const tsEmpty = new RagService(emptyDb, { engine: 'typescript' });
      const rustEmpty = new RagService(emptyDb, { engine: 'rust', allowFallback: false });
      assert.equal(await tsEmpty.build(), 0);
      assert.equal(await rustEmpty.build(), 0);
      assert.deepEqual(await rustEmpty.search('pompa', 3), await tsEmpty.search('pompa', 3));
    } finally {
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }

    // Native module load failure: strict throws, allowFallback falls back cleanly
    assert.throws(
      () => new RagService(mockDb, { engine: 'rust', allowFallback: false, nativeModulePath: '/nonexistent/native/index.js' }),
      /Cannot find module|MODULE_NOT_FOUND/,
    );
    const fallbackRag = new RagService(mockDb, {
      engine: 'rust',
      allowFallback: true,
      nativeModulePath: '/nonexistent/native/index.js',
    });
    assert.equal(fallbackRag.getEngineInfo().activeEngine, 'typescript');

    console.log(
      JSON.stringify({
        status: 'PASS',
        chunks: tsCount,
        queries_checked: queries.length,
        total_hits_compared: totalHitsCompared,
        concurrency_checked: true,
        empty_corpus_checked: true,
        fallback_policy_checked: true,
        mismatches: 0,
      }),
    );
  } finally {
    CONFIG.KNOWLEDGE_DIR = prevDir;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
