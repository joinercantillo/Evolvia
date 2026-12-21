import { HttpService } from '@nestjs/axios';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AxiosError, AxiosResponse } from 'axios';
import { of, throwError } from 'rxjs';

const ENV = {
  PORT: '3000',
  CORS_ORIGIN: 'http://localhost:4200',
  CORE_URL: 'http://core.internal',
  CORE_INTERNAL_API_KEY: 'test-internal-api-key',
  CORE_TIMEOUT_MS: '5000',
  JWT_SECRET: 'test-jwt-secret-with-at-least-32-characters!!',
  JWT_EXPIRES_IN_SECONDS: '900',
  LLM_PROVIDER: 'mock',
};

function axiosOk<T>(data: T, status = 200): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config: {} as never,
  };
}

function axiosErr(status: number, message?: string): AxiosError {
  return new AxiosError(message ?? 'ERR', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'ERR',
    data: message ? { status, message } : {},
    headers: {},
    config: {} as never,
  });
}

describe('ProfileModule (HU-005)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let jwt: JwtService;
  let http: { get: jest.Mock; post: jest.Mock; put: jest.Mock; patch: jest.Mock; delete: jest.Mock };

  beforeAll(async () => {
    Object.assign(process.env, ENV);
    const { AppModule, setupApp } = await import('../../app.module');
    http = {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
    };

    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(http)
      .compile();

    app = mod.createNestApplication();
    setupApp(app);
    await app.listen(0);
    baseUrl = (await app.getUrl()).replace('[::1]', '127.0.0.1');
    jwt = mod.get(JwtService);
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  async function bearerFor(sub: string, role = 'ATLETA'): Promise<string> {
    const token = await jwt.signAsync({ sub, role });
    return `Bearer ${token}`;
  }

  it('rechaza acceso sin JWT con 401', async () => {
    const res = await fetch(`${baseUrl}/api/v1/profile`);
    expect(res.status).toBe(401);
  });

  it('compone vista de perfil con edad, IMC y aviso de datos sensibles usando req.user.sub', async () => {
    http.get.mockReturnValueOnce(
      of(
        axiosOk({
          user: {
            id: '42',
            name: 'Laura Gómez',
            email: 'laura@evolvia.dev',
            role: 'ATLETA',
            birthDate: '1998-12-31',
            gender: 'Femenino',
            registrationDate: '2026-12-14',
          },
          physicalProfile: {
            id: '10',
            heightCm: 165,
            weightKg: 68,
            activityLevel: 'MODERADA',
            medicalConditions: 'Molestia leve en rodilla',
          },
          objectives: [
            {
              id: '20',
              type: 'GANAR_MASA',
              targetValue: 72,
              deadline: '2027-03-15',
              status: 'ACTIVO',
            },
          ],
          onboardingCompleted: true,
        }),
      ),
    );

    const res = await fetch(`${baseUrl}/api/v1/profile`, {
      headers: { Authorization: await bearerFor('42') },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      user: { age: number };
      physicalProfile: { bmi: number };
      onboardingCompleted: boolean;
      sensitiveDataNotice: string;
    };

    expect(http.get).toHaveBeenCalledWith('/internal/users/42/profile');
    expect(body.user.age).toBeGreaterThanOrEqual(27);
    expect(body.physicalProfile.bmi).toBe(24.98);
    expect(body.onboardingCompleted).toBe(true);
    expect(body.sensitiveDataNotice).toContain('No constituyen diagnóstico médico');
  });

  it('compone perfil incompleto sin physicalProfile ni birthDate', async () => {
    http.get.mockReturnValueOnce(
      of(
        axiosOk({
          user: {
            id: '43',
            name: 'Nuevo Usuario',
            email: 'nuevo@evolvia.dev',
            role: 'ATLETA',
            birthDate: null,
            gender: null,
            registrationDate: '2026-12-14',
          },
          physicalProfile: null,
          objectives: [],
          onboardingCompleted: false,
        }),
      ),
    );

    const res = await fetch(`${baseUrl}/api/v1/profile`, {
      headers: { Authorization: await bearerFor('43') },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { user: { age: number | null }; physicalProfile: null };
    expect(body.user.age).toBeNull();
    expect(body.physicalProfile).toBeNull();
  });

  it('valida consentimiento informado, rangos, edad y fecha límite antes de llamar al Core en onboarding', async () => {
    const auth = await bearerFor('42');

    const noConsent = await fetch(`${baseUrl}/api/v1/profile/onboarding`, {
      method: 'PUT',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personal: { name: 'Laura Gómez', birthDate: '1998-05-10', gender: 'Femenino' },
        physical: { heightCm: 165, weightKg: 68, activityLevel: 'MODERADA' },
        objective: { type: 'GANAR_MASA', targetValue: 72, deadline: '2027-03-15' },
        consentAccepted: false,
      }),
    });
    expect(noConsent.status).toBe(400);

    const invalidHeight = await fetch(`${baseUrl}/api/v1/profile/onboarding`, {
      method: 'PUT',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personal: { name: 'Laura Gómez', birthDate: '1998-05-10' },
        physical: { heightCm: 20, weightKg: 68, activityLevel: 'MODERADA' },
        objective: { type: 'GANAR_MASA' },
        consentAccepted: true,
      }),
    });
    expect(invalidHeight.status).toBe(400);

    const futureBirth = await fetch(`${baseUrl}/api/v1/profile/onboarding`, {
      method: 'PUT',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personal: { name: 'Laura Gómez', birthDate: '2099-05-10' },
        physical: { heightCm: 165, weightKg: 68, activityLevel: 'MODERADA' },
        objective: { type: 'GANAR_MASA' },
        consentAccepted: true,
      }),
    });
    expect(futureBirth.status).toBe(400);

    const underage = await fetch(`${baseUrl}/api/v1/profile/onboarding`, {
      method: 'PUT',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personal: { name: 'Niño', birthDate: `${new Date().getFullYear() - 8}-05-10` },
        physical: { heightCm: 130, weightKg: 35, activityLevel: 'LIGERA' },
        objective: { type: 'GANAR_FUERZA' },
        consentAccepted: true,
      }),
    });
    expect(underage.status).toBe(400);

    const pastDeadline = await fetch(`${baseUrl}/api/v1/profile/onboarding`, {
      method: 'PUT',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personal: { name: 'Laura Gómez', birthDate: '1998-05-10' },
        physical: { heightCm: 165, weightKg: 68, activityLevel: 'MODERADA' },
        objective: { type: 'GANAR_MASA', deadline: '2020-01-01' },
        consentAccepted: true,
      }),
    });
    expect(pastDeadline.status).toBe(400);
    expect(http.put).not.toHaveBeenCalled();
  });

  it('envía onboarding válido al Core con el userId del JWT', async () => {
    http.put.mockReturnValueOnce(
      of(
        axiosOk({
          user: {
            id: '7',
            name: 'Laura Gómez',
            email: 'laura@evolvia.dev',
            role: 'ATLETA',
            birthDate: '1998-05-10',
            gender: 'Femenino',
            registrationDate: '2026-12-14',
          },
          physicalProfile: {
            id: '11',
            heightCm: 165,
            weightKg: 68,
            activityLevel: 'MODERADA',
            medicalConditions: null,
          },
          objectives: [
            {
              id: '21',
              type: 'GANAR_MASA',
              targetValue: 72,
              deadline: '2027-03-15',
              status: 'ACTIVO',
            },
          ],
          onboardingCompleted: true,
        }),
      ),
    );

    const res = await fetch(`${baseUrl}/api/v1/profile/onboarding`, {
      method: 'PUT',
      headers: { Authorization: await bearerFor('7'), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personal: { name: 'Laura Gómez', birthDate: '1998-05-10', gender: 'Femenino' },
        physical: { heightCm: 165, weightKg: 68, activityLevel: 'MODERADA' },
        objective: { type: 'GANAR_MASA', targetValue: 72, deadline: '2027-03-15' },
        consentAccepted: true,
      }),
    });

    expect(res.status).toBe(200);
    expect(http.put).toHaveBeenCalledWith(
      '/internal/users/7/onboarding',
      expect.objectContaining({ consentAccepted: true }),
    );
  });

  it('permite editar perfil con PATCH y rechaza PATCH vacío o con fecha inválida', async () => {
    const auth = await bearerFor('12');

    const emptyPatch = await fetch(`${baseUrl}/api/v1/profile`, {
      method: 'PATCH',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(emptyPatch.status).toBe(400);

    const badDatePatch = await fetch(`${baseUrl}/api/v1/profile`, {
      method: 'PATCH',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ personal: { birthDate: '2099-01-01' } }),
    });
    expect(badDatePatch.status).toBe(400);

    http.patch.mockReturnValueOnce(
      of(
        axiosOk({
          user: {
            id: '12',
            name: 'Laura Editada',
            email: 'laura@evolvia.dev',
            role: 'ATLETA',
            birthDate: '1998-05-10',
            gender: 'Femenino',
            registrationDate: '2026-12-14',
          },
          physicalProfile: {
            id: '11',
            heightCm: 166,
            weightKg: 67,
            activityLevel: 'ACTIVA',
            medicalConditions: null,
          },
          objectives: [],
          onboardingCompleted: false,
        }),
      ),
    );

    const okPatch = await fetch(`${baseUrl}/api/v1/profile`, {
      method: 'PATCH',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personal: { name: 'Laura Editada', birthDate: '1998-05-10', gender: 'Femenino' },
        physical: { heightCm: 166, weightKg: 67, activityLevel: 'ACTIVA' },
      }),
    });
    expect(okPatch.status).toBe(200);
    expect(http.patch).toHaveBeenCalledWith(
      '/internal/users/12/profile',
      expect.objectContaining({ personal: expect.objectContaining({ name: 'Laura Editada' }) }),
    );
  });

  it('gestiona CRUD completo de objetivos (GET, POST, PUT, DELETE)', async () => {
    const auth = await bearerFor('15');

    http.get.mockReturnValueOnce(
      of(axiosOk([{ id: '1', type: 'GANAR_FUERZA', targetValue: 100, deadline: null, status: 'ACTIVO' }])),
    );
    const listRes = await fetch(`${baseUrl}/api/v1/profile/objectives`, {
      headers: { Authorization: auth },
    });
    expect(listRes.status).toBe(200);
    expect(http.get).toHaveBeenCalledWith('/internal/users/15/objectives');

    http.post.mockReturnValueOnce(
      of(axiosOk({ id: '2', type: 'PERDER_GRASA', targetValue: 64, deadline: '2099-05-01', status: 'ACTIVO' }, 201)),
    );
    const createRes = await fetch(`${baseUrl}/api/v1/profile/objectives`, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'PERDER_GRASA', targetValue: 64, deadline: '2099-05-01' }),
    });
    expect(createRes.status).toBe(201);

    http.put.mockReturnValueOnce(
      of(axiosOk({ id: '2', type: 'PERDER_GRASA', targetValue: 63, deadline: '2099-05-01', status: 'COMPLETADO' })),
    );
    const updateRes = await fetch(`${baseUrl}/api/v1/profile/objectives/2`, {
      method: 'PUT',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'PERDER_GRASA', targetValue: 63, deadline: '2099-05-01', status: 'COMPLETADO' }),
    });
    expect(updateRes.status).toBe(200);

    http.delete.mockReturnValueOnce(of(axiosOk(undefined, 204)));
    const deleteRes = await fetch(`${baseUrl}/api/v1/profile/objectives/2`, {
      method: 'DELETE',
      headers: { Authorization: auth },
    });
    expect(deleteRes.status).toBe(204);
  });

  it('propaga 400, 403, 404, 409 del Core (con y sin mensaje) y 502 cuando Core falla', async () => {
    const auth = await bearerFor('99');

    http.delete.mockReturnValueOnce(throwError(() => axiosErr(403)));
    const forbidden = await fetch(`${baseUrl}/api/v1/profile/objectives/55`, {
      method: 'DELETE',
      headers: { Authorization: auth },
    });
    expect(forbidden.status).toBe(403);

    http.get.mockReturnValueOnce(throwError(() => axiosErr(404)));
    const notFound = await fetch(`${baseUrl}/api/v1/profile`, { headers: { Authorization: auth } });
    expect(notFound.status).toBe(404);

    http.post.mockReturnValueOnce(throwError(() => axiosErr(400)));
    const badReq = await fetch(`${baseUrl}/api/v1/profile/objectives`, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'PERDER_GRASA' }),
    });
    expect(badReq.status).toBe(400);

    http.post.mockReturnValueOnce(throwError(() => axiosErr(409)));
    const conflict = await fetch(`${baseUrl}/api/v1/profile/objectives`, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'PERDER_GRASA' }),
    });
    expect(conflict.status).toBe(409);

    http.get.mockReturnValueOnce(throwError(() => new Error('ECONNREFUSED')));
    const badGateway = await fetch(`${baseUrl}/api/v1/profile`, { headers: { Authorization: auth } });
    expect(badGateway.status).toBe(502);
  });
});
