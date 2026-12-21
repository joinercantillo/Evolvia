import axios, { AxiosError } from 'axios';
import { LlmProviderInterface, LlmProviderError, LlmExtractResult } from '../../interfaces/llm-provider.interface';
import { LlmProposalItem } from '../../schemas/profile-proposal.schema';
import { AI_ASSISTANT_ADAPTER_VERSION } from '../../schemas/schema-version';

/**
 * Adapter para Gemini (Google Generative Language API).
 * El servicio de negocio NO importa el SDK del proveedor: solo usa axios
 * contra el endpoint REST de generateContent con salida JSON restringida.
 * No se envian credenciales ni tokens de usuario al proveedor.
 */
export class GeminiAdapter implements LlmProviderInterface {
  readonly provider = 'gemini';
  readonly model: string;

  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: { model: string; apiKey?: string; baseUrl?: string; timeoutMs: number }) {
    this.model = config.model;
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta';
    this.timeoutMs = config.timeoutMs;
  }

  async extract(params: {
    readonly conversationId: string;
    readonly prompt: string;
    readonly schemaVersion: string;
  }): Promise<LlmExtractResult> {
    if (!this.apiKey) {
      throw new LlmProviderError(
        'missing-key',
        'Proveedor Gemini configurado sin LLM_API_KEY.',
        { retryable: false, manualFormRecommended: true },
      );
    }

    const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    try {
      const response = await axios.post(
        url,
        {
          contents: [{ role: 'user', parts: [{ text: params.prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        },
        {
          timeout: this.timeoutMs,
          headers: { 'Content-Type': 'application/json' },
        },
      );

      const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      const parsed = this.parseJson(text);

      return {
        schemaVersion: params.schemaVersion,
        conversationId: params.conversationId,
        proposals: parsed.proposals ?? [],
        manualFormRecommended: parsed.manualFormRecommended,
        providerMetadata: {
          provider: this.provider,
          model: this.model,
          extractedAt: new Date().toISOString(),
          adapterVersion: AI_ASSISTANT_ADAPTER_VERSION,
        },
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;
        if (axiosError.code === 'ECONNABORTED') {
          throw new LlmProviderError('timeout', 'Tiempo de espera agotado en el proveedor LLM.', {
            retryable: true,
            manualFormRecommended: true,
          });
        }
        if (axiosError.response?.status === 401 || axiosError.response?.status === 403) {
          throw new LlmProviderError(
            'unavailable',
            'Autenticacion fallida con el proveedor LLM (clave invalida).',
            { retryable: false, manualFormRecommended: true },
          );
        }
        if (axiosError.response?.status && axiosError.response.status >= 500) {
          throw new LlmProviderError(
            'unavailable',
            `El proveedor LLM responde error ${axiosError.response.status}.`,
            { retryable: true, manualFormRecommended: true },
          );
        }
        throw new LlmProviderError(
          'unavailable',
          `Error comunicandose con el proveedor LLM: ${axiosError.message}`,
          { retryable: true, manualFormRecommended: true },
        );
      }
      throw error;
    }
  }

  private parseJson(text: string): { proposals?: LlmProposalItem[]; manualFormRecommended?: boolean } {
    const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      throw new LlmProviderError(
        'invalid-json',
        'El proveedor LLM devolvio un cuerpo que no es JSON valido.',
        { retryable: true, manualFormRecommended: true },
      );
    }
  }
}
