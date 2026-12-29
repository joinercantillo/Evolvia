import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, tap, throwError } from 'rxjs';
import {
  AuthenticatedUser,
  LoginRequest,
  LogoutRequest,
  RefreshRequest,
  RegisterRequest,
  RegisterResponse,
  TokensResponse,
  UserRole,
} from '../models/auth.models';

const BFF_URL_STORAGE_KEY = 'evolvia_bff_base_url';
const DEFAULT_BFF_BASE_URL = 'http://localhost:3000/api/v1';
const ACCESS_TOKEN_STORAGE_KEY = 'evolvia_auth_access_token';
const REFRESH_TOKEN_STORAGE_KEY = 'evolvia_auth_refresh_token';
const EXPIRATION_STORAGE_KEY = 'evolvia_auth_expires_at';

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  readonly authenticated = signal(false);
  readonly currentUser = signal<AuthenticatedUser | null>(null);
  readonly accessTokenState = signal<string | null>(null);
  readonly expiration = signal<number | null>(null);

  constructor() {
    this.restoreSession();
  }

  get baseUrl(): string {
    if (typeof window !== 'undefined') {
      const override = window.localStorage.getItem(BFF_URL_STORAGE_KEY);
      if (override?.trim()) {
        return override.trim().replace(/\/+$/, '');
      }
    }
    return DEFAULT_BFF_BASE_URL;
  }

  register(payload: RegisterRequest): Observable<RegisterResponse> {
    return this.http
      .post<RegisterResponse>(`${this.baseUrl}/auth/register`, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  login(payload: LoginRequest): Observable<TokensResponse> {
    return this.http
      .post<TokensResponse>(`${this.baseUrl}/auth/login`, payload)
      .pipe(
        tap((tokens) => this.applyTokens(tokens)),
        catchError((error) => this.handleError(error)),
      );
  }

  refresh(refreshToken?: string): Observable<TokensResponse> {
    const token = refreshToken ?? this.getRefreshToken();
    if (!token) {
      return throwError(() => new Error('No hay una sesión renovable.'));
    }
    const payload: RefreshRequest = { refreshToken: token };
    return this.http
      .post<TokensResponse>(`${this.baseUrl}/auth/refresh`, payload)
      .pipe(
        tap((tokens) => this.applyTokens(tokens)),
        catchError((error) => this.handleError(error)),
      );
  }

  logout(refreshToken?: string): Observable<void> {
    const token = refreshToken ?? this.getRefreshToken();
    if (!token) {
      this.clearSession();
      return throwError(() => new Error('No hay una sesión que cerrar.'));
    }
    const payload: LogoutRequest = { refreshToken: token };
    return this.http
      .post<void>(`${this.baseUrl}/auth/logout`, payload)
      .pipe(
        finalize(() => this.clearSession()),
        catchError((error) => this.handleError(error)),
      );
  }

  isAuthenticated(): boolean {
    const expiresAt = this.expiration();
    if (!this.authenticated() || !expiresAt) return false;
    if (expiresAt <= Date.now()) {
      this.clearSession();
      return false;
    }
    return true;
  }

  getAccessToken(): string | null {
    return this.isAuthenticated() ? this.accessTokenState() : null;
  }

  getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  }

  getUserRole(): UserRole | null {
    const raw = this.currentUser()?.role?.toUpperCase();
    if (raw === 'ATLETA' || raw === 'ENTRENADOR' || raw === 'ADMIN') {
      return raw;
    }
    return null;
  }

  hasAnyRole(roles: readonly UserRole[]): boolean {
    const role = this.getUserRole();
    return role !== null && roles.includes(role);
  }

  getDefaultRouteForRole(role?: string | null): string {
    const normalized = (role ?? this.getUserRole())?.toUpperCase();
    if (normalized === 'ADMIN') return '/admin';
    if (normalized === 'ENTRENADOR') return '/trainer';
    return '/athlete';
  }

  clearSession(): void {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(EXPIRATION_STORAGE_KEY);
    }
    this.authenticated.set(false);
    this.currentUser.set(null);
    this.accessTokenState.set(null);
    this.expiration.set(null);
  }

  private applyTokens(tokens: TokensResponse): void {
    const user = this.decodeUser(tokens.accessToken);
    const expiresAt = this.decodeExpiration(tokens.accessToken) ?? Date.now() + tokens.expiresIn * 1000;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, tokens.accessToken);
      window.localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, tokens.refreshToken);
      window.localStorage.setItem(EXPIRATION_STORAGE_KEY, String(expiresAt));
    }
    this.accessTokenState.set(tokens.accessToken);
    this.expiration.set(expiresAt);
    this.currentUser.set(user);
    this.authenticated.set(Boolean(user && expiresAt > Date.now()));
  }

  private restoreSession(): void {
    if (typeof window === 'undefined') return;
    const accessToken = window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
    const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
    const storedExpiration = Number(window.localStorage.getItem(EXPIRATION_STORAGE_KEY));
    if (!accessToken || !refreshToken) {
      this.clearSession();
      return;
    }
    const expiresAt = this.decodeExpiration(accessToken) ?? (storedExpiration || null);
    const user = this.decodeUser(accessToken);
    if (!expiresAt || expiresAt <= Date.now() || !user) {
      this.clearSession();
      return;
    }
    this.accessTokenState.set(accessToken);
    this.expiration.set(expiresAt);
    this.currentUser.set(user);
    this.authenticated.set(true);
  }

  private decodeUser(accessToken: string): AuthenticatedUser | null {
    const payload = this.decodePayload(accessToken);
    if (!payload || typeof payload['sub'] !== 'string' || typeof payload['role'] !== 'string') return null;
    return { sub: payload['sub'], role: payload['role'] };
  }

  private decodeExpiration(accessToken: string): number | null {
    const payload = this.decodePayload(accessToken);
    return typeof payload?.['exp'] === 'number' ? payload['exp'] * 1000 : null;
  }

  private decodePayload(accessToken: string): Record<string, unknown> | null {
    try {
      const segment = accessToken.split('.')[1];
      if (!segment) return null;
      const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const json = decodeURIComponent(
        Array.prototype.map
          .call(atob(padded), (character: string) =>
            `%${(`00${character.charCodeAt(0).toString(16)}`).slice(-2)}`,
          )
          .join(''),
      );
      return JSON.parse(json) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return throwError(() => new Error('No pudimos conectarnos con el servidor.'));
      }
      const serverError = error.error as { message?: string | string[] } | null;
      const message = Array.isArray(serverError?.message)
        ? serverError.message.join('. ')
        : serverError?.message;
      return throwError(() => new Error(message || error.message || 'Error de autenticación.'));
    }
    return throwError(() => new Error('Ocurrió un error inesperado.'));
  }
}
