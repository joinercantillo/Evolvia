export type ConsentScope = 'AVISO_PRIVACIDAD' | 'DATOS_SENSIBLES' | 'IA_EXTERNA';
export type ConsentStatus = 'ACEPTADO' | 'REVOCADO';
export type TrainerReviewStatus = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';

export interface Consent {
  id: string;
  userId: string;
  version: string;
  scope: ConsentScope;
  status: ConsentStatus;
  effectiveDate: string;
  recordedAt: string;
  source?: string;
}

export interface UpsertConsentPayload {
  version: string;
  scope: ConsentScope;
  status: ConsentStatus;
  effectiveDate: string;
  source?: string;
}

export interface RevokeConsentPayload {
  effectiveDate?: string;
  reason?: string;
}

export interface TrainerConsent {
  entrenador_id: string;
  acepta_tratamiento_datos: boolean;
  fecha_consentimiento: string;
  url_certificado?: string;
  estado_revision: TrainerReviewStatus;
  revision?: {
    revisado_por: string;
    fecha_revision: string;
    motivo?: string;
  } | null;
}

export interface TrainerConsentPayload {
  acepta_tratamiento_datos: boolean;
  fecha_consentimiento: string;
  url_certificado?: string;
}

export interface TrainerConsentReviewPayload {
  estado_revision: Exclude<TrainerReviewStatus, 'PENDIENTE'>;
  motivo?: string;
}

export interface UserDataExport {
  userId: string;
  generatedAt: string;
  profile: unknown;
  measurements: unknown[];
  objectives: unknown[];
  sessions: unknown[];
}

export interface DeletionRequestCreatePayload {
  reason?: string;
  requestedAt?: string;
}

export interface DeletionRequest {
  id: string;
  userId: string;
  status: 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADA' | 'RECHAZADA' | 'FALLIDA';
  requestedAt: string;
  reason?: string;
  completedAt?: string | null;
  result?: unknown | null;
  actor?: string | null;
}
