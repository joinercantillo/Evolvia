import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { AuthPort } from './auth.port';
import { SessionTokenStore } from './session-token.store';
import { AppError } from '../http/app-error';
import { AuthUser, LoginRequest, RegisterRequest } from '../models/auth-user.model';

/**
 * Implementación preparada contra el BFF NestJS (`/api/v1`).
 *
 * ESTADO ACTUAL: sin contrato OpenAPI publicado — todavía NO hay endpoints
 * de autenticación en el BFF, así que login/register devuelven el error
 * `pending-contract` SIN realizar ninguna petición HTTP.
 *
 * Cuando el contrato exista, aquí se usará ApiClient (nunca HttpClient en
 * los componentes) y este servicio gestionará: respuesta tipada de sesión,
 * guardado del token según la estrategia aprobada en SessionTokenStore,
 * expiración (401 → limpiar token, ver httpErrorInterceptor) y, si el BFF
 * los define, renovación y revocación. No se inventan esas rutas.
 */
@Injectable({ providedIn: 'root' })
export class BffAuthService implements AuthPort {
  private readonly tokenStore = inject(SessionTokenStore);

  readonly currentUser = signal<AuthUser | null>(null);
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  login(_request: LoginRequest): Observable<AuthUser> {
    return throwError(() => this.pendingContractError());
  }

  register(_request: RegisterRequest): Observable<AuthUser> {
    return throwError(() => this.pendingContractError());
  }

  logout(): void {
    this.tokenStore.clear();
    this.currentUser.set(null);
  }

  private pendingContractError(): AppError {
    return new AppError(
      'pending-contract',
      null,
      'El modo BFF está preparado pero el contrato de autenticación de NestJS aún no está publicado.',
    );
  }
}
