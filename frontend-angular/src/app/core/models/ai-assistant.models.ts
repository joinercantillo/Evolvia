export type ProposalStatus = 'PENDING' | 'NEEDS_CLARIFICATION' | 'CONFIRMED' | 'REJECTED';

export interface AiProposalItem {
  proposalId: string;
  entity: string;
  attribute: string;
  value: unknown;
  dataType: string;
  status: ProposalStatus;
  evidence?: string;
  clarificationQuestion?: string;
  confirmedAt?: string;
  sentToCoreAt?: string;
}

export interface AiConversationResponse {
  conversationId: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  proposals: AiProposalItem[];
  confirmation?: Record<string, unknown>;
  manualFormRecommended?: boolean;
}

export interface AiConfirmationResponse {
  sent: number;
  status: 'SENT' | 'ERROR';
  proposalIds: string[];
  coreResult?: Record<string, unknown>;
  message?: string;
}
