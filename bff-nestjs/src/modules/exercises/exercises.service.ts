import { HttpService } from '@nestjs/axios';
import { BadGatewayException, HttpException, Injectable } from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import {
  ExerciseCatalogPageResponseDto,
  ExerciseDetailResponseDto,
  ListExercisesQueryDto,
} from './exercises.dto';

export interface ExerciseActorContext {
  userId: string;
  role: string;
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Parámetros de consulta inválidos',
  401: 'No autorizado',
  403: 'Acceso denegado',
  404: 'Ejercicio o usuario no encontrado',
};

@Injectable()
export class ExercisesService {
  constructor(private readonly http: HttpService) {}

  // Regla HU-009: el BFF nunca altera ni omite las reglas de elegibilidad/contraindicaciones
  // calculadas determinísticamente por el Core.
  listExercises(
    actor: ExerciseActorContext,
    query: ListExercisesQueryDto,
  ): Promise<ExerciseCatalogPageResponseDto> {
    const params: Record<string, string | number> = {};
    if (query.q !== undefined && query.q.trim().length > 0) params.q = query.q.trim();
    if (query.muscleGroup !== undefined && query.muscleGroup.trim().length > 0) {
      params.muscleGroup = query.muscleGroup.trim();
    }
    if (query.difficulty !== undefined) params.difficulty = query.difficulty;
    if (query.equipment !== undefined && query.equipment.trim().length > 0) {
      params.equipment = query.equipment.trim();
    }
    if (query.environment !== undefined) params.environment = query.environment;
    if (query.eligibility !== undefined) params.eligibility = query.eligibility;
    if (query.page !== undefined) params.page = query.page;
    if (query.size !== undefined) params.size = query.size;

    return this.execute(() =>
      this.http.get<ExerciseCatalogPageResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/exercises`,
        {
          headers: this.actorHeaders(actor),
          params,
        },
      ),
    );
  }

  getExerciseDetail(actor: ExerciseActorContext, exerciseId: number): Promise<ExerciseDetailResponseDto> {
    return this.execute(() =>
      this.http.get<ExerciseDetailResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/exercises/${exerciseId}`,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  private actorHeaders(actor: ExerciseActorContext): Record<string, string> {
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
      throw new BadGatewayException('Servicio de catálogo de ejercicios no disponible');
    }
  }
}
