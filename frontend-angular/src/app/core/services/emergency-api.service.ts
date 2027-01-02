import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { extractUserFriendlyError } from '../../shared/utils/http-error.util';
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
    return throwError(() =>
      extractUserFriendlyError(error, 'No pudimos enviar el reporte en este momento. Intenta de nuevo.', {
        0: 'No pudimos conectarnos en este momento. Si es urgente, contacta a los servicios de emergencia locales.',
      }),
    );
  }
}
