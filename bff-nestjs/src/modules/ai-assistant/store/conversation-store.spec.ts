import { ConversationStore, ConversationStoreError } from './conversation-store';
import { ConfigService } from '@nestjs/config';

function makeStore(): ConversationStore {
  return new ConversationStore(new ConfigService());
}

describe('HU-014 / almacenamiento de conversaciones en memoria', () => {
  it('crea una conversacion con propietario, TTL y estado vacio', () => {
    const store = makeStore();
    const c = store.create('usuario-1');
    expect(c.userId).toBe('usuario-1');
    expect(c.conversationId).toBeDefined();
    expect(c.messages).toEqual([]);
    expect(c.proposals).toEqual([]);
    expect(c.confirmation).toBeUndefined();
    const ahora = Date.now();
    const expira = Date.parse(c.expiresAt);
    expect(expira).toBeGreaterThan(ahora);
    expect(expira).toBeLessThan(ahora + 61 * 60_000);
  });

  it('get valida que solo el propietario acceda', () => {
    const store = makeStore();
    const c = store.create('usuario-1');
    expect(store.get(c.conversationId, 'usuario-1').conversationId).toBe(c.conversationId);
    expect(() => store.get(c.conversationId, 'usuario-2')).toThrow(ConversationStoreError);
  });

  it('get lanza not_found para conversacion desconocida', () => {
    const store = makeStore();
    expect(() => store.get('no-existe', 'usuario-1')).toThrow(ConversationStoreError);
  });

  it('expira conversaciones despues del TTL', () => {
    const store = makeStore();
    const c = store.create('usuario-1');
    (c as { expiresAt: string }).expiresAt = new Date(0).toISOString();
    const removed = store.cleanupExpired();
    expect(removed).toBe(1);
    expect(() => store.get(c.conversationId, 'usuario-1')).toThrow(ConversationStoreError);
  });

  it('agrega mensajes y respeta el limite de longitud', () => {
    const store = makeStore();
    const c = store.create('usuario-1');
    store.appendMessage(c.conversationId, 'usuario-1', 'user', 'Hola');
    expect(c.messages.length).toBe(1);
    expect(c.messages[0].role).toBe('user');
    expect(() =>
      store.appendMessage(c.conversationId, 'usuario-1', 'user', 'x'.repeat(2001)),
    ).toThrow();
  });

  it('guarda y encuentra propuestas', () => {
    const store = makeStore();
    const c = store.create('usuario-1');
    const prop = {
      proposalId: 'p1',
      conversationId: c.conversationId,
      entity: 'USUARIO' as const,
      attribute: 'nombre',
      value: 'Ana',
      dataType: 'string' as const,
      evidence: 'dijo Ana',
      status: 'PENDING' as const,
      clarificationRequired: false,
      createdAt: new Date().toISOString(),
    };
    store.saveProposals(c.conversationId, 'usuario-1', [prop]);
    const found = store.findProposal(c.conversationId, 'usuario-1', 'p1');
    expect(found).toBeDefined();
    expect(found?.attribute).toBe('nombre');
  });

  it('actualiza una propuesta (estado y valor, sin senal de persistencia)', () => {
    const store = makeStore();
    const c = store.create('usuario-1');
    const prop = {
      proposalId: 'p1',
      conversationId: c.conversationId,
      entity: 'PERFIL_FISICO' as const,
      attribute: 'peso_kg',
      value: 60,
      dataType: 'number' as const,
      evidence: 'peso 60 kg',
      status: 'PENDING' as const,
      clarificationRequired: false,
      createdAt: new Date().toISOString(),
    };
    store.saveProposals(c.conversationId, 'usuario-1', [prop]);
    const updated = store.updateProposal(c.conversationId, 'usuario-1', 'p1', {
      value: 65,
      status: 'CONFIRMED',
      confirmedAt: new Date().toISOString(),
    });
    expect(updated?.status).toBe('CONFIRMED');
    expect(updated?.value).toBe(65);
    expect(updated?.confirmedAt).toBeDefined();
    // Editar/confirmar no implica persistencia en Core.
    expect(updated?.coreResult).toBeUndefined();
    expect(updated?.sentToCoreAt).toBeUndefined();
  });

  it('findProposal devuelve undefined si no existe', () => {
    const store = makeStore();
    const c = store.create('usuario-1');
    expect(store.findProposal(c.conversationId, 'usuario-1', 'inexistente')).toBeUndefined();
  });

  it('registra confirmacion de envio al Core', () => {
    const store = makeStore();
    const c = store.create('usuario-1');
    store.setConfirmation(c.conversationId, 'usuario-1', {
      sentAt: new Date().toISOString(),
      proposalIds: ['p1'],
      status: 'SENT',
    });
    const loaded = store.get(c.conversationId, 'usuario-1');
    expect(loaded.confirmation?.status).toBe('SENT');
    expect(loaded.confirmation?.proposalIds).toEqual(['p1']);
  });

  it('limite de conversaciones concurrentes contra consumo excesivo de memoria', () => {
    const store = makeStore();
    for (let i = 0; i < 1000; i++) store.create(`u${i}`);
    expect(() => store.create('u1000')).toThrow();
  });
});
