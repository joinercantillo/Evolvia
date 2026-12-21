import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthApiService } from '../services/auth-api.service';

const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthApiService);
  const router = inject(Router);
  const isBffRequest = request.url === auth.baseUrl || request.url.startsWith(`${auth.baseUrl}/`);
  const isPublicAuthRequest = isBffRequest && PUBLIC_AUTH_PATHS.some((path) =>
    request.url.replace(/\/+$/, '').endsWith(path),
  );
  const token = auth.getAccessToken();

  const authenticatedRequest =
    isBffRequest && token && !isPublicAuthRequest
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        !isBffRequest ||
        isPublicAuthRequest
      ) {
        return throwError(() => error);
      }

      const refreshToken = auth.getRefreshToken();
      if (!refreshToken) {
        auth.clearSession();
        void router.navigate(['/login']);
        return throwError(() => error);
      }

      return auth.refresh(refreshToken).pipe(
        switchMap(() => {
          const accessToken = auth.getAccessToken();
          const retriedRequest = accessToken
            ? request.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })
            : request;
          return next(retriedRequest);
        }),
        catchError((refreshError) => {
          auth.clearSession();
          void router.navigate(['/login']);
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
