export type ProgressIndicatorCode =
  | 'peso_kg'
  | 'porcentaje_grasa'
  | 'circunferencia_cintura_cm'
  | 'circunferencia_cadera_cm'
  | 'relacion_cintura_cadera';

export type MeasurementMetricKey =
  | 'weightKg'
  | 'bodyFatPercentage'
  | 'waistCircumferenceCm'
  | 'hipCircumferenceCm'
  | 'waistToHipRatio';

export interface ProgressRecordView {
  id: number;
  measurementId: number | null;
  date: string;
  indicator: ProgressIndicatorCode | string;
  value: number;
}

export interface MeasurementView {
  id: number;
  userId: number;
  date: string;
  weightKg: number | null;
  bodyFatPercentage: number | null;
  waistCircumferenceCm: number | null;
  hipCircumferenceCm: number | null;
  waistToHipRatio: number | null;
  progressRecords: ProgressRecordView[];
}

export interface CreateMeasurementPayload {
  date: string;
  weightKg: number | null;
  bodyFatPercentage: number | null;
  waistCircumferenceCm: number | null;
  hipCircumferenceCm: number | null;
}

export interface MeasurementListResponse {
  userId: number;
  from: string | null;
  to: string | null;
  count: number;
  items: MeasurementView[];
}

export interface LatestMeasurementResponse {
  userId: number;
  measurement: MeasurementView | null;
}

export interface ProgressRecordListResponse {
  userId: number;
  from: string | null;
  to: string | null;
  indicator: string | null;
  count: number;
  items: ProgressRecordView[];
}

export interface MeasurementDateFilter {
  from?: string | null;
  to?: string | null;
}

export interface ChartMetricOption {
  key: MeasurementMetricKey;
  label: string;
  shortLabel: string;
  unit: string;
  color: string;
  icon: string;
}

export const MEASUREMENT_LIMITS = {
  minWeightKg: 10,
  maxWeightKg: 500,
  minBodyFat: 0,
  maxBodyFat: 100,
  minCircumferenceCm: 20,
  maxCircumferenceCm: 300,
} as const;

export const CHART_METRIC_OPTIONS: readonly ChartMetricOption[] = [
  {
    key: 'weightKg',
    label: 'Peso corporal',
    shortLabel: 'Peso',
    unit: 'kg',
    color: '#4ade80',
    icon: 'monitor_weight',
  },
  {
    key: 'bodyFatPercentage',
    label: 'Porcentaje de grasa',
    shortLabel: '% Grasa',
    unit: '%',
    color: '#38bdf8',
    icon: 'water_drop',
  },
  {
    key: 'waistCircumferenceCm',
    label: 'Circunferencia de cintura',
    shortLabel: 'Cintura',
    unit: 'cm',
    color: '#f59e0b',
    icon: 'straighten',
  },
  {
    key: 'hipCircumferenceCm',
    label: 'Circunferencia de cadera',
    shortLabel: 'Cadera',
    unit: 'cm',
    color: '#c084fc',
    icon: 'accessibility_new',
  },
  {
    key: 'waistToHipRatio',
    label: 'Relación cintura / cadera',
    shortLabel: 'Cintura/Cadera',
    unit: 'ratio',
    color: '#f472b6',
    icon: 'analytics',
  },
] as const;
