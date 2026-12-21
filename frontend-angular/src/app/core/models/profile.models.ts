export type ActivityLevel = 'SEDENTARIO' | 'LIGERA' | 'MODERADA' | 'ACTIVA' | 'MUY_ACTIVA';
export type ObjectiveStatus = 'ACTIVO' | 'PAUSADO' | 'COMPLETADO' | 'CANCELADO';

export interface ActivityLevelOption {
  value: ActivityLevel;
  label: string;
  description: string;
}

export interface ObjectivePresetOption {
  value: string;
  label: string;
  icon: string;
  unitHint: string;
  description: string;
}

export const ACTIVITY_LEVEL_OPTIONS: readonly ActivityLevelOption[] = [
  {
    value: 'SEDENTARIO',
    label: 'Sedentario',
    description: 'Trabajo de escritorio y poca actividad física semanal.',
  },
  {
    value: 'LIGERA',
    label: 'Ligera',
    description: 'Caminatas o entrenamiento suave 1 a 2 días por semana.',
  },
  {
    value: 'MODERADA',
    label: 'Moderada',
    description: 'Entrenamiento estructurado 3 a 4 días por semana.',
  },
  {
    value: 'ACTIVA',
    label: 'Activa',
    description: 'Entrenamiento exigente 5 a 6 días por semana.',
  },
  {
    value: 'MUY_ACTIVA',
    label: 'Muy activa',
    description: 'Alto volumen deportivo o doble sesión frecuente.',
  },
];

export const OBJECTIVE_TYPE_PRESETS: readonly ObjectivePresetOption[] = [
  {
    value: 'PERDER_GRASA',
    label: 'Pérdida de grasa',
    icon: 'local_fire_department',
    unitHint: 'kg o % grasa',
    description: 'Reducir porcentaje graso cuidando masa muscular.',
  },
  {
    value: 'GANAR_MASA',
    label: 'Ganar masa (Hipertrofia)',
    icon: 'fitness_center',
    unitHint: 'kg objetivo',
    description: 'Aumentar volumen muscular y peso corporal magro.',
  },
  {
    value: 'GANAR_FUERZA',
    label: 'Ganar fuerza',
    icon: 'exercise',
    unitHint: 'kg en levantamiento',
    description: 'Mejorar marcas máximas y potencia neuromuscular.',
  },
  {
    value: 'MEJORAR_RESISTENCIA',
    label: 'Mejorar resistencia',
    icon: 'monitoring',
    unitHint: 'km o minutos',
    description: 'Incrementar capacidad aeróbica y tolerancia al esfuerzo.',
  },
  {
    value: 'OTRO',
    label: 'Otro objetivo',
    icon: 'tune',
    unitHint: 'valor numérico',
    description: 'Define una meta personalizada adaptada a tu disciplina.',
  },
];

export const OBJECTIVE_STATUS_OPTIONS: readonly { value: ObjectiveStatus; label: string }[] = [
  { value: 'ACTIVO', label: 'Activo' },
  { value: 'PAUSADO', label: 'Pausado' },
  { value: 'COMPLETADO', label: 'Completado' },
  { value: 'CANCELADO', label: 'Cancelado' },
];

export const SENSITIVE_DATA_NOTICE =
  'Los datos personales, medidas corporales y condiciones médicas que declares son datos sensibles utilizados exclusivamente para adaptar tu programa de entrenamiento de forma segura. No constituyen un diagnóstico médico ni sustituyen valoración clínica profesional.';

export interface PersonalDataPayload {
  name: string;
  birthDate: string;
  gender: string | null;
}

export interface PhysicalProfilePayload {
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  medicalConditions: string | null;
}

export interface ObjectivePayload {
  type: string;
  targetValue: number | null;
  deadline: string | null;
  status?: ObjectiveStatus;
}

export interface OnboardingPayload {
  personal: PersonalDataPayload;
  physical: PhysicalProfilePayload;
  objective: ObjectivePayload;
  consentAccepted: boolean;
}

export interface UpdateProfilePayload {
  personal?: Partial<PersonalDataPayload>;
  physical?: PhysicalProfilePayload;
}

export interface UserProfileView {
  id: string;
  name: string;
  email: string;
  role: string;
  birthDate: string | null;
  age: number | null;
  gender: string | null;
  registrationDate: string;
}

export interface PhysicalProfileView {
  id: string;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  medicalConditions: string | null;
  bmi: number | null;
}

export interface ObjectiveView {
  id: string;
  type: string;
  targetValue: number | null;
  deadline: string | null;
  status: ObjectiveStatus;
}

export interface ProfileViewResponse {
  user: UserProfileView;
  physicalProfile: PhysicalProfileView | null;
  objectives: ObjectiveView[];
  onboardingCompleted: boolean;
  sensitiveDataNotice: string;
}

export interface OnboardingDraft {
  step: number;
  savedAt: string;
  personal: {
    name: string;
    birthDate: string;
    gender: string;
  };
  physical: {
    heightCm: number | null;
    weightKg: number | null;
    activityLevel: ActivityLevel;
    medicalConditions: string;
  };
  objective: {
    preset: string;
    customType: string;
    targetValue: number | null;
    deadline: string;
    status: ObjectiveStatus;
  };
  consentAccepted: boolean;
}

