import { Injectable, computed, signal } from '@angular/core';
import { Observable, delay, of, throwError } from 'rxjs';
import { AuthPort } from './auth.port';
import { AuthUser, LoginRequest, RegisterRequest } from '../models/auth-user.model';

/** Cuenta ficticia lista en modo demostración (sin backend). */
export const DEMO_USER: AuthUser = {
  id: 'demo-1',
  fullName: 'Alex Demo',
  email: 'demo@evolvia.demo',
};

/**
 * Implementación TEMPORAL de autenticación, solo para demostración frontend.
 *
 * - No hay backend, ni JWT, ni verificación real de contraseñas.
 * - La contraseña NUNCA se guarda: llega en la petición y se descarta.
 * - El usuario registrado vive solo en memoria y se pierde al recargar.
 * - El login demo acepta la cuenta ficticia o el email recién registrado
 *   en esta misma sesión del navegador (la contraseña no se comprueba,
 *   porque no se almacena; el formulario sí exige un mínimo de longitud).
 */
@Injectable({ providedIn: 'root' })
export class DemoAuthService implements AuthPort {
  /** Usuario registrado en esta sesión (solo nombre/email, sin contraseña). */
  private readonly registeredUser = signal<AuthUser | null>(null);

  /** Estado de sesión para que guardas y componentes reaccionen. */
  readonly currentUser = signal<AuthUser | null>(null);
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  login(request: LoginRequest): Observable<AuthUser> {
    const email = request.email.trim().toLowerCase();
    const known = this.registeredUser() ?? DEMO_USER;
    if (email !== known.email.toLowerCase()) {
      return throwError(
        () =>
          new Error(
            'Cuenta demo no encontrada. Regístrate primero o usa demo@evolvia.demo. En producción esto lo validará el BFF NestJS.',
          ),
      ).pipe(delay(600));
    }
    this.currentUser.set(known);
    return of(known).pipe(delay(800));
  }

  register(request: RegisterRequest): Observable<AuthUser> {
    const user: AuthUser = {
      id: `demo-${Date.now()}`,
      fullName: request.fullName.trim(),
      email: request.email.trim().toLowerCase(),
    };
    this.registeredUser.set(user);
    this.currentUser.set(user);
    return of(user).pipe(delay(800));
  }

  logout(): void {
    this.currentUser.set(null);
  }
}
