import { Injectable } from '@nestjs/common';
import { ConversationStore, ConversationStoreError } from '../store/conversation-store';
import { CoreProfileAdapter } from '../adapters/core/core-profile.adapter';
import { CoreAdapterException } from '../exceptions/ai-assistant.exceptions';
import { ConversationNotFoundException, ConversationAccessDeniedException } from '../exceptions/ai-assistant.exceptions';

const NOW = () => new Date().toISOString();

/**
 * Envío final y EXPLICITO de datos confirmados al Core.
 * Solo propuestas CONFIRMED son candidatas. PENDING, NEEDS_CLARIFICATION y
 * REJECTED nunca se envian. La operacion es separada de la confirmacion
 * individual y no provoca persistencia por si sola: Core valida y persiste.
 * Gestiona idempotencia para evitar reenvíos duplicados.
 */
@Injectable()
export class ConfirmationService {
  constructor(private readonly store: ConversationStore, private readonly adapter: CoreProfileAdapter) {}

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

  async sendConfirmed(conversationId: string, userId: string) {
    const conversation = this.getOrFail(conversationId, userId);

    const confirmed = conversation.proposals.filter((p) => p.status === 'CONFIRMED');
    if (confirmed.length === 0) {
      return {
        sent: 0,
        status: 'SENT' as const,
        proposalIds: [],
        message: 'No hay propuestas confirmadas para enviar al Core.',
      };
    }

    const currentIds = confirmed.map((p) => p.proposalId).sort().join(',');

    // Idempotencia: si estas mismas propuestas ya fueron enviadas y Core
    // respondio SENT, no se duplica el envio.
    const prev = conversation.confirmation;
    if (prev && prev.status === 'SENT' && prev.proposalIds.sort().join(',') === currentIds) {
      return {
        sent: prev.proposalIds.length,
        status: 'SENT' as const,
        proposalIds: prev.proposalIds,
        coreResult: prev.coreResult,
        message: 'Las confirmaciones ya fueron enviadas al Core (idempotente).',
      };
    }

    const idempotencyKey = `confirm:${conversationId}:${currentIds}`;
    let result: { readonly status: 'SENT' | 'ERROR'; readonly statusCode?: number; readonly detail: string; readonly sentAt: string };

    try {
      result = await this.adapter.sendConfirmations({
        userId,
        conversationId,
        proposals: confirmed,
        idempotencyKey,
      });
    } catch (error) {
      if (error instanceof CoreAdapterException) {
        const response = error.getResponse() as { statusCode?: number; detail?: string } | undefined;
        this.store.setConfirmation(conversationId, userId, {
          sentAt: NOW(),
          proposalIds: confirmed.map((p) => p.proposalId),
          status: 'ERROR',
          coreResult: {
            statusCode: response?.statusCode,
            detail: error.message,
            sentAt: NOW(),
          },
        });
        // Error controlado: Core no confirmo, no se reporta exito ficticio.
        throw error;
      }
      throw error;
    }

    // Se marca como enviado solo despues de que Core respondio con exito.
    // Esto no significa persistencia: Core es el unico dueno de PostgreSQL.
    for (const p of confirmed) {
      this.store.updateProposal(conversationId, userId, p.proposalId, {
        sentToCoreAt: result.sentAt,
        coreResult: {
          status: 'SENT',
          statusCode: result.statusCode,
          detail: result.detail,
          sentAt: result.sentAt,
        },
      });
    }

    this.store.setConfirmation(conversationId, userId, {
      sentAt: result.sentAt,
      proposalIds: confirmed.map((p) => p.proposalId),
      status: 'SENT',
      coreResult: {
        statusCode: result.statusCode,
        detail: result.detail,
        sentAt: result.sentAt,
      },
    });

    return {
      sent: confirmed.length,
      status: 'SENT' as const,
      proposalIds: confirmed.map((p) => p.proposalId),
      coreResult: {
        statusCode: result.statusCode,
        detail: result.detail,
        sentAt: result.sentAt,
      },
      message: 'Datos confirmados enviados al Core. Core validara y persistiara bajo sus reglas.',
    };
  }
}
