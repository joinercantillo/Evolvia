import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  EmergencyCreateRequest,
  EmergencyEventResponse,
  EmergencyDeliveryUpdateRequest,
  EmergencyProtocol,
  EmergencyReportResult,
  EmergencyResolveRequest,
} from '../models/emergency.models';

const DEFAULT_BFF_BASE_URL = 'http://localhost:3000/api/v1';

@Injectable({ providedIn: 'root' })
export class EmergencyApiService {
  private readonly http = inject(HttpClient);

  get baseUrl(): string {
    if (typeof window !== 'undefined') {
      const override = window.localStorage.getItem('evolvia_bff_base_url');
      if (override?.trim()) {
        return override.trim().replace(/\/+$/, '');
      }
    }
    return DEFAULT_BFF_BASE_URL;
  }

  getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem('evolvia_auth_access_token');
  }

  private headers(): { headers: { Authorization: string } } {
    const token = this.getAccessToken();
    return {
      headers: { Authorization: `Bearer ${token ?? ''}` },
    };
  }

  reportEmergency(
    payload: EmergencyCreateRequest,
  ): Observable<EmergencyReportResult> {
    return this.http
      .post<EmergencyReportResult>(
        `${this.baseUrl}/emergency/report`,
        payload,
        this.headers(),
      )
      .pipe(catchError((error) => this.handleError(error)));
  }

  getEmergencyEvent(eventId: number): Observable<EmergencyEventResponse> {
    return this.http
      .get<EmergencyEventResponse>(
        `${this.baseUrl}/emergency/event/${eventId}`,
        this.headers(),
      )
      .pipe(catchError((error) => this.handleError(error)));
  }

  updateDeliveryStatus(
    payload: EmergencyDeliveryUpdateRequest,
  ): Observable<EmergencyEventResponse> {
    return this.http
      .post<EmergencyEventResponse>(
        `${this.baseUrl}/emergency/delivery`,
        payload,
        this.headers(),
      )
      .pipe(catchError((error) => this.handleError(error)));
  }

  acknowledgeEmergency(payload: { eventId: number }): Observable<EmergencyEventResponse> {
    return this.http
      .post<EmergencyEventResponse>(
        `${this.baseUrl}/emergency/acknowledge`,
        payload,
        this.headers(),
      )
      .pipe(catchError((error) => this.handleError(error)));
  }

  resolveEmergency(payload: EmergencyResolveRequest): Observable<EmergencyEventResponse> {
    return this.http
      .post<EmergencyEventResponse>(
        `${this.baseUrl}/emergency/resolve`,
        payload,
        this.headers(),
      )
      .pipe(catchError((error) => this.handleError(error)));
  }

  getStaticProtocol(): Observable<EmergencyProtocol> {
    return this.http
      .get<EmergencyProtocol>(`${this.baseUrl}/emergency/protocol`, this.headers())
      .pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return throwError(() => new Error('No pudimos conectarnos con el servidor de emergencias.'));
      }
      const serverError = error.error as { message?: string } | null;
      const message = serverError?.message || error.message || 'Error de emergencia.';
      return throwError(() => new Error(message));
    }
    return throwError(() => new Error('Ocurrió un error inesperado.'));
  }
}
