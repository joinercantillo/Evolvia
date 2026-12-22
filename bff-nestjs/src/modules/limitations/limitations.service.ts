import { HttpService } from '@nestjs/axios';
import { BadGatewayException, HttpException, Injectable } from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import {
  ContraindicationListResponseDto,
  ContraindicationResponseDto,
  CreateContraindicationDto,
  CreateLimitationDto,
  LimitationListResponseDto,
  LimitationMutationResponseDto,
  ListContraindicationsQueryDto,
  SafeExercisesResponseDto,
  UpdateLimitationDto,
} from './limitations.dto';

export interface ActorContext {
  userId: string;
  role: string;
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Datos inválidos',
  401: 'No autorizado',
  403: 'Acceso denegado',
  404: 'Recurso no encontrado',
  409: 'Conflicto de integridad',
};

@Injectable()
export class LimitationsService {
  constructor(private readonly http: HttpService) {}

  createLimitation(actor: ActorContext, dto: CreateLimitationDto): Promise<LimitationMutationResponseDto> {
    return this.execute(() =>
      this.http.post<LimitationMutationResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/limitations`,
        dto,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  listLimitations(actor: ActorContext, status?: string): Promise<LimitationListResponseDto> {
    return this.execute(() =>
      this.http.get<LimitationListResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/limitations`,
        {
          headers: this.actorHeaders(actor),
          params: status ? { status } : undefined,
        },
      ),
    );
  }

  updateLimitation(
    actor: ActorContext,
    limitationId: number,
    dto: UpdateLimitationDto,
  ): Promise<LimitationMutationResponseDto> {
    return this.execute(() =>
      this.http.patch<LimitationMutationResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/limitations/${limitationId}`,
        dto,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  // Regla de seguridad HU-007: el BFF devuelve íntegra la allowlist calculada por el Core
  // sin modificarla, filtrarla ni saltarla.
  getSafeExercises(actor: ActorContext): Promise<SafeExercisesResponseDto> {
    return this.execute(() =>
      this.http.get<SafeExercisesResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/safe-exercises`,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  createContraindication(
    actor: ActorContext,
    dto: CreateContraindicationDto,
  ): Promise<ContraindicationResponseDto> {
    return this.execute(() =>
      this.http.post<ContraindicationResponseDto>('/internal/contraindications', dto, {
        headers: this.actorHeaders(actor),
      }),
    );
  }

  listContraindications(
    actor: ActorContext,
    query: ListContraindicationsQueryDto,
  ): Promise<ContraindicationListResponseDto> {
    const params: Record<string, number> = {};
    if (query.limitationId !== undefined) params.limitationId = query.limitationId;
    if (query.exerciseId !== undefined) params.exerciseId = query.exerciseId;

    return this.execute(() =>
      this.http.get<ContraindicationListResponseDto>('/internal/contraindications', {
        headers: this.actorHeaders(actor),
        params,
      }),
    );
  }

  private actorHeaders(actor: ActorContext): Record<string, string> {
    return {
      'X-Actor-User-Id': String(actor.userId),
      'X-Actor-Role': actor.role,
    };
  }

  private async execute<T>(request: () => ReturnType<HttpService['get']>): Promise<T> {
    try {
      const res = await firstValueFrom(request());
      return res.data as T;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status ?? 0;
        if (FALLBACK_MESSAGES[status]) {
          const coreMessage =
            typeof error.response?.data?.message === 'string'
              ? error.response.data.message
              : FALLBACK_MESSAGES[status];
          throw new HttpException(coreMessage, status);
        }
      }
      throw new BadGatewayException('Servicio de limitaciones no disponible');
    }
  }
}
