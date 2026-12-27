import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import {
  AdminDashboardSummaryDto,
  AthleteDashboardSummaryDto,
  TrainerDashboardSummaryDto,
} from './dashboard.dto';

export interface DashboardActor {
  userId: string;
  role: string;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  private headers(actor: DashboardActor) {
    return {
      'X-Internal-API-Key': this.config.getOrThrow<string>('CORE_INTERNAL_API_KEY'),
      'X-Actor-User-Id': String(actor.userId),
      'X-Actor-Role': actor.role,
    };
  }

  async getAthleteDashboard(actor: DashboardActor): Promise<AthleteDashboardSummaryDto> {
    const partialFailures: string[] = [];
    const h = this.headers(actor);

    const [profileRes, limitationsRes, measurementsRes, programsRes, recommendationsRes] =
      await Promise.allSettled([
        firstValueFrom(this.http.get<any>(`/internal/users/${actor.userId}/profile`, { headers: h })),
        firstValueFrom(
          this.http.get<any>(`/internal/users/${actor.userId}/limitations`, {
            params: { status: 'ACTIVA' },
            headers: h,
          }),
        ),
        firstValueFrom(
          this.http.get<any>(`/internal/users/${actor.userId}/measurements/latest`, { headers: h }),
        ),
        firstValueFrom(this.http.get<any>(`/internal/users/${actor.userId}/programs`, { headers: h })),
        firstValueFrom(
          this.http.get<any>(`/internal/users/${actor.userId}/recommendations`, { headers: h }),
        ),
      ]);

    let displayName = 'Atleta EVOLVIA';
    let onboardingCompleted = false;
    let bmi: number | null = null;
    let activeObjectivesCount = 0;

    if (profileRes.status === 'fulfilled') {
      const data = profileRes.value.data;
      displayName = data?.user?.name || displayName;
      onboardingCompleted = Boolean(data?.onboardingCompleted);
      const heightCm = data?.physicalProfile?.heightCm;
      const weightKg = data?.physicalProfile?.weightKg;
      if (heightCm && weightKg && heightCm > 0) {
        const m = heightCm / 100;
        bmi = Number((weightKg / (m * m)).toFixed(1));
      }
      const objectives = Array.isArray(data?.objectives) ? data.objectives : [];
      activeObjectivesCount = objectives.filter((o: any) => o?.status === 'ACTIVO').length;
    } else {
      partialFailures.push('profile');
    }

    let activeLimitationsCount = 0;
    if (limitationsRes.status === 'fulfilled') {
      const items = limitationsRes.value.data?.items;
      activeLimitationsCount = Array.isArray(items) ? items.length : 0;
    } else {
      partialFailures.push('limitations');
    }

    let latestWeightKg: number | null = null;
    let latestMeasurementDate: string | null = null;
    if (measurementsRes.status === 'fulfilled') {
      const m = measurementsRes.value.data?.latest?.measurement ?? measurementsRes.value.data?.measurement;
      latestWeightKg = typeof m?.weightKg === 'number' ? m.weightKg : null;
      latestMeasurementDate = typeof m?.date === 'string' ? m.date : null;
    } else {
      partialFailures.push('measurements');
    }

    let programsCount = 0;
    let activeProgramsCount = 0;
    if (programsRes.status === 'fulfilled') {
      const items = Array.isArray(programsRes.value.data?.items) ? programsRes.value.data.items : [];
      programsCount = items.length;
      activeProgramsCount = items.filter((p: any) => p?.validationStatus === 'ACTIVO').length;
    } else {
      partialFailures.push('programs');
    }

    let pendingRecommendationsCount = 0;
    if (recommendationsRes.status === 'fulfilled') {
      const items = Array.isArray(recommendationsRes.value.data?.items)
        ? recommendationsRes.value.data.items
        : [];
      pendingRecommendationsCount = items.filter(
        (r: any) => r?.validationStatus === 'PENDIENTE_VALIDACION',
      ).length;
    } else {
      partialFailures.push('recommendations');
    }

    return {
      role: 'ATLETA',
      userId: String(actor.userId),
      displayName,
      onboardingCompleted,
      bmi,
      activeObjectivesCount,
      activeLimitationsCount,
      programsCount,
      activeProgramsCount,
      pendingRecommendationsCount,
      latestWeightKg,
      latestMeasurementDate,
      partialFailures,
      generatedAt: new Date().toISOString(),
    };
  }

