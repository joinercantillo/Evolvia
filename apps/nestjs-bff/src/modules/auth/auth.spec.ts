import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

@Controller('test-roles')
class TestRolesController {
  @Get('coach')
  @Roles('ENTRENADOR')
  @UseGuards(JwtAuthGuard, RolesGuard)
  coach() {
    return { ok: true };
  }

  @Get('admin')
  @Roles('ADMIN')
  @UseGuards(JwtAuthGuard, RolesGuard)
  admin() {
    return { ok: true };
  }
}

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
    const ref = await Test.createTestingModule({
      imports: [AppModule, JwtModule.register({ secret: 'secreto-de-prueba-de-32-caracteres!!' })],
      controllers: [TestRolesController],
      providers: [JwtAuthGuard, RolesGuard],
    }).compile();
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

  const getRoleRoute = (path: string, token?: string, headers?: Record<string, string>) =>
    fetch(`${(url.substring(0, url.lastIndexOf('/auth')))}/test-roles/${path}`, {
      headers: {
        ...(token && { authorization: `Bearer ${token}` }),
        ...headers,
      },
    });

  it('rechaza ATLETA en la ruta de ENTRENADOR', async () => {
    const jwt = new JwtService({ secret: 'secreto-de-prueba-de-32-caracteres!!' });
    const athlete = jwt.sign({ sub: 'u1', role: 'ATLETA' });
    expect((await getRoleRoute('coach', athlete)).status).toBe(403);
  });

  it('permite ENTRENADOR en la ruta de ENTRENADOR', async () => {
    const jwt = new JwtService({ secret: 'secreto-de-prueba-de-32-caracteres!!' });
    const coach = jwt.sign({ sub: 'u1', role: 'ENTRENADOR' });
    expect((await getRoleRoute('coach', coach)).status).toBe(200);
  });

  it('permite ADMIN en la ruta de ADMIN', async () => {
    const jwt = new JwtService({ secret: 'secreto-de-prueba-de-32-caracteres!!' });
    const admin = jwt.sign({ sub: 'u1', role: 'ADMIN' });
    expect((await getRoleRoute('admin', admin)).status).toBe(200);
  });

  it.each(['ENTRENADOR', 'ATLETA'])('rechaza %s en la ruta de ADMIN', async (role) => {
    const jwt = new JwtService({ secret: 'secreto-de-prueba-de-32-caracteres!!' });
    const token = jwt.sign({ sub: 'u1', role });
    expect((await getRoleRoute('admin', token)).status).toBe(403);
  });

  it('rechaza la ruta protegida sin token', async () => {
    expect((await getRoleRoute('coach')).status).toBe(401);
  });

  it('rechaza token sin claim role', async () => {
    const jwt = new JwtService({ secret: 'secreto-de-prueba-de-32-caracteres!!' });
    expect((await getRoleRoute('coach', jwt.sign({ sub: 'u1' }))).status).toBe(403);
  });

  it('rechaza token de ADMIN firmado con otro secreto', async () => {
    const wrongSecret = new JwtService({ secret: 'otro-secreto-de-prueba-32!!' })
      .sign({ sub: 'u1', role: 'ADMIN' });
    expect((await getRoleRoute('admin', wrongSecret)).status).toBe(401);
  });

  it('ignora una cabecera role ADMIN falsificada con token de ATLETA', async () => {
    const jwt = new JwtService({ secret: 'secreto-de-prueba-de-32-caracteres!!' });
    const athlete = jwt.sign({ sub: 'u1', role: 'ATLETA' });
    const spoofed = await getRoleRoute('coach', athlete, { role: 'ADMIN' });
    expect(spoofed.status).toBe(403);
    expect(JSON.stringify(await spoofed.json())).not.toContain('ENTRENADOR');
  });

  it('genera el documento OpenAPI de los endpoints auth', () => {
    const options = new DocumentBuilder()
      .setTitle('EVOLVIA BFF')
      .setVersion('1')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', name: 'Authorization', in: 'header' },
        'bearer',
      )
      .build();
    const document = SwaggerModule.createDocument(app, options);

    expect(document.paths['/api/v1/auth/register']).toBeDefined();
    expect(document.paths['/api/v1/auth/login']).toBeDefined();
    expect(document.paths['/api/v1/auth/refresh']).toBeDefined();
    expect(document.paths['/api/v1/auth/logout']).toBeDefined();

    expect(document.components?.schemas?.RegisterResponseDto).toBeDefined();
    expect(document.components?.schemas?.TokensResponseDto).toBeDefined();
    expect(document.components?.schemas?.ErrorResponseDto).toBeDefined();

    expect(Object.keys(document.paths['/api/v1/auth/register'].post?.responses ?? {}))
      .toEqual(expect.arrayContaining(['201', '400', '409', '429', '502']));
    expect(Object.keys(document.paths['/api/v1/auth/login'].post?.responses ?? {}))
      .toEqual(expect.arrayContaining(['200', '400', '401', '429', '502']));
    expect(Object.keys(document.paths['/api/v1/auth/refresh'].post?.responses ?? {}))
      .toEqual(expect.arrayContaining(['200', '400', '401', '429', '502']));
    expect(Object.keys(document.paths['/api/v1/auth/logout'].post?.responses ?? {}))
      .toEqual(expect.arrayContaining(['204', '401', '502']));
  });
});
