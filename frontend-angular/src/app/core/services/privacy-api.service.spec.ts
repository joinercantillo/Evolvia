import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PrivacyApiService } from './privacy-api.service';

describe('PrivacyApiService', () => {
  let service: PrivacyApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    window.localStorage.setItem('evolvia_auth_access_token', 'test-token');
    TestBed.configureTestingModule({
      providers: [PrivacyApiService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PrivacyApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    window.localStorage.clear();
  });

  it('consulta consentimientos con autorización', () => {
    service.listConsents().subscribe();
    const request = http.expectOne(`${service.baseUrl}/privacy/consents`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush([]);
  });

  it('envía consentimiento general al endpoint correcto', () => {
    service.upsertConsent({
      version: '1.0',
      scope: 'IA_EXTERNA',
      status: 'ACEPTADO',
      effectiveDate: '2026-12-22',
    }).subscribe();
    const request = http.expectOne(`${service.baseUrl}/privacy/consents`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.scope).toBe('IA_EXTERNA');
    request.flush({});
  });

  it('envía revisión administrativa', () => {
    service.reviewTrainerConsent('10', { estado_revision: 'APROBADO', motivo: 'Verificado' }).subscribe();
    const request = http.expectOne(`${service.baseUrl}/privacy/trainers/10/consent/review`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body.estado_revision).toBe('APROBADO');
    request.flush({});
  });
});
