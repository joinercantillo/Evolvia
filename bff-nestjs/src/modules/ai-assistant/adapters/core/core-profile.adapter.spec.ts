import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AxiosError, AxiosResponse } from 'axios';
import { of, throwError } from 'rxjs';
import { CoreProfileAdapter } from './core-profile.adapter';
import { ConfirmationService } from '../../services/confirmation.service';
import { ConversationStore, ConversationStoreError } from '../../store/conversation-store';
import {
  ConversationAccessDeniedException,
  ConversationNotFoundException,
  CoreAdapterException,
  ProposalNotFoundException,
} from '../../exceptions/ai-assistant.exceptions';
import { Proposal } from '../../interfaces/proposal';

const makeProposal = (status: Proposal['status']): Proposal => ({
  proposalId: 'prop-1',
  conversationId: 'c1',
  entity: 'PERFIL_FISICO',
  attribute: 'peso_kg',
  value: 70,
  dataType: 'number',
  evidence: 'peso 70 kg',
  status,
  clarificationRequired: false,
  createdAt: '2026-12-21T00:00:00.000Z',
  confirmedAt: '2026-12-21T00:00:00.000Z',
});

describe('CoreProfileAdapter y excepciones AI Assistant', () => {
  const http = { post: jest.fn() };
  const config = { getOrThrow: jest.fn(() => 'internal-key') };
  let adapter: CoreProfileAdapter;

  beforeEach(() => {
    jest.clearAllMocks();
    adapter = new CoreProfileAdapter(http as unknown as HttpService, config as unknown as ConfigService);
  });

  it('no llama al Core si no hay propuestas CONFIRMED', async () => {
    const res = await adapter.sendConfirmations({
      userId: '1',
      conversationId: 'c1',
      proposals: [makeProposal('PENDING')],
      idempotencyKey: 'key-1',
    });

    expect(res.status).toBe('SENT');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('envía propuestas CONFIRMED con cabeceras internas', async () => {
    http.post.mockReturnValueOnce(
      of({ status: 200, data: { ok: true } } as AxiosResponse),
    );

    const res = await adapter.sendConfirmations({
      userId: '1',
      conversationId: 'c1',
      proposals: [makeProposal('CONFIRMED')],
      idempotencyKey: 'key-2',
    });

    expect(res.status).toBe('SENT');
    expect(res.statusCode).toBe(200);
    expect(http.post).toHaveBeenCalledWith(
      '/internal/profile/confirmations',
      expect.objectContaining({ userId: '1', conversationId: 'c1' }),
      expect.objectContaining({
        headers: expect.objectContaining({
          'X-Internal-API-Key': 'internal-key',
          'Idempotency-Key': 'key-2',
        }),
      }),
    );
  });

  it('convierte fallos Axios 5xx, 4xx, red y no-Axios en CoreAdapterException', async () => {
    http.post.mockReturnValueOnce(
      throwError(() => new AxiosError('server err', 'ERR', undefined, undefined, { status: 500 } as never)),
    );
    await expect(
      adapter.sendConfirmations({
        userId: '1',
        conversationId: 'c1',
        proposals: [makeProposal('CONFIRMED')],
        idempotencyKey: 'k3',
      }),
    ).rejects.toMatchObject({ retryable: true });

    http.post.mockReturnValueOnce(
      throwError(() => new AxiosError('bad req', 'ERR', undefined, undefined, { status: 400 } as never)),
    );
    await expect(
      adapter.sendConfirmations({
        userId: '1',
        conversationId: 'c1',
        proposals: [makeProposal('CONFIRMED')],
        idempotencyKey: 'k4',
      }),
    ).rejects.toMatchObject({ retryable: false });

    http.post.mockReturnValueOnce(throwError(() => new AxiosError('down', 'ECONNREFUSED')));
    await expect(
      adapter.sendConfirmations({
        userId: '1',
        conversationId: 'c1',
        proposals: [makeProposal('CONFIRMED')],
        idempotencyKey: 'k5',
      }),
    ).rejects.toMatchObject({ retryable: false });

    http.post.mockReturnValueOnce(throwError(() => new Error('boom')));
    await expect(
      adapter.sendConfirmations({
        userId: '1',
        conversationId: 'c1',
        proposals: [makeProposal('CONFIRMED')],
        idempotencyKey: 'k6',
      }),
    ).rejects.toMatchObject({ retryable: true });

    expect(new CoreAdapterException('detail').retryable).toBe(true);
    expect(new ProposalNotFoundException('p1').getStatus()).toBe(404);
    expect(new ConversationNotFoundException('c1').getStatus()).toBe(404);
    expect(new ConversationAccessDeniedException().getStatus()).toBe(403);
  });

  it('ConfirmationService cubre acceso denegado, no encontrado, sin confirmadas y error inesperado', async () => {
    const store = {
      getConversation: jest.fn(),
      setConfirmation: jest.fn(),
      updateProposal: jest.fn(),
    } as unknown as ConversationStore;
    const mockAdapter = { sendConfirmations: jest.fn() } as unknown as CoreProfileAdapter;
    const service = new ConfirmationService(store, mockAdapter);

    (store.getConversation as jest.Mock).mockImplementationOnce(() => {
      throw new ConversationStoreError('access_denied', 'no');
    });
    await expect(service.sendConfirmed('c1', 'u1')).rejects.toBeInstanceOf(ConversationAccessDeniedException);

    (store.getConversation as jest.Mock).mockImplementationOnce(() => {
      throw new ConversationStoreError('not_found', 'no');
    });
    await expect(service.sendConfirmed('c1', 'u1')).rejects.toBeInstanceOf(ConversationNotFoundException);

    (store.getConversation as jest.Mock).mockImplementationOnce(() => {
      throw new Error('store crash');
    });
    await expect(service.sendConfirmed('c1', 'u1')).rejects.toThrow('store crash');

    (store.getConversation as jest.Mock).mockReturnValueOnce({
      proposals: [makeProposal('PENDING')],
    });
    const empty = await service.sendConfirmed('c1', 'u1');
    expect(empty.sent).toBe(0);

    (store.getConversation as jest.Mock).mockReturnValueOnce({
      proposals: [makeProposal('CONFIRMED')],
    });
    (mockAdapter.sendConfirmations as jest.Mock).mockRejectedValueOnce(new Error('unexpected'));
    await expect(service.sendConfirmed('c1', 'u1')).rejects.toThrow('unexpected');
  });
});
