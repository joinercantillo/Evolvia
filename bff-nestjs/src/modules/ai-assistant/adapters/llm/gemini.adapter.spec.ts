import axios, { AxiosError } from 'axios';
import { ConfigService } from '@nestjs/config';
import { GeminiAdapter } from './gemini.adapter';
import { LlmProviderFactory } from './llm-provider.factory';
import { MockLlmAdapter } from './mock-llm.adapter';
import { LlmProviderError } from '../../interfaces/llm-provider.interface';

jest.mock('axios', () => {
  const actual = jest.requireActual('axios');
  return {
    ...actual,
    default: {
      ...actual.default,
      post: jest.fn(),
      isAxiosError: actual.isAxiosError,
    },
    post: jest.fn(),
  };
});

const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('GeminiAdapter y LlmProviderFactory (HU-014)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lanza missing-key cuando no hay LLM_API_KEY', async () => {
    const adapter = new GeminiAdapter({ model: 'gemini-2.5-flash-lite', timeoutMs: 3000 });
    await expect(
      adapter.extract({ conversationId: 'conv-1', prompt: 'hola', schemaVersion: '1.0' }),
    ).rejects.toMatchObject({ code: 'missing-key', retryable: false, manualFormRecommended: true });
  });

  it('parsea respuesta JSON limpia y con bloques markdown ```json', async () => {
    const adapter = new GeminiAdapter({
      model: 'gemini-2.5-flash-lite',
      apiKey: 'fake-key',
      baseUrl: 'https://gemini.local',
      timeoutMs: 3000,
    });

    mockedAxios.post.mockResolvedValueOnce({
      data: {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '```json\n{"proposals":[{"proposalId":"1","entity":"PERFIL_FISICO","attribute":"peso_kg","value":70,"dataType":"number","evidence":"peso 70","status":"PENDING","clarificationRequired":false}],"manualFormRecommended":false}\n```',
                },
              ],
            },
          },
        ],
      },
    });

    const res = await adapter.extract({
      conversationId: 'conv-1',
      prompt: 'peso 70',
      schemaVersion: '1.0',
    });

    expect(res.proposals).toHaveLength(1);
    expect(res.providerMetadata?.provider).toBe('gemini');
    expect(res.manualFormRecommended).toBe(false);

    // Respuesta sin proposals usa array vacío por defecto
    mockedAxios.post.mockResolvedValueOnce({
      data: { candidates: [{ content: { parts: [{ text: '{}' }] } }] },
    });
    const emptyRes = await adapter.extract({
      conversationId: 'conv-2',
      prompt: 'nada',
      schemaVersion: '1.0',
    });
    expect(emptyRes.proposals).toEqual([]);
  });

  it('lanza invalid-json si el cuerpo devuelto no es JSON válido', async () => {
    const adapter = new GeminiAdapter({
      model: 'gemini-2.5-flash-lite',
      apiKey: 'fake-key',
      timeoutMs: 3000,
    });
    mockedAxios.post.mockResolvedValueOnce({ data: {} });

    await expect(
      adapter.extract({ conversationId: 'conv-1', prompt: 'hola', schemaVersion: '1.0' }),
    ).rejects.toMatchObject({ code: 'invalid-json', retryable: true });
  });

  it('clasifica errores de Axios (timeout, 401/403, 5xx, genérico) y propaga errores no-Axios', async () => {
    const adapter = new GeminiAdapter({
      model: 'gemini-2.5-flash-lite',
      apiKey: 'fake-key',
      timeoutMs: 3000,
    });

    mockedAxios.post.mockRejectedValueOnce(new AxiosError('timeout', 'ECONNABORTED'));
    await expect(
      adapter.extract({ conversationId: 'c1', prompt: 'p', schemaVersion: '1.0' }),
    ).rejects.toMatchObject({ code: 'timeout', retryable: true });

    mockedAxios.post.mockRejectedValueOnce(
      new AxiosError('unauth', 'ERR', undefined, undefined, { status: 401 } as never),
    );
    await expect(
      adapter.extract({ conversationId: 'c1', prompt: 'p', schemaVersion: '1.0' }),
    ).rejects.toMatchObject({ code: 'unavailable', retryable: false });

    mockedAxios.post.mockRejectedValueOnce(
      new AxiosError('forbidden', 'ERR', undefined, undefined, { status: 403 } as never),
    );
    await expect(
      adapter.extract({ conversationId: 'c1', prompt: 'p', schemaVersion: '1.0' }),
    ).rejects.toMatchObject({ code: 'unavailable', retryable: false });

    mockedAxios.post.mockRejectedValueOnce(
      new AxiosError('server err', 'ERR', undefined, undefined, { status: 503 } as never),
    );
    await expect(
      adapter.extract({ conversationId: 'c1', prompt: 'p', schemaVersion: '1.0' }),
    ).rejects.toMatchObject({ code: 'unavailable', retryable: true });

    mockedAxios.post.mockRejectedValueOnce(new AxiosError('net err', 'ENETUNREACH'));
    await expect(
      adapter.extract({ conversationId: 'c1', prompt: 'p', schemaVersion: '1.0' }),
    ).rejects.toMatchObject({ code: 'unavailable', retryable: true });

    mockedAxios.post.mockRejectedValueOnce(new Error('unexpected'));
    await expect(
      adapter.extract({ conversationId: 'c1', prompt: 'p', schemaVersion: '1.0' }),
    ).rejects.toThrow('unexpected');

    const defaultErr = new LlmProviderError('invalid-json', 'bad');
    expect(defaultErr.retryable).toBe(true);
    expect(defaultErr.manualFormRecommended).toBe(true);
  });

  it('LlmProviderFactory instancia GeminiAdapter o MockLlmAdapter según configuración', () => {
    const geminiConfig = {
      get: (key: string) =>
        ({
          LLM_PROVIDER: 'gemini',
          LLM_MODEL: 'gemini-2.5-flash',
          LLM_API_KEY: 'key',
          LLM_BASE_URL: 'https://gemini.local',
          LLM_TIMEOUT_MS: 5000,
        })[key],
    } as unknown as ConfigService;

    expect(new LlmProviderFactory(geminiConfig).create()).toBeInstanceOf(GeminiAdapter);

    const defaultConfig = { get: () => undefined } as unknown as ConfigService;
    expect(new LlmProviderFactory(defaultConfig).create()).toBeInstanceOf(MockLlmAdapter);
  });
});
