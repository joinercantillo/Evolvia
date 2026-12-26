export interface AllowedExercise {
  readonly exerciseId: number;
  readonly name: string;
  readonly muscleGroup?: string;
  readonly difficultyLevel?: string;
}

export interface ActiveLimitation {
  readonly id: number;
  readonly bodyZone?: string;
  readonly severity?: string;
  readonly description?: string;
}

export interface RoutineProfileSummary {
  readonly nivelActividad?: string;
  readonly estaturaCm?: number;
  readonly pesoKg?: number;
  readonly onboardingCompleted?: boolean;
  readonly objectives?: ReadonlyArray<{ id: number; name?: string; description?: string }>;
}

export interface RoutineContext {
  readonly userId: number;
  readonly objectiveId?: number;
  readonly equipmentMode: 'CASA_SIN_EQUIPO' | 'CASA_CON_EQUIPO' | 'GIMNASIO';
  readonly daysPerWeek: number;
  readonly weeksCount: number;
  readonly sessionDurationMin: number;
  readonly startDate: string;
  readonly profile?: RoutineProfileSummary;
  readonly activeLimitations: ReadonlyArray<ActiveLimitation>;
  readonly activeLimitationsCount: number;
  readonly rulesVersion?: string;
  readonly allowedExercises: ReadonlyArray<AllowedExercise>;
}
