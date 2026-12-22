import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';

const JWT_SECRET = 'secreto-de-prueba-de-32-caracteres!!';

interface CoreCall {
  path: string;
  body: unknown;
}

describe('HU-014 /api/v1/ai-assistant (integracion)', () => {
  let app: INestApplication;
  let core: Server;
  let url: string;
  let coreCalls: CoreCall[] = [];
  let coreFails = false;
  let jwt: JwtService;

  const post = (path: string, body: unknown, token?: string) =>
    fetch(`${url}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
    });

  const get = (path: string, token?: string) =>
    fetch(`${url}${path}`, {
      headers: { ...(token && { authorization: `Bearer ${token}` }) },
    });

  const patch = (path: string, body: unknown, token?: string) =>
    fetch(`${url}${path}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
    });

  beforeAll(async () => {
    core = createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        coreCalls.push({ path: req.url ?? '', body: JSON.parse(raw || '{}') });
        if (coreFails) {
          res.socket?.destroy();
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      });
    }).listen(0);

    Object.assign(process.env, {
      CORE_URL: `http://127.0.0.1:${(core.address() as AddressInfo).port}`,
      CORE_INTERNAL_API_KEY: 'k',
      JWT_SECRET,
      CORS_ORIGIN: 'http://localhost',
      LLM_PROVIDER: 'mock',
    });

    // Importacion dinamica despues de definir las variables de entorno, para
    // que ConfigModule las valide al arrancar AppModule.
    const { AppModule, setupApp } = await import('../../../app.module');
    const ref = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = ref.createNestApplication({ logger: false });
    setupApp(app);
    jwt = app.get(JwtService);
    await app.init();
    await app.listen(0);
    const addr = await app.getUrl();
    url = addr.replace('[::1]', 'localhost');
    if (!url.endsWith('/')) url += '/';
    url += 'api/v1/ai-assistant/';
  });

  beforeEach(() => {
    coreCalls = [];
    coreFails = false;
  });

  afterAll(async () => {
    if (app) await app.close();
    if (core) core.close();
  });

  function tokenFor(sub: string, role = 'ATLETA') {
    return jwt.sign({ sub, role });
  }

  const confirmationBody = () => {
    const call = coreCalls.find((c) => c.path === '/internal/profile/confirmations');
    expect(call).toBeDefined();
    return (call!.body as {
      proposals: any[];
      userId: string;
      conversationId: string;
      schemaVersion: string;
    });
  };

  const mensajeValido =
    'Hola, me llamo Juan Perez. Mido 175 cm, peso 78 kg, mi objetivo es correr 10 kilómetros y tengo una limitacion leve en la rodilla izquierda';

  it('POST /conversations crea una conversacion perteneciente al usuario autenticado', async () => {
    const token = tokenFor('u1');
    const response = await post('conversations', {}, token);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.conversationId).toBeDefined();
    expect(body.userId).toBe('u1');
    expect(body.proposals).toEqual([]);
  });

  it('POST /conversations con mensaje inicial genera propuestas estructuradas', async () => {
    const token = tokenFor('u1');
    const response = await post('conversations', { mensaje: mensajeValido }, token);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.proposals.length).toBeGreaterThan(0);
    for (const p of body.proposals) {
      expect(['USUARIO', 'PERFIL_FISICO', 'OBJETIVO', 'LIMITACION']).toContain(p.entity);
      expect(['PENDING', 'NEEDS_CLARIFICATION']).toContain(p.status);
      expect(p.evidence).toBeDefined();
    }
  });

  it('rechaza peticiones sin JWT', async () => {
    const response = await post('conversations', {});
    expect(response.status).toBe(401);
  });

  it('GET /conversations/:id recupera el estado y las propuestas del propietario', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const response = await get(`conversations/${conversationId}`, token);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.conversationId).toBe(conversationId);
    expect(body.userId).toBe('u1');
    expect(body.proposals.length).toBeGreaterThan(0);
  });

  it('rechaza el acceso de un usuario ajeno a la conversacion', async () => {
    const owner = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, owner);
    const { conversationId } = await create.json();

    const response = await get(`conversations/${conversationId}`, tokenFor('u2'));
    expect(response.status).toBe(403);
  });

  it('PATCH edita una propuesta y la devuelve a PENDING', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const nombreProp = (await get(`conversations/${conversationId}`, token)).json()
      .then((b: any) => b.proposals.find((p: any) => p.attribute === 'nombre'));
    const prop = await nombreProp;

    const edited = await patch(`conversations/${conversationId}/proposals/${prop.proposalId}`, { value: 'Juan Carlos' }, token);
    expect(edited.status).toBe(200);
    const editedBody = await edited.json();
    expect(editedBody.status).toBe('PENDING');
    expect(editedBody.value).toBe('Juan Carlos');
  });

  it('POST confirm deja una propuesta en CONFIRMED', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const body = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const prop = body.proposals[0];

    const response = await post(
      `conversations/${conversationId}/proposals/${prop.proposalId}/confirm`,
      {},
      token,
    );
    expect(response.status).toBe(200);
    const confirmed = await response.json();
    expect(confirmed.status).toBe('CONFIRMED');
    expect(confirmed.confirmedAt).toBeDefined();
  });

  it('POST confirm rechaza propuesta que no esta PENDING', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const body = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const prop = body.proposals[0];
    await post(`conversations/${conversationId}/proposals/${prop.proposalId}/confirm`, {}, token);

    const response = await post(
      `conversations/${conversationId}/proposals/${prop.proposalId}/confirm`,
      {},
      token,
    );
    expect(response.status).toBe(400);
  });

  it('POST discard descarta una propuesta individualmente', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const body = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const prop = body.proposals[0];

    const response = await post(
      `conversations/${conversationId}/proposals/${prop.proposalId}/discard`,
      {},
      token,
    );
    expect(response.status).toBe(200);
    const discarded = await response.json();
    expect(discarded.status).toBe('REJECTED');
  });

  it('no llama al Core antes de la confirmacion final', async () => {
    const token = tokenFor('u1');
    await post('conversations', { mensaje: mensajeValido }, token);
    expect(coreCalls.length).toBe(0);
  });

  it('POST confirm envia al Core unicamente los datos CONFIRMED', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const body = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const prop = body.proposals[0];
    await post(`conversations/${conversationId}/proposals/${prop.proposalId}/confirm`, {}, token);

    const response = await post(`conversations/${conversationId}/confirm`, {}, token);
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.status).toBe('SENT');
    expect(result.proposalIds).toContain(prop.proposalId);
    expect(result.sent).toBeGreaterThanOrEqual(1);

    const sent = confirmationBody().proposals;
    for (const p of sent) {
      expect(['USUARIO', 'PERFIL_FISICO', 'OBJETIVO', 'LIMITACION', 'MEDICION_ANTROPOMETRICA', 'REGISTRO_PROGRESO']).toContain(p.entity);
      expect(p.proposalId).toBeDefined();
    }
    expect(confirmationBody().userId).toBe('u1');
    expect(confirmationBody().conversationId).toBe(conversationId);
    expect(confirmationBody().schemaVersion).toBe('1.0.0');
  });

  it('envia solo confirmados: PENDING, NEEDS_CLARIFICATION y REJECTED se excluyen', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const body = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const p0 = body.proposals[0];
    const p1 = body.proposals[1];
    const p2 = body.proposals[2];

    await post(`conversations/${conversationId}/proposals/${p0.proposalId}/confirm`, {}, token);
    await post(`conversations/${conversationId}/proposals/${p1.proposalId}/confirm`, {}, token);
    await post(`conversations/${conversationId}/proposals/${p2.proposalId}/discard`, {}, token);

    const response = await post(`conversations/${conversationId}/confirm`, {}, token);
    expect(response.status).toBe(200);

    const sent = confirmationBody().proposals;
    expect(sent.map((p) => p.proposalId)).toContain(p0.proposalId);
    expect(sent.map((p) => p.proposalId)).toContain(p1.proposalId);
    expect(sent.map((p) => p.proposalId)).not.toContain(p2.proposalId);
  });

  it('editar un confirmado lo vuelve a PENDING y deja de enviarse hasta re-confirmar', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const body = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const p0 = body.proposals[0];
    const p1 = body.proposals[1];

    await post(`conversations/${conversationId}/proposals/${p0.proposalId}/confirm`, {}, token);
    await post(`conversations/${conversationId}/proposals/${p1.proposalId}/confirm`, {}, token);
    await patch(`conversations/${conversationId}/proposals/${p0.proposalId}`, { value: 'modificado' }, token);

    const after = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const again = after.proposals.find((p: any) => p.proposalId === p0.proposalId);
    expect(again.status).toBe('PENDING');

    await post(`conversations/${conversationId}/confirm`, {}, token);
    const sent = confirmationBody().proposals;
    expect(sent.map((p) => p.proposalId)).not.toContain(p0.proposalId);
    expect(sent.map((p) => p.proposalId)).toContain(p1.proposalId);
  });

  it('idempotencia: no reenvia las mismas confirmaciones al Core', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const body = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const prop = body.proposals[0];
    await post(`conversations/${conversationId}/proposals/${prop.proposalId}/confirm`, {}, token);

    await post(`conversations/${conversationId}/confirm`, {}, token);
    await post(`conversations/${conversationId}/confirm`, {}, token);

    const confirmationCalls = coreCalls.filter((c) => c.path === '/internal/profile/confirmations');
    expect(confirmationCalls.length).toBe(1);
  });

  it('si Core no responde, devuelve error controlado sin exito ficticio', async () => {
    const token = tokenFor('u1');
    const create = await post('conversations', { mensaje: mensajeValido }, token);
    const { conversationId } = await create.json();

    const body = await get(`conversations/${conversationId}`, token).then((r) => r.json());
    const prop = body.proposals[0];
    await post(`conversations/${conversationId}/proposals/${prop.proposalId}/confirm`, {}, token);

    coreFails = true;
    const response = await post(`conversations/${conversationId}/confirm`, {}, token);
    expect(response.status).toBe(502);
    const text = await response.text();
    expect(text).not.toContain('exito');
    expect(text).not.toContain('persist');
    coreFails = false;
  });

  it('rechaza mensajes excesivamente grandes', async () => {
    const token = tokenFor('u1');
    const response = await post('conversations', { mensaje: 'x'.repeat(2001) }, token);
    expect(response.status).toBe(400);
  });
});
