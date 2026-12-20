import { Proposal } from './proposal';

export interface ConversationMessage {
  readonly id: string;
  readonly role: 'user' | 'assistant';
  readonly text: string;
  readonly createdAt: string;
}

export interface ConfirmationRecord {
  readonly sentAt: string;
  readonly proposalIds: string[];
  status: 'SENT' | 'ERROR';
  readonly coreResult?: {
    readonly statusCode?: number;
    readonly detail?: string;
    readonly sentAt?: string;
  };
}

export interface Conversation {
  readonly conversationId: string;
  readonly userId: string;
  readonly createdAt: string;
  updatedAt: string;
  readonly expiresAt: string;
  messages: ConversationMessage[];
  proposals: Proposal[];
  confirmation?: ConfirmationRecord;
}
