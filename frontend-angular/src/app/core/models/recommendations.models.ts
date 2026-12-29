export type RecommendationEquipmentMode = 'CASA_SIN_EQUIPO' | 'CASA_CON_EQUIPO' | 'GIMNASIO';

export interface GenerateRecommendationRequest {
  objectiveId?: number;
  equipmentMode: RecommendationEquipmentMode;
  daysPerWeek: number;
  weeksCount: number;
  sessionDurationMin: number;
  startDate: string;
}

export interface RecommendationSummary {
  id: number;
  programName: string;
  weeksCount: number;
  validationStatus: string;
  requiresTrainerApproval: boolean;
  generatedAt: string;
}

export interface RecommendationListResponse {
  items: RecommendationSummary[];
  total: number;
}

export interface RecommendationDecisionRequest {
  decision: 'APROBADA' | 'RECHAZADA';
  reason?: string;
}

export interface RecommendationDecisionResponse {
  id: number;
  decision: 'APROBADA' | 'RECHAZADA';
  validationStatus: string;
  generatedAt: string;
  disclaimer: string;
}

export interface ProposedExerciseItem {
  exerciseId: number;
  sets: number;
  reps: number;
  loadKg?: number;
  restSeconds: number;
  suggestedAction: string;
}

export interface ProposedSessionItem {
  dayIndex: number;
  durationMin: number;
  exercises: ProposedExerciseItem[];
}

export interface ProposedWeekItem {
  weekNumber: number;
  focus: string;
  sessions: ProposedSessionItem[];
}

export interface GeneratedRecommendationResponse {
  programId?: number;
  validationStatus: string;
  requiresTrainerApproval: boolean;
  rulesVersion: string;
  generatedAt: string;
  aiMetadata: {
    provider: string;
    model: string;
    schemaVersion: string;
  };
  aiWarning: string;
  disclaimer: string;
  proposal: {
    programName: string;
    weeksCount: number;
    confidence: number;
    rationale: string;
    weeks: ProposedWeekItem[];
  };
}
