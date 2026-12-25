jest.mock('axios');
import axios from 'axios';
import { GeminiStructuredAdapter } from './gemini-structured.adapter';
import { RoutineLlmError } from '../../interfaces/structured-llm-provider.interface';

describe('GeminiStructuredAdapter', () => {
  const adapter = new GeminiStructuredAdapter({ model: 'gemini-test', apiKey: 'key', baseUrl: 'http://x', timeoutMs: 1000 });

  it('throws missing-key when no apiKey', async () => {
    const a = new GeminiStructuredAdapter({ model: 'm', timeoutMs: 1 });
    await expect(a.generateStructuredOutput({ prompt: 'p', jsonSchema: {}, schemaVersion: '1.0.0' })).rejects.toThrow(RoutineLlmError);
  });

  it('uses native structured output (responseJsonSchema) and returns parsed data', async () => {
    (axios.post as jest.Mock).mockResolvedValue({
      data: { candidates: [{ content: { parts: [{ text: '{"schemaVersion":"1.0.0"}' }] } }] },
    });
    const res = await adapter.generateStructuredOutput({ prompt: 'p', jsonSchema: { type: 'object' }, schemaVersion: '1.0.0' });
    expect(res.data).toEqual({ schemaVersion: '1.0.0' });
    expect(res.providerMetadata.provider).toBe('gemini');
    expect((axios.post as jest.Mock).mock.calls[0][1].generationConfig.responseJsonSchema).toEqual({ type: 'object' });
  });

  it('throws invalid-json on empty/refusal response', async () => {
    (axios.post as jest.Mock).mockResolvedValue({ data: { candidates: [{ content: { parts: [{ text: '' }] } }] } });
    await expect(adapter.generateStructuredOutput({ prompt: 'p', jsonSchema: {}, schemaVersion: '1.0.0' })).rejects.toThrow(RoutineLlmError);
  });

  it('throws timeout on ECONNABORTED', async () => {
    const err: any = new Error('timeout');
    err.isAxiosError = true;
    err.code = 'ECONNABORTED';
    (axios.isAxiosError as unknown as jest.Mock) = jest.fn().mockReturnValue(true);
    (axios.post as jest.Mock).mockRejectedValue(err);
    await expect(adapter.generateStructuredOutput({ prompt: 'p', jsonSchema: {}, schemaVersion: '1.0.0' })).rejects.toThrow(RoutineLlmError);
  });

  it('throws unavailable on 401/403', async () => {
    const err: any = { isAxiosError: true, response: { status: 401 } };
    (axios.isAxiosError as unknown as jest.Mock) = jest.fn().mockReturnValue(true);
    (axios.post as jest.Mock).mockRejectedValue(err);
    await expect(adapter.generateStructuredOutput({ prompt: 'p', jsonSchema: {}, schemaVersion: '1.0.0' })).rejects.toThrow(RoutineLlmError);
  });

  it('throws unavailable on 5xx', async () => {
    const err: any = { isAxiosError: true, response: { status: 500 } };
    (axios.isAxiosError as unknown as jest.Mock) = jest.fn().mockReturnValue(true);
    (axios.post as jest.Mock).mockRejectedValue(err);
    await expect(adapter.generateStructuredOutput({ prompt: 'p', jsonSchema: {}, schemaVersion: '1.0.0' })).rejects.toThrow(RoutineLlmError);
  });

  it('throws invalid-json when body is not JSON', async () => {
    (axios.post as jest.Mock).mockResolvedValue({ data: { candidates: [{ content: { parts: [{ text: 'not json' }] } }] } });
    (axios.isAxiosError as unknown as jest.Mock) = jest.fn().mockReturnValue(false);
    await expect(adapter.generateStructuredOutput({ prompt: 'p', jsonSchema: {}, schemaVersion: '1.0.0' })).rejects.toThrow(RoutineLlmError);
  });
});
