import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { isAxiosError } from 'axios';
import { RoutineCoreRejectedException, RoutineCoreUnavailableException } from '../../exceptions/routine-recommendation.exceptions';

export interface AllowedExerciseDto {
  exerciseId: number;
  name: string;
  muscleGroup?: string;
  difficultyLevel?: string;
}

export interface SafeExercisesResponseDto {
  userId: number;
  rulesVersion: string;
  evaluatedAt: string;
  disclaimer: string;
  activeLimitationsCount: number;
  allowedExercises: AllowedExerciseDto[];
  blockedExercises?: unknown[];
}

export interface PhysicalProfileDto {
  activityLevel?: string;
  heightCm?: number;
  weightKg?: number;
  nivel_actividad?: string;
  estatura_cm?: number;
  peso_kg?: number;
}

export interface ProfileAggregateDto {
  user?: unknown;
  physicalProfile?: PhysicalProfileDto;
  objectives?: Array<{ id: number | string; type?: string; targetValue?: number; name?: string; description?: string }>;
  onboardingCompleted?: boolean;
}

export interface LimitationItemDto {
  id: number;
  bodyZone?: string;
  description?: string;
  severity?: string;
  status?: string;
}

export interface LimitationsListDto {
  userId: number;
  disclaimer?: string;
  items: LimitationItemDto[];
}

export interface RecommendationCreateDto {
  objectiveId?: number;
  rulesVersion: string;
  limitationIds: number[];
  aiMetadata: { provider: string; model: string; schemaVersion: string };
  proposal: unknown;
}

export interface RecommendationCreateResponseDto {
  programId: number;
  validationStatus: string;
  requiresTrainerApproval: boolean;
  rulesVersion: string;
  generatedAt: string;
  aiMetadata?: { provider: string; model: string; schemaVersion: string };
  aiWarning?: string;
  recommendations?: unknown[];
  program?: { id: number; name: string; origin: string; validationStatus: string; weeksCount: number };
}

export interface RecommendationSummaryDto {
  id: number;
  programName?: string;
  weeksCount?: number;
  validationStatus: string;
  requiresTrainerApproval: boolean;
  generatedAt: string;
}

export interface RecommendationListResponseDto {
  items: RecommendationSummaryDto[];
  total: number;
}

@Injectable()
export class CoreRoutineAdapter {
  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  private headers(actorUserId: string, correlationId?: string, actorRole = 'ATLETA') {
    return {
      'X-Internal-API-Key': this.config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
      'X-Actor-User-Id': String(actorUserId),
      'X-Actor-Role': actorRole,
      ...(correlationId ? { 'X-Correlation-Id': correlationId } : {}),
    };
  }

  private handleError(error: unknown): never {
    if (isAxiosError(error)) {
      const status = error.response?.status;
      const detail = status ? `Core respondio ${status}: ${error.message}` : `Core no disponible: ${error.message}`;
      if (status && status >= 400 && status < 500) {
        const code = (error.response?.data as { errorCode?: string } | undefined)?.errorCode ?? 'CORE_ERROR';
        throw new RoutineCoreRejectedException(status, code, error.response?.data?.message ?? 'El Core rechazo la operacion.', detail);
      }
      throw new RoutineCoreUnavailableException(detail);
    }
    throw new RoutineCoreUnavailableException(`Error inesperado comunicandose con Core: ${(error as Error)?.message ?? error}`);
  }

  async getProfile(userId: number, correlationId?: string, actorRole = 'ATLETA'): Promise<ProfileAggregateDto> {
    try {
      const res = await firstValueFrom(
        this.http.get<ProfileAggregateDto>(`/internal/users/${userId}/profile`, { headers: this.headers(String(userId), correlationId, actorRole) }),
      );
      return res.data;
    } catch (e) {
      return this.handleError(e);
    }
  }

  async getActiveLimitations(userId: number, correlationId?: string, actorRole = 'ATLETA'): Promise<LimitationsListDto> {
    try {
      const res = await firstValueFrom(
        this.http.get<LimitationsListDto>(`/internal/users/${userId}/limitations`, {
          params: { status: 'ACTIVA' },
          headers: this.headers(String(userId), correlationId, actorRole),
        }),
      );
      return res.data;
    } catch (e) {
      return this.handleError(e);
    }
  }

  async getSafeExercises(userId: number, correlationId?: string, actorRole = 'ATLETA'): Promise<SafeExercisesResponseDto> {
    try {
      const res = await firstValueFrom(
        this.http.get<SafeExercisesResponseDto>(`/internal/users/${userId}/safe-exercises`, { headers: this.headers(String(userId), correlationId, actorRole) }),
      );
      return res.data;
    } catch (e) {
      return this.handleError(e);
    }
  }

  async createRecommendation(
    userId: number,
    payload: RecommendationCreateDto,
    correlationId?: string,
    actorRole = 'ATLETA',
  ): Promise<RecommendationCreateResponseDto> {
    try {
      const res = await firstValueFrom(
        this.http.post<RecommendationCreateResponseDto>(`/internal/users/${userId}/recommendations`, payload, {
          headers: this.headers(String(userId), correlationId, actorRole),
        }),
      );
      return res.data;
    } catch (e) {
      return this.handleError(e);
    }
  }

  async listRecommendations(userId: number, correlationId?: string, actorRole = 'ATLETA'): Promise<RecommendationListResponseDto> {
    try {
      const res = await firstValueFrom(
        this.http.get<RecommendationListResponseDto>(`/internal/users/${userId}/recommendations`, { headers: this.headers(String(userId), correlationId, actorRole) }),
      );
      return res.data;
    } catch (e) {
      return this.handleError(e);
    }
  }

  async getRecommendation(
    userId: number,
    recommendationId: number,
    correlationId?: string,
    actorRole = 'ATLETA',
  ): Promise<RecommendationSummaryDto> {
    try {
      const res = await firstValueFrom(
        this.http.get<RecommendationSummaryDto>(`/internal/users/${userId}/recommendations/${recommendationId}`, {
          headers: this.headers(String(userId), correlationId, actorRole),
        }),
      );
      return res.data;
    } catch (e) {
      return this.handleError(e);
    }
  }

  async decideRecommendation(
    userId: number,
    recommendationId: number,
    decision: 'APROBADA' | 'RECHAZADA',
    reason?: string,
    correlationId?: string,
    actorRole = 'ATLETA',
  ): Promise<RecommendationSummaryDto> {
    try {
      const res = await firstValueFrom(
        this.http.patch<RecommendationSummaryDto>(
          `/internal/users/${userId}/recommendations/${recommendationId}/decision`,
          { decision, reason },
          { headers: this.headers(String(userId), correlationId, actorRole) },
        ),
      );
      return res.data;
    } catch (e) {
      return this.handleError(e);
    }
  }
}
