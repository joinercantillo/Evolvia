import axios, { AxiosError } from 'axios';
import { ROUTINE_LLM_ADAPTER_VERSION } from '../../schemas/schema-version';
import { RoutineLlmError, StructuredLlmProviderInterface, StructuredLlmOutputResult } from '../../interfaces/structured-llm-provider.interface';

/**
 * Adapter Gemini con Structured Outputs NATIVOS: envía el JSON Schema en
 * `generationConfig.responseJsonSchema` (Gemini 2.x), no solo un prompt que
 * pida JSON. El adapter devuelve el cuerpo parseado (`unknown`); la validación
 * estricta (ajv + allowlist) la realiza el validator, no el adapter.
 *
 * No envía credenciales de usuario ni datos del JWT al proveedor. El prompt
 * ya ha sido sanitizado por el servicio (contexto mínimo, sin PII sensible).
 */
export class GeminiStructuredAdapter implements StructuredLlmProviderInterface {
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

  async generateStructuredOutput(params: {
    readonly prompt: string;
    readonly jsonSchema: object;
    readonly schemaVersion: string;
  }): Promise<StructuredLlmOutputResult> {
    if (!this.apiKey) {
      throw new RoutineLlmError('missing-key', 'Proveedor Gemini configurado sin LLM_API_KEY.', {
        retryable: false,
        manualFormRecommended: true,
      });
    }

    const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    try {
      const response = await axios.post(
        url,
        {
          contents: [{ role: 'user', parts: [{ text: params.prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseJsonSchema: params.jsonSchema,
          },
        },
        {
          timeout: this.timeoutMs,
          headers: { 'Content-Type': 'application/json' },
        },
      );

      const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!text || !text.trim()) {
        // Refusal o respuesta vacía: no se convierte en recomendación válida.
        throw new RoutineLlmError('invalid-json', 'El proveedor LLM devolvio una respuesta vacia o de refusal.', {
          retryable: true,
          manualFormRecommended: true,
        });
      }

      return {
        data: this.parseJson(text),
        providerMetadata: {
          provider: this.provider,
          model: this.model,
          generatedAt: new Date().toISOString(),
          adapterVersion: ROUTINE_LLM_ADAPTER_VERSION,
        },
      };
    } catch (error) {
      if (error instanceof RoutineLlmError) throw error;
      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;
        if (axiosError.code === 'ECONNABORTED') {
          throw new RoutineLlmError('timeout', 'Tiempo de espera agotado en el proveedor LLM.', {
            retryable: true,
            manualFormRecommended: true,
          });
        }
        if (axiosError.response?.status === 401 || axiosError.response?.status === 403) {
          throw new RoutineLlmError('unavailable', 'Autenticacion fallida con el proveedor LLM (clave invalida).', {
            retryable: false,
            manualFormRecommended: true,
          });
        }
        if (axiosError.response?.status && axiosError.response.status >= 500) {
          throw new RoutineLlmError('unavailable', `El proveedor LLM responde error ${axiosError.response.status}.`, {
            retryable: true,
            manualFormRecommended: true,
          });
        }
        throw new RoutineLlmError('unavailable', `Error comunicandose con el proveedor LLM: ${axiosError.message}`, {
          retryable: true,
          manualFormRecommended: true,
        });
      }
      throw error;
    }
  }

  private parseJson(text: string): unknown {
    const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      throw new RoutineLlmError('invalid-json', 'El proveedor LLM devolvio un cuerpo que no es JSON valido.', {
        retryable: true,
        manualFormRecommended: true,
      });
    }
  }
}
