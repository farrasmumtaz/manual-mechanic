import { GeminiProvider } from '../src/llm/gemini.provider';
import { OllamaProvider } from '../src/llm/ollama.provider';
import { OpenAiCompatibleProvider } from '../src/llm/openai-compatible.provider';
import { ModelGatewayService } from '../src/llm/model-gateway.service';
import {
  ModelProviderError,
  ModelTelemetryEvent,
  redactSecret,
} from '../src/llm/model-provider.interface';
import { KnowledgeService } from '../src/api/knowledge.service';

describe('Phase L — Model Gateway & Provider Abstraction', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('GeminiProvider sends API key in x-goog-api-key header (never URL) and parses usage', async () => {
    const apiKey = 'AIzaTestSecretKey1234567890';
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    global.fetch = jest.fn(async (url: any, init: any) => {
      capturedUrl = String(url);
      capturedHeaders = init.headers;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: { parts: [{ text: 'Halo dari Gemini.' }] },
              finishReason: 'STOP',
            },
          ],
          usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 5, totalTokenCount: 17 },
        }),
        { status: 200 },
      );
    }) as any;

    const provider = new GeminiProvider({ apiKey, model: 'gemini-2.5-flash' });
    const res = await provider.generate({ messages: [{ role: 'user', text: 'Halo' }], retries: 0 });
    expect(capturedUrl).not.toContain(apiKey);
    expect(capturedUrl).not.toContain('key=');
    expect(capturedHeaders['x-goog-api-key']).toBe(apiKey);
    expect(res.text).toBe('Halo dari Gemini.');
    expect(res.finishReason).toBe('STOP');
    expect(res.usage).toEqual({ inputTokens: 12, outputTokens: 5, totalTokens: 17 });
  });

  test('GeminiProvider supports multi-turn function calling and preserves rawParts', async () => {
    let callCount = 0;
    global.fetch = jest.fn(async (_url: any, init: any) => {
      callCount++;
      const payload = JSON.parse(init.body);
      if (callCount === 1) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ functionCall: { name: 'get_sensor_data', args: { pump_id: 'Pump-01' } } }],
                },
                finishReason: 'STOP',
              },
            ],
          }),
          { status: 200 },
        );
      }
      expect(payload.contents.some((c: any) => c.parts?.some((p: any) => p.functionResponse?.name === 'get_sensor_data'))).toBe(true);
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'Sensor Pump-01 normal.' }] }, finishReason: 'STOP' }],
        }),
        { status: 200 },
      );
    }) as any;

    const provider = new GeminiProvider({ apiKey: 'AIzaTestSecretKey1234567890', model: 'gemini-2.5-flash' });
    const r1 = await provider.generate({
      messages: [{ role: 'user', text: 'Cek Pump-01' }],
      tools: [{ name: 'get_sensor_data', description: 'Ambil sensor', parameters: { type: 'object' } }],
      retries: 0,
    });
    expect(r1.toolCalls).toHaveLength(1);
    expect(r1.toolCalls[0].name).toBe('get_sensor_data');
    expect(r1.usage).toBeNull();

    const r2 = await provider.generate({
      messages: [
        { role: 'user', text: 'Cek Pump-01' },
        { role: 'assistant', toolCalls: r1.toolCalls, rawParts: r1.rawParts },
        { role: 'tool', results: [{ name: 'get_sensor_data', result: { ok: true } }] },
      ],
      retries: 0,
    });
    expect(r2.text).toBe('Sensor Pump-01 normal.');
  });

  test('OllamaProvider handles text, tool calling, and enforces tool capability flag', async () => {
    const noToolProvider = new OllamaProvider({
      baseUrl: 'http://127.0.0.1:11434',
      model: 'llama3.1',
      supportsTools: false,
    });
    await expect(
      noToolProvider.generate({
        messages: [{ role: 'user', text: 'Cek' }],
        tools: [{ name: 'get_sensor_data', description: 'Ambil', parameters: {} }],
      }),
    ).rejects.toMatchObject({ category: 'unsupported_capability' });

    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          message: {
            content: '',
            tool_calls: [{ function: { name: 'check_inventory', arguments: { part_name: 'seal' } } }],
          },
          done: true,
          done_reason: 'stop',
          prompt_eval_count: 20,
          eval_count: 8,
        }),
        { status: 200 },
      ),
    ) as any;

    const toolProvider = new OllamaProvider({
      baseUrl: 'http://127.0.0.1:11434',
      model: 'llama3.1',
      supportsTools: true,
    });
    const res = await toolProvider.generate({
      messages: [{ role: 'user', text: 'Cek stok seal' }],
      tools: [{ name: 'check_inventory', description: 'Cek stok', parameters: {} }],
    });
    expect(res.toolCalls).toEqual([{ name: 'check_inventory', args: { part_name: 'seal' } }]);
    expect(res.usage).toEqual({ inputTokens: 20, outputTokens: 8, totalTokens: 28 });
  });

  test('OpenAiCompatibleProvider supports multiple tool calls and callId correlation', async () => {
    global.fetch = jest.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: 'tool_calls',
              message: {
                content: null,
                tool_calls: [
                  { id: 'call_1', type: 'function', function: { name: 'get_sensor_data', arguments: '{"pump_id":"Pump-01"}' } },
                  { id: 'call_2', type: 'function', function: { name: 'check_inventory', arguments: '{"part_name":"filter"}' } },
                ],
              },
            },
          ],
          usage: { prompt_tokens: 30, completion_tokens: 15, total_tokens: 45 },
        }),
        { status: 200 },
      ),
    ) as any;

    const provider = new OpenAiCompatibleProvider({
      baseUrl: 'https://llm.internal.example/v1',
      apiKey: 'sk-test-secret',
      model: 'gpt-compat',
    });
    const res = await provider.generate({
      messages: [{ role: 'user', text: 'Cek Pump-01 dan filter' }],
      tools: [{ name: 'get_sensor_data', description: 'Sensor', parameters: {} }],
    });
    expect(res.toolCalls).toHaveLength(2);
    expect(res.toolCalls[0]).toEqual({ id: 'call_1', name: 'get_sensor_data', args: { pump_id: 'Pump-01' } });
    expect(res.toolCalls[1]).toEqual({ id: 'call_2', name: 'check_inventory', args: { part_name: 'filter' } });
    expect(res.usage).toEqual({ inputTokens: 30, outputTokens: 15, totalTokens: 45 });
  });

  test('Error normalization: malformed JSON, timeout, cancellation, and secret redaction', async () => {
    expect(redactSecret('err AIzaTestSecretKey1234567890 key=mysecret', 'mysecret')).not.toContain('AIzaTestSecretKey');
    expect(redactSecret('err AIzaTestSecretKey1234567890 key=mysecret', 'mysecret')).not.toContain('mysecret');

    const gemini = new GeminiProvider({ apiKey: 'AIzaTestSecretKey1234567890', model: 'gemini-2.5-flash' });
    global.fetch = jest.fn(async () => new Response('not-json', { status: 200 })) as any;
    await expect(gemini.generate({ messages: [{ role: 'user', text: 'x' }], retries: 0 })).rejects.toMatchObject({
      category: 'malformed_response',
    });

    global.fetch = jest.fn(async () => {
      const e = new Error('timed out');
      e.name = 'TimeoutError';
      throw e;
    }) as any;
    await expect(gemini.generate({ messages: [{ role: 'user', text: 'x' }], retries: 0 })).rejects.toMatchObject({
      category: 'timeout',
    });

    global.fetch = jest.fn(async () => {
      const e = new Error('aborted');
      e.name = 'AbortError';
      throw e;
    }) as any;
    await expect(gemini.generate({ messages: [{ role: 'user', text: 'x' }], retries: 0 })).rejects.toMatchObject({
      category: 'cancelled',
    });
  });

  test('ModelGatewayService validates config/capabilities, emits metadata-only telemetry, and measures overhead', async () => {
    const events: ModelTelemetryEvent[] = [];
    const gateway = ModelGatewayService.create({
      defaultProvider: 'ollama',
      providers: [
        new OllamaProvider({ baseUrl: 'http://127.0.0.1:11434', model: 'llama3.1', supportsTools: false }),
      ],
      telemetrySink: (e) => events.push(e),
    });

    expect(() => gateway.getProvider('gemini')).toThrow(ModelProviderError);

    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({ message: { content: 'OK' }, done: true, prompt_eval_count: 4, eval_count: 1 }), { status: 200 }),
    ) as any;

    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
      await gateway.generate({ messages: [{ role: 'user', text: 'Secret prompt should not appear in telemetry' }] });
    }
    const avgMs = (performance.now() - t0) / 20;
    expect(events).toHaveLength(20);
    expect(events[0].provider).toBe('ollama');
    expect(events[0].status).toBe('ok');
    expect(events[0].totalTokens).toBe(5);
    expect(JSON.stringify(events[0])).not.toContain('Secret prompt');
    expect(avgMs).toBeLessThan(200);
  });

  test('KnowledgeService uses ModelGatewayService (no URL key) and falls back to extractive_grounded on error', async () => {
    const mockRag = {
      exploreKnowledge: () => ({
        hits: [
          {
            source: 'hab_summary.md',
            locator: 'Hal. 1',
            citation: 'HAB Hal. 1',
            text: 'Akumulator HAB menyimpan energi hidrolik.',
            score: 0.42,
          },
        ],
        applicability_disclaimer: 'Referensi umum saja.',
      }),
    } as any;

    const gateway = ModelGatewayService.create({
      defaultProvider: 'gemini',
      providers: [new GeminiProvider({ apiKey: 'AIzaTestSecretKey1234567890', model: 'gemini-2.5-flash' })],
      telemetrySink: () => {},
    });
    const ks = new KnowledgeService(mockRag, gateway);

    let calledUrl = '';
    global.fetch = jest.fn(async (url: any) => {
      calledUrl = String(url);
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'KALIMAT-AI' }, { functionCall: { name: 'submit_answer', args: { hasil: 'jawab', bukti: ['E1'] } } }] }, finishReason: 'STOP' }],
        }),
        { status: 200 },
      );
    }) as any;

    const ok = await ks.ask('Apa fungsi akumulator HAB?');
    expect(ok.mode).toBe('llm_grounded');
    expect(ok.answer).toContain('HAB Hal. 1');
    expect(JSON.stringify(ok)).not.toContain('KALIMAT-AI');
    expect(calledUrl).not.toContain('key=');

    global.fetch = jest.fn(async () => new Response('down', { status: 503 })) as any;
    const fb = await ks.ask('Apa fungsi akumulator HAB?');
    expect(fb.mode).toBe('extractive_grounded');
    expect(fb.answer).toContain('HAB Hal. 1');
  });
});

