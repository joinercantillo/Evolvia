import { Injectable } from '@nestjs/common';
import { ConversationStore, ConversationStoreError } from '../store/conversation-store';
import { validateDerAttributeValue } from '../schemas/der-catalog';
import { ProposalTransitionException, ProposalNotFoundException } from '../exceptions/ai-assistant.exceptions';
import { Proposal } from '../interfaces/proposal';
import { ConversationNotFoundException, ConversationAccessDeniedException } from '../exceptions/ai-assistant.exceptions';

const NOW = () => new Date().toISOString();

/**
 * Ciclo de vida individual de cada propuesta:
 * edicion (vuelve a PENDING), confirmacion individual y descarte individual.
 * Ninguna de estas operaciones persiste en Core; solo cambian el estado temporal.
 */
@Injectable()
export class ProposalService {
  constructor(private readonly store: ConversationStore) {}

  private getOrFail(conversationId: string, userId: string) {
    try {
      return this.store.getConversation(conversationId, userId);
    } catch (error) {
      if (error instanceof ConversationStoreError) {
        if (error.kind === 'access_denied') throw new ConversationAccessDeniedException();
        throw new ConversationNotFoundException(conversationId);
      }
      throw error;
    }
  }

  editProposal(conversationId: string, userId: string, proposalId: string, value: unknown): Proposal {
    this.getOrFail(conversationId, userId);
    const proposal = this.store.findProposal(conversationId, userId, proposalId);
    if (!proposal) throw new ProposalNotFoundException(proposalId);
    if (proposal.status === 'REJECTED') {
      throw new ProposalTransitionException('No se puede editar un dato descartado.');
    }

    const validation = validateDerAttributeValue(proposal.entity, proposal.attribute, value);
    if (!validation.ok) {
      throw new ProposalTransitionException(validation.reason ?? 'Valor invalido.');
    }

    // Editar un dato ya confirmado lo devuelve a PENDING: nunca se modifica en silencio.
    this.store.updateProposal(conversationId, userId, proposalId, {
      value,
      status: 'PENDING',
      confirmedAt: undefined,
    });
    return this.store.findProposal(conversationId, userId, proposalId)!;
  }

  confirmProposal(conversationId: string, userId: string, proposalId: string): Proposal {
    this.getOrFail(conversationId, userId);
    const proposal = this.store.findProposal(conversationId, userId, proposalId);
    if (!proposal) throw new ProposalNotFoundException(proposalId);
    if (proposal.status !== 'PENDING') {
      throw new ProposalTransitionException('Solo propuestas con estado PENDING pueden confirmarse.');
    }

    this.store.updateProposal(conversationId, userId, proposalId, {
      status: 'CONFIRMED',
      confirmedAt: NOW(),
    });
    return this.store.findProposal(conversationId, userId, proposalId)!;
  }

  discardProposal(conversationId: string, userId: string, proposalId: string): Proposal {
    this.getOrFail(conversationId, userId);
    const proposal = this.store.findProposal(conversationId, userId, proposalId);
    if (!proposal) throw new ProposalNotFoundException(proposalId);

    this.store.updateProposal(conversationId, userId, proposalId, { status: 'REJECTED' });
    return this.store.findProposal(conversationId, userId, proposalId)!;
  }
}
