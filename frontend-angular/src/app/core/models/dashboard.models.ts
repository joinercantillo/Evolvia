export interface AthleteDashboardSummary {
  role: 'ATLETA';
  userId: string;
  displayName: string;
  onboardingCompleted: boolean;
  bmi: number | null;
  activeObjectivesCount: number;
  activeLimitationsCount: number;
  programsCount: number;
  activeProgramsCount: number;
  pendingRecommendationsCount: number;
  latestWeightKg: number | null;
  latestMeasurementDate: string | null;
  partialFailures: string[];
  generatedAt: string;
}

export interface TrainerDashboardSummary {
  role: 'ENTRENADOR';
  userId: string;
  contraindicationsCount: number;
  catalogExercisesCount: number;
  pendingValidationsCount: number;
  availableModules: string[];
  partialFailures: string[];
  generatedAt: string;
}

export interface AdminDashboardSummary {
  role: 'ADMIN';
  userId: string;
  catalogExercisesCount: number;
  contraindicationsCount: number;
  ownProgramsCount: number;
  inheritedPortals: string[];
  partialFailures: string[];
  generatedAt: string;
}
