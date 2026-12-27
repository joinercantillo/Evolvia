import { Test, TestingModule } from '@nestjs/testing';
import { RoutineRecommendationController } from './routine-recommendation.controller';
import { RoutineRecommendationService } from './routine-recommendation.service';
import { GenerateRecommendationDto } from './dto/generate-recommendation.dto';
import { RecommendationDecisionDto } from './dto/recommendation-decision.dto';

describe('RoutineRecommendationController', () => {
  let controller: RoutineRecommendationController;
  let service: jest.Mocked<RoutineRecommendationService>;

  beforeEach(async () => {
    service = {
      generate: jest.fn(),
      list: jest.fn(),
      get: jest.fn(),
      decide: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [RoutineRecommendationController],
      providers: [{ provide: RoutineRecommendationService, useValue: service }],
      imports: [require('@nestjs/jwt').JwtModule.register({ secret: 'test-secret' })],
    }).compile();

    // Register guards as mock providers
    const app = module;
    controller = module.get(RoutineRecommendationController);
  });

  it('generate delegates to service with user sub and correlation id', async () => {
    service.generate.mockResolvedValue({ proposal: { programName: 'P', weeksCount: 1, confidence: 0.8, rationale: 'r', weeks: [] }, validationStatus: 'PENDIENTE_VALIDACION', requiresTrainerApproval: false, rulesVersion: '1.0.0', generatedAt: 't', aiMetadata: { provider: 'mock', model: 'm', schemaVersion: '1.0.0' }, aiWarning: 'w', disclaimer: 'd' } as any);
    const req: any = { user: { sub: '42' } };
    const dto: GenerateRecommendationDto = { equipmentMode: 'GIMNASIO', daysPerWeek: 3, weeksCount: 2, sessionDurationMin: 45, startDate: '2026-04-06' };
    const res = await controller.generate(req, dto);
    expect(service.generate).toHaveBeenCalledWith(42, dto, expect.any(String));
    expect(res.validationStatus).toBe('PENDIENTE_VALIDACION');
  });

  it('list delegates to service', async () => {
    service.list.mockResolvedValue({ items: [], total: 0 } as any);
    const req: any = { user: { sub: '42' } };
    await controller.list(req);
    expect(service.list).toHaveBeenCalledWith(42, expect.any(String));
  });

  it('get delegates to service with parsed id', async () => {
    service.get.mockResolvedValue({ id: 7, validationStatus: 'PENDIENTE_VALIDACION', requiresTrainerApproval: false, generatedAt: 't', weeksCount: 1, programName: 'P' } as any);
    const req: any = { user: { sub: '42' } };
    const res = await controller.get(req, 7);
    expect(service.get).toHaveBeenCalledWith(42, 7, expect.any(String));
    expect(res.id).toBe(7);
  });

  it('decide delegates to service with decision', async () => {
    service.decide.mockResolvedValue({ id: 3, decision: 'RECHAZADA', validationStatus: 'RECHAZADA', generatedAt: 't', disclaimer: 'd' } as any);
    const req: any = { user: { sub: '42' } };
    const dto: RecommendationDecisionDto = { decision: 'RECHAZADA', reason: 'no' };
    const res = await controller.decide(req, 3, dto);
    expect(service.decide).toHaveBeenCalledWith(42, 3, dto, expect.any(String));
    expect(res.decision).toBe('RECHAZADA');
  });

  it('uses req.user.sub, not an arbitrary client id', async () => {
    service.generate.mockResolvedValue({ validationStatus: 'PENDIENTE_VALIDACION' } as any);
    const req: any = { user: { sub: '99' } };
    const dto: GenerateRecommendationDto = { equipmentMode: 'GIMNASIO', daysPerWeek: 3, weeksCount: 1, sessionDurationMin: 45, startDate: '2026-04-06' };
    await controller.generate(req, dto);
    expect(service.generate).toHaveBeenCalledWith(99, dto, expect.any(String));
  });

  it('propagates actor role from JWT when present', async () => {
    service.generate.mockResolvedValue({ validationStatus: 'PENDIENTE_VALIDACION' } as any);
    service.list.mockResolvedValue({ items: [], total: 0 } as any);
    service.get.mockResolvedValue({ id: 7 } as any);
    service.decide.mockResolvedValue({ id: 3, decision: 'APROBADA' } as any);
    const req: any = { user: { sub: '2', role: 'ENTRENADOR' } };
    const dto: GenerateRecommendationDto = { equipmentMode: 'GIMNASIO', daysPerWeek: 3, weeksCount: 1, sessionDurationMin: 45, startDate: '2026-04-06' };

    await controller.generate(req, dto);
    await controller.list(req);
    await controller.get(req, 7);
    await controller.decide(req, 3, { decision: 'APROBADA', reason: 'ok' });

    expect(service.generate).toHaveBeenCalledWith(2, dto, expect.any(String), 'ENTRENADOR');
    expect(service.list).toHaveBeenCalledWith(2, expect.any(String), 'ENTRENADOR');
    expect(service.get).toHaveBeenCalledWith(2, 7, expect.any(String), 'ENTRENADOR');
    expect(service.decide).toHaveBeenCalledWith(2, 3, { decision: 'APROBADA', reason: 'ok' }, expect.any(String), 'ENTRENADOR');
  });
});
