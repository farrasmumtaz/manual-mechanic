export type ModelProviderName = 'gemini' | 'ollama' | 'openai-compatible';

export interface ProviderCapabilities {
  text: boolean;
  multiTurn: boolean;
  toolCalling: boolean;
  images: boolean;
  usageMetadata: boolean;
}

export interface ModelImagePart {
  mimeType: string;
  data: string;
}

export interface ModelToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ModelToolCall {
  id?: string;
  name: string;
  args: Record<string, unknown>;
  /** Opaque provider payload kept only to continue multi-turn tool calls faithfully. */
  providerMeta?: Record<string, unknown>;
}

export type ModelMessage =
  | { role: 'user'; text: string; images?: ModelImagePart[] }
  | { role: 'assistant'; text?: string; toolCalls?: ModelToolCall[]; rawParts?: unknown }
  | { role: 'tool'; results: { callId?: string; name: string; result: unknown }[] };

export interface ModelRequest {
  systemInstruction?: string;
  messages: ModelMessage[];
  tools?: ModelToolDefinition[];
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  retries?: number;
}

export interface ModelUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}

export interface ModelResponse {
  provider: ModelProviderName;
  model: string;
  text: string;
  toolCalls: ModelToolCall[];
  finishReason: string | null;
  usage: ModelUsage | null;
  rawParts?: unknown;
  latencyMs: number;
}

export type ModelErrorCategory =
  | 'unconfigured'
  | 'invalid_config'
  | 'unsupported_capability'
  | 'auth'
  | 'rate_limit'
  | 'timeout'
  | 'cancelled'
  | 'malformed_response'
  | 'upstream_error'
  | 'network';

export class ModelProviderError extends Error {
  constructor(
    readonly provider: ModelProviderName,
    readonly category: ModelErrorCategory,
    message: string,
    readonly status?: number,
    readonly retryable = false,
  ) {
    super(message);
    this.name = 'ModelProviderError';
  }
}

export interface ModelTelemetryEvent {
  provider: ModelProviderName;
  model: string;
  durationMs: number;
  status: 'ok' | 'error';
  httpStatus?: number;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  toolCallCount: number;
  finishReason: string | null;
  errorCategory: ModelErrorCategory | null;
}

export interface ProviderProbeResult {
  ok: boolean;
  status?: number;
  code?: string;
  message: string;
}

export interface ModelProvider {
  readonly name: ModelProviderName;
  readonly model: string;
  readonly enabled: boolean;
  readonly capabilities: ProviderCapabilities;
  probe(): Promise<ProviderProbeResult>;
  generate(req: ModelRequest): Promise<ModelResponse>;
}

export function redactSecret(text: string, secret?: string): string {
  let out = String(text ?? '');
  if (secret && secret.trim().length > 0) {
    out = out.split(secret).join('[REDACTED]');
    out = out.split(encodeURIComponent(secret)).join('[REDACTED]');
  }
  return out.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED]');
}

export function isAbortOrTimeout(error: unknown): 'timeout' | 'cancelled' | null {
  if (!error || typeof error !== 'object') return null;
  const name = (error as { name?: string }).name;
  if (name === 'TimeoutError') return 'timeout';
  if (name === 'AbortError') return 'cancelled';
  return null;
}
