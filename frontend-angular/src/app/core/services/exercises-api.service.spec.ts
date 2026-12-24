import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ExercisesApiService } from './exercises-api.service';

describe('ExercisesApiService', () => {
  let service: ExercisesApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ExercisesApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('envía todos los filtros y paginación a GET /exercises', async () => {
    const promise = firstValueFrom(
      service.listExercises({
        q: 'puente',
        muscleGroup: 'gluteos',
        difficulty: 'PRINCIPIANTE',
        equipment: 'COLCHONETA',
        environment: 'CASA_SIN_EQUIPO',
        eligibility: 'ALLOWED',
        page: 1,
        size: 6,
      }),
    );

    const req = httpMock.expectOne((request) => request.url.endsWith('/exercises'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('q')).toBe('puente');
    expect(req.request.params.get('muscleGroup')).toBe('gluteos');
    expect(req.request.params.get('difficulty')).toBe('PRINCIPIANTE');
    expect(req.request.params.get('equipment')).toBe('COLCHONETA');
    expect(req.request.params.get('environment')).toBe('CASA_SIN_EQUIPO');
    expect(req.request.params.get('eligibility')).toBe('ALLOWED');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('size')).toBe('6');

    req.flush({
      userId: 1,
      rulesVersion: '1.0.0',
      evaluatedAt: '2026-03-01T15:35:00Z',
      disclaimer: 'Autodeclarada',
      activeLimitationsCount: 0,
      page: 1,
      size: 6,
      totalElements: 1,
      totalPages: 2,
      facets: { muscleGroups: ['gluteos'], difficultyLevels: ['PRINCIPIANTE'], equipments: ['COLCHONETA'], environments: ['CASA_SIN_EQUIPO'] },
      items: [],
    });

    const response = await promise;
    expect(response.totalElements).toBe(1);
  });

  it('consulta detalle y transforma errores HTTP con mensaje del servidor', async () => {
    const promise = firstValueFrom(service.getExerciseDetail(99));

    const req = httpMock.expectOne((request) => request.url.endsWith('/exercises/99'));
    expect(req.request.method).toBe('GET');
    req.flush({ message: 'Ejercicio no encontrado' }, { status: 404, statusText: 'Not Found' });

    await expect(promise).rejects.toThrow('Ejercicio no encontrado');
  });
});
