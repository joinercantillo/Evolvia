import { Injectable } from '@nestjs/common';
import { ConversationStore, ConversationStoreError } from '../store/conversation-store';
import { ExtractionService } from './extraction.service';
import { Conversation } from '../interfaces/conversation';
import { Proposal } from '../interfaces/proposal';
import {
  ConversationNotFoundException,
  ConversationAccessDeniedException,
} from '../exceptions/ai-assistant.exceptions';

/**
 * Gestion del ciclo de vida de conversaciones: creacion, envio de mensajes,
 * recuperacion y pertenencia al usuario autenticado.
 */
@Injectable()
export class ConversationService {
  constructor(private readonly store: ConversationStore, private readonly extraction: ExtractionService) {}

  async createConversation(userId: string, initialMessage?: string) {
    const conversation = this.store.create(userId);
    if (initialMessage && initialMessage.trim()) {
      return this.sendMessage(conversation.conversationId, userId, initialMessage);
    }
    return this.toView(conversation);
  }

  async sendMessage(conversationId: string, userId: string, message: string) {
    this.getOrFail(conversationId, userId);
    this.store.appendMessage(conversationId, userId, 'user', message);

    const conversation = this.getOrFail(conversationId, userId);
    const history = conversation.messages.slice(-10).map((m) => m.text);

    const result = await this.extraction.extract({
      conversationId,
      userMessage: message,
      conversationHistory: history,
    });

    this.store.saveProposals(conversationId, userId, result.proposals);

    const updated = this.getOrFail(conversationId, userId);
    return this.toView(updated, result.manualFormRecommended);
  }

  getConversation(conversationId: string, userId: string) {
    const conversation = this.getOrFail(conversationId, userId);
    return this.toView(conversation);
  }

  private getOrFail(conversationId: string, userId: string): Conversation {
    try {
      return this.store.get(conversationId, userId);
    } catch (error) {
      if (error instanceof ConversationStoreError) {
        if (error.kind === 'access_denied') throw new ConversationAccessDeniedException();
        throw new ConversationNotFoundException(conversationId);
      }
      throw error;
    }
  }

  private toView(conversation: Conversation, manualFormRecommended?: boolean) {
    return {
      conversationId: conversation.conversationId,
      userId: conversation.userId,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      expiresAt: conversation.expiresAt,
      messages: conversation.messages.map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        createdAt: m.createdAt,
      })),
      proposals: conversation.proposals.map((p) => this.proposalView(p)),
      confirmation: conversation.confirmation,
      manualFormRecommended: manualFormRecommended === true,
    };
  }

  private proposalView(p: Proposal) {
    return {
      proposalId: p.proposalId,
      entity: p.entity,
      attribute: p.attribute,
      value: p.value,
      dataType: p.dataType,
      evidence: p.evidence,
      status: p.status,
      clarificationRequired: p.clarificationRequired,
      clarificationQuestion: p.clarificationQuestion,
      confidence: p.confidence,
      providerMetadata: p.providerMetadata,
      createdAt: p.createdAt,
      confirmedAt: p.confirmedAt,
    };
  }
}
