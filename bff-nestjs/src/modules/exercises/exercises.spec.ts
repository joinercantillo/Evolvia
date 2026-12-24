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
}

describe('HU-009 /api/v1/exercises', () => {
  const JWT_SECRET = 'secreto-de-prueba-de-32-caracteres!!';
  const INTERNAL_KEY = 'k';
  const jwt = new JwtService({ secret: JWT_SECRET });

  let app: INestApplication;
  let core: Server;
  let baseUrl: string;
  let calls: RecordedCall[] = [];
  let nextCoreOverride: { status: number; body: unknown } | null = null;

  const samplePage = {
    userId: 1,
    rulesVersion: '1.0.0',
    evaluatedAt: '2026-03-01T15:35:00Z',
    disclaimer: 'La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.',
    activeLimitationsCount: 1,
    page: 0,
    size: 9,
    totalElements: 2,
    totalPages: 1,
    facets: {
      muscleGroups: ['gluteos', 'piernas'],
      difficultyLevels: ['PRINCIPIANTE', 'INTERMEDIO', 'AVANZADO'],
      equipments: ['COLCHONETA', 'SIN_EQUIPO'],
      environments: ['CASA_SIN_EQUIPO', 'CASA_CON_EQUIPO', 'GIMNASIO'],
    },
    items: [
      {
        id: 1,
        name: 'Puente de glúteo',
        muscleGroup: 'gluteos',
        difficultyLevel: 'PRINCIPIANTE',
        description: 'Bajo impacto',
        correctTechnique: 'Elevar cadera alineada',
        equipment: 'COLCHONETA',
        environment: 'CASA_SIN_EQUIPO',
        media: {
          url: '/exercises/puente-gluteo.svg',
          type: 'IMAGEN',
          altText: 'Ilustración de puente de glúteo',
          source: 'EvolvIA Biblioteca Ilustrada',
          license: 'CC BY 4.0',
        },
        eligibilityStatus: 'PERMITIDO',
        allowed: true,
        blockReasons: [],
      },
      {
        id: 2,
        name: 'Sentadilla con salto',
        muscleGroup: 'piernas',
        difficultyLevel: 'AVANZADO',
        description: 'Pliométrico',
        correctTechnique: 'Aterrizar suave',
        equipment: 'SIN_EQUIPO',
        environment: 'CASA_SIN_EQUIPO',
        media: {
          url: '/exercises/sentadilla-salto.svg',
          type: 'IMAGEN',
          altText: 'Ilustración de sentadilla con salto',
          source: 'EvolvIA Biblioteca Ilustrada',
          license: 'CC BY 4.0',
        },
        eligibilityStatus: 'BLOQUEADO',
        allowed: false,
        blockReasons: [
          {
            code: 'EXPLICIT_CONTRAINDICATION',
            limitationId: 1,
            message: 'Alto impacto articular contraindicado para rodilla izquierda',
          },
        ],
      },
    ],
  };

  const sampleDetail = {
    userId: 1,
    rulesVersion: '1.0.0',
    evaluatedAt: '2026-03-01T15:35:00Z',
    disclaimer: samplePage.disclaimer,
    activeLimitationsCount: 1,
    exercise: samplePage.items[1],
    alternativesByEnvironment: [
      {
        environment: 'CASA_SIN_EQUIPO',
        available: true,
        alternatives: [
          {
            id: 10,
            name: 'Sentadilla asistida a silla',
            muscleGroup: 'piernas',
            difficultyLevel: 'PRINCIPIANTE',
            equipment: 'SIN_EQUIPO',
            environment: 'CASA_SIN_EQUIPO',
          },
        ],
      },
      { environment: 'CASA_CON_EQUIPO', available: false, alternatives: [] },
      { environment: 'GIMNASIO', available: false, alternatives: [] },
    ],
  };

  beforeAll(async () => {
    core = createServer((req, res) => {
      req.resume();
      req.on('end', () => {
        calls.push({
          method: req.method ?? '',
          url: req.url ?? '',
          headers: req.headers,
        });

        if (nextCoreOverride) {
          const override = nextCoreOverride;
          nextCoreOverride = null;
          res.writeHead(override.status, { 'content-type': 'application/json' });
          res.end(JSON.stringify(override.body));
          return;
        }

        if (req.url?.match(/\/internal\/users\/\d+\/exercises\/\d+$/)) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify(sampleDetail));
          return;
        }

        if (req.url?.includes('/exercises')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify(samplePage));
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

  it('exige JWT válido en catálogo y detalle de ejercicios', async () => {
    expect((await fetch(`${baseUrl}/exercises`)).status).toBe(401);
    expect((await fetch(`${baseUrl}/exercises/2`)).status).toBe(401);
  });

  it('propaga filtros, paginación y cabeceras de actor sin alterar la evaluación de seguridad del Core', async () => {
    const token = tokenFor('1', 'ATLETA');
    const url =
      `${baseUrl}/exercises?q=sentadilla&muscleGroup=piernas&difficulty=AVANZADO` +
      '&equipment=SIN_EQUIPO&environment=CASA_SIN_EQUIPO&eligibility=ALL&page=0&size=6';
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(samplePage);
    expect(calls).toHaveLength(1);
    expect(calls[0].headers['x-internal-api-key']).toBe(INTERNAL_KEY);
    expect(calls[0].headers['x-actor-user-id']).toBe('1');
    expect(calls[0].headers['x-actor-role']).toBe('ATLETA');
    expect(calls[0].url).toContain('/internal/users/1/exercises?');
    expect(calls[0].url).toContain('q=sentadilla');
    expect(calls[0].url).toContain('muscleGroup=piernas');
    expect(calls[0].url).toContain('difficulty=AVANZADO');
    expect(calls[0].url).toContain('equipment=SIN_EQUIPO');
    expect(calls[0].url).toContain('environment=CASA_SIN_EQUIPO');
    expect(calls[0].url).toContain('eligibility=ALL');
    expect(calls[0].url).toContain('page=0');
    expect(calls[0].url).toContain('size=6');
  });

  it('consulta la ficha técnica con alternativas seguras por entorno', async () => {
    const coachToken = tokenFor('2', 'ENTRENADOR');
    const res = await fetch(`${baseUrl}/exercises/2`, {
      headers: { authorization: `Bearer ${coachToken}` },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(sampleDetail);
    expect(calls[0].url).toBe('/internal/users/2/exercises/2');
    expect(calls[0].headers['x-actor-role']).toBe('ENTRENADOR');
  });

  it('rechaza parámetros inválidos o no permitidos antes de llamar al Core', async () => {
    const token = tokenFor('1', 'ATLETA');

    expect(
      (await fetch(`${baseUrl}/exercises?difficulty=EXTREMA`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?environment=PLAYA`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?size=100`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?page=-1`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?page=1.5`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?page=abc`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?size=0`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?q=${encodeURIComponent('<script>alert(1)</script>')}`, {
        headers: { authorization: `Bearer ${token}` },
      })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?muscleGroup=12345`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?equipment=${encodeURIComponent('BARRA;DROP')}`, {
        headers: { authorization: `Bearer ${token}` },
      })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises?unknownParam=1`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises/no-numerico`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises/0`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(
      (await fetch(`${baseUrl}/exercises/-5`, { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('propaga errores controlados del Core y traduce fallos inesperados a 502 con correlationId', async () => {
    const token = tokenFor('1', 'ATLETA');

    nextCoreOverride = { status: 404, body: { message: 'Ejercicio no encontrado' } };
    const notFound = await fetch(`${baseUrl}/exercises/999`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(notFound.status).toBe(404);
    expect((await notFound.json()).message).toBe('Ejercicio no encontrado');

    nextCoreOverride = { status: 400, body: {} };
    const fallback400 = await fetch(`${baseUrl}/exercises`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(fallback400.status).toBe(400);
    expect((await fallback400.json()).message).toBe('Parámetros de consulta inválidos');

    nextCoreOverride = { status: 500, body: { message: 'Boom' } };
    const badGateway = await fetch(`${baseUrl}/exercises`, {
      headers: {
        authorization: `Bearer ${token}`,
        'x-correlation-id': 'corr-hu009-test',
      },
    });
    expect(badGateway.status).toBe(502);
    expect(badGateway.headers.get('x-correlation-id')).toBe('corr-hu009-test');

    const { ExercisesService } = await import('./exercises.service');
    const { throwError } = await import('rxjs');
    const { AxiosError } = await import('axios');
    const brokenHttp = {
      get: jest
        .fn()
        .mockReturnValueOnce(throwError(() => new AxiosError('ECONNREFUSED')))
        .mockReturnValueOnce(throwError(() => new Error('unexpected'))),
    };
    const svc = new ExercisesService(brokenHttp as never);
    await expect(svc.listExercises({ userId: '1', role: 'ATLETA' }, {})).rejects.toMatchObject({ status: 502 });
    await expect(svc.getExerciseDetail({ userId: '1', role: 'ATLETA' }, 1)).rejects.toMatchObject({ status: 502 });
  });

  it('documenta en OpenAPI/Swagger todos los endpoints y esquemas de HU-009', () => {
    const options = new DocumentBuilder()
      .setTitle('EVOLVIA BFF')
      .setVersion('1')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', name: 'Authorization', in: 'header' },
        'bearer',
      )
      .build();
    const doc = SwaggerModule.createDocument(app, options);

    expect(doc.paths['/api/v1/exercises']).toBeDefined();
    expect(doc.paths['/api/v1/exercises/{id}']).toBeDefined();
    expect(doc.components?.schemas?.ExerciseCatalogPageResponseDto).toBeDefined();
    expect(doc.components?.schemas?.ExerciseDetailResponseDto).toBeDefined();
  });
});
