import { DerEntity } from '../schemas/der-catalog';
import { ProposalStatus } from '../schemas/profile-proposal.schema';

export interface ProviderMetadata {
  readonly provider: string;
  readonly model: string;
  readonly extractedAt: string;
  readonly adapterVersion: string;
}

export interface Proposal {
  readonly proposalId: string;
  readonly conversationId: string;
  readonly entity: DerEntity;
  readonly attribute: string;
  readonly value: unknown;
  readonly dataType: 'string' | 'number' | 'date' | 'boolean';
  readonly evidence: string;
  status: ProposalStatus;
  readonly clarificationRequired: boolean;
  readonly clarificationQuestion?: string;
  readonly confidence?: number;
  readonly providerMetadata?: ProviderMetadata;
  readonly createdAt: string;
  confirmedAt?: string;
  sentToCoreAt?: string;
  coreResult?: {
    readonly status: 'SENT' | 'ERROR';
    readonly statusCode?: number;
    readonly detail?: string;
    readonly sentAt?: string;
  };
}
