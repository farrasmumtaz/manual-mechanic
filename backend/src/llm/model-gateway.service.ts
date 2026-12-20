import { Injectable, Logger } from '@nestjs/common';
import { CONFIG } from '../config';
import { GeminiProvider } from './gemini.provider';
import { OllamaProvider } from './ollama.provider';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';
import {
  ModelProvider,
  ModelProviderError,
  ModelProviderName,
  ModelRequest,
  ModelResponse,
  ModelTelemetryEvent,
  ProviderCapabilities,
  ProviderProbeResult,
} from './model-provider.interface';

export type TelemetrySink = (event: ModelTelemetryEvent) => void;

@Injectable()
export class ModelGatewayService {
  private readonly log = new Logger('ModelGateway');
  private readonly providers: Map<ModelProviderName, ModelProvider>;
  private readonly defaultProvider: ModelProviderName;
  private readonly telemetrySink?: TelemetrySink;

  constructor(options?: {
    providers?: ModelProvider[];
    defaultProvider?: ModelProviderName;
    telemetrySink?: TelemetrySink;
  }) {
    const list: ModelProvider[] = options?.providers ?? [
      new GeminiProvider({
        apiKey: CONFIG.GEMINI_API_KEY,
        model: CONFIG.GEMINI_MODEL,
      }),
      new OllamaProvider({
        baseUrl: CONFIG.OLLAMA_BASE_URL,
        model: CONFIG.OLLAMA_MODEL,
        supportsTools: CONFIG.OLLAMA_SUPPORTS_TOOLS,
      }),
      new OpenAiCompatibleProvider({
        baseUrl: CONFIG.OPENAI_COMPAT_BASE_URL,
        apiKey: CONFIG.OPENAI_COMPAT_API_KEY,
        model: CONFIG.OPENAI_COMPAT_MODEL,
      }),
    ];
    this.providers = new Map(list.map((p) => [p.name, p]));
    this.defaultProvider = options?.defaultProvider ?? CONFIG.LLM_PROVIDER;
    this.telemetrySink = options?.telemetrySink;
  }

  get activeProviderName(): ModelProviderName {
    return this.defaultProvider;
  }

  get activeModel(): string {
    return this.getProvider().model;
  }

  get enabled(): boolean {
    try {
      return this.getProvider().enabled;
    } catch {
      return false;
    }
  }

  get capabilities(): ProviderCapabilities {
    return this.getProvider().capabilities;
  }

  getProvider(name?: ModelProviderName): ModelProvider {
    const key = name ?? this.defaultProvider;
    const provider = this.providers.get(key);
    if (!provider) {
      throw new ModelProviderError(key, 'invalid_config', `Provider '${key}' tidak terdaftar pada Model Gateway.`);
    }
    return provider;
  }

  async probe(name?: ModelProviderName): Promise<ProviderProbeResult> {
    const provider = this.getProvider(name);
    return provider.probe();
  }

  async generate(req: ModelRequest, providerName?: ModelProviderName): Promise<ModelResponse> {
    const provider = this.getProvider(providerName);
    if (!provider.enabled) {
      throw new ModelProviderError(provider.name, 'unconfigured', `Provider '${provider.name}' belum dikonfigurasi.`);
    }
    if (req.tools?.length && !provider.capabilities.toolCalling) {
      throw new ModelProviderError(
        provider.name,
        'unsupported_capability',
        `Provider '${provider.name}' (${provider.model}) tidak mendukung tool calling.`,
      );
    }
    if (req.messages.some((m) => m.role === 'user' && m.images?.length) && !provider.capabilities.images) {
      throw new ModelProviderError(
        provider.name,
        'unsupported_capability',
        `Provider '${provider.name}' (${provider.model}) tidak mendukung input gambar.`,
      );
    }

    const start = Date.now();
    try {
      const res = await provider.generate(req);
      this.emit({
        provider: res.provider,
        model: res.model,
        durationMs: Date.now() - start,
        status: 'ok',
        inputTokens: res.usage?.inputTokens ?? null,
        outputTokens: res.usage?.outputTokens ?? null,
        totalTokens: res.usage?.totalTokens ?? null,
        toolCallCount: res.toolCalls.length,
        finishReason: res.finishReason,
        errorCategory: null,
      });
      return res;
    } catch (err) {
      const providerErr = err instanceof ModelProviderError
        ? err
        : new ModelProviderError(provider.name, 'upstream_error', err instanceof Error ? err.message : String(err));
      this.emit({
        provider: provider.name,
        model: provider.model,
        durationMs: Date.now() - start,
        status: 'error',
        httpStatus: providerErr.status,
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
        toolCallCount: 0,
        finishReason: null,
        errorCategory: providerErr.category,
      });
      throw providerErr;
    }
  }

  private emit(event: ModelTelemetryEvent) {
    if (this.telemetrySink) {
      this.telemetrySink(event);
      return;
    }
    // Log metadata only — never prompts, private reasoning, or secrets.
    this.log.log(JSON.stringify(event));
  }
}
