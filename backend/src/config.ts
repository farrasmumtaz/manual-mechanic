import * as fs from 'fs';
import * as path from 'path';

/** Cari folder backend (yang berisi package.json) dari lokasi file ini, jalan baik di src/ maupun dist/. */
function findRoot(): string {
  let d = __dirname;
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(d, 'package.json'))) return d;
    d = path.dirname(d);
  }
  return process.cwd();
}
export const ROOT = findRoot();

// Baca .env sederhana (tanpa dependensi). Variabel yang sudah ada di environment tidak ditimpa.
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const raw of fs.readFileSync(envFile, 'utf8').split(/\r\n|\n|\r/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const i = line.indexOf('=');
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    if (!(k in process.env)) process.env[k] = v;
  }
}

const env = (k: string, d = '') => (process.env[k] ?? d).trim();

export const CONFIG = {
  PORT: Number(env('PORT', '8000')),
  DATABASE_URL: env('DATABASE_URL'),
  ML_URL: env('ML_URL', 'http://127.0.0.1:8100'),
  ML_API_KEY: env('ML_API_KEY'),
  LLM_PROVIDER: (['gemini', 'ollama', 'openai-compatible'].includes(env('LLM_PROVIDER', 'gemini').toLowerCase())
    ? env('LLM_PROVIDER', 'gemini').toLowerCase()
    : 'gemini') as 'gemini' | 'ollama' | 'openai-compatible',
  /** Dipakai otomatis saat provider utama limit, gangguan, atau diam. Kosong = langsung ke mode biasa. */
  LLM_FALLBACK_PROVIDER: (['gemini', 'ollama', 'openai-compatible'].includes(env('LLM_FALLBACK_PROVIDER').toLowerCase())
    ? env('LLM_FALLBACK_PROVIDER').toLowerCase()
    : '') as 'gemini' | 'ollama' | 'openai-compatible' | '',
  GEMINI_API_KEY: env('GEMINI_API_KEY'),
  GEMINI_MODEL: env('GEMINI_MODEL', 'gemini-2.5-flash'),
  /** Model Gemini lain dengan API key yang sama, dipisah koma. */
  GEMINI_BACKUP_MODELS: env('GEMINI_BACKUP_MODELS').split(',').map((name) => name.trim()).filter(Boolean),
  OLLAMA_BASE_URL: env('OLLAMA_BASE_URL', 'http://127.0.0.1:11434'),
  OLLAMA_MODEL: env('OLLAMA_MODEL', 'llama3.1'),
  OLLAMA_SUPPORTS_TOOLS: ['1', 'true', 'yes'].includes(env('OLLAMA_SUPPORTS_TOOLS', 'false').toLowerCase()),
  OPENAI_COMPAT_BASE_URL: env('OPENAI_COMPAT_BASE_URL'),
  OPENAI_COMPAT_API_KEY: env('OPENAI_COMPAT_API_KEY'),
  OPENAI_COMPAT_MODEL: env('OPENAI_COMPAT_MODEL'),
  TELEGRAM_BOT_TOKEN: env('TELEGRAM_BOT_TOKEN'),
  TELEGRAM_CHAT_ID: env('TELEGRAM_CHAT_ID'),
  FRONTEND_ORIGIN: env('FRONTEND_ORIGIN', 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,http://127.0.0.1:8080'),
  TICK_SECONDS: Number(env('TICK_SECONDS', '3')),
  AUTO_AGENT: ['1', 'true', 'yes'].includes(env('AUTO_AGENT', 'true').toLowerCase()),
  SIM_ENABLED: ['1', 'true', 'yes'].includes(env('SIM_ENABLED', 'true').toLowerCase()),
  /** Serverless hosts cannot run the ticking simulator. With this on (and SIM_ENABLED off), reads top up demo pumps with healthy simulated readings up to now. */
  SIM_ON_READ: ['1', 'true', 'yes'].includes(env('SIM_ON_READ', 'false').toLowerCase()),
  DEMO_SCENARIO: ['1', 'true', 'yes'].includes(env('DEMO_SCENARIO', 'false').toLowerCase()),
  SCENARIO_CONTROLS_ENABLED: ['1', 'true', 'yes'].includes(env('SCENARIO_CONTROLS_ENABLED', process.env.NODE_ENV === 'production' ? 'false' : 'true').toLowerCase()),
  KNOWLEDGE_DIR: path.join(ROOT, 'knowledge'),
  RAG_ENGINE: (['typescript', 'rust', 'typescript-optimized', 'typescript-c2', 'typescript-c3'].includes(env('RAG_ENGINE', 'typescript-c3').toLowerCase())
    ? env('RAG_ENGINE', 'typescript-c3').toLowerCase()
    : 'typescript-c3') as 'typescript' | 'rust' | 'typescript-optimized' | 'typescript-c2' | 'typescript-c3',
  RAG_ENGINE_FALLBACK: ['1', 'true', 'yes'].includes(env('RAG_ENGINE_FALLBACK', 'false').toLowerCase()),
  ASSETS_DIR: env('ASSETS_DIR', path.join(ROOT, 'assets')),
  WINDOW: 30,
  CONF_ACT: 0.8,
  CONF_CONFIRM: 0.5,
  DATA_STALE_SECONDS: Number(env('DATA_STALE_SECONDS', '600')),
  /** Lama verifikasi "alarm palsu" mengalahkan penilaian model. */
  VERIFICATION_VALID_HOURS: Math.max(1, Number(env('VERIFICATION_VALID_HOURS', '24')) || 24),
  /** Tulis data sensor sehat BUATAN saat work order ditutup. Hanya untuk demo tanpa simulator; selalu aktif bila SIM_ENABLED. */
  SIMULATE_RECOVERY: ['1', 'true', 'yes'].includes(env('SIMULATE_RECOVERY', 'false').toLowerCase()),
  PLANT_TIMEZONE: env('PLANT_TIMEZONE', 'Asia/Jakarta'),
  RESERVATION_TTL_HOURS: Math.max(1, Number(env('RESERVATION_TTL_HOURS', '72')) || 72),
  PROCUREMENT_TAX_RATE_BPS: Number(env('PROCUREMENT_TAX_RATE_BPS', '0')),
  /** Paket pelanggan. MEMBERSHIP_PLAN kosong = mati, tidak ada batas. */
  MEMBERSHIP: { plan: env('MEMBERSHIP_PLAN').toLowerCase(), startedOn: env('MEMBERSHIP_STARTED_ON'), machines: env('MEMBERSHIP_MACHINES') },
  TELEGRAM_DEMO_LABEL: env('TELEGRAM_DEMO_LABEL', 'Channel Demo Maintenance & Procurement'),
};
