import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  CreateMeasurementPayload,
  LatestMeasurementResponse,
  MeasurementDateFilter,
  MeasurementListResponse,
  MeasurementView,
  ProgressIndicatorCode,
  ProgressRecordListResponse,
} from '../models/measurements.models';

const BFF_URL_STORAGE_KEY = 'evolvia_bff_base_url';
const TOKEN_STORAGE_KEYS = ['evolvia_access_token', 'accessToken', 'token'] as const;
const DEFAULT_BFF_BASE_URL = 'http://localhost:3000/api/v1';

@Injectable({ providedIn: 'root' })
export class MeasurementsApiService {
  private readonly http = inject(HttpClient);

  get baseUrl(): string {
    if (typeof window !== 'undefined') {
      const override = window.localStorage.getItem(BFF_URL_STORAGE_KEY);
      if (override && override.trim()) {
        return override.trim().replace(/\/+$/, '');
      }
    }
    return DEFAULT_BFF_BASE_URL;
  }

  createMeasurement(payload: CreateMeasurementPayload): Observable<MeasurementView> {
    return this.http
      .post<MeasurementView>(`${this.baseUrl}/measurements`, payload, {
        headers: this.authHeaders(),
      })
      .pipe(catchError((err) => this.handleError(err)));
  }

  listMeasurements(filter?: MeasurementDateFilter): Observable<MeasurementListResponse> {
    let params = new HttpParams();
    if (filter?.from) {
      params = params.set('from', filter.from);
    }
    if (filter?.to) {
      params = params.set('to', filter.to);
    }
    return this.http
      .get<MeasurementListResponse>(`${this.baseUrl}/measurements`, {
        headers: this.authHeaders(),
        params,
      })
      .pipe(catchError((err) => this.handleError(err)));
  }

  getLatestMeasurement(): Observable<LatestMeasurementResponse> {
    return this.http
      .get<LatestMeasurementResponse>(`${this.baseUrl}/measurements/latest`, {
        headers: this.authHeaders(),
      })
      .pipe(catchError((err) => this.handleError(err)));
  }

  listProgress(
    filter?: MeasurementDateFilter & { indicator?: ProgressIndicatorCode | null },
  ): Observable<ProgressRecordListResponse> {
    let params = new HttpParams();
    if (filter?.from) {
      params = params.set('from', filter.from);
    }
    if (filter?.to) {
      params = params.set('to', filter.to);
    }
    if (filter?.indicator) {
      params = params.set('indicator', filter.indicator);
    }
    return this.http
      .get<ProgressRecordListResponse>(`${this.baseUrl}/measurements/progress`, {
        headers: this.authHeaders(),
        params,
      })
      .pipe(catchError((err) => this.handleError(err)));
  }

  private authHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (typeof window !== 'undefined') {
      for (const key of TOKEN_STORAGE_KEYS) {
        const token = window.localStorage.getItem(key);
        if (token && token.trim()) {
          headers = headers.set('Authorization', `Bearer ${token.trim()}`);
          break;
        }
      }
    }
    return headers;
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return throwError(
          () => new Error('No pudimos conectarnos con el servidor. Verifica tu conexión e intenta de nuevo.'),
        );
      }
      if (error.status === 401) {
        return throwError(() => new Error('Tu sesión ha expirado. Inicia sesión nuevamente para continuar.'));
      }
      if (error.status === 403) {
        return throwError(() => new Error('No tienes permisos para realizar esta acción sobre estas mediciones.'));
      }
      const serverMsg =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? Array.isArray(error.error.message)
            ? error.error.message.join('. ')
            : String(error.error.message)
          : error.message;
      return throwError(() => new Error(serverMsg || 'Error al procesar las mediciones antropométricas.'));
    }
    return throwError(() => new Error('Ocurrió un error inesperado al consultar tus mediciones.'));
  }
}
