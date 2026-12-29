import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmergencyService } from './emergency.service';
import { EmergencyGateway } from './emergency.gateway';
import * as crypto from 'crypto';

const NOW = () => new Date().toISOString();

const SYSTEM_ACTOR_ID = 'system';

/**
 * Orquesta el flujo de emergencia entre NestJS, Core y WebSocket.
 *
 * Responsabilidades:
 * 1. Recibir el reporte de emergencia del atleta.
 * 2. Persistir el evento en Core (único propietario de PostgreSQL).
 * 3. Identificar al entrenador autorizado (delegado a HU-015/HU-014 cuando existan).
 * 4. Enviar la alerta WebSocket al entrenador conectado.
 * 5. Gestionar reintentos y estados de entrega.
 * 6. Informar al atleta del estado sin prometer atención humana.
 *
 * Diseñado desacoplado: si Core o el servicio de entrenador no están disponibles,
 * informa explícitamente sin devolver éxitos ficticios.
 */
@Injectable()
export class EmergencyOrchestrator {
  private readonly logger = new Logger(EmergencyOrchestrator.name);

  constructor(
    private readonly emergencyService: EmergencyService,
    private readonly gateway: EmergencyGateway,
  ) {}

  async handleEmergencyReport(
    userId: string,
    type: 'DOLORE' | 'EMERGENCIA',
    sessionId?: number,
    idempotencyKey?: string,
  ) {
    const key = idempotencyKey?.trim() || `emergency:${userId}:${Date.now()}:${crypto.randomUUID()}`;

    // 1. Persistir en Core
    const event = await this.emergencyService.createEmergencyEvent(userId, {
      type,
      sessionId: sessionId ?? undefined,
      idempotencyKey: key,
    });

    let deliveryStatus = event.deliveryStatus;

    // 2. Si existe entrenador asignado en el evento, disparar notificación WebSocket
    if (event.trainerDestinationId) {
      const notified = await this.notifyTrainer(
        String(event.trainerDestinationId),
        event.id,
        event.userId,
        event.type,
      );
      deliveryStatus = notified.deliveryStatus;
    }

    this.logger.log(
      `Evento de emergencia creado: id=${event.id}, userId=${event.userId}, type=${event.type}, deliveryStatus=${deliveryStatus}`,
    );

    return {
      eventId: event.id,
      status: event.status,
      deliveryStatus,
      message:
        deliveryStatus === 'SENT'
          ? 'Evento registrado y alerta enviada en tiempo real al entrenador autorizado.'
          : deliveryStatus === 'PENDING_DELIVERY'
            ? 'Evento registrado. La alerta será entregada al entrenador autorizado cuando esté conectado.'
            : 'Evento registrado.',
      trainerMayNotRespond: true,
      protocol: this.emergencyService.getStaticProtocol(),
    };
  }

  async notifyTrainer(
    trainerId: string,
    eventId: number,
    userId: number,
    type: string,
  ) {
    const isConnected = this.gateway.isTrainerConnected(trainerId);

    this.gateway.sendTrainerAlert(trainerId, {
      eventId,
      userId,
      type,
      status: isConnected ? 'SENT' : 'PENDING_DELIVERY',
      deliveryStatus: isConnected ? 'SENT' : 'PENDING_DELIVERY',
      timestamp: NOW(),
    });

    // Actualizar estado de entrega en Core (operación del sistema)
    await this.emergencyService.updateDeliveryStatus(
      {
        eventId,
        deliveryStatus: isConnected ? 'SENT' : 'PENDING_DELIVERY',
        trainerDestinationId: Number(trainerId),
      },
      SYSTEM_ACTOR_ID,
    );

    return {
      eventId,
      trainerId,
      trainerConnected: isConnected,
      deliveryStatus: isConnected ? 'SENT' : 'PENDING_DELIVERY',
    };
  }

  getProtocol() {
    return this.emergencyService.getStaticProtocol();
  }
}
