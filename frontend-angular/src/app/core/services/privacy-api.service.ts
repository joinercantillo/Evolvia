import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  Consent,
  DeletionRequest,
  DeletionRequestCreatePayload,
  RevokeConsentPayload,
  TrainerConsent,
  TrainerConsentPayload,
  TrainerConsentReviewPayload,
  UpsertConsentPayload,
  UserDataExport,
} from '../models/privacy.models';

const BFF_URL_STORAGE_KEY = 'evolvia_bff_base_url';
const TOKEN_STORAGE_KEYS = ['evolvia_auth_access_token', 'evolvia_access_token', 'accessToken', 'token'] as const;
const DEFAULT_BFF_BASE_URL = 'http://localhost:3000/api/v1';

@Injectable({ providedIn: 'root' })
export class PrivacyApiService {
  private readonly http = inject(HttpClient);

  get baseUrl(): string {
    if (typeof window !== 'undefined') {
      const override = window.localStorage.getItem(BFF_URL_STORAGE_KEY);
      if (override?.trim()) return override.trim().replace(/\/+$/, '');
    }
    return DEFAULT_BFF_BASE_URL;
  }

  listConsents(): Observable<Consent[]> {
    return this.http.get<Consent[]>(`${this.baseUrl}/privacy/consents`, { headers: this.authHeaders() }).pipe(catchError(this.handleError));
  }

  upsertConsent(payload: UpsertConsentPayload): Observable<Consent> {
    return this.http.post<Consent>(`${this.baseUrl}/privacy/consents`, payload, { headers: this.authHeaders() }).pipe(catchError(this.handleError));
  }

  revokeConsent(consentId: string, payload: RevokeConsentPayload = {}): Observable<Consent> {
    return this.http.post<Consent>(
      `${this.baseUrl}/privacy/consents/${encodeURIComponent(consentId)}/revoke`,
      payload,
      { headers: this.authHeaders() },
    ).pipe(catchError(this.handleError));
  }

  getTrainerConsent(): Observable<TrainerConsent> {
    return this.http.get<TrainerConsent>(`${this.baseUrl}/privacy/trainer-consent`, { headers: this.authHeaders() }).pipe(catchError(this.handleError));
  }

  saveTrainerConsent(payload: TrainerConsentPayload): Observable<TrainerConsent> {
    return this.http.put<TrainerConsent>(`${this.baseUrl}/privacy/trainer-consent`, payload, { headers: this.authHeaders() }).pipe(catchError(this.handleError));
  }

  reviewTrainerConsent(trainerId: string, payload: TrainerConsentReviewPayload): Observable<TrainerConsent> {
    return this.http.patch<TrainerConsent>(
      `${this.baseUrl}/privacy/trainers/${encodeURIComponent(trainerId)}/consent/review`,
      payload,
      { headers: this.authHeaders() },
    ).pipe(catchError(this.handleError));
  }

  exportUserData(): Observable<UserDataExport> {
    return this.http.get<UserDataExport>(`${this.baseUrl}/privacy/export`, { headers: this.authHeaders() }).pipe(catchError(this.handleError));
  }

  createDeletionRequest(payload: DeletionRequestCreatePayload = {}): Observable<DeletionRequest> {
    return this.http.post<DeletionRequest>(`${this.baseUrl}/privacy/deletion-requests`, payload, { headers: this.authHeaders() }).pipe(catchError(this.handleError));
  }

  listDeletionRequests(): Observable<DeletionRequest[]> {
    return this.http.get<DeletionRequest[]>(`${this.baseUrl}/privacy/deletion-requests`, { headers: this.authHeaders() }).pipe(catchError(this.handleError));
  }

  private authHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (typeof window !== 'undefined') {
      for (const key of TOKEN_STORAGE_KEYS) {
        const token = window.localStorage.getItem(key);
        if (token?.trim()) {
          headers = headers.set('Authorization', `Bearer ${token.trim()}`);
          break;
        }
      }
    }
    return headers;
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      const serverMessage =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? String(error.error.message)
          : error.message;
      return throwError(() => new Error(serverMessage || 'Error al comunicarse con el servicio de privacidad.'));
    }
    return throwError(() => new Error('Ocurrió un error inesperado.'));
  }
}
