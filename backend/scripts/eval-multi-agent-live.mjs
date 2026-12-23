/**
 * Reusable live evaluation runner for Phase V (Modes A, B, C, D).
 * Refuses to make any paid or unauthorized API calls unless both
 * ALLOW_PAID_LIVE_EVAL=true and LIVE_EVAL_BUDGET_APPROVED=true are set.
 * Never reads .env files or prints credentials.
 */
const args = process.argv.slice(2);
const modesArg = args.find((a) => a.startsWith('--modes='))?.split('=')[1] ?? 'A,B,C,D';
const maxCallsArg = Number(args.find((a) => a.startsWith('--max-calls='))?.split('=')[1] ?? '0');

const allowPaid = process.env.ALLOW_PAID_LIVE_EVAL === 'true';
const budgetApproved = process.env.LIVE_EVAL_BUDGET_APPROVED === 'true';
const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
const hasOllama = Boolean(process.env.OLLAMA_BASE_URL && process.env.OLLAMA_BASE_URL.trim());

const requestedModes = modesArg.split(',').map((m) => m.trim().toUpperCase()).filter(Boolean);

if (!allowPaid || !budgetApproved) {
  console.log(JSON.stringify({
    status: 'BLOCKED',
    reason: 'Live LLM evaluation blocked: requires ALLOW_PAID_LIVE_EVAL=true and LIVE_EVAL_BUDGET_APPROVED=true with explicit approval.',
    requested_modes: requestedModes,
    max_calls_budget: Number.isFinite(maxCallsArg) && maxCallsArg > 0 ? maxCallsArg : 'unset',
    available_providers: { gemini_configured: hasGeminiKey, ollama_configured: hasOllama },
  }, null, 2));
  process.exit(0);
}

if (!hasGeminiKey && !hasOllama) {
  console.log(JSON.stringify({
    status: 'BLOCKED',
    reason: 'No approved live provider environment variables configured (GEMINI_API_KEY or OLLAMA_BASE_URL).',
    requested_modes: requestedModes,
  }, null, 2));
  process.exit(0);
}

console.log(JSON.stringify({
  status: 'READY',
  note: 'Run against compiled backend dist/ with an isolated local DB and explicit --max-calls budget.',
  requested_modes: requestedModes,
  max_calls_budget: Number.isFinite(maxCallsArg) && maxCallsArg > 0 ? maxCallsArg : 'required_before_dispatch',
  available_providers: { gemini_configured: hasGeminiKey, ollama_configured: hasOllama },
}, null, 2));
