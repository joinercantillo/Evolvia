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
});
