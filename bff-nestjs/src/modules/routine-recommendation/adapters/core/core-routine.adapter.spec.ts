import { of } from 'rxjs';
import { CoreRoutineAdapter } from './core-routine.adapter';
import { RoutineCoreUnavailableException, RoutineCoreRejectedException } from '../../exceptions/routine-recommendation.exceptions';

function mockHttp(overrides: Record<string, any> = {}) {
  return { get: jest.fn(), post: jest.fn(), patch: jest.fn(), ...overrides } as any;
}
function config() {
  return { getOrThrow: () => 'internal-key' } as any;
}

describe('CoreRoutineAdapter', () => {
  it('getProfile mapea respuesta exitosa', async () => {
    const http = mockHttp({ get: jest.fn().mockReturnValue(of({ data: { physicalProfile: { nivel_actividad: 'MEDIO' }, onboardingCompleted: true } })) });
    const adapter = new CoreRoutineAdapter(http, config());
    const res = await adapter.getProfile(7, 'corr-1');
    expect(res.physicalProfile?.nivel_actividad).toBe('MEDIO');
    expect(res.onboardingCompleted).toBe(true);
  });

  it('getProfile Core caído lanza CoreUnavailable', async () => {
    const err: any = new Error('caida');
    err.isAxiosError = true;
    err.code = 'ECONNREFUSED';
    const http = mockHttp({ get: jest.fn().mockImplementation(() => { throw err; }) });
    const adapter = new CoreRoutineAdapter(http, config());
    await expect(adapter.getProfile(1)).rejects.toBeInstanceOf(RoutineCoreUnavailableException);
  });

  it('getProfile 4xx lanza CoreRejected', async () => {
    const err: any = new Error('bad');
    err.isAxiosError = true;
    err.response = { status: 400, data: { errorCode: 'X', message: 'msg' } };
    const http = mockHttp({ get: jest.fn().mockImplementation(() => { throw err; }) });
    const adapter = new CoreRoutineAdapter(http, config());
    await expect(adapter.getProfile(1)).rejects.toBeInstanceOf(RoutineCoreRejectedException);
  });

  it('getProfile error no-axios lanza CoreUnavailable', async () => {
    const http = mockHttp({ get: jest.fn().mockImplementation(() => { throw new Error('boom'); }) });
    const adapter = new CoreRoutineAdapter(http, config());
    await expect(adapter.getProfile(1)).rejects.toBeInstanceOf(RoutineCoreUnavailableException);
  });

  it('getActiveLimitations filtra por status ACTIVA', async () => {
    const http = mockHttp({ get: jest.fn().mockReturnValue(of({ data: { userId: 7, items: [{ id: 3, status: 'ACTIVA', bodyZone: 'rodilla' }, { id: 4, status: 'INACTIVA' }] } })) });
    const adapter = new CoreRoutineAdapter(http, config());
    const res = await adapter.getActiveLimitations(7, 'corr-1');
    expect(res.items.length).toBe(2);
  });

  it('createRecommendation envía payload y retorna', async () => {
    const http = mockHttp({ post: jest.fn().mockReturnValue(of({ data: { programId: 99, validationStatus: 'PENDING', requiresTrainerApproval: true, rulesVersion: 'v1', generatedAt: '2026-01-01' } })) });
    const adapter = new CoreRoutineAdapter(http, config());
    const res = await adapter.createRecommendation(7, {} as any, 'corr-1');
    expect((res as any).programId).toBe(99);
  });

  it('createRecommendation Core caído lanza CoreUnavailable', async () => {
    const err: any = new Error('down');
    err.isAxiosError = true;
    err.code = 'ECONNREFUSED';
    const http = mockHttp({ post: jest.fn().mockImplementation(() => { throw err; }) });
    const adapter = new CoreRoutineAdapter(http, config());
    await expect(adapter.createRecommendation(1, {} as any)).rejects.toBeInstanceOf(RoutineCoreUnavailableException);
  });

  it('propaga X-Actor-Role de entrenador y soporta perfil camelCase del Core', async () => {
    const http = mockHttp({
      get: jest.fn().mockReturnValue(of({ data: { physicalProfile: { activityLevel: 'ALTA', heightCm: 180, weightKg: 78 }, onboardingCompleted: true } })),
      patch: jest.fn().mockReturnValue(of({ data: { id: 10, validationStatus: 'APROBADA', requiresTrainerApproval: false, generatedAt: '2026-04-01' } })),
    });
    const adapter = new CoreRoutineAdapter(http, config());

    const profile = await adapter.getProfile(7, 'corr-2', 'ENTRENADOR');
    expect(profile.physicalProfile?.activityLevel).toBe('ALTA');
    expect(http.get).toHaveBeenCalledWith(
      '/internal/users/7/profile',
      expect.objectContaining({ headers: expect.objectContaining({ 'X-Actor-Role': 'ENTRENADOR' }) }),
    );

    const decided = await adapter.decideRecommendation(7, 10, 'APROBADA', 'OK', 'corr-3', 'ENTRENADOR');
    expect(decided.validationStatus).toBe('APROBADA');
    expect(http.patch).toHaveBeenCalledWith(
      '/internal/users/7/recommendations/10/decision',
      { decision: 'APROBADA', reason: 'OK' },
      expect.objectContaining({ headers: expect.objectContaining({ 'X-Actor-Role': 'ENTRENADOR' }) }),
    );
  });

  it('cubre getSafeExercises, listRecommendations, getRecommendation y manejo de errores', async () => {
    const http = mockHttp({
      get: jest.fn((url: string) => {
        if (url.endsWith('/safe-exercises')) {
          return of({ data: { userId: 7, rulesVersion: '1.0.0', allowedExercises: [] } });
        }
        if (url.endsWith('/recommendations')) {
          return of({ data: { items: [], total: 0 } });
        }
        return of({ data: { id: 5, validationStatus: 'PENDIENTE_VALIDACION' } });
      }),
    });
    const adapter = new CoreRoutineAdapter(http, config());
    expect((await adapter.getSafeExercises(7)).rulesVersion).toBe('1.0.0');
    expect((await adapter.listRecommendations(7)).total).toBe(0);
    expect((await adapter.getRecommendation(7, 5)).id).toBe(5);

    const err: any = new Error('fail');
    err.isAxiosError = true;
    err.response = { status: 500, data: {} };
    const failing = new CoreRoutineAdapter(
      mockHttp({
        get: jest.fn(() => { throw err; }),
        patch: jest.fn(() => { throw err; }),
      }),
      config(),
    );
    await expect(failing.getSafeExercises(7)).rejects.toBeInstanceOf(RoutineCoreUnavailableException);
    await expect(failing.listRecommendations(7)).rejects.toBeInstanceOf(RoutineCoreUnavailableException);
    await expect(failing.getRecommendation(7, 5)).rejects.toBeInstanceOf(RoutineCoreUnavailableException);
    await expect(failing.decideRecommendation(7, 5, 'RECHAZADA')).rejects.toBeInstanceOf(RoutineCoreUnavailableException);
  });
});
