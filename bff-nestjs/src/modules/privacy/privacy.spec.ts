import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { AxiosResponse } from 'axios';
import { of } from 'rxjs';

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

function axiosOk<T>(data: T): AxiosResponse<T> {
  return { data, status: 200, statusText: 'OK', headers: {}, config: {} as never };
}

describe('PrivacyModule (HU-019)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let jwt: JwtService;
  let http: { get: jest.Mock; post: jest.Mock; put: jest.Mock; patch: jest.Mock; delete: jest.Mock };

  beforeAll(async () => {
    Object.assign(process.env, ENV);
    const { AppModule, setupApp } = await import('../../app.module');
    http = { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() };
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

  async function bearerFor(sub: string, role: string): Promise<string> {
    return `Bearer ${await jwt.signAsync({ sub, role })}`;
  }

  it('rechaza acceso sin JWT', async () => {
    const response = await fetch(`${baseUrl}/api/v1/privacy/consents`);
    expect(response.status).toBe(401);
  });

  it('propaga el sub del JWT al consultar consentimientos', async () => {
    http.get.mockReturnValueOnce(of(axiosOk([])));
    const response = await fetch(`${baseUrl}/api/v1/privacy/consents`, {
      headers: { authorization: await bearerFor('42', 'ATLETA') },
    });
    expect(response.status).toBe(200);
    expect(http.get).toHaveBeenCalledWith('/internal/v1/users/42/consents');
  });

  it('requiere rol ADMIN para revisar consentimiento de entrenador', async () => {
    const response = await fetch(`${baseUrl}/api/v1/privacy/trainers/10/consent/review`, {
      method: 'PATCH',
      headers: {
        authorization: await bearerFor('7', 'ENTRENADOR'),
        'content-type': 'application/json',
      },
      body: JSON.stringify({ estado_revision: 'APROBADO' }),
    });
    expect(response.status).toBe(403);
  });

  it('propaga revisadoPor del sub JWT en una revisión ADMIN', async () => {
    http.patch.mockReturnValueOnce(of(axiosOk({ estado_revision: 'APROBADO' })));
    const response = await fetch(`${baseUrl}/api/v1/privacy/trainers/10/consent/review`, {
      method: 'PATCH',
      headers: {
        authorization: await bearerFor('7', 'ADMIN'),
        'content-type': 'application/json',
      },
      body: JSON.stringify({ estado_revision: 'APROBADO', motivo: 'Verificado' }),
    });
    expect(response.status).toBe(200);
    expect(http.patch).toHaveBeenCalledWith(
      '/internal/v1/trainers/10/consent/review',
      { estado_revision: 'APROBADO', motivo: 'Verificado' },
      {
        headers: {
          'X-Internal-User-Id': '7',
          'X-Internal-User-Role': 'ADMIN',
        },
      },
    );
  });
});
