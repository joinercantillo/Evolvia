import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { createServer, IncomingHttpHeaders, Server } from 'http';
import { AddressInfo } from 'net';

interface RecordedCall {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: Record<string, unknown>;
}

describe('HU-007 /api/v1/limitations y /api/v1/contraindications', () => {
  const JWT_SECRET = 'secreto-de-prueba-de-32-caracteres!!';
  const INTERNAL_KEY = 'internal-test-key-hu007';
  const jwt = new JwtService({ secret: JWT_SECRET });

  let app: INestApplication;
  let core: Server;
  let baseUrl: string;
  let calls: RecordedCall[] = [];
  let nextCoreOverride: { status: number; body: unknown } | null = null;

  const sampleSafeExercises = {
    userId: 1,
    rulesVersion: '1.0.0',
    evaluatedAt: '2026-03-01T15:35:00Z',
    disclaimer: 'La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.',
    activeLimitationsCount: 1,
    allowedExercises: [
      { exerciseId: 1, name: 'Puente de glúteo', muscleGroup: 'gluteos', difficultyLevel: 'PRINCIPIANTE' },
    ],
    blockedExercises: [
      {
        exerciseId: 2,
        name: 'Sentadilla con salto',
        muscleGroup: 'piernas',
        difficultyLevel: 'AVANZADO',
        reasons: [
          {
            code: 'EXPLICIT_CONTRAINDICATION',
            limitationId: 1,
            message: 'Alto impacto articular contraindicado para rodilla izquierda',
          },
        ],
      },
    ],
  };

  beforeAll(async () => {
    core = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => (raw += chunk));
      req.on('end', () => {
        const parsedBody = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        calls.push({
          method: req.method ?? '',
          url: req.url ?? '',
          headers: req.headers,
          body: parsedBody,
        });

        if (nextCoreOverride) {
          const override = nextCoreOverride;
          nextCoreOverride = null;
          res.writeHead(override.status, { 'content-type': 'application/json' });
          res.end(JSON.stringify(override.body));
          return;
        }

        if (req.url?.includes('/safe-exercises')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify(sampleSafeExercises));
          return;
        }

        if (req.method === 'POST' && req.url?.includes('/limitations')) {
          res.writeHead(201, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              id: 10,
              userId: 1,
              bodyZone: parsedBody.bodyZone,
              description: parsedBody.description ?? null,
              severity: parsedBody.severity,
              status: 'ACTIVA',
              reportDate: parsedBody.reportDate ?? '2026-03-01',
              updatedAt: '2026-03-01T15:30:00',
              invalidatedRecommendations: 1,
              disclaimer: sampleSafeExercises.disclaimer,
            }),
          );
          return;
        }

        if (req.method === 'PATCH' && req.url?.includes('/limitations/')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              id: 10,
              userId: 1,
              bodyZone: 'rodilla izquierda',
              description: 'Actualizada',
              severity: parsedBody.severity ?? 'MODERADA',
              status: parsedBody.status ?? 'ACTIVA',
              reportDate: '2026-03-01',
              updatedAt: '2026-03-02T10:00:00',
              invalidatedRecommendations: 0,
              disclaimer: sampleSafeExercises.disclaimer,
            }),
          );
          return;
        }

        if (req.method === 'GET' && req.url?.includes('/limitations')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              userId: 1,
              disclaimer: sampleSafeExercises.disclaimer,
              items: [],
            }),
          );
          return;
        }

        if (req.method === 'POST' && req.url?.startsWith('/internal/contraindications')) {
          res.writeHead(201, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              id: 5,
              exerciseId: parsedBody.exerciseId,
              limitationId: parsedBody.limitationId,
              reason: parsedBody.reason,
            }),
          );
          return;
        }

        if (req.method === 'GET' && req.url?.startsWith('/internal/contraindications')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ items: [{ id: 5, exerciseId: 2, limitationId: 1, reason: 'Alto impacto' }] }));
          return;
        }

        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ message: 'No encontrado' }));
      });
    }).listen(0);

    Object.assign(process.env, {
      CORE_URL: `http://127.0.0.1:${(core.address() as AddressInfo).port}`,
      CORE_INTERNAL_API_KEY: INTERNAL_KEY,
      JWT_SECRET,
      CORS_ORIGIN: 'http://localhost',
    });

    const { AppModule, setupApp } = await import('../../app.module');
    const ref = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = ref.createNestApplication({ logger: false });
    setupApp(app);
    await app.listen(0);
    baseUrl = `${(await app.getUrl()).replace('[::1]', 'localhost')}/api/v1`;
  });

  beforeEach(() => {
    calls = [];
    nextCoreOverride = null;
  });

  afterAll(async () => {
    if (app) await app.close();
    if (core) core.close();
  });

  const tokenFor = (sub: string, role: string) => jwt.sign({ sub, role });

  it('exige JWT válido en todos los endpoints de limitaciones y contraindicaciones', async () => {
    expect((await fetch(`${baseUrl}/limitations`)).status).toBe(401);
    expect((await fetch(`${baseUrl}/limitations/safe-exercises`)).status).toBe(401);
    expect((await fetch(`${baseUrl}/contraindications`)).status).toBe(401);
  });

  it('permite al ATLETA crear, listar y actualizar sus propias limitaciones reenviando cabeceras internas', async () => {
    const athleteToken = tokenFor('1', 'ATLETA');

    const createRes = await fetch(`${baseUrl}/limitations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${athleteToken}` },
      body: JSON.stringify({
        bodyZone: 'rodilla izquierda',
        description: 'Molestia leve',
        severity: 'LEVE',
        reportDate: '2026-03-01',
      }),
    });
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.id).toBe(10);
    expect(created.invalidatedRecommendations).toBe(1);
    expect(created.disclaimer).toContain('no constituye diagnóstico');
    expect(calls[0].url).toBe('/internal/users/1/limitations');
    expect(calls[0].headers['x-internal-api-key']).toBe(INTERNAL_KEY);
    expect(calls[0].headers['x-actor-user-id']).toBe('1');
    expect(calls[0].headers['x-actor-role']).toBe('ATLETA');

    const listRes = await fetch(`${baseUrl}/limitations?status=ACTIVA`, {
      headers: { authorization: `Bearer ${athleteToken}` },
    });
    expect(listRes.status).toBe(200);
    expect(calls[1].url).toBe('/internal/users/1/limitations?status=ACTIVA');

    const listAllRes = await fetch(`${baseUrl}/limitations`, {
      headers: { authorization: `Bearer ${athleteToken}` },
    });
    expect(listAllRes.status).toBe(200);
    expect(calls[2].url).toBe('/internal/users/1/limitations');

    const patchRes = await fetch(`${baseUrl}/limitations/10`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${athleteToken}` },
      body: JSON.stringify({ severity: 'MODERADA', status: 'RESUELTA' }),
    });
    expect(patchRes.status).toBe(200);
    expect(calls[3].url).toBe('/internal/users/1/limitations/10');
  });

  it('valida DTOs y parámetros antes de llamar al Core', async () => {
    const athleteToken = tokenFor('1', 'ATLETA');

    const badSeverity = await fetch(`${baseUrl}/limitations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${athleteToken}` },
      body: JSON.stringify({ bodyZone: 'rodilla', severity: 'EXTREMA' }),
    });
    expect(badSeverity.status).toBe(400);

    const extraField = await fetch(`${baseUrl}/limitations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${athleteToken}` },
      body: JSON.stringify({ bodyZone: 'rodilla', severity: 'LEVE', userId: 999 }),
    });
    expect(extraField.status).toBe(400);

    const badId = await fetch(`${baseUrl}/limitations/no-es-numero`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${athleteToken}` },
      body: JSON.stringify({ severity: 'LEVE' }),
    });
    expect(badId.status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('devuelve íntegra la allowlist calculada por el Core sin modificarla ni filtrarla', async () => {
    const athleteToken = tokenFor('1', 'ATLETA');
    const res = await fetch(`${baseUrl}/limitations/safe-exercises`, {
      headers: { authorization: `Bearer ${athleteToken}` },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(sampleSafeExercises);
    expect(calls[0].url).toBe('/internal/users/1/safe-exercises');
  });

  it('restringe contraindicaciones a ENTRENADOR/ADMIN y permite filtros de consulta', async () => {
    const athleteToken = tokenFor('1', 'ATLETA');
    const coachToken = tokenFor('2', 'ENTRENADOR');

    const deniedCreate = await fetch(`${baseUrl}/contraindications`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${athleteToken}` },
      body: JSON.stringify({ exerciseId: 2, limitationId: 1, reason: 'Alto impacto' }),
    });
    expect(deniedCreate.status).toBe(403);

    const deniedList = await fetch(`${baseUrl}/contraindications`, {
      headers: { authorization: `Bearer ${athleteToken}` },
    });
    expect(deniedList.status).toBe(403);

    const deniedCoachWriteLimitation = await fetch(`${baseUrl}/limitations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${coachToken}` },
      body: JSON.stringify({ bodyZone: 'hombro', severity: 'LEVE' }),
    });
    expect(deniedCoachWriteLimitation.status).toBe(403);

    const createRes = await fetch(`${baseUrl}/contraindications`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${coachToken}` },
      body: JSON.stringify({ exerciseId: 2, limitationId: 1, reason: 'Alto impacto articular' }),
    });
    expect(createRes.status).toBe(201);
    expect(calls[0].url).toBe('/internal/contraindications');

    const listRes = await fetch(`${baseUrl}/contraindications?limitationId=1&exerciseId=2`, {
      headers: { authorization: `Bearer ${coachToken}` },
    });
    expect(listRes.status).toBe(200);
    expect(calls[1].url).toBe('/internal/contraindications?limitationId=1&exerciseId=2');
  });

  it('propaga errores controlados del Core y devuelve 502 ante fallos inesperados', async () => {
    const coachToken = tokenFor('2', 'ENTRENADOR');

    nextCoreOverride = { status: 409, body: { message: 'La contraindicación ya existe' } };
    const conflict = await fetch(`${baseUrl}/contraindications`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${coachToken}` },
      body: JSON.stringify({ exerciseId: 2, limitationId: 1, reason: 'Duplicada' }),
    });
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).message).toBe('La contraindicación ya existe');

    nextCoreOverride = { status: 404, body: {} };
    const fallback404 = await fetch(`${baseUrl}/contraindications`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${coachToken}` },
      body: JSON.stringify({ exerciseId: 99, limitationId: 1, reason: 'No existe' }),
    });
    expect(fallback404.status).toBe(404);
    expect((await fallback404.json()).message).toBe('Recurso no encontrado');

    nextCoreOverride = { status: 500, body: { message: 'Error interno' } };
    const badGateway = await fetch(`${baseUrl}/contraindications`, {
      headers: {
        authorization: `Bearer ${coachToken}`,
        'x-correlation-id': 'corr-hu007-test',
      },
    });
    expect(badGateway.status).toBe(502);
    expect(badGateway.headers.get('x-correlation-id')).toBe('corr-hu007-test');

    // Error de red (sin objeto response) y error genérico -> 502 BadGatewayException
    const { LimitationsService } = await import('./limitations.service');
    const { throwError } = await import('rxjs');
    const { AxiosError } = await import('axios');
    const brokenHttp = {
      get: jest
        .fn()
        .mockReturnValueOnce(throwError(() => new AxiosError('ECONNREFUSED')))
        .mockReturnValueOnce(throwError(() => new Error('unexpected'))),
    };
    const svc = new LimitationsService(brokenHttp as never);
    await expect(svc.getSafeExercises({ userId: '1', role: 'ATLETA' })).rejects.toMatchObject({ status: 502 });
    await expect(svc.getSafeExercises({ userId: '1', role: 'ATLETA' })).rejects.toMatchObject({ status: 502 });
  });

  it('documenta en OpenAPI/Swagger todos los endpoints de HU-007', () => {
    const options = new DocumentBuilder()
      .setTitle('EVOLVIA BFF')
      .setVersion('1')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', name: 'Authorization', in: 'header' },
        'bearer',
      )
      .build();
    const doc = SwaggerModule.createDocument(app, options);

    expect(doc.paths['/api/v1/limitations']).toBeDefined();
    expect(doc.paths['/api/v1/limitations/{id}']).toBeDefined();
    expect(doc.paths['/api/v1/limitations/safe-exercises']).toBeDefined();
    expect(doc.paths['/api/v1/contraindications']).toBeDefined();
    expect(doc.components?.schemas?.SafeExercisesResponseDto).toBeDefined();
    expect(doc.components?.schemas?.LimitationMutationResponseDto).toBeDefined();
  });
});
