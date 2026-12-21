import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, tap, throwError } from 'rxjs';
import {
  ObjectivePayload,
  ObjectiveView,
  OnboardingDraft,
  OnboardingPayload,
  ProfileViewResponse,
  UpdateProfilePayload,
} from '../models/profile.models';

const DRAFT_STORAGE_KEY = 'evolvia_hu005_onboarding_draft_v1';
const BFF_URL_STORAGE_KEY = 'evolvia_bff_base_url';
const TOKEN_STORAGE_KEYS = ['evolvia_access_token', 'accessToken', 'token'] as const;
const DEFAULT_BFF_BASE_URL = 'http://localhost:3000/api/v1';

@Injectable({ providedIn: 'root' })
export class ProfileApiService {
  private readonly http = inject(HttpClient);
  readonly profileState = signal<ProfileViewResponse | null>(null);

  get baseUrl(): string {
    if (typeof window !== 'undefined') {
      const override = window.localStorage.getItem(BFF_URL_STORAGE_KEY);
      if (override && override.trim()) {
        return override.trim().replace(/\/+$/, '');
      }
    }
    return DEFAULT_BFF_BASE_URL;
  }

  getProfile(): Observable<ProfileViewResponse> {
    return this.http
      .get<ProfileViewResponse>(`${this.baseUrl}/profile`, { headers: this.authHeaders() })
      .pipe(
        tap((profile) => this.profileState.set(profile)),
        catchError((err) => this.handleError(err)),
      );
  }

  completeOnboarding(payload: OnboardingPayload): Observable<ProfileViewResponse> {
    return this.http
      .put<ProfileViewResponse>(`${this.baseUrl}/profile/onboarding`, payload, {
        headers: this.authHeaders(),
      })
      .pipe(
        tap((profile) => {
          this.profileState.set(profile);
          this.clearDraft();
        }),
        catchError((err) => this.handleError(err)),
      );
  }

  updateProfile(payload: UpdateProfilePayload): Observable<ProfileViewResponse> {
    return this.http
      .patch<ProfileViewResponse>(`${this.baseUrl}/profile`, payload, {
        headers: this.authHeaders(),
      })
      .pipe(
        tap((profile) => this.profileState.set(profile)),
        catchError((err) => this.handleError(err)),
      );
  }

  listObjectives(): Observable<ObjectiveView[]> {
    return this.http
      .get<ObjectiveView[]>(`${this.baseUrl}/profile/objectives`, { headers: this.authHeaders() })
      .pipe(catchError((err) => this.handleError(err)));
  }

  createObjective(payload: ObjectivePayload): Observable<ObjectiveView> {
    return this.http
      .post<ObjectiveView>(`${this.baseUrl}/profile/objectives`, payload, {
        headers: this.authHeaders(),
      })
      .pipe(catchError((err) => this.handleError(err)));
  }

  updateObjective(objectiveId: string, payload: ObjectivePayload): Observable<ObjectiveView> {
    return this.http
      .put<ObjectiveView>(
        `${this.baseUrl}/profile/objectives/${encodeURIComponent(objectiveId)}`,
        payload,
        { headers: this.authHeaders() },
      )
      .pipe(catchError((err) => this.handleError(err)));
  }

  deleteObjective(objectiveId: string): Observable<void> {
    return this.http
      .delete<void>(`${this.baseUrl}/profile/objectives/${encodeURIComponent(objectiveId)}`, {
        headers: this.authHeaders(),
      })
      .pipe(catchError((err) => this.handleError(err)));
  }

  saveDraft(draft: OnboardingDraft): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  }

  loadDraft(): OnboardingDraft | null {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as OnboardingDraft;
    } catch {
      return null;
    }
  }

  clearDraft(): void {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  }

  private authHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (typeof window !== 'undefined') {
      for (const key of TOKEN_STORAGE_KEYS) {
        const token = window.localStorage.getItem(key);
        if (token && token.trim()) {
          headers = headers.set('Authorization', `Bearer ${token.trim()}`);
          break;
        }
      }
    }
    return headers;
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return throwError(
          () =>
            new Error(
              'No pudimos conectarnos con el servidor en este momento. No te preocupes, tus datos siguen guardados como borrador en este dispositivo.',
            ),
        );
      }
      if (error.status === 401) {
        return throwError(
          () =>
            new Error(
              'Inicia sesión para guardar tu perfil en tu cuenta. No te preocupes, tu borrador sigue guardado en este dispositivo.',
            ),
        );
      }
      const serverMsg =
        typeof error.error === 'object' && error.error !== null && 'message' in error.error
          ? Array.isArray(error.error.message)
            ? error.error.message.join('. ')
            : String(error.error.message)
          : error.message;
      return throwError(() => new Error(serverMsg || 'Error al comunicarse con el servidor.'));
    }
    return throwError(() => new Error('Ocurrió un error inesperado al procesar la solicitud.'));
  }
}

