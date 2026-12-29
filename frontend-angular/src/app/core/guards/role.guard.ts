import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/auth.models';
import { AuthApiService } from '../services/auth-api.service';

export function roleGuard(allowedRoles: readonly UserRole[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthApiService);
    const router = inject(Router);

    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login'], {
        queryParams: { returnUrl: state.url },
      });
    }

    if (auth.hasAnyRole(allowedRoles)) {
      return true;
    }

    return router.createUrlTree([auth.getDefaultRouteForRole()]);
  };
}
