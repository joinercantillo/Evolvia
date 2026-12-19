import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';

describe('HU-004 /api/v1/auth', () => {
  let app: INestApplication;
  let core: Server;
  let url: string;
  let lastBody: Record<string, string>;
  let coreCalls: Array<{ path: string; body: Record<string, string> }> = [];

  beforeAll(async () => {
    core = createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        lastBody = JSON.parse(raw || '{}');
        coreCalls.push({ path: req.url ?? '', body: lastBody });
        if (lastBody.email === 'dup@x.co') {
          res.writeHead(409, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ message: 'MENSAJE PRIVADO DEL CORE: email existe', stack: 'secreto' }));
          return;
        }
        if (lastBody.password === 'mala-clave') {
          res.writeHead(401, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ message: 'MENSAJE PRIVADO DEL CORE', stack: 'secreto' }));
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ id: 'u1', userId: 'u1', role: 'ATLETA', refreshToken: 'r1' }));
      });
    }).listen(0);
    Object.assign(process.env, {
      CORE_URL: `http://127.0.0.1:${(core.address() as AddressInfo).port}`,
      CORE_INTERNAL_API_KEY: 'k',
      JWT_SECRET: 'secreto-de-prueba-de-32-caracteres!!',
      CORS_ORIGIN: 'http://localhost',
    });
    const { AppModule, setupApp } = await import('../../app.module');
    const ref = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = ref.createNestApplication({ logger: false });
    setupApp(app);
    await app.listen(0);
    url = `${(await app.getUrl()).replace('[::1]', 'localhost')}/api/v1/auth`;
  });

  beforeEach(() => {
    coreCalls = [];
    const throttlerStorage = app.get(ThrottlerStorage) as ThrottlerStorage & {
      storage: Map<string, unknown>;
      hitExpirations: Map<string, unknown>;
    };
    throttlerStorage.storage.clear();
    throttlerStorage.hitExpirations.clear();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (core) core.close();
  });

  const post = (path: string, body: object, token?: string) =>
    fetch(`${url}/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
    });

  it('envía role ATLETA y ENTRENADOR al Core', async () => {
    for (const role of ['ATLETA', 'ENTRENADOR']) {
      const response = await post('register', {
        name: 'A',
        email: `${role.toLowerCase()}@x.co`,
        password: 'clave-segura',
        role,
      });
      expect(response.status).toBe(201);
    }
    expect(coreCalls.filter((call) => call.path === '/internal/auth/register').map((call) => call.body.role))
      .toEqual(['ATLETA', 'ENTRENADOR']);
  });

  it('rechaza role ADMIN o inválido sin llamar al Core', async () => {
    for (const role of ['ADMIN', 'OTRO']) {
      const response = await post('register', {
        name: 'A',
        email: `${role.toLowerCase()}@x.co`,
        password: 'clave-segura',
        role,
      });
      expect(response.status).toBe(400);
    }
    expect(coreCalls.filter((call) => call.path === '/internal/auth/register')).toHaveLength(0);
  });

  it('normaliza duplicados sin revelar el mensaje del Core', async () => {
    const response = await post('register', { name: 'A', email: 'dup@x.co', password: 'clave-segura' });
    const body = await response.json();
    expect(response.status).toBe(409);
    expect(body.message).toBe('No fue posible completar el registro');
    expect(JSON.stringify(body)).not.toContain('MENSAJE PRIVADO DEL CORE');
    expect(JSON.stringify(body)).not.toContain('stack');
  });

  it('login incorrecto devuelve el mismo estado y mensaje sin importar el motivo', async () => {
    const badPassword = await post('login', { email: 'a@x.co', password: 'mala-clave' });
    const unknownUser = await post('login', { email: 'missing@x.co', password: 'mala-clave' });
    expect(badPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect((await badPassword.json()).message).toBe('Credenciales inválidas');
    expect((await unknownUser.json()).message).toBe('Credenciales inválidas');
  });

  it('protege rutas ante tokens ausentes, malformados, expirados y firmados con otro secreto', async () => {
    const jwt = new JwtService({ secret: 'secreto-de-prueba-de-32-caracteres!!' });
    const expired = jwt.sign({ sub: 'u1' }, { expiresIn: -1 });
    const wrongSecret = new JwtService({ secret: 'otro-secreto-de-prueba-32!!' }).sign({ sub: 'u1' });

    expect((await post('logout', { refreshToken: 'r1' })).status).toBe(401);
    expect((await post('logout', { refreshToken: 'r1' }, 'malformado')).status).toBe(401);
    expect((await post('logout', { refreshToken: 'r1' }, expired)).status).toBe(401);
    expect((await post('logout', { refreshToken: 'r1' }, wrongSecret)).status).toBe(401);
  });

  it('toma el userId del JWT y ignora el userId del cuerpo', async () => {
    const jwt = new JwtService({ secret: 'secreto-de-prueba-de-32-caracteres!!' });
    const token = jwt.sign({ sub: 'u1', role: 'ATLETA' });
    const response = await post('logout', { refreshToken: 'r1', userId: 'otro' }, token);
    expect(response.status).toBe(204);
    expect(lastBody.userId).toBe('u1');
  });

  it('limita los intentos de login por minuto', async () => {
    let status = 0;
    for (let i = 0; i < 6; i++) {
      status = (await post('login', { email: 'a@x.co', password: 'mala-clave' })).status;
    }
    expect(status).toBe(429);
  });

  it('limita los intentos de refresh por minuto', async () => {
    let status = 0;
    for (let i = 0; i < 6; i++) {
      status = (await post('refresh', { refreshToken: 'r1' })).status;
    }
    expect(status).toBe(429);
  });

  it('ninguna respuesta contiene mensajes originales del Core ni stack traces', async () => {
    const duplicate = await post('register', { name: 'A', email: 'dup@x.co', password: 'clave-segura' });
    expect(duplicate.status).toBe(409);
    const duplicateText = JSON.stringify(await duplicate.json());
    expect(duplicateText).not.toContain('MENSAJE PRIVADO DEL CORE');
    expect(duplicateText).not.toContain('stack');

    const wrong = await post('login', { email: 'a@x.co', password: 'mala-clave' });
    expect(wrong.status).toBe(401);
    const wrongText = JSON.stringify(await wrong.json());
    expect(wrongText).not.toContain('MENSAJE PRIVADO DEL CORE');
    expect(wrongText).not.toContain('stack');
  });
});
