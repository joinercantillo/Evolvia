import { z } from 'zod';
import { AI_ASSISTANT_SCHEMA_VERSION } from './schema-version';

/**
 * Estados permitidos de una propuesta en la salida del proveedor LLM.
 * El LLM solo puede emitir PENDING o NEEDS_CLARIFICATION.
 * CONFIRMED y REJECTED son transiciones gestionadas exclusivamente por el
 * usuario a traves del BFF (nunca por el LLM).
 */
export const ProposalStatusLlm = ['PENDING', 'NEEDS_CLARIFICATION'] as const;
export type ProposalStatusLlm = (typeof ProposalStatusLlm)[number];

/** Estados completos del ciclo de vida de una propuesta (gestionados por NestJS). */
export const ProposalStatus = ['PENDING', 'NEEDS_CLARIFICATION', 'CONFIRMED', 'REJECTED'] as const;
export type ProposalStatus = (typeof ProposalStatus)[number];

export const LlmProposalItemSchema = z.object({
  proposalId: z.string().uuid(),
  entity: z.enum([
    'USUARIO',
    'PERFIL_FISICO',
    'OBJETIVO',
    'MEDICION_ANTROPOMETRICA',
    'LIMITACION',
    'REGISTRO_PROGRESO',
  ]),
  attribute: z.string().min(1).max(100),
  value: z.unknown(),
  dataType: z.enum(['string', 'number', 'date', 'boolean']),
  evidence: z.string().min(1).max(2000),
  status: z.enum(ProposalStatusLlm),
  clarificationRequired: z.boolean(),
  clarificationQuestion: z.string().max(500).optional(),
  confidence: z.number().min(0).max(1).optional(),
  providerMetadata: z
    .object({
      provider: z.string().min(1),
      model: z.string().min(1),
      extractedAt: z.string().datetime(),
      adapterVersion: z.string().min(1),
    })
    .optional(),
}).strict();

export const ProfileProposalOutputSchema = z.object({
  schemaVersion: z.literal(AI_ASSISTANT_SCHEMA_VERSION),
  conversationId: z.string().uuid(),
  proposals: z.array(LlmProposalItemSchema).max(50),
  manualFormRecommended: z.boolean().optional(),
  providerMetadata: z
    .object({
      provider: z.string().min(1),
      model: z.string().min(1),
      extractedAt: z.string().datetime(),
      adapterVersion: z.string().min(1),
    })
    .optional(),
}).strict();

export type ProfileProposalOutput = z.infer<typeof ProfileProposalOutputSchema>;
export type LlmProposalItem = z.infer<typeof LlmProposalItemSchema>;
