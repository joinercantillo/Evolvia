import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { extractUserFriendlyError } from '../../shared/utils/http-error.util';
import {
  ExerciseCatalogPage,
  ExerciseCatalogQuery,
  ExerciseDetail,
} from '../models/exercise.models';
import { AuthApiService } from './auth-api.service';

@Injectable({ providedIn: 'root' })
export class ExercisesApiService {
  private readonly http = inject(HttpClient);
  private readonly authApi = inject(AuthApiService);

  listExercises(query: ExerciseCatalogQuery = {}): Observable<ExerciseCatalogPage> {
    let params = new HttpParams();
    if (query.q?.trim()) params = params.set('q', query.q.trim());
    if (query.muscleGroup?.trim()) params = params.set('muscleGroup', query.muscleGroup.trim());
    if (query.difficulty) params = params.set('difficulty', query.difficulty);
    if (query.equipment?.trim()) params = params.set('equipment', query.equipment.trim());
    if (query.environment) params = params.set('environment', query.environment);
    if (query.eligibility) params = params.set('eligibility', query.eligibility);
    if (query.page !== undefined) params = params.set('page', String(query.page));
    if (query.size !== undefined) params = params.set('size', String(query.size));

    return this.http
      .get<ExerciseCatalogPage>(`${this.authApi.baseUrl}/exercises`, { params })
      .pipe(catchError(this.handleError));
  }

  getExerciseDetail(exerciseId: number): Observable<ExerciseDetail> {
    return this.http
      .get<ExerciseDetail>(`${this.authApi.baseUrl}/exercises/${exerciseId}`)
      .pipe(catchError(this.handleError));
  }

  private handleError(error: unknown): Observable<never> {
    return throwError(() =>
      extractUserFriendlyError(error, 'No pudimos cargar el catálogo de ejercicios en este momento.'),
    );
  }
}
