import { LlmProviderError } from '../../ai-assistant/interfaces/llm-provider.interface';

export interface StructuredLlmOutputResult {
  readonly data: unknown;
  readonly providerMetadata: {
    readonly provider: string;
    readonly model: string;
    readonly generatedAt: string;
    readonly adapterVersion: string;
  };
}

export interface StructuredLlmProviderInterface {
  readonly provider: string;
  readonly model: string;
  /**
   * Solicita una salida estructurada al proveedor con JSON Schema (Structured Outputs
   * nativos cuando el proveedor lo soporta). Devuelve el cuerpo parseado como `unknown`;
   * la validación estricta (ajv + allowlist) la realiza el validator, NO el adapter.
   * Lanza LlmProviderError en timeout, indisponibilidad, JSON inválido, refusal, etc.
   */
  generateStructuredOutput(params: {
    readonly prompt: string;
    readonly jsonSchema: object;
    readonly schemaVersion: string;
  }): Promise<StructuredLlmOutputResult>;
}

export class RoutineLlmError extends LlmProviderError {
  constructor(
    code: LlmProviderError['code'],
    message: string,
    options?: { retryable?: boolean; manualFormRecommended?: boolean },
  ) {
    super(code, message, options);
    this.name = 'RoutineLlmError';
  }
}
