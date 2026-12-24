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

export interface GeminiProviderConfig {
  apiKey: string | (() => string);
  model: string;
  /** Dipakai berurutan saat model utama limit, sibuk, atau dihentikan. Kuota gratis Gemini dihitung per model, dengan API key yang sama. */
  backupModels?: string[];
  baseUrl?: string;
}

const MODEL_PAUSE_MS = 60000;

function toGeminiContents(messages: ModelMessage[]): Record<string, unknown>[] {
  const contents: Record<string, unknown>[] = [];
  for (const msg of messages) {
    if (msg.role === 'user') {
      const parts: Record<string, unknown>[] = [];
      for (const img of msg.images ?? []) {
        parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
      }
      parts.push({ text: msg.text });
      contents.push({ role: 'user', parts });
    } else if (msg.role === 'assistant') {
      if (Array.isArray(msg.rawParts)) {
        contents.push({ role: 'model', parts: msg.rawParts });
      } else {
        const parts: Record<string, unknown>[] = [];
        if (msg.text) parts.push({ text: msg.text });
        for (const call of msg.toolCalls ?? []) {
          parts.push({ functionCall: { name: call.name, args: call.args } });
        }
        contents.push({ role: 'model', parts });
      }
    } else if (msg.role === 'tool') {
      contents.push({
        role: 'user',
        parts: msg.results.map((r) => ({
          functionResponse: { name: r.name, response: { result: r.result } },
        })),
      });
    }
  }
  while (contents.length && contents[0].role !== 'user') contents.shift();
  return contents;
}

function parseUsage(raw: unknown): ModelUsage | null {
  if (!raw || typeof raw !== 'object') return null;
  const u = raw as Record<string, unknown>;
  const input = typeof u.promptTokenCount === 'number' ? u.promptTokenCount : null;
  const output = typeof u.candidatesTokenCount === 'number' ? u.candidatesTokenCount : null;
  const total = typeof u.totalTokenCount === 'number' ? u.totalTokenCount : null;
  if (input === null && output === null && total === null) return null;
  return { inputTokens: input, outputTokens: output, totalTokens: total };
}

export class GeminiProvider implements ModelProvider {
  readonly countsTransportAttempts = true as const;
  readonly name = 'gemini' as const;
  readonly model: string;
  readonly capabilities: ProviderCapabilities = {
    text: true,
    multiTurn: true,
    toolCalling: true,
    images: true,
    usageMetadata: true,
  };
  private readonly apiKeySource: string | (() => string);
  private readonly baseUrl: string;
  private readonly models: string[];
  private readonly pausedUntil = new Map<string, number>();

