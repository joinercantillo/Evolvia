import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { extractUserFriendlyError } from '../../shared/utils/http-error.util';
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
    return throwError(() =>
      extractUserFriendlyError(error, 'No pudimos cargar tu panel principal en este momento.'),
    );
  }
}