describe('Gemini backup models', () => {
  const ok = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }), { status: 200 });
  const limited = () => new Response('{"error":{"message":"quota"}}', { status: 429 });
  const used = (spy: jest.SpiedFunction<typeof fetch>) => spy.mock.calls.map(([url]) => /models\/([^:]+):/.exec(String(url))![1]);
  const request = { messages: [{ role: 'user' as const, text: 'halo' }] };
  const make = () => new GeminiProvider({ apiKey: 'test-key', model: 'utama', backupModels: ['cadangan-1', 'cadangan-2'] });
  afterEach(() => jest.restoreAllMocks());

  it('moves to the next model on a quota error and skips the limited model for a while', async () => {
    const provider = make();
    const spy = jest.spyOn(global, 'fetch').mockResolvedValueOnce(limited()).mockImplementation(async () => ok());
    expect((await provider.generate(request)).model).toBe('cadangan-1');
    expect((await provider.generate(request)).model).toBe('cadangan-1');
    expect(used(spy)).toEqual(['utama', 'cadangan-1', 'cadangan-1']);
  });

  it('reports the quota error only after every model is limited', async () => {
    const spy = jest.spyOn(global, 'fetch').mockImplementation(async () => limited());
    await expect(make().generate(request)).rejects.toMatchObject({ status: 429 });
    expect(used(spy)).toEqual(['utama', 'cadangan-1', 'cadangan-2']);
  });

  it('starts a resent request on another model', async () => {
    const spy = jest.spyOn(global, 'fetch').mockImplementation(async () => ok());
    await make().generate({ ...request, modelOffset: 1 });
    expect(used(spy)).toEqual(['cadangan-1']);
  });
});
