import { Test, TestingModule } from '@nestjs/testing';
import { EmergencyOrchestrator } from './emergency.orchestrator';
import { EmergencyService } from './emergency.service';
import { EmergencyGateway } from './emergency.gateway';

describe('EmergencyOrchestrator', () => {
  let orchestrator: EmergencyOrchestrator;
  let service: jest.Mocked<EmergencyService>;
  let gateway: jest.Mocked<EmergencyGateway>;

  beforeEach(async () => {
    service = {
      createEmergencyEvent: jest.fn(),
      updateDeliveryStatus: jest.fn(),
      getStaticProtocol: jest.fn(),
    } as any;
    gateway = {
      isTrainerConnected: jest.fn(),
      sendTrainerAlert: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmergencyOrchestrator,
        { provide: EmergencyService, useValue: service },
        { provide: EmergencyGateway, useValue: gateway },
      ],
    }).compile();

    orchestrator = module.get(EmergencyOrchestrator);
  });

  describe('handleEmergencyReport', () => {
    it('should create event and return enriched result', async () => {
      service.createEmergencyEvent.mockResolvedValue({
        id: 1,
        userId: 123,
        sessionId: 456,
        type: 'EMERGENCIA',
        status: 'CREATED',
        deliveryStatus: 'PENDING_DELIVERY',
        acknowledged: false,
        idempotencyKey: 'emergency:123:key',
      } as any);
      service.getStaticProtocol.mockReturnValue({
        title: 'Protocolo',
        message: 'Detén el ejercicio',
        steps: ['1. Detén'],
        contactEmergencyServices: true,
        trainerMayNotRespond: true,
      } as any);

      const result = await orchestrator.handleEmergencyReport('123', 'EMERGENCIA', 456, 'emergency:123:key');

      expect(service.createEmergencyEvent).toHaveBeenCalled();
      expect(result.eventId).toBe(1);
      expect(result.status).toBe('CREATED');
      expect(result.deliveryStatus).toBe('PENDING_DELIVERY');
      expect(result.trainerMayNotRespond).toBe(true);
      expect(result.protocol).toBeDefined();
    });

    it('should generate idempotency key when not provided', async () => {
      service.createEmergencyEvent.mockResolvedValue({
        id: 2,
        userId: 123,
        type: 'DOLORE',
        status: 'CREATED',
        deliveryStatus: 'PENDING_DELIVERY',
        acknowledged: false,
        idempotencyKey: 'auto-key',
      } as any);
      service.getStaticProtocol.mockReturnValue({
        title: 'Protocolo',
        message: 'Detén',
        steps: [],
        contactEmergencyServices: true,
        trainerMayNotRespond: true,
      } as any);

      const result = await orchestrator.handleEmergencyReport('123', 'DOLORE');

      expect(service.createEmergencyEvent).toHaveBeenCalledWith(
        '123',
        expect.objectContaining({ type: 'DOLORE', idempotencyKey: expect.any(String) }),
      );
      expect(result.eventId).toBe(2);
    });

    it('should notify trainer automatically when trainerDestinationId is returned by Core', async () => {
      service.createEmergencyEvent.mockResolvedValue({
        id: 3,
        userId: 123,
        type: 'EMERGENCIA',
        status: 'CREATED',
        deliveryStatus: 'PENDING_DELIVERY',
        acknowledged: false,
        idempotencyKey: 'auto-key-3',
        trainerDestinationId: 9,
      } as any);
      gateway.isTrainerConnected.mockReturnValue(true);
      service.updateDeliveryStatus.mockResolvedValue({} as any);
      service.getStaticProtocol.mockReturnValue({
        title: 'Protocolo',
        message: 'Detén',
        steps: [],
        contactEmergencyServices: true,
        trainerMayNotRespond: true,
      } as any);

      const result = await orchestrator.handleEmergencyReport('123', 'EMERGENCIA');

      expect(gateway.sendTrainerAlert).toHaveBeenCalledWith('9', expect.objectContaining({ eventId: 3 }));
      expect(result.deliveryStatus).toBe('SENT');
      expect(result.message).toContain('tiempo real');
    });
  });

  describe('notifyTrainer', () => {
    it('should send alert and update delivery when trainer connected', async () => {
      gateway.isTrainerConnected.mockReturnValue(true);
      service.updateDeliveryStatus.mockResolvedValue({} as any);

      const result = await orchestrator.notifyTrainer('t1', 1, 123, 'EMERGENCIA');

      expect(gateway.sendTrainerAlert).toHaveBeenCalledWith('t1', expect.any(Object));
      expect(service.updateDeliveryStatus).toHaveBeenCalled();
      expect(result.trainerConnected).toBe(true);
      expect(result.deliveryStatus).toBe('SENT');
    });

    it('should mark pending delivery when trainer not connected', async () => {
      gateway.isTrainerConnected.mockReturnValue(false);
      service.updateDeliveryStatus.mockResolvedValue({} as any);

      const result = await orchestrator.notifyTrainer('t1', 1, 123, 'EMERGENCIA');

      expect(result.trainerConnected).toBe(false);
      expect(result.deliveryStatus).toBe('PENDING_DELIVERY');
    });
  });

  describe('getProtocol', () => {
    it('should return protocol from service', () => {
      const protocol = { title: 'P', message: 'm', steps: [], contactEmergencyServices: true, trainerMayNotRespond: true };
      service.getStaticProtocol.mockReturnValue(protocol as any);
      expect(orchestrator.getProtocol()).toEqual(protocol);
    });
  });
});
