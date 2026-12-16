import { Injectable, signal } from '@angular/core';

/**
 * Almacén del token de sesión (interfaz preparada, estrategia pendiente).
 *
 * El contrato del BFF aún no define si la sesión viajará en cookie httpOnly
 * segura (entonces el frontend ni siquiera ve el token) o como Bearer token
 * (habrá que aprobar dónde guardarlo). Por eso hoy:
 * - NO se usa localStorage/sessionStorage como mecanismo definitivo.
 * - El token vive solo en memoria durante la sesión de la pestaña.
 * Cuando NestJS publique el contrato, esta clase es el único punto a adaptar.
 */
@Injectable({ providedIn: 'root' })
export class SessionTokenStore {
  private readonly token = signal<string | null>(null);

  getToken(): string | null {
    return this.token();
  }

  setToken(token: string): void {
    this.token.set(token);
  }

  clear(): void {
    this.token.set(null);
  }
}
