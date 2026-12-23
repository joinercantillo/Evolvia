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

  describe('isCoreAvailable', () => {
    it('should return true when CORE_URL is configured', () => {
      expect(service.isCoreAvailable()).toBe(true);
    });
  });
});
