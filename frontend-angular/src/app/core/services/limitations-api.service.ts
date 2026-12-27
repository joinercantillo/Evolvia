import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  ContraindicationItem,
  ContraindicationListResponse,
  CreateContraindicationPayload,
  CreateLimitationPayload,
  LimitationListResponse,
  LimitationMutationResponse,
  SafeExercisesResponse,
  UpdateLimitationPayload,
} from '../models/limitations.models';
import { AuthApiService } from './auth-api.service';

@Injectable({ providedIn: 'root' })
export class LimitationsApiService {
  private readonly http = inject(HttpClient);
  private readonly authApi = inject(AuthApiService);

  listLimitations(status?: 'ACTIVA' | 'RESUELTA' | 'ALL'): Observable<LimitationListResponse> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http
      .get<LimitationListResponse>(`${this.authApi.baseUrl}/limitations`, { params })
      .pipe(catchError((err) => this.handleError(err)));
  }

  createLimitation(payload: CreateLimitationPayload): Observable<LimitationMutationResponse> {
    return this.http
      .post<LimitationMutationResponse>(`${this.authApi.baseUrl}/limitations`, payload)
      .pipe(catchError((err) => this.handleError(err)));
  }

  updateLimitation(
    id: number,
    payload: UpdateLimitationPayload,
  ): Observable<LimitationMutationResponse> {
    return this.http
      .patch<LimitationMutationResponse>(`${this.authApi.baseUrl}/limitations/${id}`, payload)
      .pipe(catchError((err) => this.handleError(err)));
  }

  getSafeExercises(): Observable<SafeExercisesResponse> {
    return this.http
      .get<SafeExercisesResponse>(`${this.authApi.baseUrl}/limitations/safe-exercises`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  listContraindications(filters?: {
    limitationId?: number;
    exerciseId?: number;
  }): Observable<ContraindicationListResponse> {
    let params = new HttpParams();
    if (filters?.limitationId) params = params.set('limitationId', String(filters.limitationId));
    if (filters?.exerciseId) params = params.set('exerciseId', String(filters.exerciseId));
    return this.http
      .get<ContraindicationListResponse>(`${this.authApi.baseUrl}/contraindications`, { params })
      .pipe(catchError((err) => this.handleError(err)));
  }

  createContraindication(
    payload: CreateContraindicationPayload,
  ): Observable<ContraindicationItem> {
    return this.http
      .post<ContraindicationItem>(`${this.authApi.baseUrl}/contraindications`, payload)
      .pipe(catchError((err) => this.handleError(err)));
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      const msg =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? String(error.error.message)
          : error.message;
      return throwError(
        () => new Error(msg || 'Error al comunicarse con el servicio de limitaciones.'),
      );
    }
    return throwError(() => new Error('Ocurrió un error inesperado al consultar limitaciones.'));
  }
}
