import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProgramsApiService } from './programs-api.service';
import { AuthApiService } from './auth-api.service';

describe('ProgramsApiService', () => {
  let service: ProgramsApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ProgramsApiService,
        { provide: AuthApiService, useValue: { baseUrl: '/api/v1' } },
      ],
    });
    service = TestBed.inject(ProgramsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('calls BFF endpoints for list, detail, create manual, activate, and AI generation', () => {
    service.listPrograms().subscribe((res) => expect(res.userId).toBe(1));
    httpMock
      .expectOne('/api/v1/programs')
      .flush({ userId: 1, rulesVersion: '1.0.0', activeLimitationsCount: 0, disclaimer: 'ok', items: [] });

    service.getProgram(101).subscribe((res) => expect(res.id).toBe(101));
    httpMock.expectOne('/api/v1/programs/101').flush({ id: 101 });

    service
      .createManualProgram({
        objectiveId: 20,
        name: 'Plan Base',
        weeks: [{ weekNumber: 1, focus: 'Base', sessions: [{ dayIndex: 1, durationMin: 45, exercises: [{ exerciseId: 1, sets: 3, reps: 12 }] }] }],
      })
      .subscribe((res) => expect(res.id).toBe(101));
    const createReq = httpMock.expectOne('/api/v1/programs/manual');
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 101 });

    service.activateProgram(101).subscribe((res) => expect(res.validationStatus).toBe('ACTIVO'));
    const activateReq = httpMock.expectOne('/api/v1/programs/101/activate');
    expect(activateReq.request.method).toBe('PATCH');
    activateReq.flush({ id: 101, validationStatus: 'ACTIVO' });

    service
      .generateAiRoutine({
        objectiveId: 20,
        equipmentMode: 'CASA_SIN_EQUIPO',
        daysPerWeek: 3,
        weeksCount: 4,
        sessionDurationMin: 45,
      })
      .subscribe((res) => expect(res.programId).toBe(202));
    const aiReq = httpMock.expectOne('/api/v1/routine-recommendations/programs/recommendations/generate');
    expect(aiReq.request.method).toBe('POST');
    aiReq.flush({ programId: 202, validationStatus: 'PENDIENTE_VALIDACION', requiresTrainerApproval: true });
  });

  it('surfaces backend error message when HTTP request fails', () => {
    let errorMsg = '';
    service.activateProgram(101).subscribe({
      error: (err: Error) => {
        errorMsg = err.message;
      },
    });
    httpMock
      .expectOne('/api/v1/programs/101/activate')
      .flush({ message: 'Requiere aprobación de entrenador' }, { status: 409, statusText: 'Conflict' });

    expect(errorMsg).toBe('Requiere aprobación de entrenador');
  });
});