  constructor(cfg: GeminiProviderConfig) {
    this.apiKeySource = cfg.apiKey;
    this.model = (cfg.model ?? '').trim() || 'gemini-2.5-flash';
    this.models = [...new Set([this.model, ...(cfg.backupModels ?? []).map((name) => name.trim()).filter(Boolean)])];
    this.baseUrl = (cfg.baseUrl ?? 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  }

  private get apiKey(): string {
    return (typeof this.apiKeySource === 'function' ? this.apiKeySource() : this.apiKeySource ?? '').trim();
  }

  get enabled(): boolean {
    return this.apiKey.length > 0;
  }

  /** Model yang siap dipakai, dimulai dari urutan yang diminta supaya permintaan ulang tidak menunggu model yang sama. */
  private candidates(offset: number): string[] {
    const ready = this.models.filter((name) => (this.pausedUntil.get(name) ?? 0) <= Date.now());
    const list = ready.length ? ready : this.models;
    const start = offset % list.length;
    return [...list.slice(start), ...list.slice(0, start)];
  }

  private endpoint(model = this.model): string {
    // API key is NEVER placed in the URL query string — always sent via x-goog-api-key header.
    return `${this.baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  }

  async probe(): Promise<ProviderProbeResult> {
    if (!this.enabled) {
      return { ok: false, code: 'UNCONFIGURED', message: 'Gemini belum dikonfigurasi. Mode policy tetap tersedia.' };
    }
    try {
      const res = await this.generate({
        messages: [{ role: 'user', text: 'Balas OK.' }],
        maxOutputTokens: 64,
        timeoutMs: 15000,
        retries: 0,
      });
      if (res.text) return { ok: true, message: 'Permintaan Gemini terakhir berhasil.' };
      return { ok: false, code: 'EMPTY_RESPONSE', message: 'Gemini terhubung tetapi tidak mengembalikan jawaban teks.' };
    } catch (err) {
      if (err instanceof ModelProviderError) {
        return {
          ok: false,
          status: err.status,
          code: err.status ? `HTTP_${err.status}` : err.category.toUpperCase(),
          message: err.message,
        };
      }
      return { ok: false, code: 'NETWORK', message: 'Koneksi Gemini terputus atau melewati batas waktu.' };
    }
  }

  async generate(req: ModelRequest): Promise<ModelResponse> {
    if (!this.enabled) {
      throw new ModelProviderError('gemini', 'unconfigured', 'Gemini API key belum dikonfigurasi.');
    }
    const body: Record<string, unknown> = {
      contents: toGeminiContents(req.messages),
      generationConfig: {
        ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        ...(req.maxOutputTokens !== undefined ? { maxOutputTokens: req.maxOutputTokens } : {}),
      },
    };
    if (req.systemInstruction) {
      body.system_instruction = { parts: [{ text: req.systemInstruction }] };
    }
    if (req.tools?.length) {
      body.tools = [{
        function_declarations: req.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      }];
    }

    const models = this.candidates(req.modelOffset ?? 0);
    const retries = Math.max(0, req.retries ?? 1, models.length - 1);
    const start = Date.now();
    let lastErr: ModelProviderError | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      const model = models[attempt % models.length];
      const canSwitch = models.length > 1 && attempt < models.length - 1;
      try {
        const signal = req.signal
          ? req.signal
          : req.timeoutMs
            ? AbortSignal.timeout(Math.max(1, req.timeoutMs))
            : undefined;
        req.attemptBudget?.consume(this.name);
        const r = await fetch(this.endpoint(model), {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
          body: JSON.stringify(body),
          signal,
        });
        if (!r.ok) {
          const txt = redactSecret((await r.text().catch(() => '')).slice(0, 200), this.apiKey);
          const retryable = [429, 500, 502, 503, 504].includes(r.status);
          const category = r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 ? 'rate_limit' : 'upstream_error';
          lastErr = new ModelProviderError('gemini', category, `Gemini HTTP ${r.status}: ${txt}`, r.status, retryable);
          if (this.models.length > 1 && [404, 429, 503].includes(r.status)) this.pausedUntil.set(model, Date.now() + MODEL_PAUSE_MS);
          if (canSwitch && (retryable || r.status === 404)) continue;
          // Kuota habis tidak pulih dalam hitungan detik; mencoba lagi hanya memakan kuota.
          if (!retryable || r.status === 429) throw lastErr;
        } else {
          const data = (await r.json().catch(() => null)) as Record<string, unknown> | null;
          if (!data || typeof data !== 'object') {
            throw new ModelProviderError('gemini', 'malformed_response', 'Respons JSON Gemini tidak valid.');
          }
          const candidate = Array.isArray(data.candidates) ? (data.candidates[0] as Record<string, unknown> | undefined) : undefined;
          const content = candidate?.content as Record<string, unknown> | undefined;
          const parts = Array.isArray(content?.parts) ? (content.parts as Record<string, unknown>[]) : [];
          const toolCalls: ModelToolCall[] = parts
            .filter((p) => p && typeof p.functionCall === 'object' && p.functionCall !== null)
            .map((p) => {
              const fc = p.functionCall as Record<string, unknown>;
              return {
                name: String(fc.name ?? ''),
                args: fc.args && typeof fc.args === 'object' ? (fc.args as Record<string, unknown>) : {},
                providerMeta: { rawPart: p },
              };
            });
          const text = parts
            .filter((p) => typeof p?.text === 'string')
            .map((p) => String(p.text))
            .join('\n');
          return {
            provider: 'gemini',
            model,
            text,
            toolCalls,
            finishReason: typeof candidate?.finishReason === 'string' ? candidate.finishReason : null,
            usage: parseUsage(data.usageMetadata),
            rawParts: parts,
            latencyMs: Date.now() - start,
          };
        }
      } catch (err) {
        if (err instanceof ModelProviderError) {
          lastErr = err;
          if (!err.retryable || err.status === 429) throw err;
        } else {
          const kind = isAbortOrTimeout(err);
          const msg = kind === 'timeout'
            ? 'Permintaan Gemini melewati batas waktu.'
            : kind === 'cancelled'
              ? 'Permintaan Gemini dibatalkan.'
              : redactSecret(err instanceof Error ? err.message : String(err), this.apiKey);
          lastErr = new ModelProviderError('gemini', kind ?? 'network', msg, undefined, false);
          throw lastErr;
        }
      }
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
    throw lastErr ?? new ModelProviderError('gemini', 'network', 'Gemini tidak merespons.');
  }
}
