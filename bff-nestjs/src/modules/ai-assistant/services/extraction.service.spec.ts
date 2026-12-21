import { LlmProviderError, LlmProviderInterface, LlmExtractResult } from '../interfaces/llm-provider.interface';
import { ExtractionService } from './extraction.service';
import { ManualFormRecommendedException } from '../exceptions/ai-assistant.exceptions';
import { ProfileProposalOutputSchema } from '../schemas/profile-proposal.schema';
import { LlmProviderFactory } from '../adapters/llm/llm-provider.factory';

class StubProvider implements LlmProviderInterface {
  provider = 'stub';
  model = 'stub';
  constructor(
    public output: unknown,
    public error?: Error,
  ) {}
  async extract(): Promise<LlmExtractResult> {
    if (this.error) throw this.error;
    return this.output as LlmExtractResult;
  }
}

function makeFactory(provider: LlmProviderInterface): LlmProviderFactory {
  return { create: () => provider } as unknown as LlmProviderFactory;
}

const TEST_CONVERSATION_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';

function validOutput(conversationId: string, proposals: Record<string, unknown>[] = []) {
  return {
    schemaVersion: '1.0.0',
    conversationId,
    proposals: [
      {
        proposalId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
        entity: 'USUARIO',
        attribute: 'nombre',
        value: 'Ana',
        dataType: 'string',
        evidence: 'dije Ana',
        status: 'PENDING',
        clarificationRequired: false,
        ...proposals[0],
      },
    ],
  };
}

describe('HU-014 / servicio de extraccion', () => {
  it('extrae y valida propuestas conformes al DER y al esquema', async () => {
    const provider = new StubProvider(validOutput(TEST_CONVERSATION_ID));
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    const result = await service.extract({
      conversationId: TEST_CONVERSATION_ID,
      userMessage: 'dije Ana',
      conversationHistory: [],
    });

    expect(result.proposals.length).toBe(1);
    expect(result.proposals[0].entity).toBe('USUARIO');
    expect(result.proposals[0].attribute).toBe('nombre');
    expect(result.proposals[0].value).toBe('Ana');
    expect(result.proposals[0].status).toBe('PENDING');
    expect(result.proposals[0].conversationId).toBe(TEST_CONVERSATION_ID);
    expect(result.manualFormRecommended).toBe(false);
  });

  it('rechaza entidades desconocidas del DER', async () => {
    const provider = new StubProvider({
      ...validOutput(TEST_CONVERSATION_ID),
      proposals: [{ ...validOutput(TEST_CONVERSATION_ID).proposals[0], entity: 'NO_EXISTE' as any }],
    });
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    await expect(
      service.extract({ conversationId: TEST_CONVERSATION_ID, userMessage: 'x', conversationHistory: [] }),
    ).rejects.toThrow(ManualFormRecommendedException);
  });

  it('rechaza atributos desconocidos del DER', async () => {
    const provider = new StubProvider({
      ...validOutput(TEST_CONVERSATION_ID),
      proposals: [{ ...validOutput(TEST_CONVERSATION_ID).proposals[0], attribute: 'atributo_inventado' }],
    });
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    await expect(
      service.extract({ conversationId: TEST_CONVERSATION_ID, userMessage: 'x', conversationHistory: [] }),
    ).rejects.toThrow(ManualFormRecommendedException);
  });

  it('rechaza valores fuera de rango del DER', async () => {
    const provider = new StubProvider({
      ...validOutput(TEST_CONVERSATION_ID),
      proposals: [{ ...validOutput(TEST_CONVERSATION_ID).proposals[0], entity: 'PERFIL_FISICO', attribute: 'estatura_cm', value: -5, dataType: 'number' }],
    });
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    await expect(
      service.extract({ conversationId: TEST_CONVERSATION_ID, userMessage: 'x', conversationHistory: [] }),
    ).rejects.toThrow(ManualFormRecommendedException);
  });

  it('rechaza evidencia no relacionada con el mensaje del usuario', async () => {
    const provider = new StubProvider({
      ...validOutput(TEST_CONVERSATION_ID),
      proposals: [{ ...validOutput(TEST_CONVERSATION_ID).proposals[0], evidence: 'el usuario dijo otra cosa distinta' }],
    });
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    await expect(
      service.extract({ conversationId: TEST_CONVERSATION_ID, userMessage: 'dije Ana', conversationHistory: [] }),
    ).rejects.toThrow(ManualFormRecommendedException);
  });

  it('realiza una recuperacion controlada y limitada cuando la salida es invalida', async () => {
    const provider = new StubProvider({ schemaVersion: '1.0.0', conversationId: TEST_CONVERSATION_ID, proposals: [] });
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    // proposals vacio es valido para el esquema; forzar invalido quitando schemaVersion:
    const broken = new StubProvider({ conversationId: TEST_CONVERSATION_ID, proposals: [] });
    const service2 = new ExtractionService(makeFactory(broken), {} as any);
    // El stub devuelve siempre lo mismo, por lo que la recuperacion tambien falla.
    await expect(
      service2.extract({ conversationId: TEST_CONVERSATION_ID, userMessage: 'x', conversationHistory: [] }),
    ).rejects.toThrow(ManualFormRecommendedException);
  });

  it('se recupera en el segundo intento si la salida reparada es valida', async () => {
    let calls = 0;
    const provider = new StubProvider(null as any);
    const originalExtract = provider.extract.bind(provider);
    provider.extract = async () => {
      calls += 1;
      if (calls === 1) return { schemaVersion: '1.0.0', conversationId: TEST_CONVERSATION_ID, proposals: [{ extra: 1 } as any] };
      return validOutput(TEST_CONVERSATION_ID);
    };
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    const result = await service.extract({
      conversationId: TEST_CONVERSATION_ID,
      userMessage: 'dije Ana',
      conversationHistory: [],
    });
    expect(calls).toBe(2);
    expect(result.proposals[0].attribute).toBe('nombre');
  });

  it('error del proveedor LLM dispara formulario manual recomendado', async () => {
    const provider = new StubProvider(
      null,
      new LlmProviderError('timeout', 'Tiempo de espera agotado', { retryable: true, manualFormRecommended: true }),
    );
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    await expect(
      service.extract({ conversationId: TEST_CONVERSATION_ID, userMessage: 'x', conversationHistory: [] }),
    ).rejects.toThrow(ManualFormRecommendedException);
  });

  it('clave de proveedor ausente no es reintentable y recomienda formulario manual', async () => {
    const provider = new StubProvider(
      null,
      new LlmProviderError('missing-key', 'sin clave', { retryable: false, manualFormRecommended: true }),
    );
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    await expect(
      service.extract({ conversationId: TEST_CONVERSATION_ID, userMessage: 'x', conversationHistory: [] }),
    ).rejects.toThrow(ManualFormRecommendedException);
  });

  it('propagacion manualFormRecommended del proveedor', async () => {
    const provider = new StubProvider({ ...validOutput(TEST_CONVERSATION_ID), manualFormRecommended: true });
    const service = new ExtractionService(makeFactory(provider), { get: () => undefined } as any);

    const result = await service.extract({
      conversationId: TEST_CONVERSATION_ID,
      userMessage: 'dije Ana',
      conversationHistory: [],
    });
    expect(result.manualFormRecommended).toBe(true);
  });
});
