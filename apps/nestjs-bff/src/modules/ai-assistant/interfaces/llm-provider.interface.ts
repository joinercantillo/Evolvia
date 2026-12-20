import { LlmProposalItem, ProposalStatusLlm } from '../schemas/profile-proposal.schema';

export interface LlmProviderInterface {
  readonly provider: string;
  readonly model: string;
  extract(params: LlmExtractParams): Promise<LlmExtractResult>;
}

export interface LlmExtractParams {
  readonly conversationId: string;
  /** Prompt completo ya construido (sistema + instruccion de esquema + historial + mensaje del usuario). */
  readonly prompt: string;
  readonly schemaVersion: string;
}

export interface LlmExtractResult {
  readonly schemaVersion: string;
  readonly conversationId: string;
  readonly proposals: LlmProposalItem[];
  readonly manualFormRecommended?: boolean;
  readonly providerMetadata?: {
    readonly provider: string;
    readonly model: string;
    readonly extractedAt: string;
    readonly adapterVersion: string;
  };
}

export class LlmProviderError extends Error {
  readonly code: 'timeout' | 'unavailable' | 'invalid-json' | 'invalid-schema' | 'missing-key' | 'unexpected';
  readonly retryable: boolean;
  readonly manualFormRecommended: boolean;

  constructor(
    code: LlmProviderError['code'],
    message: string,
    options?: { retryable?: boolean; manualFormRecommended?: boolean },
  ) {
    super(message);
    this.name = 'LlmProviderError';
    this.code = code;
    this.retryable = options?.retryable ?? true;
    this.manualFormRecommended = options?.manualFormRecommended ?? true;
  }
}
