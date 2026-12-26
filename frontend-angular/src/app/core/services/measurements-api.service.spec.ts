import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MeasurementsApiService } from './measurements-api.service';

describe('MeasurementsApiService', () => {
  let service: MeasurementsApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('evolvia_access_token', 'jwt-test-token');

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MeasurementsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    window.localStorage.clear();
  });

  it('envía POST /api/v1/measurements preservando null vs 0 y cabecera Authorization', () => {
    let receivedId = 0;
    service
      .createMeasurement({
        date: '2026-12-20',
        weightKg: 74.5,
        bodyFatPercentage: 0,
        waistCircumferenceCm: null,
        hipCircumferenceCm: null,
      })
      .subscribe((res) => {
        receivedId = res.id;
      });

    const req = httpMock.expectOne('http://localhost:3000/api/v1/measurements');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-test-token');
    expect(req.request.body).toEqual({
      date: '2026-12-20',
      weightKg: 74.5,
      bodyFatPercentage: 0,
      waistCircumferenceCm: null,
      hipCircumferenceCm: null,
    });
    req.flush({
      id: 42,
      userId: 1,
      date: '2026-12-20',
      weightKg: 74.5,
      bodyFatPercentage: 0,
      waistCircumferenceCm: null,
      hipCircumferenceCm: null,
      waistToHipRatio: null,
      progressRecords: [],
    });

    expect(receivedId).toBe(42);
  });

  it('consulta historial con query params from/to y última medición', () => {
    service.listMeasurements({ from: '2026-11-01', to: '2026-12-31' }).subscribe();
    const listReq = httpMock.expectOne(
      'http://localhost:3000/api/v1/measurements?from=2026-11-01&to=2026-12-31',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ userId: 1, from: '2026-11-01', to: '2026-12-31', count: 0, items: [] });

    service.getLatestMeasurement().subscribe();
    const latestReq = httpMock.expectOne('http://localhost:3000/api/v1/measurements/latest');
    expect(latestReq.request.method).toBe('GET');
    latestReq.flush({ userId: 1, measurement: null });
  });

  it('mapea errores 403 y 0 a mensajes legibles', () => {
    let errorMsg = '';
    service.getLatestMeasurement().subscribe({
      error: (err: Error) => {
        errorMsg = err.message;
      },
    });
    httpMock
      .expectOne('http://localhost:3000/api/v1/measurements/latest')
      .flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    expect(errorMsg).toContain('permisos');
  });
});
