import { BadGatewayException, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

/**
 * El proveedor LLM no pudo producir una respuesta valida. Angular debe activar
 * el formulario manual alternativo. El estado previo valido de la conversacion
 * se conserva.
 */
export class ManualFormRecommendedException extends BadRequestException {
  readonly manualFormRecommended = true;

  constructor(reason: string) {
    super({
      statusCode: 400,
      message: 'El asistente no pudo extraer los datos. Se recomienda el formulario manual.',
      reason,
      manualFormRecommended: true,
    });
  }
}

export class ConversationNotFoundException extends NotFoundException {
  constructor(conversationId: string) {
    super({
      statusCode: 404,
      message: 'Conversacion no encontrada o expirada.',
      conversationId,
    });
  }
}

export class ConversationAccessDeniedException extends ForbiddenException {
  constructor() {
    super({
      statusCode: 403,
      message: 'No tienes acceso a esta conversacion.',
    });
  }
}

export class ProposalNotFoundException extends NotFoundException {
  constructor(proposalId: string) {
    super({
      statusCode: 404,
      message: 'Propuesta no encontrada.',
      proposalId,
    });
  }
}

export class ProposalTransitionException extends BadRequestException {
  constructor(message: string) {
    super({
      statusCode: 400,
      message,
    });
  }
}

/**
 * El adaptador de Core no pudo completar el envio de confirmaciones.
 * No se devuelve exito ficticio; la operacion puede reintentarse.
 */
export class CoreAdapterException extends BadGatewayException {
  constructor(detail: string, public readonly retryable: boolean = true) {
    super({
      statusCode: 502,
      message: 'No fue posible enviar los datos confirmados al Core.',
      detail,
      retryable,
    });
  }
}
