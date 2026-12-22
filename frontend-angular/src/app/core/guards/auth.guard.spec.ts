import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthApiService } from '../services/auth-api.service';

describe('authGuard', () => {
  const authMock = { isAuthenticated: vi.fn() };

  beforeEach(() => {
    authMock.isAuthenticated.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthApiService, useValue: authMock },
      ],
    });
  });

  it('permite el acceso cuando el usuario está autenticado', () => {
    authMock.isAuthenticated.mockReturnValue(true);
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/perfil' } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });

  it('redirige a login con returnUrl cuando no está autenticado', () => {
    authMock.isAuthenticated.mockReturnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/perfil' } as RouterStateSnapshot),
    ) as ReturnType<Router['createUrlTree']>;

    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/login?returnUrl=%2Fperfil');
  });
});
