import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthApiService } from './auth-api.service';
import { LimitationsApiService } from './limitations-api.service';

describe('LimitationsApiService', () => {
  let service: LimitationsApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        LimitationsApiService,
        { provide: AuthApiService, useValue: { baseUrl: '/api/v1' } },
      ],
    });
    service = TestBed.inject(LimitationsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('consume los endpoints BFF de limitaciones, safe-exercises y contraindicaciones', () => {
    service.listLimitations('ACTIVA').subscribe((res) => expect(res.userId).toBe(1));
    httpMock.expectOne('/api/v1/limitations?status=ACTIVA').flush({ userId: 1, disclaimer: 'ok', items: [] });

    service
      .createLimitation({ bodyZone: 'rodilla izquierda', severity: 'MODERADA' })
      .subscribe((res) => expect(res.id).toBe(10));
    const createReq = httpMock.expectOne('/api/v1/limitations');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 10, invalidatedRecommendations: 1 });

    service.updateLimitation(10, { status: 'RESUELTA' }).subscribe((res) => expect(res.status).toBe('RESUELTA'));
    const patchReq = httpMock.expectOne('/api/v1/limitations/10');
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({ id: 10, status: 'RESUELTA' });

    service.getSafeExercises().subscribe((res) => expect(res.rulesVersion).toBe('1.0.0'));
    httpMock
      .expectOne('/api/v1/limitations/safe-exercises')
      .flush({ userId: 1, rulesVersion: '1.0.0', activeLimitationsCount: 0, allowedExercises: [], blockedExercises: [] });

    service.listContraindications().subscribe((res) => expect(res.items.length).toBe(0));
    httpMock.expectOne('/api/v1/contraindications').flush({ items: [] });

    service
      .createContraindication({ exerciseId: 2, limitationId: 10, reason: 'Alto impacto' })
      .subscribe((res) => expect(res.id).toBe(1));
    const cReq = httpMock.expectOne('/api/v1/contraindications');
    expect(cReq.request.method).toBe('POST');
    cReq.flush({ id: 1, exerciseId: 2, limitationId: 10, reason: 'Alto impacto' });
  });
});
