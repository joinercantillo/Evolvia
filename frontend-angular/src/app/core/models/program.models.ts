import { ExerciseEnvironment } from './exercise.models';

export type ProgramOrigin = 'IA' | 'MANUAL';
export type ProgramValidationStatus =
  | 'BORRADOR'
  | 'PENDIENTE_VALIDACION'
  | 'APROBADO'
  | 'ACTIVO'
  | 'RECHAZADO'
  | 'ARCHIVADO';

export interface ExercisePlanPayload {
  exerciseId: number;
  sets: number;
  reps: number;
  loadKg?: number | null;
  restSeconds?: number;
}

export interface SessionPlanPayload {
  dayIndex?: number;
  durationMin?: number;
  exercises: ExercisePlanPayload[];
}

export interface WeekPlanPayload {
  weekNumber: number;
  focus: string;
  sessions: SessionPlanPayload[];
}

export interface CreateManualProgramPayload {
  objectiveId: number;
  name: string;
  startDate?: string;
  endDate?: string;
  rulesVersion?: string;
  weeks: WeekPlanPayload[];
}

export interface SessionExerciseDetail {
  detailId: number;
  exerciseId: number;
  exerciseName: string;
  muscleGroup: string | null;
  difficultyLevel: string | null;
  equipment: string | null;
  environment: string | null;
  sets: number;
  reps: number;
  loadKg: number | null;
  restSeconds: number | null;
}

export interface ProgramSession {
  id: number;
  scheduledAt: string;
  status: string;
  durationMin: number | null;
  exercises: SessionExerciseDetail[];
}

export interface ProgramWeek {
  id: number;
  weekNumber: number;
  focus: string;
  sessions: ProgramSession[];
}

export interface ProgramDetail {
  id: number;
  userId: number;
  trainerId: number | null;
  objectiveId: number;
  name: string;
  startDate: string;
  endDate: string | null;
  origin: ProgramOrigin;
  validationStatus: ProgramValidationStatus;
  requiresTrainerApproval: boolean;
  rulesVersion: string;
  disclaimer: string;
  weeks: ProgramWeek[];
}

export interface ProgramSummaryItem {
  id: number;
  objectiveId: number;
  name: string;
  startDate: string;
  endDate: string | null;
  origin: ProgramOrigin;
  validationStatus: ProgramValidationStatus;
  requiresTrainerApproval: boolean;
  weeksCount: number;
  sessionsCount: number;
}

export interface ProgramListResponse {
  userId: number;
  rulesVersion: string;
  activeLimitationsCount: number;
  disclaimer: string;
  items: ProgramSummaryItem[];
}

export interface GenerateAiRoutinePayload {
  objectiveId?: number;
  equipmentMode: ExerciseEnvironment;
  daysPerWeek: number;
  weeksCount: number;
  sessionDurationMin: number;
  startDate?: string;
}

export interface AiRecommendationResponse {
  programId: number;
  validationStatus: ProgramValidationStatus;
  requiresTrainerApproval: boolean;
  rulesVersion: string;
  generatedAt: string;
  aiWarning?: string;
  program?: {
    id: number;
    name: string;
    origin: string;
    validationStatus: string;
    weeksCount: number;
  };
}
