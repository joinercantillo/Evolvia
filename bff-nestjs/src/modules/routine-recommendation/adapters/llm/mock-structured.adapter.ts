import { ROUTINE_LLM_ADAPTER_VERSION } from '../../schemas/schema-version';
import { RoutineLlmError, StructuredLlmProviderInterface, StructuredLlmOutputResult } from '../../interfaces/structured-llm-provider.interface';

/**
 * Adapter simulado para tests y entorno sin proveedor. Devuelve una propuesta
 * sintácticamente válida pero CON exerciseId=0 para que el validator la rechace
 * por allowlist cuando se testere el flujo completo; los tests inyectan payloads
 * concretos cuando necesitan éxito. No se usa como fuente de verdad.
 */
export class MockStructuredAdapter implements StructuredLlmProviderInterface {
  readonly provider = 'mock';
  readonly model: string;

  constructor(config: { model: string; timeoutMs: number }) {
    this.model = config.model;
  }

  async generateStructuredOutput(params: {
    readonly prompt: string;
    readonly jsonSchema: object;
    readonly schemaVersion: string;
  }): Promise<StructuredLlmOutputResult> {
    // Permite inyección controlada para tests vía prompt marcador __ROUTINE_PROPOSAL__.
    const marker = params.prompt.match(/__ROUTINE_PROPOSAL__(\{.*?\})/s);
    const data = marker ? JSON.parse(marker[1]) : undefined;

    if (!data) {
      throw new RoutineLlmError('unavailable', 'MockStructuredAdapter sin propuesta inyectada.', {
        retryable: false,
        manualFormRecommended: true,
      });
    }

    return {
      data,
      providerMetadata: {
        provider: this.provider,
        model: this.model,
        generatedAt: new Date().toISOString(),
        adapterVersion: ROUTINE_LLM_ADAPTER_VERSION,
      },
    };
  }
}
