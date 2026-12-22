import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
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

function axiosOk<T>(data: T): AxiosResponse<T> {
  return { data, status: 200, statusText: 'OK', headers: {}, config: {} as never };
}

function axiosErr(status: number, data: unknown): AxiosError {
  return new AxiosError('Core error', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'ERR',
    data,
    headers: {},
    config: {} as never,
  });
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

  it('registra, revoca y consulta consentimientos generales', async () => {
    http.post
      .mockReturnValueOnce(of(axiosOk({ id: '1', scope: 'DATOS_SENSIBLES', status: 'ACEPTADO' })))
      .mockReturnValueOnce(of(axiosOk({ id: '1', scope: 'DATOS_SENSIBLES', status: 'REVOCADO' })));
    const token = await bearerFor('42', 'ATLETA');

    const createResponse = await fetch(`${baseUrl}/api/v1/privacy/consents`, {
      method: 'POST',
      headers: { authorization: token, 'content-type': 'application/json' },
      body: JSON.stringify({
        version: '1.0',
        scope: 'DATOS_SENSIBLES',
        status: 'ACEPTADO',
        effectiveDate: '2026-12-22',
      }),
    });
    expect(createResponse.status).toBe(201);

    const revokeResponse = await fetch(`${baseUrl}/api/v1/privacy/consents/1/revoke`, {
      method: 'POST',
      headers: { authorization: token, 'content-type': 'application/json' },
      body: JSON.stringify({ effectiveDate: '2026-12-23' }),
    });
    expect(revokeResponse.status).toBe(201);
  });

  it('consulta y registra el consentimiento independiente de entrenador', async () => {
    http.get.mockReturnValueOnce(of(axiosOk({ entrenador_id: '10', estado_revision: 'PENDIENTE' })));
    http.put.mockReturnValueOnce(of(axiosOk({ entrenador_id: '10', estado_revision: 'PENDIENTE' })));
    const token = await bearerFor('10', 'ENTRENADOR');

    const getResponse = await fetch(`${baseUrl}/api/v1/privacy/trainer-consent`, {
      headers: { authorization: token },
    });
    expect(getResponse.status).toBe(200);

    const putResponse = await fetch(`${baseUrl}/api/v1/privacy/trainer-consent`, {
      method: 'PUT',
      headers: { authorization: token, 'content-type': 'application/json' },
      body: JSON.stringify({
        acepta_tratamiento_datos: true,
        fecha_consentimiento: '2026-12-22',
      }),
    });
    expect(putResponse.status).toBe(200);
  });

  it('exporta datos y gestiona solicitudes de eliminación', async () => {
    http.get
      .mockReturnValueOnce(of(axiosOk({ userId: '42', profile: {}, objectives: [] })))
      .mockReturnValueOnce(of(axiosOk([{ id: '1', status: 'PENDIENTE' }])));
    http.post.mockReturnValueOnce(of(axiosOk({ id: '1', status: 'PENDIENTE' })));
    const token = await bearerFor('42', 'ATLETA');

    const exportResponse = await fetch(`${baseUrl}/api/v1/privacy/export`, {
      headers: { authorization: token },
    });
    expect(exportResponse.status).toBe(200);

    const createResponse = await fetch(`${baseUrl}/api/v1/privacy/deletion-requests`, {
      method: 'POST',
      headers: { authorization: token, 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'Eliminar mis datos' }),
    });
    expect(createResponse.status).toBe(201);

    const listResponse = await fetch(`${baseUrl}/api/v1/privacy/deletion-requests`, {
      headers: { authorization: token },
    });
    expect(listResponse.status).toBe(200);
  });

  it('propaga errores conocidos de Core', async () => {
    http.get.mockReturnValueOnce(throwError(() => axiosErr(404, { message: 'Consentimiento no encontrado' })));
    const response = await fetch(`${baseUrl}/api/v1/privacy/consents`, {
      headers: { authorization: await bearerFor('42', 'ATLETA') },
    });
    expect(response.status).toBe(404);
  });

  it('convierte errores de Core sin mensaje y fallos de red', async () => {
    http.get
      .mockReturnValueOnce(throwError(() => axiosErr(400, null)))
      .mockReturnValueOnce(throwError(() => new Error('network')));

    const first = await fetch(`${baseUrl}/api/v1/privacy/consents`, {
      headers: { authorization: await bearerFor('42', 'ATLETA') },
    });
    expect(first.status).toBe(400);

    const second = await fetch(`${baseUrl}/api/v1/privacy/consents`, {
      headers: { authorization: await bearerFor('42', 'ATLETA') },
    });
    expect(second.status).toBe(502);
  });
});
