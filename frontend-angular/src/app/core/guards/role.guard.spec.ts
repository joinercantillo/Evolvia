import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthApiService } from '../services/auth-api.service';
import { roleGuard } from './role.guard';

describe('roleGuard', () => {
  const state = { url: '/admin' } as RouterStateSnapshot;
  const route = {} as ActivatedRouteSnapshot;

  function setup(authMock: Partial<AuthApiService>) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthApiService, useValue: authMock }],
    });
    return TestBed.inject(Router);
  }

  it('redirige a /login si el usuario no está autenticado', () => {
    setup({ isAuthenticated: () => false });
    const guard = roleGuard(['ADMIN']);
    const result = TestBed.runInInjectionContext(() => guard(route, state));
    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toContain('/login');
  });

  it('permite acceso si el rol está autorizado', () => {
    setup({
      isAuthenticated: () => true,
      hasAnyRole: (roles) => roles.includes('ADMIN'),
    });
    const guard = roleGuard(['ADMIN']);
    const result = TestBed.runInInjectionContext(() => guard(route, state));
    expect(result).toBe(true);
  });

  it('redirige al portal por defecto del usuario si su rol no está autorizado', () => {
    setup({
      isAuthenticated: () => true,
      hasAnyRole: () => false,
      getDefaultRouteForRole: () => '/athlete',
    });
    const guard = roleGuard(['ADMIN']);
    const result = TestBed.runInInjectionContext(() => guard(route, state));
    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/athlete');
  });
});
