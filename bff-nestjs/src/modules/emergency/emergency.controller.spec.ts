import { Test, TestingModule } from '@nestjs/testing';
import { EmergencyController } from './emergency.controller';
import { EmergencyService } from './emergency.service';
import { EmergencyOrchestrator } from './emergency.orchestrator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  EmergencyCreateDto,
  EmergencyEventResponseDto,
  EmergencyDeliveryUpdateDto,
  EmergencyAcknowledgeDto,
  EmergencyResolveDto,
} from './dto/emergency.dto';

describe('EmergencyController', () => {
  let controller: EmergencyController;
  let emergencyService: jest.Mocked<EmergencyService>;
  let orchestrator: jest.Mocked<EmergencyOrchestrator>;

  beforeEach(async () => {
    emergencyService = {
      createEmergencyEvent: jest.fn(),
      getEmergencyEvent: jest.fn(),
      updateDeliveryStatus: jest.fn(),
      acknowledgeEmergency: jest.fn(),
      resolveEmergency: jest.fn(),
      getStaticProtocol: jest.fn(),
      isCoreAvailable: jest.fn(),
    } as any;
    orchestrator = {
      handleEmergencyReport: jest.fn(),
      notifyTrainer: jest.fn(),
      getProtocol: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EmergencyController],
      providers: [
        { provide: EmergencyService, useValue: emergencyService },
        { provide: EmergencyOrchestrator, useValue: orchestrator },
        { provide: JwtAuthGuard, useValue: { canActivate: () => true } },
        { provide: RolesGuard, useValue: { canActivate: () => true } },
      ],
      imports: [
        require('@nestjs/jwt').JwtModule.register({ secret: 'test-secret' }),
      ],
    }).compile();

    controller = module.get(EmergencyController);
  });

  describe('reportEmergency', () => {
    it('should call orchestrator.handleEmergencyReport with user, dto and return enriched result', async () => {
      const dto: EmergencyCreateDto = {
        type: 'EMERGENCIA',
        sessionId: 456,
        idempotencyKey: 'emergency:123:key',
      };
      const expected = {
        eventId: 1,
        status: 'CREATED',
        deliveryStatus: 'PENDING_DELIVERY',
        message: 'Evento registrado.',
        trainerMayNotRespond: true,
        protocol: {
          title: 'Protocolo',
          message: 'Detén el ejercicio',
          steps: ['1. Detén'],
          contactEmergencyServices: true,
          trainerMayNotRespond: true,
        },
      };
      orchestrator.handleEmergencyReport.mockResolvedValue(expected as any);

      const req: any = { user: { sub: '123', role: 'ATLETA' } };
      const result = await controller.reportEmergency(req, dto);

      expect(orchestrator.handleEmergencyReport).toHaveBeenCalledWith(
        '123',
        'EMERGENCIA',
        456,
        'emergency:123:key',
      );
      expect(result).toEqual(expected);
    });
  });

  describe('getEmergencyEvent', () => {
    it('should call service.getEmergencyEvent with eventId, userId and role', async () => {
      const expected: EmergencyEventResponseDto = {
        id: 1,
        userId: 123,
        sessionId: 456,
        type: 'DOLORE',
        status: 'SENT',
        deliveryStatus: 'DELIVERED',
        acknowledged: false,
        idempotencyKey: 'emergency:123:key',
      };
      emergencyService.getEmergencyEvent.mockResolvedValue(expected);

      const req: any = { user: { sub: '123', role: 'ATLETA' } };
      const result = await controller.getEmergencyEvent(req, '1');

      expect(emergencyService.getEmergencyEvent).toHaveBeenCalledWith(1, '123', 'ATLETA');
      expect(result).toEqual(expected);
    });
  });

  describe('updateDeliveryStatus', () => {
    it('should call service.updateDeliveryStatus', async () => {
      const dto: EmergencyDeliveryUpdateDto = {
        eventId: 1,
        deliveryStatus: 'DELIVERED',
        trainerDestinationId: 789,
      };
      const expected: EmergencyEventResponseDto = {
        id: 1,
        userId: 123,
        sessionId: 456,
        type: 'DOLORE',
        status: 'DELIVERED',
        deliveryStatus: 'DELIVERED',
        acknowledged: false,
        idempotencyKey: 'emergency:123:key',
      };
      emergencyService.updateDeliveryStatus.mockResolvedValue(expected);

      const req: any = { user: { sub: '789', role: 'ENTRENADOR' } };
      const result = await controller.updateDeliveryStatus(dto, req);

      expect(emergencyService.updateDeliveryStatus).toHaveBeenCalledWith(dto, '789');
      expect(result).toEqual(expected);
    });
  });

  describe('acknowledgeEmergency', () => {
    it('should call service.acknowledgeEmergency', async () => {
      const dto: EmergencyAcknowledgeDto = { eventId: 1 };
      const expected: EmergencyEventResponseDto = {
        id: 1,
        userId: 123,
        sessionId: 456,
        type: 'DOLORE',
        status: 'ACKNOWLEDGED',
        deliveryStatus: 'ACKNOWLEDGED',
        acknowledged: true,
        idempotencyKey: 'emergency:123:key',
      };
      emergencyService.acknowledgeEmergency.mockResolvedValue(expected);

      const req: any = { user: { sub: '789', role: 'ENTRENADOR' } };
      const result = await controller.acknowledgeEmergency(dto, req);

      expect(emergencyService.acknowledgeEmergency).toHaveBeenCalledWith(1, '789');
      expect(result).toEqual(expected);
    });
  });

  describe('resolveEmergency', () => {
    it('should call service.resolveEmergency', async () => {
      const dto: EmergencyResolveDto = {
        eventId: 1,
        resolution: 'Atendido por el entrenador',
      };
      const expected: EmergencyEventResponseDto = {
        id: 1,
        userId: 123,
        sessionId: 456,
        type: 'DOLORE',
        status: 'EXPIRED',
        deliveryStatus: 'EXPIRED',
        acknowledged: true,
        idempotencyKey: 'emergency:123:key',
      };
      emergencyService.resolveEmergency.mockResolvedValue(expected);

      const req: any = { user: { sub: '789', role: 'ENTRENADOR' } };
      const result = await controller.resolveEmergency(dto, req);

      expect(emergencyService.resolveEmergency).toHaveBeenCalledWith(1, '789', 'Atendido por el entrenador');
      expect(result).toEqual(expected);
    });
  });

  describe('getStaticProtocol', () => {
    it('should return protocol from service', async () => {
      const expected = {
        title: 'Protocolo',
        message: 'Detén el ejercicio',
        steps: ['1. Detén'],
        contactEmergencyServices: true,
        trainerMayNotRespond: true,
      };
      emergencyService.getStaticProtocol.mockReturnValue(expected);

      const result = await controller.getStaticProtocol();
      expect(result).toEqual(expected);
    });
  });
});
