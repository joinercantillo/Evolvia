import { ConfigService } from '@nestjs/config';
import { ConversationStore } from '../store/conversation-store';
import { ProposalService } from './proposal.service';
import { Proposal } from '../interfaces/proposal';
import { validateDerAttributeValue } from '../schemas/der-catalog';

const CONVERSATION_ID = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const USER_ID = 'u1';
const PROPOSAL_ID = 'p1';

function makeStore() {
  return new ConversationStore({ get: () => undefined } as unknown as ConfigService);
}

function makeProposal(
  overrides: Partial<Proposal> = {},
) {
  return {
    proposalId: PROPOSAL_ID,
    conversationId: CONVERSATION_ID,
    entity: 'USUARIO' as const,
    attribute: 'nombre',
    value: 'Ana',
    dataType: 'string' as const,
    evidence: 'dije Ana',
    status: 'PENDING',
    clarificationRequired: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  } as Proposal;
}

function seedConversation(store: ConversationStore, proposal: Proposal) {
  const now = new Date().toISOString();
  const conversation = {
    conversationId: CONVERSATION_ID,
    userId: USER_ID,
    createdAt: now,
    updatedAt: now,
    expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    messages: [],
    proposals: [],
  };
  (store as unknown as { conversations: Map<string, unknown> }).conversations.set(CONVERSATION_ID, conversation);
  store.saveProposals(CONVERSATION_ID, USER_ID, [proposal]);
  return conversation;
}

describe('HU-014 / servicio de propuestas (ciclo de vida individual)', () => {
  it('confirma una propuesta PENDING y la deja CONFIRMED', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    seedConversation(store, makeProposal());

    const result = service.confirmProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID);

    expect(result.status).toBe('CONFIRMED');
    expect(result.confirmedAt).toBeDefined();
  });

  it('no confirma una propuesta que no esta PENDING', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    seedConversation(store, makeProposal({ status: 'CONFIRMED' }));

    expect(() => service.confirmProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID)).toThrow(
      'Solo propuestas con estado PENDING pueden confirmarse.',
    );
    expect(() => service.confirmProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID)).toThrow();
  });

  it('editar un dato confirmado lo devuelve a PENDING (nunca se modifica en silencio)', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    seedConversation(store, makeProposal({ status: 'CONFIRMED', confirmedAt: new Date().toISOString() }));

    const result = service.editProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID, 'Ana Luisa');

    expect(result.status).toBe('PENDING');
    expect(result.value).toBe('Ana Luisa');
    expect(result.confirmedAt).toBeUndefined();
  });

  it('no edita un dato descartado', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    seedConversation(store, makeProposal({ status: 'REJECTED' }));

    expect(() => service.editProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID, 'Otro')).toThrow(
      'No se puede editar un dato descartado.',
    );
  });

  it('rechaza valores invalidos al editar', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    seedConversation(store, makeProposal({ entity: 'PERFIL_FISICO', attribute: 'estatura_cm', value: 170 }));

    expect(() => service.editProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID, -5)).toThrow();
    expect(() => service.editProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID, 'alto')).toThrow();
  });

  it('descarta una propuesta individualmente', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    seedConversation(store, makeProposal({ status: 'CONFIRMED' }));

    const result = service.discardProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID);

    expect(result.status).toBe('REJECTED');
  });

  it('rechaza propuesta inexistente', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    store.create(USER_ID);
    expect(() => service.editProposal(CONVERSATION_ID, USER_ID, 'inexistente', 'x')).toThrow();
    expect(() => service.confirmProposal(CONVERSATION_ID, USER_ID, 'inexistente')).toThrow();
    expect(() => service.discardProposal(CONVERSATION_ID, USER_ID, 'inexistente')).toThrow();
  });

  it('rechaza acceso de terceros a conversacion ajena', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    seedConversation(store, makeProposal());

    expect(() => service.confirmProposal(CONVERSATION_ID, 'u2', PROPOSAL_ID)).toThrow();
  });

  it('el valor editado sigue pasando validacion de dominio DER', () => {
    const store = makeStore();
    const service = new ProposalService(store);
    seedConversation(store, makeProposal({ entity: 'MEDICION_ANTROPOMETRICA', attribute: 'porcentaje_grasa', value: 20 }));

    service.editProposal(CONVERSATION_ID, USER_ID, PROPOSAL_ID, 25);
    const ok = validateDerAttributeValue('MEDICION_ANTROPOMETRICA', 'porcentaje_grasa', 25).ok;
    expect(ok).toBe(true);
  });
});
