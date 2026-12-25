export type SuggestedAction =
  | 'INCLUIR_EN_SESION'
  | 'MANTENER'
  | 'REDUCIR_CARGA'
  | 'SUSTITUIR_BAJO_IMPACTO'
  | 'PROGRESAR_CONTROLADO';

export interface RoutineExerciseProposal {
  readonly exerciseId: number;
  readonly sets: number;
  readonly reps: number;
  readonly loadKg?: number | null;
  readonly restSeconds: number;
  readonly suggestedAction: SuggestedAction;
}

export interface RoutineSessionProposal {
  readonly dayIndex: number;
  readonly durationMin: number;
  readonly exercises: ReadonlyArray<RoutineExerciseProposal>;
}

export interface RoutineWeekProposal {
  readonly weekNumber: number;
  readonly focus: string;
  readonly sessions: ReadonlyArray<RoutineSessionProposal>;
}

/**
 * Propuesta generada por el LLM (BORRADOR). No representa una rutina aprobada:
 * la validación definitiva y la persistencia corresponden al Core.
 */
export interface RoutineRecommendationOutput {
  readonly schemaVersion: string;
  readonly programName: string;
  readonly weeksCount: number;
  readonly confidence: number;
  readonly rationale: string;
  readonly weeks: ReadonlyArray<RoutineWeekProposal>;
}
