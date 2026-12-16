import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionTokenStore } from '../auth/session-token.store';
import { AppError, toAppError } from '../http/app-error';

/**
 * Mecanismo central de errores HTTP:
 * - Convierte cualquier HttpErrorResponse en AppError con mensaje amigable.
 * - Ante un 401 de la API se limpia el token en memoria (sesión caducada);
 *   la navegación/redirección la deciden los guards y los componentes,
 *   nunca un interceptor.
 * - No registra contraseñas, tokens ni detalles internos del servidor.
 */
export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenStore = inject(SessionTokenStore);
  return next(req).pipe(
    catchError((error: unknown): Observable<never> => {
      const appError = toAppError(error);
      if (appError instanceof AppError && appError.status === 401 && req.url.startsWith(environment.apiBaseUrl)) {
        tokenStore.clear();
      }
      return throwError(() => appError);
    }),
  );
};
