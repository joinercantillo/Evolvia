import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import {
  AiRecommendationResponse,
  CreateManualProgramPayload,
  GenerateAiRoutinePayload,
  ProgramDetail,
  ProgramListResponse,
} from '../models/program.models';
import { AuthApiService } from './auth-api.service';

@Injectable({ providedIn: 'root' })
export class ProgramsApiService {
  private readonly http = inject(HttpClient);
  private readonly authApi = inject(AuthApiService);

  listPrograms(): Observable<ProgramListResponse> {
    return this.http
      .get<ProgramListResponse>(`${this.authApi.baseUrl}/programs`)
      .pipe(catchError(this.handleError));
  }

  getProgram(programId: number): Observable<ProgramDetail> {
    return this.http
      .get<ProgramDetail>(`${this.authApi.baseUrl}/programs/${programId}`)
      .pipe(catchError(this.handleError));
  }

  createManualProgram(payload: CreateManualProgramPayload): Observable<ProgramDetail> {
    return this.http
      .post<ProgramDetail>(`${this.authApi.baseUrl}/programs/manual`, payload)
      .pipe(catchError(this.handleError));
  }

  activateProgram(programId: number): Observable<ProgramDetail> {
    return this.http
      .patch<ProgramDetail>(`${this.authApi.baseUrl}/programs/${programId}/activate`, {})
      .pipe(catchError(this.handleError));
  }

  generateAiRoutine(payload: GenerateAiRoutinePayload): Observable<AiRecommendationResponse> {
    return this.http
      .post<AiRecommendationResponse>(
        `${this.authApi.baseUrl}/routine-recommendations/programs/recommendations/generate`,
        payload,
      )
      .pipe(catchError(this.handleError));
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      const serverMessage =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? String(error.error.message)
          : error.message;
      return throwError(
        () => new Error(serverMessage || 'Error al procesar el programa de entrenamiento.'),
      );
    }
    return throwError(() => new Error('Ocurrió un error inesperado con el servicio de programas.'));
  }
}
