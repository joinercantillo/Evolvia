import { InjectionToken, Signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthUser, LoginRequest, RegisterRequest } from '../models/auth-user.model';

/**
 * Contrato (puerto) de autenticación: es la ÚNICA fuente que conocen
 * los componentes, guards y la barra de navegación.
 *
 * Implementaciones:
 * - DemoAuthService: temporal, en memoria, sin backend (modo actual).
 * - BffAuthService: preparado para NestJS; se completará cuando exista
 *   el contrato OpenAPI aprobado. Renovación/revocación de sesión se
 *   añadirán a esta interfaz solo cuando el BFF las defina (no se inventan).
 */
export interface AuthPort {
  /** Usuario con sesión iniciada (null = no autenticado). */
  readonly currentUser: Signal<AuthUser | null>;
  /** true cuando hay sesión activa (lo usan los guards). */
  readonly isAuthenticated: Signal<boolean>;

  login(request: LoginRequest): Observable<AuthUser>;
  register(request: RegisterRequest): Observable<AuthUser>;
  logout(): void;
}

/** Token de inyección: app.config elige la implementación según `authMode`. */
export const AUTH_SERVICE = new InjectionToken<AuthPort>('AUTH_SERVICE');
