export type LimitationSeverity = 'LEVE' | 'MODERADA' | 'SEVERA';
export type LimitationStatus = 'ACTIVA' | 'RESUELTA';

export interface LimitationItem {
  id: number;
  userId: number;
  bodyZone: string;
  description: string | null;
  severity: LimitationSeverity;
  status: LimitationStatus;
  reportDate: string;
  updatedAt: string;
}

export interface LimitationListResponse {
  userId: number;
  disclaimer: string;
  items: LimitationItem[];
}

export interface LimitationMutationResponse extends LimitationItem {
  invalidatedRecommendations: number;
  disclaimer: string;
}

export interface CreateLimitationPayload {
  bodyZone: string;
  description?: string;
  severity: LimitationSeverity;
  reportDate?: string;
}

export interface UpdateLimitationPayload {
  bodyZone?: string;
  description?: string;
  severity?: LimitationSeverity;
  status?: LimitationStatus;
  reportDate?: string;
}

export interface SafeExerciseItem {
  exerciseId: number;
  name: string;
  muscleGroup: string;
  difficultyLevel: string;
}

export interface BlockReason {
  code: string;
  limitationId: number | null;
  message: string;
}

export interface BlockedExerciseItem extends SafeExerciseItem {
  reasons: BlockReason[];
}

export interface SafeExercisesResponse {
  userId: number;
  rulesVersion: string;
  evaluatedAt: string;
  disclaimer: string;
  activeLimitationsCount: number;
  allowedExercises: SafeExerciseItem[];
  blockedExercises: BlockedExerciseItem[];
}

export interface ContraindicationItem {
  id: number;
  exerciseId: number;
  limitationId: number;
  reason: string;
}

export interface ContraindicationListResponse {
  items: ContraindicationItem[];
}

export interface CreateContraindicationPayload {
  exerciseId: number;
  limitationId: number;
  reason: string;
}

export const BODY_ZONE_PRESETS = [
  'rodilla izquierda',
  'rodilla derecha',
  'zona lumbar',
  'hombro izquierdo',
  'hombro derecho',
  'cuello / cervical',
  'muñeca',
  'tobillo',
  'cadera',
  'codo',
] as const;
