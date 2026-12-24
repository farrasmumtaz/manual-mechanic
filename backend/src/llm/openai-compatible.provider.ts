import {
  isAbortOrTimeout,
  ModelMessage,
  ModelProvider,
  ModelProviderError,
  ModelRequest,
  ModelResponse,
  ModelToolCall,
  ModelUsage,
  ProviderCapabilities,
  ProviderProbeResult,
  redactSecret,
} from './model-provider.interface';

export interface OpenAiCompatProviderConfig {
  baseUrl: string;
  apiKey?: string;
  model: string;
}

function toOpenAiMessages(messages: ModelMessage[], systemInstruction?: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  if (systemInstruction) out.push({ role: 'system', content: systemInstruction });
  // Panggilan dari provider lain (Gemini) tidak ber-ID; hasil tool dipasangkan menurut urutannya.
  let callIds: string[] = [];
  for (const msg of messages) {
    if (msg.role === 'user') {
      out.push({ role: 'user', content: msg.text });
    } else if (msg.role === 'assistant') {
      callIds = (msg.toolCalls ?? []).map((c, idx) => c.id || `call_${idx}_${c.name}`);
      out.push({
        role: 'assistant',
        content: msg.text ?? null,
        ...(msg.toolCalls?.length
          ? {
              tool_calls: msg.toolCalls.map((c, idx) => ({
                id: callIds[idx],
                type: 'function',
                function: { name: c.name, arguments: JSON.stringify(c.args ?? {}) },
              })),
            }
          : {}),
      });
    } else if (msg.role === 'tool') {
      for (const [idx, r] of msg.results.entries()) {
        out.push({
          role: 'tool',
          tool_call_id: r.callId || callIds[idx] || `call_${r.name}`,
          content: typeof r.result === 'string' ? r.result : JSON.stringify(r.result),
        });
      }
    }
  }
  return out;
}

function parseUsage(raw: unknown): ModelUsage | null {
  if (!raw || typeof raw !== 'object') return null;
  const u = raw as Record<string, unknown>;
  const input = typeof u.prompt_tokens === 'number' ? u.prompt_tokens : null;
  const output = typeof u.completion_tokens === 'number' ? u.completion_tokens : null;
  const total = typeof u.total_tokens === 'number' ? u.total_tokens : null;
  if (input === null && output === null && total === null) return null;
  return { inputTokens: input, outputTokens: output, totalTokens: total };
}

export class OpenAiCompatibleProvider implements ModelProvider {
  readonly countsTransportAttempts = true as const;
  readonly name = 'openai-compatible' as const;
  readonly model: string;
  readonly capabilities: ProviderCapabilities = {
    text: true,
    multiTurn: true,
    toolCalling: true,
    images: false,
    usageMetadata: true,
  };
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(cfg: OpenAiCompatProviderConfig) {
    this.baseUrl = (cfg.baseUrl ?? '').trim().replace(/\/$/, '');
    this.apiKey = (cfg.apiKey ?? '').trim();
    this.model = (cfg.model ?? '').trim();
  }

  get enabled(): boolean {
    return this.baseUrl.length > 0 && this.model.length > 0;
  }

  async probe(): Promise<ProviderProbeResult> {
    if (!this.enabled) {
      return { ok: false, code: 'UNCONFIGURED', message: 'Provider OpenAI-compatible belum dikonfigurasi.' };
    }
    try {
      const headers: Record<string, string> = {};
      if (this.apiKey) headers.authorization = `Bearer ${this.apiKey}`;
      const r = await fetch(`${this.baseUrl}/models`, { headers, signal: AbortSignal.timeout(5000) });
      if (!r.ok) return { ok: false, status: r.status, code: `HTTP_${r.status}`, message: `Provider HTTP ${r.status}` };
      return { ok: true, message: 'Provider OpenAI-compatible siap.' };
    } catch {
      return { ok: false, code: 'NETWORK', message: 'Provider OpenAI-compatible tidak dapat dijangkau.' };
    }
  }

  async generate(req: ModelRequest): Promise<ModelResponse> {
    if (!this.enabled) {
      throw new ModelProviderError('openai-compatible', 'unconfigured', 'Konfigurasi OpenAI-compatible belum lengkap.');
    }
    const body: Record<string, unknown> = {
      model: this.model,
      messages: toOpenAiMessages(req.messages, req.systemInstruction),
      ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
      ...(req.maxOutputTokens !== undefined ? { max_tokens: req.maxOutputTokens } : {}),
    };
    if (req.tools?.length) {
      body.tools = req.tools.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.parameters },
      }));
    }

    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (this.apiKey) headers.authorization = `Bearer ${this.apiKey}`;

    const start = Date.now();
    try {
      const signal = req.signal
        ? req.signal
        : req.timeoutMs
          ? AbortSignal.timeout(Math.max(1, req.timeoutMs))
          : undefined;
      req.attemptBudget?.consume(this.name);
      const r = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal,
      });
      if (!r.ok) {
        const txt = redactSecret((await r.text().catch(() => '')).slice(0, 200), this.apiKey);
        const category = r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 ? 'rate_limit' : 'upstream_error';
        throw new ModelProviderError('openai-compatible', category, `Provider HTTP ${r.status}: ${txt}`, r.status);
      }
      const data = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      const choice = Array.isArray(data?.choices) ? (data.choices[0] as Record<string, unknown> | undefined) : undefined;
      const message = choice?.message as Record<string, unknown> | undefined;
      if (!data || !choice || !message) {
        throw new ModelProviderError('openai-compatible', 'malformed_response', 'Respons JSON OpenAI-compatible tidak valid.');
      }
      const rawCalls = Array.isArray(message.tool_calls) ? (message.tool_calls as Record<string, unknown>[]) : [];
      const toolCalls: ModelToolCall[] = rawCalls.map((tc, idx) => {
        const fn = (tc.function ?? {}) as Record<string, unknown>;
        let args: Record<string, unknown> = {};
        if (typeof fn.arguments === 'string') {
          try {
            const parsed = JSON.parse(fn.arguments);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
              throw new Error('non-object');
            }
            args = parsed as Record<string, unknown>;
          } catch {
            throw new ModelProviderError('openai-compatible', 'malformed_response', 'Argumen tool call bukan objek JSON valid.');
          }
        } else if (fn.arguments && typeof fn.arguments === 'object') {
          args = fn.arguments as Record<string, unknown>;
        }
        return {
          id: typeof tc.id === 'string' ? tc.id : `call_${idx}_${String(fn.name ?? '')}`,
          name: String(fn.name ?? ''),
          args,
        };
      });
      return {
        provider: 'openai-compatible',
        model: this.model,
        text: typeof message.content === 'string' ? message.content : '',
        toolCalls,
        finishReason: typeof choice.finish_reason === 'string' ? choice.finish_reason : null,
        usage: parseUsage(data.usage),
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      if (err instanceof ModelProviderError) throw err;
      const kind = isAbortOrTimeout(err);
      const msg = kind === 'timeout'
        ? 'Permintaan provider melewati batas waktu.'
        : kind === 'cancelled'
          ? 'Permintaan provider dibatalkan.'
          : redactSecret(err instanceof Error ? err.message : String(err), this.apiKey);
      throw new ModelProviderError('openai-compatible', kind ?? 'network', msg);
    }
  }
}
