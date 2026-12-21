import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthApiService } from './auth-api.service';

const toBase64Url = (value: object): string =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const accessToken = `${toBase64Url({ alg: 'none', typ: 'JWT' })}.${toBase64Url({
  sub: 'user-1',
  role: 'ATLETA',
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.signature`;

describe('AuthApiService', () => {
  let service: AuthApiService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), AuthApiService],
    });
    service = TestBed.inject(AuthApiService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    window.localStorage.clear();
  });

  it('hace login, guarda tokens y actualiza la sesión', () => {
    service.login({ email: 'atleta@example.com', password: 'password123' }).subscribe();

    const request = httpTesting.expectOne('http://localhost:3000/api/v1/auth/login');
    expect(request.request.method).toBe('POST');
    request.flush({
      accessToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshToken: 'refresh-1',
    });

    expect(service.authenticated()).toBe(true);
    expect(service.getAccessToken()).toBe(accessToken);
    expect(window.localStorage.getItem('evolvia_auth_refresh_token')).toBe('refresh-1');
  });

  it('hace register al endpoint correspondiente', () => {
    service
      .register({
        name: 'Atleta Uno',
        email: 'atleta@example.com',
        password: 'password123',
        role: 'ATLETA',
      })
      .subscribe();

    const request = httpTesting.expectOne('http://localhost:3000/api/v1/auth/register');
    expect(request.request.method).toBe('POST');
    request.flush({ id: 'user-1' });
  });

  it('hace logout y limpia la sesión aunque la petición falle', () => {
    service.login({ email: 'atleta@example.com', password: 'password123' }).subscribe();
    httpTesting
      .expectOne('http://localhost:3000/api/v1/auth/login')
      .flush({
        accessToken,
        tokenType: 'Bearer',
        expiresIn: 900,
        refreshToken: 'refresh-1',
      });

    service.logout().subscribe({ error: () => undefined });

    const request = httpTesting.expectOne('http://localhost:3000/api/v1/auth/logout');
    expect(request.request.method).toBe('POST');
    request.flush(
      { statusCode: 502, message: 'Servicio no disponible', path: '/api/v1/auth/logout', correlationId: 'x', timestamp: '' },
      { status: 502, statusText: 'Bad Gateway' },
    );

    expect(window.localStorage.getItem('evolvia_auth_access_token')).toBeNull();
    expect(window.localStorage.getItem('evolvia_auth_refresh_token')).toBeNull();
    expect(service.authenticated()).toBe(false);
  });
});
