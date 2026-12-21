import { MockLlmAdapter } from './mock-llm.adapter';

describe('HU-014 / adapter LLM mock (determinista)', () => {
  const adapter = new MockLlmAdapter({ model: 'mock-deterministic', timeoutMs: 5000 });

  it('no realiza llamada real a proveedor alguno', async () => {
    const result = await adapter.extract({
      conversationId: 'c1',
      prompt: 'mensaje de prueba',
      schemaVersion: '1.0.0',
    });
    expect(result.providerMetadata).toBeDefined();
    expect(result.providerMetadata!.provider).toBe('mock');
    expect(result.providerMetadata!.model).toBe('mock-deterministic');
    expect(result.providerMetadata!.adapterVersion).toBeDefined();
    expect(result.providerMetadata!.extractedAt).toBeDefined();
  });

  it('es determinista: mismo prompt produce el mismo resultado', async () => {
    const prompt = 'conversacion sobre mi perfil: me llamo Ana, mido 165 cm y peso 60 kg';
    const a = await adapter.extract({ conversationId: 'c1', prompt, schemaVersion: '1.0.0' });
    const b = await adapter.extract({ conversationId: 'c1', prompt, schemaVersion: '1.0.0' });
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('extrae datos declarados del usuario como propuestas PENDING', async () => {
    const prompt =
      'Hola, me llamo Carlos. Mido 180 cm, peso 75 kg, mi objetivo es correr un maraton y tengo dolor en la rodilla';
    const result = await adapter.extract({ conversationId: 'c1', prompt, schemaVersion: '1.0.0' });
    expect(result.proposals.length).toBeGreaterThan(0);
    for (const p of result.proposals) {
      expect(['PENDING', 'NEEDS_CLARIFICATION']).toContain(p.status);
      expect(p.evidence.length).toBeGreaterThan(0);
      if (p.status === 'PENDING') expect(p.clarificationRequired).toBe(false);
    }
  });

  it('cuando no hay datos identificables devuelve NEEDS_CLARIFICATION con pregunta', async () => {
    const result = await adapter.extract({
      conversationId: 'c1',
      prompt: 'hola, como estas?',
      schemaVersion: '1.0.0',
    });
    const needs = result.proposals.find((p) => p.status === 'NEEDS_CLARIFICATION');
    expect(needs).toBeDefined();
    expect(needs?.clarificationRequired).toBe(true);
    expect(needs?.clarificationQuestion).toBeDefined();
  });

  it('no inventa valores: cada propuesta trae evidencia del mensaje', async () => {
    const prompt = 'peso 70 kg';
    const result = await adapter.extract({ conversationId: 'c1', prompt, schemaVersion: '1.0.0' });
    const peso = result.proposals.find(
      (p) => p.entity === 'PERFIL_FISICO' && p.attribute === 'peso_kg',
    );
    expect(peso).toBeDefined();
    expect(peso?.evidence.toLowerCase()).toContain('70');
  });
});
