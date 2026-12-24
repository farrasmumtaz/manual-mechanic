import { Injectable, Logger, Optional } from '@nestjs/common';
import { CONFIG } from '../config';
import { GeminiProvider } from './gemini.provider';
import { OllamaProvider } from './ollama.provider';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';
import {
  ProviderAttemptBudget,
  ModelProvider,
  ModelProviderError,
  ModelProviderName,
  ModelRequest,
  ModelResponse,
  ModelTelemetryEvent,
  ProviderCapabilities,
  ProviderProbeResult,
} from './model-provider.interface';
import {
  buildRegistryFromProviders,
  deriveTaskProfile,
  executeRoutedGeneration,
  type RegisteredModelEntry,
  type RoutedModelResponse,
  type RoutingDecisionTelemetry,
  type RoutingTaskProfile,
} from './model-router';

export type TelemetrySink = (event: ModelTelemetryEvent) => void;
export type RoutingTelemetrySink = (event: RoutingDecisionTelemetry) => void;

export interface ModelGatewayOptions {
  attemptBudget?: ProviderAttemptBudget;
  providers?: ModelProvider[];
  defaultProvider?: ModelProviderName;
  telemetrySink?: TelemetrySink;
  registry?: RegisteredModelEntry[];
  routingEnabled?: boolean;
  routingTelemetrySink?: RoutingTelemetrySink;
}

@Injectable()
export class ModelGatewayService {
  private readonly log = new Logger('ModelGateway');
  private readonly providers: Map<ModelProviderName, ModelProvider>;
  private attemptBudget?: ProviderAttemptBudget;
  get budgetExhausted(): boolean { return this.attemptBudget?.exhausted ?? false; }
  private defaultProvider: ModelProviderName;
  private telemetrySink?: TelemetrySink;
  private customRegistry?: RegisteredModelEntry[];
  private routingEnabledOverride?: boolean;
  private routingTelemetrySink?: RoutingTelemetrySink;

  constructor() {
    this.providers = new Map<ModelProviderName, ModelProvider>([
      ['gemini', new GeminiProvider({ apiKey: () => CONFIG.GEMINI_API_KEY, model: CONFIG.GEMINI_MODEL, backupModels: CONFIG.GEMINI_BACKUP_MODELS })],
      ['ollama', new OllamaProvider({ baseUrl: CONFIG.OLLAMA_BASE_URL, model: CONFIG.OLLAMA_MODEL, supportsTools: CONFIG.OLLAMA_SUPPORTS_TOOLS })],
      ['openai-compatible', new OpenAiCompatibleProvider({ baseUrl: CONFIG.OPENAI_COMPAT_BASE_URL, apiKey: CONFIG.OPENAI_COMPAT_API_KEY, model: CONFIG.OPENAI_COMPAT_MODEL })],
    ]);
    this.defaultProvider = CONFIG.LLM_PROVIDER;
  }

  static create(options: ModelGatewayOptions): ModelGatewayService {
    const instance = new ModelGatewayService();
    if (options.providers) {
      instance.providers.clear();
      for (const p of options.providers) instance.providers.set(p.name, p);
    }
    if (options.attemptBudget) {
      instance.attemptBudget = options.attemptBudget;
      const budget = options.attemptBudget;
      for (const [name, provider] of instance.providers) {
        instance.providers.set(name, {
          name, model: provider.model, capabilities: provider.capabilities,
          get enabled() { return provider.enabled; },
          probe: async () => { throw new ModelProviderError(name, 'invalid_config', 'Probes are disabled for budgeted evaluation gateways.'); },
          generate: async req => {
            if (!provider.countsTransportAttempts) budget.consume(name);
            return provider.generate({ ...req, attemptBudget: budget });
          },
        });
      }
    }
    if (options.defaultProvider) instance.defaultProvider = options.defaultProvider;
    if (options.telemetrySink) instance.telemetrySink = options.telemetrySink;
    if (options.registry) instance.customRegistry = options.registry;
    if (typeof options.routingEnabled === 'boolean') instance.routingEnabledOverride = options.routingEnabled;
    if (options.routingTelemetrySink) instance.routingTelemetrySink = options.routingTelemetrySink;
    return instance;
  }

  isRoutingEnabled(): boolean {
    if (typeof this.routingEnabledOverride === 'boolean') return this.routingEnabledOverride;
    return process.env.MODEL_ROUTING_ENABLED === 'true';
  }

  getRegistry(): RegisteredModelEntry[] {
    return this.customRegistry ?? buildRegistryFromProviders(this.providers.values());
  }

  /**
   * Capability-, complexity-, and privacy-aware routed generation.
   * Disabled by default (MODEL_ROUTING_ENABLED=true required); falls back directly
   * to existing generate() behavior when disabled.
   */
  async generateRouted(
    req: ModelRequest,
    partialProfile: Partial<RoutingTaskProfile> = {},
  ): Promise<RoutedModelResponse> {
    const profile = deriveTaskProfile(req, partialProfile);
    if (!this.isRoutingEnabled()) {
      const response = await this.generate(req, partialProfile.preferred_provider_override);
      return {
        response,
        routing: {
          enabled: false,
          task_type: profile.task_type,
          agent_role: profile.agent_role,
          complexity: profile.complexity,
          data_sensitivity: profile.data_sensitivity,
          selected_provider: response.provider,
          selected_model: response.model,
          reason_codes: ['ROUTING_DISABLED_DEFAULT'],
          required_capabilities: ['text'],
          fallback_attempts: 0,
          status: 'ok',
          routing_overhead_ms: 0,
          end_to_end_latency_ms: response.latencyMs,
          reported_input_tokens: response.usage?.inputTokens ?? 'unknown',
          reported_output_tokens: response.usage?.outputTokens ?? 'unknown',
          reported_total_tokens: response.usage?.totalTokens ?? 'unknown',
          estimated_cost_usd: 'unknown',
          error_category: null,
        },
      };
    }

    const result = await executeRoutedGeneration(req, profile, this.getRegistry(), this.providers);
    if (this.routingTelemetrySink) this.routingTelemetrySink(result.routing);
    else this.log.log(JSON.stringify({ routing: result.routing }));
    return result;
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
