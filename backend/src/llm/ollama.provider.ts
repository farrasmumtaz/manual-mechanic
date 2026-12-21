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
} from './model-provider.interface';

export interface OllamaProviderConfig {
  baseUrl: string;
  model: string;
  supportsTools?: boolean;
}

function toOllamaMessages(messages: ModelMessage[], systemInstruction?: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  if (systemInstruction) out.push({ role: 'system', content: systemInstruction });
  for (const msg of messages) {
    if (msg.role === 'user') {
      out.push({
        role: 'user',
        content: msg.text,
        ...(msg.images?.length ? { images: msg.images.map((i) => i.data) } : {}),
      });
    } else if (msg.role === 'assistant') {
      out.push({
        role: 'assistant',
        content: msg.text ?? '',
        ...(msg.toolCalls?.length
          ? {
              tool_calls: msg.toolCalls.map((c) => ({
                function: { name: c.name, arguments: c.args },
              })),
            }
          : {}),
      });
    } else if (msg.role === 'tool') {
      for (const r of msg.results) {
        out.push({
          role: 'tool',
          content: typeof r.result === 'string' ? r.result : JSON.stringify(r.result),
        });
      }
    }
  }
  return out;
}

function parseUsage(data: Record<string, unknown>): ModelUsage | null {
  const input = typeof data.prompt_eval_count === 'number' ? data.prompt_eval_count : null;
  const output = typeof data.eval_count === 'number' ? data.eval_count : null;
  if (input === null && output === null) return null;
  return {
    inputTokens: input,
    outputTokens: output,
    totalTokens: input !== null && output !== null ? input + output : null,
  };
}

export class OllamaProvider implements ModelProvider {
  readonly countsTransportAttempts = true as const;
  readonly name = 'ollama' as const;
  readonly model: string;
  readonly capabilities: ProviderCapabilities;
  private readonly baseUrl: string;

  constructor(cfg: OllamaProviderConfig) {
    this.baseUrl = (cfg.baseUrl ?? '').trim().replace(/\/$/, '');
    this.model = (cfg.model ?? '').trim();
    this.capabilities = {
      text: true,
      multiTurn: true,
      toolCalling: !!cfg.supportsTools,
      images: false,
      usageMetadata: true,
    };
  }

  get enabled(): boolean {
    return this.baseUrl.length > 0 && this.model.length > 0;
  }

  async probe(): Promise<ProviderProbeResult> {
    if (!this.enabled) {
      return { ok: false, code: 'UNCONFIGURED', message: 'Ollama belum dikonfigurasi.' };
    }
    try {
      const r = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) return { ok: false, status: r.status, code: `HTTP_${r.status}`, message: `Ollama HTTP ${r.status}` };
      return { ok: true, message: 'Ollama lokal siap.' };
    } catch {
      return { ok: false, code: 'NETWORK', message: 'Ollama lokal tidak dapat dijangkau.' };
    }
  }

  async generate(req: ModelRequest): Promise<ModelResponse> {
    if (!this.enabled) {
      throw new ModelProviderError('ollama', 'unconfigured', 'Konfigurasi Ollama belum lengkap.');
    }
    if (req.tools?.length && !this.capabilities.toolCalling) {
      throw new ModelProviderError(
        'ollama',
        'unsupported_capability',
        `Model Ollama '${this.model}' belum diaktifkan untuk tool calling (OLLAMA_SUPPORTS_TOOLS=false).`,
      );
    }
    const body: Record<string, unknown> = {
      model: this.model,
      stream: false,
      messages: toOllamaMessages(req.messages, req.systemInstruction),
      options: {
        ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        ...(req.maxOutputTokens !== undefined ? { num_predict: req.maxOutputTokens } : {}),
      },
    };
    if (req.tools?.length) {
      body.tools = req.tools.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.parameters },
      }));
    }

    const start = Date.now();
    try {
      const signal = req.signal
        ? req.signal
        : req.timeoutMs
          ? AbortSignal.timeout(Math.max(1, req.timeoutMs))
          : undefined;
      req.attemptBudget?.consume(this.name);
      const r = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      });
      if (!r.ok) {
        const txt = (await r.text().catch(() => '')).slice(0, 200);
        throw new ModelProviderError('ollama', 'upstream_error', `Ollama HTTP ${r.status}: ${txt}`, r.status);
      }
      const data = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      if (!data || typeof data !== 'object' || !data.message || typeof data.message !== 'object') {
        throw new ModelProviderError('ollama', 'malformed_response', 'Respons JSON Ollama tidak valid.');
      }
      const message = data.message as Record<string, unknown>;
      const rawCalls = Array.isArray(message.tool_calls) ? (message.tool_calls as Record<string, unknown>[]) : [];
      const toolCalls: ModelToolCall[] = rawCalls.map((tc) => {
        const fn = (tc.function ?? {}) as Record<string, unknown>;
        const args = typeof fn.arguments === 'string'
          ? safeJsonObject(fn.arguments)
          : fn.arguments && typeof fn.arguments === 'object'
            ? (fn.arguments as Record<string, unknown>)
            : {};
        return { name: String(fn.name ?? ''), args };
      });
      return {
        provider: 'ollama',
        model: this.model,
        text: typeof message.content === 'string' ? message.content : '',
        toolCalls,
        finishReason: typeof data.done_reason === 'string' ? data.done_reason : data.done ? 'stop' : null,
        usage: parseUsage(data),
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      if (err instanceof ModelProviderError) throw err;
      const kind = isAbortOrTimeout(err);
      throw new ModelProviderError(
        'ollama',
        kind ?? 'network',
        kind === 'timeout'
          ? 'Permintaan Ollama melewati batas waktu.'
          : kind === 'cancelled'
            ? 'Permintaan Ollama dibatalkan.'
            : err instanceof Error ? err.message : String(err),
      );
    }
  }
}

function safeJsonObject(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
