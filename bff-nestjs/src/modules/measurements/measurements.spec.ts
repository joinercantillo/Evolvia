import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { createServer, IncomingHttpHeaders, Server } from 'http';
import { AddressInfo } from 'net';

interface RecordedCall {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: Record<string, unknown>;
}

describe('HU-006 /api/v1/measurements y /api/v1/users/:userId/measurements', () => {
  const JWT_SECRET = 'secreto-de-prueba-de-32-caracteres!!';
  const INTERNAL_KEY = 'internal-test-key';
  const jwt = new JwtService({ secret: JWT_SECRET });

  let app: INestApplication;
  let core: Server;
  let baseUrl: string;
  let calls: RecordedCall[] = [];
  let nextCoreOverride: { status: number; body: unknown } | null = null;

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

        if (req.method === 'POST' && req.url?.includes('/measurements')) {
          res.writeHead(201, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              id: 42,
              userId: 1,
              date: parsedBody.date,
              weightKg: parsedBody.weightKg ?? null,
              bodyFatPercentage: parsedBody.bodyFatPercentage ?? null,
              waistCircumferenceCm: parsedBody.waistCircumferenceCm ?? null,
              hipCircumferenceCm: parsedBody.hipCircumferenceCm ?? null,
              waistToHipRatio:
                parsedBody.waistCircumferenceCm && parsedBody.hipCircumferenceCm ? 0.84 : null,
              progressRecords: [
                {
                  id: 101,
                  measurementId: 42,
                  date: parsedBody.date,
                  indicator: 'peso_kg',
                  value: parsedBody.weightKg ?? 0,
                },
              ],
            }),
          );
          return;
        }

        if (req.method === 'GET' && req.url?.includes('/measurements/latest')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              userId: 1,
              measurement: {
                id: 42,
                userId: 1,
                date: '2026-12-20',
                weightKg: 74.5,
                bodyFatPercentage: null,
                waistCircumferenceCm: 81.2,
                hipCircumferenceCm: 96.5,
                waistToHipRatio: 0.84,
                progressRecords: [],
              },
            }),
          );
          return;
        }

        if (req.method === 'GET' && req.url?.includes('/measurements/progress')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              userId: 1,
              from: '2026-11-01',
              to: '2026-12-31',
              indicator: 'peso_kg',
              count: 1,
              items: [
                {
                  id: 101,
                  measurementId: 42,
                  date: '2026-12-20',
                  indicator: 'peso_kg',
                  value: 74.5,
                },
              ],
            }),
          );
          return;
        }

        if (req.method === 'GET' && req.url?.includes('/measurements')) {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              userId: 1,
              from: null,
              to: null,
              count: 1,
              items: [
                {
                  id: 42,
                  userId: 1,
                  date: '2026-12-20',
                  weightKg: 74.5,
                  bodyFatPercentage: 0,
                  waistCircumferenceCm: null,
                  hipCircumferenceCm: null,
                  waistToHipRatio: null,
                  progressRecords: [],
                },
              ],
            }),
          );
          return;
        }

        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ message: 'Not Found' }));
      });
    });

    await new Promise<void>((resolve) => core.listen(0, '127.0.0.1', () => resolve()));
    const corePort = (core.address() as AddressInfo).port;

    process.env.JWT_SECRET = JWT_SECRET;
    process.env.CORE_URL = `http://127.0.0.1:${corePort}`;
    process.env.CORE_INTERNAL_API_KEY = INTERNAL_KEY;
    process.env.CORS_ORIGIN = 'http://localhost:4200';
    process.env.LLM_PROVIDER = 'mock';

    const { AppModule, setupApp } = await import('../../app.module');
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    setupApp(app);
    await app.listen(0, '127.0.0.1');
    const appPort = (app.getHttpServer().address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${appPort}/api/v1`;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (core) {
      await new Promise<void>((resolve) => core.close(() => resolve()));
    }
  });

  beforeEach(() => {
    calls = [];
    nextCoreOverride = null;
  });

  const tokenFor = (sub: string, role: string) => jwt.sign({ sub, role }, { expiresIn: '15m' });

  it('requiere JWT válido (401 sin token)', async () => {
    const res = await fetch(`${baseUrl}/measurements`);
    expect(res.status).toBe(401);
  });

  it('registra medición preservando null vs 0 y propaga X-Internal-API-Key, actor y X-Correlation-Id', async () => {
    const token = tokenFor('1', 'ATLETA');
    const res = await fetch(`${baseUrl}/measurements`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'x-correlation-id': 'corr-hu006-test',
      },
      body: JSON.stringify({
        date: '2026-12-20',
        weightKg: 74.5,
        bodyFatPercentage: 0,
      }),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.bodyFatPercentage).toBe(0);
    expect(body.waistCircumferenceCm).toBeNull();
    expect(body.hipCircumferenceCm).toBeNull();
    expect(body.waistToHipRatio).toBeNull();

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('/internal/users/1/measurements');
    expect(calls[0].headers['x-internal-api-key']).toBe(INTERNAL_KEY);
    expect(calls[0].headers['x-actor-user-id']).toBe('1');
    expect(calls[0].headers['x-actor-role']).toBe('ATLETA');
    expect(calls[0].headers['x-correlation-id']).toBe('corr-hu006-test');
    expect(calls[0].body.bodyFatPercentage).toBe(0);
    expect(calls[0].body.waistCircumferenceCm).toBeNull();
  });

  it('rechaza medición sin ninguna medida, con fecha futura o con valor fuera de rango (400)', async () => {
    const token = tokenFor('1', 'ATLETA');

    const emptyRes = await fetch(`${baseUrl}/measurements`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2026-12-20' }),
    });
    expect(emptyRes.status).toBe(400);

    const futureRes = await fetch(`${baseUrl}/measurements`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2099-01-01', weightKg: 70 }),
    });
    expect(futureRes.status).toBe(400);

    const invalidDateRes = await fetch(`${baseUrl}/measurements`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2026-02-31', weightKg: 70 }),
    });
    expect(invalidDateRes.status).toBe(400);

    const outOfRangeRes = await fetch(`${baseUrl}/measurements`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2026-12-20', weightKg: 3 }),
    });
    expect(outOfRangeRes.status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('bloquea a ENTRENADOR en POST /measurements con 403 pero permite lectura', async () => {
    const coachToken = tokenFor('9', 'ENTRENADOR');

    const postRes = await fetch(`${baseUrl}/measurements`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${coachToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2026-12-20', weightKg: 70 }),
    });
    expect(postRes.status).toBe(403);

    const getRes = await fetch(`${baseUrl}/users/1/measurements?from=2026-11-01&to=2026-12-31`, {
      headers: { Authorization: `Bearer ${coachToken}` },
    });
    expect(getRes.status).toBe(200);
    expect(calls[0].url).toBe('/internal/users/1/measurements?from=2026-11-01&to=2026-12-31');

    const latestRes = await fetch(`${baseUrl}/users/1/measurements/latest`, {
      headers: { Authorization: `Bearer ${coachToken}` },
    });
    expect(latestRes.status).toBe(200);

    const progressRes = await fetch(
      `${baseUrl}/users/1/measurements/progress?from=2026-11-01&to=2026-12-31&indicator=peso_kg`,
      { headers: { Authorization: `Bearer ${coachToken}` } },
    );
    expect(progressRes.status).toBe(200);
  });

  it('consulta historial, latest y progress propios, y valida rango invertido (400)', async () => {
    const token = tokenFor('1', 'ATLETA');

    const listRes = await fetch(`${baseUrl}/measurements?from=2026-11-01&to=2026-12-31`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(listRes.status).toBe(200);

    const latestRes = await fetch(`${baseUrl}/measurements/latest`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(latestRes.status).toBe(200);

    const progressRes = await fetch(`${baseUrl}/measurements/progress?indicator=peso_kg`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(progressRes.status).toBe(200);

    const invertedRes = await fetch(`${baseUrl}/measurements?from=2026-12-31&to=2026-11-01`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(invertedRes.status).toBe(400);

    const badFromRes = await fetch(`${baseUrl}/measurements?from=2026-02-30`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(badFromRes.status).toBe(400);

    const badToRes = await fetch(`${baseUrl}/measurements?to=2026-02-30`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(badToRes.status).toBe(400);
  });

  it('propaga errores 403/404 del Core y devuelve 502 si el Core falla con 500', async () => {
    const token = tokenFor('2', 'ATLETA');

    nextCoreOverride = { status: 403, body: { message: 'No tiene permisos para consultar mediciones de este usuario' } };
    const forbiddenRes = await fetch(`${baseUrl}/users/1/measurements`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(forbiddenRes.status).toBe(403);

    nextCoreOverride = { status: 404, body: {} };
    const notFoundRes = await fetch(`${baseUrl}/users/999/measurements/latest`, {
      headers: { Authorization: `Bearer ${tokenFor('99', 'ADMIN')}` },
    });
    expect(notFoundRes.status).toBe(404);

    nextCoreOverride = { status: 500, body: { message: 'boom' } };
    const badGatewayRes = await fetch(`${baseUrl}/measurements/latest`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(badGatewayRes.status).toBe(502);
  });
});
