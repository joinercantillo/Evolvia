import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AUTH_SERVICE } from '../auth/auth.port';

/**
 * Guards de navegación del frontend (NO sustituyen la autorización real
 * del BFF/NestJS): leen el estado de sesión del puerto AUTH_SERVICE,
 * sea cual sea la implementación activa (demo o BFF).
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AUTH_SERVICE);
  const router = inject(Router);
  return auth.isAuthenticated() ? true : router.createUrlTree(['/login']);
};

/** Si ya hay sesión, Login/Register mandan al dashboard. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AUTH_SERVICE);
  const router = inject(Router);
  return auth.isAuthenticated() ? router.createUrlTree(['/dashboard']) : true;
};
