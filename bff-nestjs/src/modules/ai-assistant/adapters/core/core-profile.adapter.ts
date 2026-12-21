import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { isAxiosError } from 'axios';
import { AI_ASSISTANT_ADAPTER_VERSION, AI_ASSISTANT_SCHEMA_VERSION } from '../../schemas/schema-version';
import { Proposal } from '../../interfaces/proposal';
import { CoreAdapterException } from '../../exceptions/ai-assistant.exceptions';

/**
 * Adapter HTTP desacoplado hacia Spring Boot Core.
 *
 * NOTA: el endpoint `POST /internal/profile/confirmations` es un CONTRATO
 * PROPUESTO y pendiente de implementacion y validacion por el equipo Core.
 * No se asume que exista; si Core no responde, se comunica un error controlado
 * y nunca se devuelve exito ficticio.
 *
 * Envia unicamente propuestas con estado CONFIRMED. Mantiene separacion entre
 * DTO del BFF y DTO del Core. Gestiona idempotencia mediante la cabecera
 * Idempotency-Key.
 */
@Injectable()
export class CoreProfileAdapter {
  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  async sendConfirmations(params: {
    readonly userId: string;
    readonly conversationId: string;
    readonly proposals: Proposal[];
    readonly idempotencyKey: string;
  }): Promise<{
    readonly status: 'SENT' | 'ERROR';
    readonly statusCode?: number;
    readonly detail: string;
    readonly sentAt: string;
  }> {
    const confirmed = params.proposals.filter((p) => p.status === 'CONFIRMED');
    if (confirmed.length === 0) {
      return { status: 'SENT', statusCode: undefined, detail: 'No hay propuestas confirmadas para enviar.', sentAt: new Date().toISOString() };
    }

    const body = {
      userId: params.userId,
      conversationId: params.conversationId,
      schemaVersion: AI_ASSISTANT_SCHEMA_VERSION,
      adapterVersion: AI_ASSISTANT_ADAPTER_VERSION,
      proposals: confirmed.map((p) => ({
        proposalId: p.proposalId,
        entity: p.entity,
        attribute: p.attribute,
        value: p.value,
        dataType: p.dataType,
        evidence: p.evidence,
        confirmedAt: p.confirmedAt,
      })),
    };

    try {
      const response = await firstValueFrom(
        this.http.post('/internal/profile/confirmations', body, {
          headers: {
            'X-Internal-API-Key': this.config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
            'Idempotency-Key': params.idempotencyKey,
          },
        }),
      );

      return {
        status: 'SENT',
        statusCode: response.status,
        detail: 'Confirmaciones enviadas al Core.',
        sentAt: new Date().toISOString(),
      };
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status;
        const detail = status ? `Core respondio ${status}: ${error.message}` : `Core no disponible: ${error.message}`;
        throw new CoreAdapterException(detail, status !== undefined && status >= 500);
      }
      throw new CoreAdapterException(`Error inesperado comunicandose con Core: ${(error as Error)?.message ?? error}`, true);
    }
  }
}
