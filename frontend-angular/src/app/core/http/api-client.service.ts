import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { toAppError } from './app-error';

/**
 * Cliente HTTP centralizado hacia el BFF NestJS (`/api/v1`).
 *
 * - Los componentes NUNCA usan HttpClient directamente: hablan con servicios
 *   de dominio (p. ej. BffAuthService), que usan este cliente.
 * - La URL base sale de `environment.apiBaseUrl` (nada hardcodeado en vistas).
 * - Angular consume EXCLUSIVAMENTE el BFF: jamás Spring Boot ni PostgreSQL.
 * - Este cliente es genérico: no define endpoints. Los métodos concretos
 *   (login, registro…) se añadirán cuando exista el contrato OpenAPI.
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);

  get<T>(path: string): Observable<T> {
    return this.http.get<T>(this.url(path)).pipe(catchError((err) => throwError(() => toAppError(err))));
  }

  post<T, Body>(path: string, body: Body): Observable<T> {
    return this.http.post<T>(this.url(path), body).pipe(catchError((err) => throwError(() => toAppError(err))));
  }

  /** Une la base configurada con la ruta del recurso (debe empezar en '/'). */
  private url(path: string): string {
    if (!path.startsWith('/')) throw new Error(`ApiClient: la ruta debe empezar en '/': ${path}`);
    return `${environment.apiBaseUrl}${path}`;
  }
}
