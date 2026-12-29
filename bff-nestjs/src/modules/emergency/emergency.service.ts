import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { isAxiosError } from 'axios';
import {
  EmergencyCreateDto,
  EmergencyEventResponseDto,
  EmergencyDeliveryUpdateDto,
  EmergencyProtocolDto,
} from './dto/emergency.dto';
import {
  EmergencyCoreUnavailableException,
  EmergencyException,
  EmergencyNotFoundException,
  EmergencyNotAuthorizedException,
  EmergencyIntegrationNotAvailableException,
} from './exceptions/emergency.exceptions';

const NOW = () => new Date().toISOString();

/**
 * Servicio de emergencias HU-020.
 *
 * Orquesta el reporte de dolor/emergencia:
 * 1. Valida propiedad del evento (usuario autenticado).
 * 2. Persiste el evento mediante Core Spring Boot (único propietario de PostgreSQL).
 * 3. Prepara la alerta WebSocket para el entrenador autorizado.
 * 4. Gestiona idempotencia y estados de entrega.
 *
 * Diseñado desacoplado: si Core o HU-012/HU-008 no están disponibles,
 * informa explícitamente sin devolver éxitos ficticios.
 */
@Injectable()
export class EmergencyService implements OnModuleInit {
  private readonly logger = new Logger(EmergencyService.name);
  private coreAvailable = false;

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    this.coreAvailable = Boolean(this.config.get('CORE_URL'));
    this.logger.log(
      `EmergencyService inicializado. Core disponible: ${this.coreAvailable}`,
    );
  }

  async createEmergencyEvent(
    userId: string,
    dto: EmergencyCreateDto,
  ): Promise<EmergencyEventResponseDto> {
    const numericUserId = Number(userId);
    if (!numericUserId || numericUserId <= 0) {
      throw new EmergencyException('usuario_id inválido');
    }
    if (!dto.type || (dto.type !== 'DOLORE' && dto.type !== 'EMERGENCIA')) {
      throw new EmergencyException('tipo de evento inválido: DOLORE o EMERGENCIA');
    }
    if (!dto.idempotencyKey || dto.idempotencyKey.trim().length === 0) {
      throw new EmergencyException('idempotency_key obligatorio');
    }

    const idempotencyKey = dto.idempotencyKey.trim();

    if (this.coreAvailable) {
      try {
        const response = await firstValueFrom(
          this.http.post<{ id: number; userId: number; sessionId?: number; type: string; status: string; deliveryStatus: string; acknowledged: boolean; idempotencyKey: string }>(
            '/internal/emergencies',
            {
              userId: numericUserId,
              sessionId: dto.sessionId ?? null,
              type: dto.type,
              idempotencyKey,
            },
            {
              headers: {
                'X-Internal-API-Key': this.config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
                'X-Actor-User-Id': String(numericUserId),
                'X-Actor-Role': 'ATLETA',
                'Content-Type': 'application/json',
              },
            },
          ),
        );
        return this.mapToResponseDto(response.data);
      } catch (error) {
        if (isAxiosError(error)) {
          const status = error.response?.status;
          if (status === 400 && error.response?.data?.message?.includes('idempotency_key')) {
            throw new EmergencyException('Evento ya registrado con esa idempotency_key');
          }
          throw new EmergencyCoreUnavailableException(
            `Core respondió ${status ?? 'desconocido'}: ${(error as Error)?.message ?? 'desconocido'}`,
          );
        }
        throw new EmergencyCoreUnavailableException((error as Error).message ?? 'Error inesperado comunicando con Core');
      }
    }

    // Core no disponible: informar explícitamente sin éxito ficticio
    throw new EmergencyIntegrationNotAvailableException(
      'Core Spring Boot no configurado. El evento no puede persistirse hasta que el endpoint /internal/emergencias esté implementado.',
    );
  }

  async getEmergencyEvent(
    eventId: number,
    userId: string,
    role: string,
  ): Promise<EmergencyEventResponseDto> {
    const numericUserId = Number(userId);
    if (!numericUserId || numericUserId <= 0) {
      throw new EmergencyException('usuario_id inválido');
    }

    if (this.coreAvailable) {
      try {
        const response = await firstValueFrom(
          this.http.get<{ id: number; userId: number; sessionId?: number; type: string; status: string; deliveryStatus: string; acknowledged: boolean; idempotencyKey: string }>(
            `/internal/emergencies/${eventId}`,
            {
              headers: {
                'X-Internal-API-Key': this.config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
                'X-Actor-User-Id': String(numericUserId),
                'X-Actor-Role': role,
              },
            },
          ),
        );
        return this.mapToResponseDto(response.data);
      } catch (error) {
        if (isAxiosError(error)) {
          const status = error.response?.status;
          if (status === 403) {
            throw new EmergencyNotAuthorizedException('No autorizado para ver este evento de emergencia');
          }
          if (status === 404) {
            throw new EmergencyNotFoundException();
          }
          throw new EmergencyCoreUnavailableException(`Core respondió ${status ?? 'desconocido'}`);
        }
        throw error;
      }
    }

    throw new EmergencyIntegrationNotAvailableException(
      'Core Spring Boot no configurado. No se puede consultar el evento de emergencia.',
    );
  }

  async updateDeliveryStatus(
    dto: EmergencyDeliveryUpdateDto,
    actorUserId?: string | null,
  ): Promise<EmergencyEventResponseDto> {
    const isSystemActor = !actorUserId || actorUserId === 'system';
    const numericActorId = isSystemActor ? 0 : Number(actorUserId);

    if (!isSystemActor && (!numericActorId || numericActorId <= 0)) {
      throw new EmergencyException('usuario_id inválido');
    }

    if (this.coreAvailable) {
      try {
        const headers: Record<string, string> = {
          'X-Internal-API-Key': this.config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
          'Content-Type': 'application/json',
        };
        if (!isSystemActor) {
          headers['X-Actor-User-Id'] = String(numericActorId);
          headers['X-Actor-Role'] = 'ENTRENADOR';
        }

        const response = await firstValueFrom(
          this.http.post<{ id: number; userId: number; sessionId?: number; type: string; status: string; deliveryStatus: string; acknowledged: boolean; idempotencyKey: string }>(
            `/internal/emergencies/${dto.eventId}/delivery`,
            {
              eventId: dto.eventId,
              deliveryStatus: dto.deliveryStatus,
              trainerDestinationId: dto.trainerDestinationId ?? null,
            },
            { headers },
          ),
        );
        return this.mapToResponseDto(response.data);
      } catch (error) {
        if (isAxiosError(error)) {
          const status = error.response?.status;
          if (status === 403) {
            throw new EmergencyNotAuthorizedException('No autorizado para actualizar el estado de entrega');
          }
          if (status === 404) {
            throw new EmergencyNotFoundException();
          }
          throw new EmergencyCoreUnavailableException(`Core respondió ${status ?? 'desconocido'}`);
        }
        throw error;
      }
    }

    throw new EmergencyIntegrationNotAvailableException(
      'Core Spring Boot no configurado. No se puede actualizar el estado de entrega.',
    );
  }

  async acknowledgeEmergency(
    eventId: number,
    trainerId: string,
  ): Promise<EmergencyEventResponseDto> {
    const numericTrainerId = Number(trainerId);
    if (!numericTrainerId || numericTrainerId <= 0) {
      throw new EmergencyException('entrenador_id inválido');
    }

    if (this.coreAvailable) {
      try {
        const response = await firstValueFrom(
          this.http.post<{ id: number; userId: number; sessionId?: number; type: string; status: string; deliveryStatus: string; acknowledged: boolean; idempotencyKey: string }>(
            `/internal/emergencies/${eventId}/acknowledge`,
            { eventId },
            {
              headers: {
                'X-Internal-API-Key': this.config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
                'X-Actor-User-Id': String(numericTrainerId),
                'X-Actor-Role': 'ENTRENADOR',
                'Content-Type': 'application/json',
              },
            },
          ),
        );
        return this.mapToResponseDto(response.data);
      } catch (error) {
        if (isAxiosError(error)) {
          const status = error.response?.status;
          if (status === 403) {
            throw new EmergencyNotAuthorizedException('Solo el entrenador destinatario puede reconocer la recepción');
          }
          if (status === 404) {
            throw new EmergencyNotFoundException();
          }
          throw new EmergencyCoreUnavailableException(`Core respondió ${status ?? 'desconocido'}`);
        }
        throw error;
      }
    }

    throw new EmergencyIntegrationNotAvailableException(
      'Core Spring Boot no configurado. No se puede reconocer la recepción.',
    );
  }

  async resolveEmergency(
    eventId: number,
    trainerId: string,
    resolution: string,
  ): Promise<EmergencyEventResponseDto> {
    const numericTrainerId = Number(trainerId);
    if (!numericTrainerId || numericTrainerId <= 0) {
      throw new EmergencyException('entrenador_id inválido');
    }
    if (!resolution || resolution.trim().length === 0) {
      throw new EmergencyException('resolución obligatoria');
    }

    if (this.coreAvailable) {
      try {
        const response = await firstValueFrom(
          this.http.post<{ id: number; userId: number; sessionId?: number; type: string; status: string; deliveryStatus: string; acknowledged: boolean; idempotencyKey: string }>(
            `/internal/emergencies/${eventId}/resolve`,
            {
              eventId,
              trainerId: numericTrainerId,
              resolution: resolution.trim(),
            },
            {
              headers: {
                'X-Internal-API-Key': this.config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
                'X-Actor-User-Id': String(numericTrainerId),
                'X-Actor-Role': 'ENTRENADOR',
                'Content-Type': 'application/json',
              },
            },
          ),
        );
        return this.mapToResponseDto(response.data);
      } catch (error) {
        if (isAxiosError(error)) {
          const status = error.response?.status;
          if (status === 403) {
            throw new EmergencyNotAuthorizedException('No autorizado para resolver este evento');
          }
          if (status === 404) {
            throw new EmergencyNotFoundException();
          }
          throw new EmergencyCoreUnavailableException(`Core respondió ${status ?? 'desconocido'}`);
        }
        throw error;
      }
    }

    throw new EmergencyIntegrationNotAvailableException(
      'Core Spring Boot no configurado. No se puede resolver el evento.',
    );
  }

  getStaticProtocol(): EmergencyProtocolDto {
    return {
      title: 'Protocolo de seguridad — Dolor o emergencia',
      message:
        'Detén inmediatamente el ejercicio. No continúes entrenando mientras exista dolor o riesgo. ' +
        'Solicita evaluación profesional. Ante señales de alarma, contacta directamente los servicios ' +
        'de emergencia locales. No esperes a que responda el entrenador si necesitas ayuda urgente. ' +
        'EVOLVIA no brinda primeros auxilios ni diagnóstico médico.',
      steps: [
        '1. Detén inmediatamente el ejercicio.',
        '2. No reanudes el entrenamiento mientras persista el dolor o el riesgo.',
        '3. Solicita evaluación de un profesional de la salud.',
        '4. Ante señales de alarma, contacta los servicios de emergencia locales de inmediato.',
        '5. El entrenador podría no estar disponible; no demores la búsqueda de ayuda urgente esperando su respuesta.',
      ],
      contactEmergencyServices: true,
      trainerMayNotRespond: true,
    };
  }

  isCoreAvailable(): boolean {
    return this.coreAvailable;
  }

  private mapToResponseDto(data: any): EmergencyEventResponseDto {
    return {
      id: data.id,
      userId: data.userId,
      sessionId: data.sessionId ?? undefined,
      type: data.type,
      status: data.status,
      deliveryStatus: data.deliveryStatus,
      acknowledged: data.acknowledged,
      idempotencyKey: data.idempotencyKey,
      trainerDestinationId: data.trainerDestinationId ?? undefined,
    };
  }
}
