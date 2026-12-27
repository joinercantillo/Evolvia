import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  AdminDashboardSummary,
  AthleteDashboardSummary,
  TrainerDashboardSummary,
} from '../models/dashboard.models';
import { AuthApiService } from './auth-api.service';

@Injectable({ providedIn: 'root' })
export class DashboardApiService {
  private readonly http = inject(HttpClient);
  private readonly authApi = inject(AuthApiService);

  getAthleteDashboard(): Observable<AthleteDashboardSummary> {
    return this.http
      .get<AthleteDashboardSummary>(`${this.authApi.baseUrl}/dashboard/athlete`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  getTrainerDashboard(): Observable<TrainerDashboardSummary> {
    return this.http
      .get<TrainerDashboardSummary>(`${this.authApi.baseUrl}/dashboard/trainer`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  getAdminDashboard(): Observable<AdminDashboardSummary> {
    return this.http
      .get<AdminDashboardSummary>(`${this.authApi.baseUrl}/dashboard/admin`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      const msg =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? String(error.error.message)
          : error.message;
      return throwError(() => new Error(msg || 'No fue posible cargar el resumen del dashboard.'));
    }
    return throwError(() => new Error('Ocurrió un error al consultar el dashboard.'));
  }
}
