import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { SessionTokenStore } from '../auth/session-token.store';

/**
 * Adjunta el token de sesión SOLO cuando:
 *  1. existe un token (estrategia aprobada y sesión iniciada vía BFF), y
 *  2. la petición va dirigida a la URL base del BFF configurada.
 * Nunca se adjunta a dominios externos ni a peticiones sin token.
 * En modo demo no hay token, así que este interceptor no altera nada.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(SessionTokenStore).getToken();
  const isApiRequest = req.url.startsWith(environment.apiBaseUrl);
  if (!token || !isApiRequest) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