  async getTrainerDashboard(actor: DashboardActor): Promise<TrainerDashboardSummaryDto> {
    const partialFailures: string[] = [];
    const h = this.headers(actor);

    const [contraRes, exercisesRes, recommendationsRes] = await Promise.allSettled([
      firstValueFrom(this.http.get<any>('/internal/contraindications', { headers: h })),
      firstValueFrom(this.http.get<any>('/internal/exercises', { headers: h })),
      firstValueFrom(
        this.http.get<any>(`/internal/users/${actor.userId}/recommendations`, { headers: h }),
      ),
    ]);

    let contraindicationsCount = 0;
    if (contraRes.status === 'fulfilled') {
      const items = contraRes.value.data?.items;
      contraindicationsCount = Array.isArray(items) ? items.length : 0;
    } else {
      partialFailures.push('contraindications');
    }

    let catalogExercisesCount = 0;
    if (exercisesRes.status === 'fulfilled') {
      const items = exercisesRes.value.data?.items ?? exercisesRes.value.data;
      catalogExercisesCount = Array.isArray(items) ? items.length : 0;
    } else {
      partialFailures.push('exercises');
    }

    let pendingValidationsCount = 0;
    if (recommendationsRes.status === 'fulfilled') {
      const items = Array.isArray(recommendationsRes.value.data?.items)
        ? recommendationsRes.value.data.items
        : [];
      pendingValidationsCount = items.filter(
        (r: any) => r?.validationStatus === 'PENDIENTE_VALIDACION',
      ).length;
    } else {
      partialFailures.push('recommendations');
    }

    return {
      role: 'ENTRENADOR',
      userId: String(actor.userId),
      contraindicationsCount,
      catalogExercisesCount,
      pendingValidationsCount,
      availableModules: ['clinical-validation', 'contraindications', 'exercises', 'programs'],
      partialFailures,
      generatedAt: new Date().toISOString(),
    };
  }

  async getAdminDashboard(actor: DashboardActor): Promise<AdminDashboardSummaryDto> {
    const partialFailures: string[] = [];
    const h = this.headers(actor);

    const [exercisesRes, contraRes, programsRes] = await Promise.allSettled([
      firstValueFrom(this.http.get<any>('/internal/exercises', { headers: h })),
      firstValueFrom(this.http.get<any>('/internal/contraindications', { headers: h })),
      firstValueFrom(this.http.get<any>(`/internal/users/${actor.userId}/programs`, { headers: h })),
    ]);

    let catalogExercisesCount = 0;
    if (exercisesRes.status === 'fulfilled') {
      const items = exercisesRes.value.data?.items ?? exercisesRes.value.data;
      catalogExercisesCount = Array.isArray(items) ? items.length : 0;
    } else {
      partialFailures.push('exercises');
    }

    let contraindicationsCount = 0;
    if (contraRes.status === 'fulfilled') {
      const items = contraRes.value.data?.items;
      contraindicationsCount = Array.isArray(items) ? items.length : 0;
    } else {
      partialFailures.push('contraindications');
    }

    let ownProgramsCount = 0;
    if (programsRes.status === 'fulfilled') {
      const items = programsRes.value.data?.items;
      ownProgramsCount = Array.isArray(items) ? items.length : 0;
    } else {
      partialFailures.push('programs');
    }

    return {
      role: 'ADMIN',
      userId: String(actor.userId),
      catalogExercisesCount,
      contraindicationsCount,
      ownProgramsCount,
      inheritedPortals: ['athlete', 'trainer', 'admin'],
      partialFailures,
      generatedAt: new Date().toISOString(),
    };
  }
}
