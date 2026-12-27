import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  GenerateRecommendationRequest,
  GeneratedRecommendationResponse,
  RecommendationDecisionRequest,
  RecommendationDecisionResponse,
  RecommendationListResponse,
  RecommendationSummary,
} from '../models/recommendations.models';
import { AuthApiService } from './auth-api.service';

@Injectable({ providedIn: 'root' })
export class RecommendationsApiService {
  private readonly http = inject(HttpClient);
  private readonly authApi = inject(AuthApiService);

  generate(payload: GenerateRecommendationRequest): Observable<GeneratedRecommendationResponse> {
    return this.http
      .post<GeneratedRecommendationResponse>(
        `${this.authApi.baseUrl}/programs/recommendations/generate`,
        payload,
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  list(): Observable<RecommendationListResponse> {
    return this.http
      .get<RecommendationListResponse>(`${this.authApi.baseUrl}/recommendations`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  getById(id: number): Observable<RecommendationSummary> {
    return this.http
      .get<RecommendationSummary>(`${this.authApi.baseUrl}/recommendations/${id}`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  decide(
    id: number,
    payload: RecommendationDecisionRequest,
  ): Observable<RecommendationDecisionResponse> {
    return this.http
      .patch<RecommendationDecisionResponse>(
        `${this.authApi.baseUrl}/recommendations/${id}/decision`,
        payload,
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      const msg =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? String(error.error.message)
          : error.message;
      return throwError(
        () => new Error(msg || 'No fue posible procesar la recomendación de rutina.'),
      );
    }
    return throwError(() => new Error('Ocurrió un error inesperado en recomendaciones IA.'));
  }
}
