import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Conversation, ConversationMessage, ConfirmationRecord } from '../interfaces/conversation';
import { Proposal } from '../interfaces/proposal';

const NOW = () => new Date().toISOString();

export class ConversationStoreError extends Error {
  readonly kind: 'not_found' | 'access_denied';
  constructor(kind: 'not_found' | 'access_denied', message: string) {
    super(message);
    this.name = 'ConversationStoreError';
    this.kind = kind;
  }
}

/**
 * Almacenamiento temporal en memoria de conversaciones del asistente.
 *
 * LIMITACIONES (documentadas):
 * - Los datos se pierden al reiniciar el proceso.
 * - Con varias instancias (escalado horizontal) cada instancia tiene su propio
 *   almacenamiento; no se comparten conversaciones entre instancias.
 * - No es persistencia permanente: Spring Boot es el unico dueno de PostgreSQL.
 *
 * Protecciones: TTL, limpieza de expirados, limites de mensajes, de tamano de
 * mensaje y de propuestas, y tope de conversaciones concurrentes contra consumo
 * excesivo de memoria.
 */
@Injectable()
export class ConversationStore {
  private readonly conversations = new Map<string, Conversation>();
  private readonly ttlMs: number;
  private readonly maxMessageChars: number;
  private readonly maxMessages: number;
  private readonly maxProposals: number;
  private readonly maxConversations = 1000;

  constructor(config: ConfigService) {
    this.ttlMs = Number(config.get('AI_ASSISTANT_TTL_MINUTES') ?? 60) * 60_000;
    this.maxMessageChars = Number(config.get('AI_ASSISTANT_MAX_MESSAGE_CHARS') ?? 2000);
    this.maxMessages = Number(config.get('AI_ASSISTANT_MAX_MESSAGES') ?? 200);
    this.maxProposals = Number(config.get('AI_ASSISTANT_MAX_PROPOSALS') ?? 50);
  }

  create(userId: string): Conversation {
    this.evictExpired();
    if (this.conversations.size >= this.maxConversations) {
      throw new Error('Limite de conversaciones activas alcanzado. Intenta de nuevo mas tarde.');
    }
    const now = NOW();
    const conversation: Conversation = {
      conversationId: crypto.randomUUID(),
      userId,
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(Date.now() + this.ttlMs).toISOString(),
      messages: [],
      proposals: [],
    };
    this.conversations.set(conversation.conversationId, conversation);
    return conversation;
  }

  get(conversationId: string, userId: string): Conversation {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) throw new ConversationStoreError('not_found', 'Conversacion no encontrada o expirada.');
    if (conversation.userId !== userId) throw new ConversationStoreError('access_denied', 'No tienes acceso a esta conversacion.');
    if (Date.now() > Date.parse(conversation.expiresAt)) {
      this.conversations.delete(conversationId);
      throw new ConversationStoreError('not_found', 'Conversacion no encontrada o expirada.');
    }
    return conversation;
  }

  appendMessage(conversationId: string, userId: string, role: ConversationMessage['role'], text: string): void {
    const conversation = this.get(conversationId, userId);
    if (text.length > this.maxMessageChars) {
      throw new Error(`El mensaje excede los ${this.maxMessageChars} caracteres permitidos.`);
    }
    conversation.messages.push({
      id: crypto.randomUUID(),
      role,
      text,
      createdAt: NOW(),
    });
    if (conversation.messages.length > this.maxMessages) {
      conversation.messages = conversation.messages.slice(-this.maxMessages);
    }
    conversation.updatedAt = NOW();
  }

  saveProposals(conversationId: string, userId: string, proposals: Proposal[]): void {
    const conversation = this.get(conversationId, userId);
    const merged = [...conversation.proposals, ...proposals].slice(0, this.maxProposals);
    conversation.proposals = merged;
    conversation.updatedAt = NOW();
  }

  findProposal(conversationId: string, userId: string, proposalId: string): Proposal | undefined {
    const conversation = this.get(conversationId, userId);
    return conversation.proposals.find((p) => p.proposalId === proposalId);
  }

  updateProposal(
    conversationId: string,
    userId: string,
    proposalId: string,
    patch: Partial<Proposal>,
  ): Proposal | undefined {
    const conversation = this.get(conversationId, userId);
    const proposal = conversation.proposals.find((p) => p.proposalId === proposalId);
    if (!proposal) return undefined;
    Object.assign(proposal, patch);
    proposal.sentToCoreAt = undefined;
    proposal.coreResult = undefined;
    conversation.updatedAt = NOW();
    return proposal;
  }

  setConfirmation(conversationId: string, userId: string, record: ConfirmationRecord): void {
    const conversation = this.get(conversationId, userId);
    conversation.confirmation = record;
    conversation.updatedAt = NOW();
  }

  getConversation(conversationId: string, userId: string): Conversation {
    return this.get(conversationId, userId);
  }

  cleanupExpired(): number {
    let removed = 0;
    const now = Date.now();
    for (const [id, conversation] of this.conversations.entries()) {
      if (now > Date.parse(conversation.expiresAt)) {
        this.conversations.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  get size(): number {
    this.evictExpired();
    return this.conversations.size;
  }

  private evictExpired(): void {
    this.cleanupExpired();
  }
}
