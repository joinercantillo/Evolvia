import { z } from 'zod';
import {
  ProfileProposalOutputSchema,
  LlmProposalItemSchema,
  ProposalStatusLlm,
  type ProfileProposalOutput,
} from './profile-proposal.schema';

const baseProposal = {
  proposalId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  entity: 'USUARIO' as const,
  attribute: 'nombre',
  value: 'Juan',
  dataType: 'string' as const,
  evidence: 'El usuario dijo "me llamo Juan".',
  status: 'PENDING' as const,
  clarificationRequired: false,
};

describe('HU-014 / JSON Schema de propuestas', () => {
  it('acepta una salida valida del proveedor LLM', () => {
    const result = ProfileProposalOutputSchema.safeParse({
      schemaVersion: '1.0.0',
      conversationId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
      proposals: [baseProposal],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.schemaVersion).toBe('1.0.0');
      expect(result.data.proposals[0].status).toBe('PENDING');
    }
  });

  it('rechaza propiedades adicionales (estricto)', () => {
    const result = LlmProposalItemSchema.safeParse({ ...baseProposal, campoExtra: 'x' });
    expect(result.success).toBe(false);
  });

  it('rechaza schemaVersion incorrecto', () => {
    const result = ProfileProposalOutputSchema.safeParse({
      ...baseOutput(),
      schemaVersion: '2.0.0',
    });
    expect(result.success).toBe(false);
  });

  it('rechaza conversationId que no es uuid', () => {
    const result = ProfileProposalOutputSchema.safeParse({
      ...baseOutput(),
      conversationId: 'no-es-un-uuid',
    });
    expect(result.success).toBe(false);
  });

  it('solo permite PENDING y NEEDS_CLARIFICATION en la salida del LLM', () => {
    const ok = LlmProposalItemSchema.safeParse({ ...baseProposal, status: 'NEEDS_CLARIFICATION' });
    expect(ok.success).toBe(true);
    const bad = LlmProposalItemSchema.safeParse({ ...baseProposal, status: 'CONFIRMED' });
    expect(bad.success).toBe(false);
    const bad2 = LlmProposalItemSchema.safeParse({ ...baseProposal, status: 'REJECTED' });
    expect(bad2.success).toBe(false);
  });

  it('rechaza estado desconocido', () => {
    expect(ProposalStatusLlm).not.toContain('CONFIRMED');
    expect(ProposalStatusLlm).not.toContain('REJECTED');
  });

  it('requiere evidence no vacia', () => {
    const result = LlmProposalItemSchema.safeParse({ ...baseProposal, evidence: '' });
    expect(result.success).toBe(false);
  });

  it('requiere proposalId uuid', () => {
    const result = LlmProposalItemSchema.safeParse({ ...baseProposal, proposalId: 'no-uuid' });
    expect(result.success).toBe(false);
  });

  it('valida dataType y limita confianza entre 0 y 1', () => {
    const badType = LlmProposalItemSchema.safeParse({ ...baseProposal, dataType: 'entero' as any });
    expect(badType.success).toBe(false);
    const badConf = LlmProposalItemSchema.safeParse({ ...baseProposal, confidence: 1.5 });
    expect(badConf.success).toBe(false);
    const badConf2 = LlmProposalItemSchema.safeParse({ ...baseProposal, confidence: -0.1 });
    expect(badConf2.success).toBe(false);
  });

  it('limita el arreglo de propuestas a 50', () => {
    const result = ProfileProposalOutputSchema.safeParse({
      ...baseOutput(),
      proposals: Array(51).fill(baseProposal),
    });
    expect(result.success).toBe(false);
  });

  it('infere el tipo de salida', () => {
    const output: ProfileProposalOutput = {
      schemaVersion: '1.0.0',
      conversationId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
      proposals: [baseProposal],
    };
    expect(output.proposals[0].entity).toBe('USUARIO');
  });
});

function baseOutput() {
  return {
    schemaVersion: '1.0.0',
    conversationId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
    proposals: [baseProposal],
  } as unknown as Record<string, unknown>;
}
