import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthApiService } from './auth-api.service';
import { RecommendationsApiService } from './recommendations-api.service';

describe('RecommendationsApiService', () => {
  let service: RecommendationsApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        RecommendationsApiService,
        { provide: AuthApiService, useValue: { baseUrl: '/api/v1' } },
      ],
    });
    service = TestBed.inject(RecommendationsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('consume los endpoints oficiales del contrato de recomendaciones IA', () => {
    service
      .generate({
        equipmentMode: 'GIMNASIO',
        daysPerWeek: 3,
        weeksCount: 4,
        sessionDurationMin: 45,
        startDate: '2026-05-01',
      })
      .subscribe((res) => expect(res.validationStatus).toBe('PENDIENTE_VALIDACION'));
    const genReq = httpMock.expectOne('/api/v1/programs/recommendations/generate');
    expect(genReq.request.method).toBe('POST');
    genReq.flush({ validationStatus: 'PENDIENTE_VALIDACION', requiresTrainerApproval: false });

    service.list().subscribe((res) => expect(res.total).toBe(1));
    httpMock.expectOne('/api/v1/recommendations').flush({ items: [{ id: 1 }], total: 1 });

    service.getById(1).subscribe((res) => expect(res.id).toBe(1));
    httpMock.expectOne('/api/v1/recommendations/1').flush({ id: 1 });

    service
      .decide(1, { decision: 'APROBADA', reason: 'Aprobado tras revisión' })
      .subscribe((res) => expect(res.decision).toBe('APROBADA'));
    const decReq = httpMock.expectOne('/api/v1/recommendations/1/decision');
    expect(decReq.request.method).toBe('PATCH');
    decReq.flush({ id: 1, decision: 'APROBADA', validationStatus: 'APROBADA' });
  });
});
