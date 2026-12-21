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

function axiosErr(status: number, message: string): AxiosError {
  return new AxiosError(message, 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'ERR',
    data: { status, message },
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
            birthDate: '1998-05-10',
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

  it('valida consentimiento informado y rangos antes de llamar al Core en onboarding', async () => {
    const auth = await bearerFor('42');
    const invalidRes = await fetch(`${baseUrl}/api/v1/profile/onboarding`, {
      method: 'PUT',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personal: { name: 'Laura Gómez', birthDate: '1998-05-10', gender: 'Femenino' },
        physical: { heightCm: 165, weightKg: 68, activityLevel: 'MODERADA' },
        objective: { type: 'GANAR_MASA', targetValue: 72, deadline: '2027-03-15' },
        consentAccepted: false,
      }),
    });

    expect(invalidRes.status).toBe(400);
    expect(http.put).not.toHaveBeenCalled();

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

  it('propaga 403 cuando Core rechaza propiedad de objetivo ajeno y 502 cuando Core falla', async () => {
    const auth = await bearerFor('99');
    http.delete.mockReturnValueOnce(throwError(() => axiosErr(403, 'No tienes permiso para eliminar este objetivo')));

    const forbidden = await fetch(`${baseUrl}/api/v1/profile/objectives/55`, {
      method: 'DELETE',
      headers: { Authorization: auth },
    });
    expect(forbidden.status).toBe(403);

    http.get.mockReturnValueOnce(throwError(() => new Error('ECONNREFUSED')));
    const badGateway = await fetch(`${baseUrl}/api/v1/profile`, {
      headers: { Authorization: auth },
    });
    expect(badGateway.status).toBe(502);
  });
});
