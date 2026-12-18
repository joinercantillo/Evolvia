import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { setupApp } from '../../app.module';

describe('HU-004 /api/v1/auth', () => {
  let app: INestApplication;
  let core: Server;
  let url: string;
  let lastBody: Record<string, string>;

  beforeAll(async () => {
    // Core simulado
    core = createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        lastBody = JSON.parse(raw);
        if (lastBody.email === 'dup@x.co') return void res.writeHead(409).end();
        if (lastBody.password === 'mala-clave') return void res.writeHead(401).end();
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ id: 'u1', userId: 'u1', role: 'ATLETA', refreshToken: 'r1' }));
      });
    }).listen(0);
    Object.assign(process.env, {
      CORE_URL: `http://127.0.0.1:${(core.address() as AddressInfo).port}`,
      CORE_INTERNAL_API_KEY: 'k',
      JWT_SECRET: 'secreto-de-prueba-de-32-caracteres!!',
    });
    const { AppModule } = await import('../../app.module');
    const ref = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = ref.createNestApplication({ logger: false });
    setupApp(app);
    await app.listen(0);
    url = `${(await app.getUrl()).replace('[::1]', 'localhost')}/api/v1/auth`;
  });

  afterAll(async () => {
    await app.close();
    core.close();
  });

  const post = (path: string, body: object, token?: string) =>
    fetch(`${url}/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
    });

  it('registro: rechaza datos inválidos y duplicados', async () => {
    expect((await post('register', { name: 'A', email: 'no', password: '1' })).status).toBe(400);
    const dup = await post('register', { name: 'A', email: 'dup@x.co', password: 'clave-segura' });
    expect(dup.status).toBe(409);
  });

  it('login, logout y token inválido', async () => {
    const bad = await post('login', { email: 'a@x.co', password: 'mala-clave' });
    expect(bad.status).toBe(401);
    expect((await bad.json()).message).toBe('Credenciales inválidas');

    const ok = await (await post('login', { email: 'a@x.co', password: 'clave-segura' })).json();
    expect(ok.expiresIn).toBe(900);
    expect((await post('logout', { refreshToken: 'r1' })).status).toBe(401);
    expect((await post('logout', { refreshToken: 'r1' }, ok.accessToken + 'x')).status).toBe(401);
    // el usuario sale del JWT, no del cuerpo
    expect((await post('logout', { refreshToken: 'r1', userId: 'otro' }, ok.accessToken)).status).toBe(400);
    expect((await post('logout', { refreshToken: 'r1' }, ok.accessToken)).status).toBe(204);
    expect(lastBody.userId).toBe('u1');
  });

  it('limita los intentos de login', async () => {
    let status = 0;
    for (let i = 0; i < 6; i++) status = (await post('login', { email: 'a@x.co', password: 'mala-clave' })).status;
    expect(status).toBe(429);
  });
});
