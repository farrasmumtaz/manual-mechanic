/**
 * Reproducible live evaluation harness for Phase O.2.11 (Multi-Agent LLM Evaluation).
 * Refuses to make any paid API calls unless ALLOW_PAID_LIVE_EVAL=true is explicitly set.
 */
const allowPaid = process.env.ALLOW_PAID_LIVE_EVAL === 'true';
const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
const hasOllama = Boolean(process.env.OLLAMA_BASE_URL && process.env.OLLAMA_BASE_URL.trim());

if (!allowPaid) {
  console.log(JSON.stringify({
    status: 'BLOCKED',
    reason: 'Paid live LLM evaluation disabled. Set ALLOW_PAID_LIVE_EVAL=true with explicit approval before running.',
    available_providers: { gemini_key_configured: hasGeminiKey, ollama_configured: hasOllama },
  }, null, 2));
  process.exit(0);
}

if (!hasGeminiKey && !hasOllama) {
  console.log(JSON.stringify({
    status: 'BLOCKED',
    reason: 'No approved live provider credentials configured (GEMINI_API_KEY or OLLAMA_BASE_URL).',
  }, null, 2));
  process.exit(0);
}

console.log(JSON.stringify({
  status: 'READY',
  note: 'Run against compiled backend dist/ with an isolated local database (never shared Supabase or Production).',
  available_providers: { gemini_key_configured: hasGeminiKey, ollama_configured: hasOllama },
}, null, 2));
