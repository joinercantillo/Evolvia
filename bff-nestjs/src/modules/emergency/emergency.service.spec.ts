import { Test, TestingModule } from '@nestjs/testing';
import { EmergencyService } from './emergency.service';
import { EmergencyGateway } from './emergency.gateway';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { AxiosResponse } from 'axios';
import {
  EmergencyCreateDto,
  EmergencyEventResponseDto,
} from './dto/emergency.dto';
import {
  EmergencyCoreUnavailableException,
  EmergencyIntegrationNotAvailableException,
} from './exceptions/emergency.exceptions';

describe('EmergencyService', () => {
  let service: EmergencyService;
  let httpService: jest.Mocked<HttpService>;
  let configService: jest.Mocked<ConfigService>;
  let gateway: jest.Mocked<EmergencyGateway>;

  beforeEach(async () => {
    httpService = {
      post: jest.fn(),
      get: jest.fn(),
    } as any;
    configService = {
      get: jest.fn((key: string) => {
        if (key === 'CORE_URL') return 'http://localhost:8081';
        if (key === 'CORE_TIMEOUT_MS') return 5000;
        return undefined;
      }),
      getOrThrow: jest.fn((key: string) => {
        if (key === 'CORE_URL') return 'http://localhost:8081';
        if (key === 'CORE_INTERNAL_API_KEY') return 'test-internal-key';
        return undefined;
      }),
    } as any;
    gateway = {
      isTrainerConnected: jest.fn(),
      sendTrainerAlert: jest.fn(),
      sendDeliveryUpdate: jest.fn(),
      sendAcknowledgment: jest.fn(),
      getConnectedTrainers: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmergencyService,
        { provide: HttpService, useValue: httpService },
        { provide: ConfigService, useValue: configService },
        { provide: EmergencyGateway, useValue: gateway },
      ],
    }).compile();
    await module.init();

    service = module.get(EmergencyService);
  });

  describe('createEmergencyEvent', () => {
    it('should create an emergency event via Core when available', async () => {
      const dto: EmergencyCreateDto = {
        type: 'EMERGENCIA',
        sessionId: 456,
        idempotencyKey: 'emergency:123:test-key',
      };

      const mockResponse: AxiosResponse = {
        data: {
          id: 1,
          userId: 123,
          sessionId: 456,
          type: 'EMERGENCIA',
          status: 'CREATED',
          deliveryStatus: 'PENDING_DELIVERY',
          acknowledged: false,
          idempotencyKey: 'emergency:123:test-key',
        },
        status: 201,
        statusText: 'Created',
        headers: {},
        config: { headers: {} as any },
      };
      httpService.post.mockReturnValue(of(mockResponse));

      const result = await service.createEmergencyEvent('123', dto);

      expect(result.id).toBe(1);
      expect(result.type).toBe('EMERGENCIA');
      expect(httpService.post).toHaveBeenCalledWith(
        '/internal/emergencies',
        expect.objectContaining({ userId: 123, type: 'EMERGENCIA' }),
        expect.anything()
      );
    });

    it('should throw when idempotency key is duplicate', async () => {
      const dto: EmergencyCreateDto = {
        type: 'DOLORE',
        idempotencyKey: 'duplicate-key',
      };

      const errorResponse: any = {
        isAxiosError: true,
        response: {
          status: 400,
          data: { message: 'Evento ya registrado con esa idempotency_key' },
        },
      };
      httpService.post.mockReturnValue(throwError(() => errorResponse));

      await expect(service.createEmergencyEvent('123', dto)).rejects.toThrow(
        'Evento ya registrado con esa idempotency_key'
      );
    });

    it('should throw when Core is not configured', async () => {
      (service as any).coreAvailable = false;

      const dto: EmergencyCreateDto = {
        type: 'DOLORE',
        idempotencyKey: 'emergency:123:test-key',
      };

      await expect(service.createEmergencyEvent('123', dto)).rejects.toThrow(
        EmergencyIntegrationNotAvailableException
      );
    });
  });

  describe('getStaticProtocol', () => {
    it('should return static safety protocol', () => {
      const protocol = service.getStaticProtocol();
      expect(protocol.title).toContain('Protocolo de seguridad');
      expect(protocol.steps.length).toBeGreaterThan(0);
      expect(protocol.contactEmergencyServices).toBe(true);
      expect(protocol.trainerMayNotRespond).toBe(true);
    });
  });

  describe('getEmergencyEvent', () => {
    it('should get event when available', async () => {
      const mockResponse: AxiosResponse = {
        data: {
          id: 1, userId: 123, sessionId: 456, type: 'DOLORE', status: 'SENT',
          deliveryStatus: 'DELIVERED', acknowledged: false, idempotencyKey: 'k',
        },
        status: 200, statusText: 'OK', headers: {}, config: { headers: {} as any },
      };
      httpService.get.mockReturnValue(of(mockResponse));

      const result = await service.getEmergencyEvent(1, '123', 'ATLETA');
      expect(result.id).toBe(1);
    });

    it('should throw not authorized on 403', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 403, data: {} } };
      httpService.get.mockReturnValue(throwError(() => errorResponse));

      await expect(service.getEmergencyEvent(1, '123', 'ATLETA')).rejects.toThrow();
    });

    it('should throw not found on 404', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 404, data: {} } };
      httpService.get.mockReturnValue(throwError(() => errorResponse));

      await expect(service.getEmergencyEvent(1, '123', 'ATLETA')).rejects.toThrow();
    });

    it('should throw core unavailable on other status', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 500, data: {} } };
      httpService.get.mockReturnValue(throwError(() => errorResponse));

      await expect(service.getEmergencyEvent(1, '123', 'ATLETA')).rejects.toThrow();
    });

    it('should throw when user id invalid', async () => {
      await expect(service.getEmergencyEvent(1, '0', 'ATLETA')).rejects.toThrow();
    });

    it('should throw integration not available when core not configured', async () => {
      (service as any).coreAvailable = false;
      await expect(service.getEmergencyEvent(1, '123', 'ATLETA')).rejects.toThrow(
        EmergencyIntegrationNotAvailableException,
      );
    });
  });

  describe('updateDeliveryStatus', () => {
    it('should update delivery when available', async () => {
      const mockResponse: AxiosResponse = {
        data: { id: 1, userId: 123, sessionId: 456, type: 'DOLORE', status: 'SENT',
          deliveryStatus: 'SENT', acknowledged: false, idempotencyKey: 'k' },
        status: 200, statusText: 'OK', headers: {}, config: { headers: {} as any },
      };
      httpService.post.mockReturnValue(of(mockResponse));

      const result = await service.updateDeliveryStatus(
        { eventId: 1, deliveryStatus: 'SENT', trainerDestinationId: 789 } as any,
        '789',
      );
      expect(result.id).toBe(1);
    });

    it('should throw not authorized on 403', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 403, data: {} } };
      httpService.post.mockReturnValue(throwError(() => errorResponse));

      await expect(
        service.updateDeliveryStatus({ eventId: 1, deliveryStatus: 'DELIVERED' } as any, '789'),
      ).rejects.toThrow();
    });

    it('should throw not found on 404', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 404, data: {} } };
      httpService.post.mockReturnValue(throwError(() => errorResponse));

      await expect(
        service.updateDeliveryStatus({ eventId: 1, deliveryStatus: 'DELIVERED' } as any, '789'),
      ).rejects.toThrow();
    });

    it('should throw when actor invalid', async () => {
      await expect(
        service.updateDeliveryStatus({ eventId: 1, deliveryStatus: 'DELIVERED' } as any, 'abc'),
      ).rejects.toThrow();
    });

    it('should throw integration not available when core not configured', async () => {
      (service as any).coreAvailable = false;
      await expect(
        service.updateDeliveryStatus({ eventId: 1, deliveryStatus: 'DELIVERED' } as any, '789'),
      ).rejects.toThrow(EmergencyIntegrationNotAvailableException);
    });

    it('should allow system actor', async () => {
      (service as any).coreAvailable = true;
      httpService.post.mockReturnValue(of({
        data: { id: 1, userId: 123, sessionId: 456, type: 'DOLORE', status: 'SENT',
          deliveryStatus: 'SENT', acknowledged: false, idempotencyKey: 'k' },
        status: 200, statusText: 'OK', headers: {}, config: { headers: {} as any },
      } as any));

      const result = await service.updateDeliveryStatus(
        { eventId: 1, deliveryStatus: 'SENT', trainerDestinationId: 789 } as any,
        'system',
      );
      expect(result.id).toBe(1);
    });
  });

  describe('acknowledgeEmergency', () => {
    it('should acknowledge when available', async () => {
      const mockResponse: AxiosResponse = {
        data: { id: 1, userId: 123, sessionId: 456, type: 'DOLORE', status: 'ACKNOWLEDGED',
          deliveryStatus: 'ACKNOWLEDGED', acknowledged: true, idempotencyKey: 'k' },
        status: 200, statusText: 'OK', headers: {}, config: { headers: {} as any },
      };
      httpService.post.mockReturnValue(of(mockResponse));

      const result = await service.acknowledgeEmergency(1, '789');
      expect(result.acknowledged).toBe(true);
    });

    it('should throw not authorized on 403', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 403, data: {} } };
      httpService.post.mockReturnValue(throwError(() => errorResponse));

      await expect(service.acknowledgeEmergency(1, '789')).rejects.toThrow();
    });

    it('should throw not found on 404', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 404, data: {} } };
      httpService.post.mockReturnValue(throwError(() => errorResponse));

      await expect(service.acknowledgeEmergency(1, '789')).rejects.toThrow();
    });

    it('should throw when trainer invalid', async () => {
      await expect(service.acknowledgeEmergency(1, '0')).rejects.toThrow();
    });

    it('should throw integration not available when core not configured', async () => {
      (service as any).coreAvailable = false;
      await expect(service.acknowledgeEmergency(1, '789')).rejects.toThrow(
        EmergencyIntegrationNotAvailableException,
      );
    });
  });

  describe('resolveEmergency', () => {
    it('should resolve when available', async () => {
      const mockResponse: AxiosResponse = {
        data: { id: 1, userId: 123, sessionId: 456, type: 'DOLORE', status: 'EXPIRED',
          deliveryStatus: 'EXPIRED', acknowledged: true, idempotencyKey: 'k' },
        status: 200, statusText: 'OK', headers: {}, config: { headers: {} as any },
      };
      httpService.post.mockReturnValue(of(mockResponse));

      const result = await service.resolveEmergency(1, '789', 'Atendido');
      expect(result.id).toBe(1);
    });

    it('should throw not authorized on 403', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 403, data: {} } };
      httpService.post.mockReturnValue(throwError(() => errorResponse));

      await expect(service.resolveEmergency(1, '789', 'Atendido')).rejects.toThrow();
    });

    it('should throw not found on 404', async () => {
      const errorResponse: any = { isAxiosError: true, response: { status: 404, data: {} } };
      httpService.post.mockReturnValue(throwError(() => errorResponse));

      await expect(service.resolveEmergency(1, '789', 'Atendido')).rejects.toThrow();
    });

    it('should throw when trainer invalid', async () => {
      await expect(service.resolveEmergency(1, '0', 'Atendido')).rejects.toThrow();
    });

    it('should throw when resolution empty', async () => {
      await expect(service.resolveEmergency(1, '789', '')).rejects.toThrow();
    });

    it('should throw integration not available when core not configured', async () => {
      (service as any).coreAvailable = false;
      await expect(service.resolveEmergency(1, '789', 'Atendido')).rejects.toThrow(
        EmergencyIntegrationNotAvailableException,
      );
    });
  });

  describe('createEmergencyEvent extra paths', () => {
    it('should throw when type invalid', async () => {
      const dto: EmergencyCreateDto = { type: 'INVALID' as any, idempotencyKey: 'k' };
      await expect(service.createEmergencyEvent('123', dto)).rejects.toThrow();
    });

    it('should throw when idempotency key empty', async () => {
      const dto: EmergencyCreateDto = { type: 'DOLORE', idempotencyKey: '' };
      await expect(service.createEmergencyEvent('123', dto)).rejects.toThrow();
    });

    it('should throw when user id invalid', async () => {
      const dto: EmergencyCreateDto = { type: 'DOLORE', idempotencyKey: 'k' };
      await expect(service.createEmergencyEvent('0', dto)).rejects.toThrow();
    });

    it('should throw core unavailable on non-axios error', async () => {
      const dto: EmergencyCreateDto = { type: 'DOLORE', idempotencyKey: 'k' };
      httpService.post.mockReturnValue(throwError(() => new Error('boom')));
      await expect(service.createEmergencyEvent('123', dto)).rejects.toThrow();
    });

    it('should throw core unavailable on other status', async () => {
      const dto: EmergencyCreateDto = { type: 'DOLORE', idempotencyKey: 'k' };
      const errorResponse: any = { isAxiosError: true, response: { status: 500, data: {} } };
      httpService.post.mockReturnValue(throwError(() => errorResponse));
      await expect(service.createEmergencyEvent('123', dto)).rejects.toThrow();
    });
  });

  describe('exceptions', () => {
    it('should instantiate emergency exceptions', () => {
      const {
        EmergencyException,
        EmergencyNotAuthorizedException,
        EmergencyNotFoundException,
        EmergencyCoreUnavailableException,
        EmergencyIntegrationNotAvailableException,
      } = require('./exceptions/emergency.exceptions');
      expect(new EmergencyException('m')).toBeInstanceOf(Error);
      expect(new EmergencyNotAuthorizedException('m')).toBeInstanceOf(Error);
      expect(new EmergencyNotFoundException()).toBeInstanceOf(Error);
      expect(new EmergencyCoreUnavailableException('m')).toBeInstanceOf(Error);
      expect(new EmergencyIntegrationNotAvailableException('m')).toBeInstanceOf(Error);
    });
  });

  describe('isCoreAvailable false', () => {
    it('should return false when not configured', () => {
      (service as any).coreAvailable = false;
      expect(service.isCoreAvailable()).toBe(false);
    });
  });
});
