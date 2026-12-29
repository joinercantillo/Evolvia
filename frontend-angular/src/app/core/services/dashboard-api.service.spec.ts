import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthApiService } from './auth-api.service';
import { DashboardApiService } from './dashboard-api.service';

describe('DashboardApiService', () => {
  let service: DashboardApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        DashboardApiService,
        { provide: AuthApiService, useValue: { baseUrl: '/api/v1' } },
      ],
    });
    service = TestBed.inject(DashboardApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('consulta los endpoints de dashboard para atleta, entrenador y admin', () => {
    service.getAthleteDashboard().subscribe((res) => expect(res.role).toBe('ATLETA'));
    httpMock.expectOne('/api/v1/dashboard/athlete').flush({ role: 'ATLETA', partialFailures: [] });

    service.getTrainerDashboard().subscribe((res) => expect(res.role).toBe('ENTRENADOR'));
    httpMock.expectOne('/api/v1/dashboard/trainer').flush({ role: 'ENTRENADOR', partialFailures: [] });

    service.getAdminDashboard().subscribe((res) => expect(res.role).toBe('ADMIN'));
    httpMock.expectOne('/api/v1/dashboard/admin').flush({ role: 'ADMIN', partialFailures: [] });
  });
});
