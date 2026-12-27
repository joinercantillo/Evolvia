import { of, throwError } from 'rxjs';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

describe('DashboardModule', () => {
  const configMock = { getOrThrow: () => 'internal-secret' } as any;

  it('agrega el dashboard de atleta con todas las fuentes del Core', async () => {
    const http = {
      get: jest.fn((url: string) => {
        if (url.endsWith('/profile')) {
          return of({
            data: {
              user: { name: 'Ana Atleta' },
              physicalProfile: { heightCm: 170, weightKg: 68 },
              objectives: [{ id: '1', status: 'ACTIVO' }, { id: '2', status: 'PAUSADO' }],
              onboardingCompleted: true,
            },
          });
        }
        if (url.endsWith('/limitations')) {
          return of({ data: { items: [{ id: 10, status: 'ACTIVA' }] } });
        }
        if (url.endsWith('/measurements/latest')) {
          return of({ data: { latest: { measurement: { weightKg: 67.5, date: '2026-04-01' } } } });
        }
        if (url.endsWith('/programs')) {
          return of({ data: { items: [{ id: 1, validationStatus: 'ACTIVO' }, { id: 2, validationStatus: 'BORRADOR' }] } });
        }
        return of({ data: { items: [{ id: 5, validationStatus: 'PENDIENTE_VALIDACION' }] } });
      }),
    } as any;

    const service = new DashboardService(http, configMock);
    const controller = new DashboardController(service);
    const res = await controller.getAthleteDashboard({ user: { sub: '1', role: 'ATLETA' } });

    expect(res.role).toBe('ATLETA');
    expect(res.displayName).toBe('Ana Atleta');
    expect(res.onboardingCompleted).toBe(true);
    expect(res.bmi).toBe(23.5);
    expect(res.activeObjectivesCount).toBe(1);
    expect(res.activeLimitationsCount).toBe(1);
    expect(res.programsCount).toBe(2);
    expect(res.activeProgramsCount).toBe(1);
    expect(res.pendingRecommendationsCount).toBe(1);
    expect(res.latestWeightKg).toBe(67.5);
    expect(res.partialFailures).toEqual([]);
  });

  it('maneja fallos parciales sin caer el dashboard de atleta', async () => {
    const http = {
      get: jest.fn(() => throwError(() => new Error('core timeout'))),
    } as any;

    const service = new DashboardService(http, configMock);
    const res = await service.getAthleteDashboard({ userId: '1', role: 'ATLETA' });

    expect(res.partialFailures).toEqual([
      'profile',
      'limitations',
      'measurements',
      'programs',
      'recommendations',
    ]);
    expect(res.bmi).toBeNull();
  });

  it('agrega el dashboard de entrenador y tolera fallos parciales', async () => {
    const http = {
      get: jest.fn((url: string) => {
        if (url.includes('contraindications')) {
          return of({ data: { items: [{ id: 1 }, { id: 2 }] } });
        }
        if (url.includes('exercises')) {
          return of({ data: { items: [{ id: 1 }, { id: 2 }, { id: 3 }] } });
        }
        return throwError(() => new Error('unavailable'));
      }),
    } as any;

    const service = new DashboardService(http, configMock);
    const controller = new DashboardController(service);
    const res = await controller.getTrainerDashboard({ user: { sub: '2', role: 'ENTRENADOR' } });

    expect(res.role).toBe('ENTRENADOR');
    expect(res.contraindicationsCount).toBe(2);
    expect(res.catalogExercisesCount).toBe(3);
    expect(res.partialFailures).toEqual(['recommendations']);
  });

  it('agrega el dashboard de admin y tolera fallos parciales', async () => {
    const http = {
      get: jest.fn((url: string) => {
        if (url.includes('exercises')) {
          return of({ data: [{ id: 1 }, { id: 2 }] });
        }
        if (url.includes('contraindications')) {
          return throwError(() => new Error('down'));
        }
        return of({ data: { items: [{ id: 10 }] } });
      }),
    } as any;

    const service = new DashboardService(http, configMock);
    const controller = new DashboardController(service);
    const res = await controller.getAdminDashboard({ user: { sub: '3', role: 'ADMIN' } });

    expect(res.role).toBe('ADMIN');
    expect(res.catalogExercisesCount).toBe(2);
    expect(res.contraindicationsCount).toBe(0);
    expect(res.ownProgramsCount).toBe(1);
    expect(res.inheritedPortals).toEqual(['athlete', 'trainer', 'admin']);
    expect(res.partialFailures).toEqual(['contraindications']);
  });

  it('cubre ramas completas de entrenador y admin con respuestas exitosas y fallos', async () => {
    const httpTrainer = {
      get: jest.fn((url: string) => {
        if (url.includes('recommendations')) {
          return of({ data: { items: [{ id: 1, validationStatus: 'PENDIENTE_VALIDACION' }] } });
        }
        return throwError(() => new Error('down'));
      }),
    } as any;
    const trainerService = new DashboardService(httpTrainer, configMock);
    const trainerRes = await trainerService.getTrainerDashboard({ userId: '2', role: 'ENTRENADOR' });
    expect(trainerRes.pendingValidationsCount).toBe(1);
    expect(trainerRes.partialFailures).toEqual(['contraindications', 'exercises']);

    const httpAdmin = {
      get: jest.fn((url: string) => {
        if (url.includes('contraindications')) {
          return of({ data: { items: [{ id: 1 }, { id: 2 }] } });
        }
        return throwError(() => new Error('down'));
      }),
    } as any;
    const adminService = new DashboardService(httpAdmin, configMock);
    const adminRes = await adminService.getAdminDashboard({ userId: '3', role: 'ADMIN' });
    expect(adminRes.contraindicationsCount).toBe(2);
    expect(adminRes.partialFailures).toEqual(['exercises', 'programs']);
  });
});
