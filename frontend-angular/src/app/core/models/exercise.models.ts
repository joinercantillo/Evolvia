export type ExerciseDifficulty = 'PRINCIPIANTE' | 'INTERMEDIO' | 'AVANZADO';
export type ExerciseEnvironment = 'CASA_SIN_EQUIPO' | 'CASA_CON_EQUIPO' | 'GIMNASIO';
export type ExerciseEligibilityStatus = 'PERMITIDO' | 'BLOQUEADO';
export type ExerciseEligibilityFilter = 'ALL' | 'ALLOWED' | 'BLOCKED';
export type ExerciseMediaType = 'IMAGEN' | 'GIF' | 'VIDEO';

export interface ExerciseBlockReason {
  code: string;
  limitationId: number | null;
  message: string;
}

export interface ExerciseMedia {
  url: string | null;
  type: ExerciseMediaType | null;
  altText: string;
  source: string | null;
  license: string | null;
}

export interface ExerciseCatalogItem {
  id: number;
  name: string;
  muscleGroup: string;
  difficultyLevel: ExerciseDifficulty;
  description: string | null;
  correctTechnique: string | null;
  equipment: string;
  environment: ExerciseEnvironment;
  media: ExerciseMedia;
  eligibilityStatus: ExerciseEligibilityStatus;
  allowed: boolean;
  blockReasons: ExerciseBlockReason[];
}

export interface ExerciseCatalogFacets {
  muscleGroups: string[];
  difficultyLevels: ExerciseDifficulty[];
  equipments: string[];
  environments: ExerciseEnvironment[];
}

export interface ExerciseCatalogPage {
  userId: number;
  rulesVersion: string;
  evaluatedAt: string;
  disclaimer: string;
  activeLimitationsCount: number;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  facets: ExerciseCatalogFacets;
  items: ExerciseCatalogItem[];
}

export interface ExerciseAlternative {
  id: number;
  name: string;
  muscleGroup: string;
  difficultyLevel: ExerciseDifficulty;
  equipment: string;
  environment: ExerciseEnvironment;
}

export interface EnvironmentAlternatives {
  environment: ExerciseEnvironment;
  available: boolean;
  alternatives: ExerciseAlternative[];
}

export interface ExerciseDetail {
  userId: number;
  rulesVersion: string;
  evaluatedAt: string;
  disclaimer: string;
  activeLimitationsCount: number;
  exercise: ExerciseCatalogItem;
  alternativesByEnvironment: EnvironmentAlternatives[];
}

export interface ExerciseCatalogQuery {
  q?: string;
  muscleGroup?: string;
  difficulty?: ExerciseDifficulty | '';
  equipment?: string;
  environment?: ExerciseEnvironment | '';
  eligibility?: ExerciseEligibilityFilter;
  page?: number;
  size?: number;
}
