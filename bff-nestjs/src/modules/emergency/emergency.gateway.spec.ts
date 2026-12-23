import { Test, TestingModule } from '@nestjs/testing';
import { EmergencyGateway } from './emergency.gateway';
import { EmergencyService } from './emergency.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';

describe('EmergencyGateway', () => {
  let gateway: EmergencyGateway;
  let jwt: jest.Mocked<JwtService>;
  let config: jest.Mocked<ConfigService>;
  let server: jest.Mocked<Server>;

  const makeClient = (overrides: Record<string, unknown> = {}) => {
    const client = {
      id: 'socket-1',
      handshake: { auth: {}, headers: {} },
      disconnect: jest.fn(),
      join: jest.fn(),
      emit: jest.fn(),
      ...overrides,
    } as unknown as Socket;
    return client;
  };

  beforeEach(async () => {
    jwt = { verifyAsync: jest.fn() } as any;
    config = { get: jest.fn(() => '*') } as any;
    server = {
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmergencyGateway,
        { provide: EmergencyService, useValue: {} },
        { provide: JwtService, useValue: jwt },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    gateway = module.get(EmergencyGateway);
    (gateway as any).server = server;
  });

  describe('handleConnection', () => {
    it('should disconnect client without token', async () => {
      const client = makeClient({ handshake: { auth: {}, headers: {} } });
      await gateway.handleConnection(client as any);
      expect(client.disconnect).toHaveBeenCalled();
    });

    it('should authenticate trainer and join trainer room', async () => {
      const client = makeClient({
        handshake: { auth: { token: 'valid-token' }, headers: {} },
      });
      jwt.verifyAsync.mockResolvedValue({ sub: 't1', role: 'ENTRENADOR' });

      await gateway.handleConnection(client as any);

      expect(jwt.verifyAsync).toHaveBeenCalledWith('valid-token');
      expect(client.join).toHaveBeenCalledWith('trainer:t1');
      expect(client.emit).toHaveBeenCalledWith('authenticated', expect.any(Object));
    });

    it('should authenticate atleta and join user room', async () => {
      const client = makeClient({
        handshake: { auth: { token: 'valid-token' }, headers: {} },
      });
      jwt.verifyAsync.mockResolvedValue({ sub: 'u1', role: 'ATLETA' });

      await gateway.handleConnection(client as any);

      expect(client.join).toHaveBeenCalledWith('user:u1');
    });

    it('should disconnect on invalid token', async () => {
      const client = makeClient({
        handshake: { auth: { token: 'bad-token' }, headers: {} },
      });
      jwt.verifyAsync.mockRejectedValue(new Error('invalid'));

      await gateway.handleConnection(client as any);
      expect(client.disconnect).toHaveBeenCalled();
    });
  });

  describe('handleDisconnect', () => {
    it('should remove trainer socket from maps', () => {
      const client = makeClient({ userRole: 'ENTRENADOR', userId: 't1' });
      (gateway as any).trainerSockets.set('t1', new Set(['socket-1']));
      (gateway as any).socketToTrainer.set('socket-1', 't1');

      gateway.handleDisconnect(client as any);

      expect((gateway as any).trainerSockets.has('t1')).toBe(false);
      expect((gateway as any).socketToTrainer.has('socket-1')).toBe(false);
    });

    it('should remove atleta socket from maps', () => {
      const client = makeClient({ userRole: 'ATLETA', userId: 'u1' });
      (gateway as any).userSockets.set('u1', new Set(['socket-1']));
      (gateway as any).socketToUser.set('socket-1', 'u1');

      gateway.handleDisconnect(client as any);

      expect((gateway as any).userSockets.has('u1')).toBe(false);
      expect((gateway as any).socketToUser.has('socket-1')).toBe(false);
    });
  });

  describe('handleSubscribe', () => {
    it('should subscribe trainer to his room', () => {
      const client = makeClient({ userRole: 'ENTRENADOR', userId: 't1' });
      const result = gateway.handleSubscribe(client as any);
      expect(client.join).toHaveBeenCalledWith('trainer:t1');
      expect(result.event).toBe('subscribed');
    });

    it('should subscribe atleta to his room', () => {
      const client = makeClient({ userRole: 'ATLETA', userId: 'u1' });
      const result = gateway.handleSubscribe(client as any);
      expect(client.join).toHaveBeenCalledWith('user:u1');
      expect(result.event).toBe('subscribed');
    });

    it('should return error when no role', () => {
      const client = makeClient({ userRole: undefined, userId: undefined });
      const result = gateway.handleSubscribe(client as any);
      expect(result.event).toBe('error');
    });
  });

  describe('sendTrainerAlert', () => {
    it('should emit alert to trainer room', () => {
      gateway.sendTrainerAlert('t1', {
        eventId: 1,
        userId: 123,
        type: 'EMERGENCIA',
        status: 'SENT',
        deliveryStatus: 'SENT',
        timestamp: '2026-01-01T00:00:00Z',
      });
      expect(server.to).toHaveBeenCalledWith('trainer:t1');
      expect(server.emit).toHaveBeenCalledWith('emergency.alert', expect.any(Object));
    });
  });

  describe('sendDeliveryUpdate', () => {
    it('should emit delivery update to user room', () => {
      gateway.sendDeliveryUpdate('u1', {
        eventId: 1,
        deliveryStatus: 'DELIVERED',
        acknowledged: false,
        timestamp: '2026-01-01T00:00:00Z',
      });
      expect(server.to).toHaveBeenCalledWith('user:u1');
      expect(server.emit).toHaveBeenCalledWith('emergency.delivery.update', expect.any(Object));
    });
  });

  describe('sendAcknowledgment', () => {
    it('should emit acknowledgment to user room', () => {
      gateway.sendAcknowledgment('u1', {
        eventId: 1,
        trainerId: 't1',
        acknowledgedAt: '2026-01-01T00:00:00Z',
      });
      expect(server.to).toHaveBeenCalledWith('user:u1');
      expect(server.emit).toHaveBeenCalledWith('emergency.acknowledged', expect.any(Object));
    });
  });

  describe('isTrainerConnected', () => {
    it('should return true when trainer has sockets', () => {
      (gateway as any).trainerSockets.set('t1', new Set(['s1']));
      expect(gateway.isTrainerConnected('t1')).toBe(true);
    });

    it('should return false when trainer has no sockets', () => {
      expect(gateway.isTrainerConnected('t2')).toBe(false);
    });
  });

  describe('getConnectedTrainers', () => {
    it('should return connected trainer ids', () => {
      (gateway as any).trainerSockets.set('t1', new Set(['s1']));
      (gateway as any).trainerSockets.set('t2', new Set(['s2']));
      expect(gateway.getConnectedTrainers()).toEqual(expect.arrayContaining(['t1', 't2']));
    });
  });
});
