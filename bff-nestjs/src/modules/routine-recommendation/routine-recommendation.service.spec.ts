import { RoutineRecommendationService } from './routine-recommendation.service';
import { RoutineRecommendationValidator } from './validators/routine-recommendation.validator';
import { CoreRoutineAdapter } from './adapters/core/core-routine.adapter';
import { StructuredLlmFactory } from './adapters/llm/structured-llm.factory';
import {
  RoutineCoreUnavailableException,
  RoutineCoreRejectedException,
  RoutineExerciseNotAllowedException,
  RoutineLlmSchemaException,
  RoutineLlmUnavailableException,
  RoutineValidationException,
} from './exceptions/routine-recommendation.exceptions';
import { RoutineLlmError } from './interfaces/structured-llm-provider.interface';
import { GenerateRecommendationDto } from './dto/generate-recommendation.dto';
import { RecommendationDecisionDto } from './dto/recommendation-decision.dto';

function validProposal(exerciseIds: number[] = [1]) {
  return {
    schemaVersion: '1.0.0',
    programName: 'Plan Adaptado',
    weeksCount: 1,
    confidence: 0.85,
    rationale: 'Propuesta segura con bajo impacto para el usuario.',
    weeks: [
      {
        weekNumber: 1,
        focus: 'Fuerza base',
        sessions: [
          {
            dayIndex: 1,
            durationMin: 45,
            exercises: exerciseIds.map((id) => ({
              exerciseId: id,
              sets: 3,
              reps: 12,
              loadKg: 0,
              restSeconds: 60,
              suggestedAction: 'INCLUIR_EN_SESION',
            })),
          },
        ],
      },
    ],
  };
}

function buildDto(overrides: Partial<GenerateRecommendationDto> = {}): GenerateRecommendationDto {
  return {
    equipmentMode: 'CASA_SIN_EQUIPO',
    daysPerWeek: 3,
    weeksCount: 1,
    sessionDurationMin: 45,
    startDate: '2026-04-06',
    ...overrides,
  } as GenerateRecommendationDto;
}

describe('RoutineRecommendationService', () => {
  const makeService = (opts: {
    safe?: any;
    profile?: any;
    limitations?: any;
    llmData?: any;
    llmError?: Error;
    createRecommendation?: any;
  } = {}) => {
    const core = {
      getProfile: jest.fn().mockResolvedValue(opts.profile ?? { physicalProfile: { nivel_actividad: 'BAJO' }, objectives: [{ id: 20, name: 'Fuerza' }], onboardingCompleted: true }),
      getActiveLimitations: jest.fn().mockResolvedValue(opts.limitations ?? { items: [] }),
      getSafeExercises: jest.fn().mockResolvedValue(opts.safe ?? { rulesVersion: '1.0.0', activeLimitationsCount: 0, allowedExercises: [{ exerciseId: 1, name: 'Puente', muscleGroup: 'gluteos', difficultyLevel: 'PRINCIPIANTE' }] }),
      createRecommendation: jest.fn().mockResolvedValue(opts.createRecommendation ?? { programId: 102, validationStatus: 'PENDIENTE_VALIDACION', requiresTrainerApproval: false, rulesVersion: '1.0.0', generatedAt: '2026-04-01T18:20:00Z' }),
      listRecommendations: jest.fn().mockResolvedValue({ items: [], total: 0 }),
      getRecommendation: jest.fn().mockImplementation((_uid: number, id: number) => ({ id, validationStatus: 'PENDIENTE_VALIDACION', requiresTrainerApproval: false, generatedAt: '2026-04-01T18:20:00Z' })),
      decideRecommendation: jest.fn().mockResolvedValue({ id: 1, validationStatus: 'APROBADA', generatedAt: '2026-04-01T18:20:00Z' }),
    } as unknown as CoreRoutineAdapter;

    const generateStructuredOutput = jest.fn();
    if (opts.llmError) generateStructuredOutput.mockRejectedValue(opts.llmError);
    else generateStructuredOutput.mockResolvedValue({ data: opts.llmData ?? validProposal(), providerMetadata: { provider: 'gemini', model: 'm', generatedAt: 'x', adapterVersion: '1' } });

    const llmFactory = { create: jest.fn().mockReturnValue({ generateStructuredOutput }) } as unknown as StructuredLlmFactory;

    const service = new RoutineRecommendationService(core, llmFactory, new RoutineRecommendationValidator());
    return { service, core, llmFactory, generateStructuredOutput };
  };

  it('genera correctamente pasando por allowlist y Core', async () => {
    const { service, core, generateStructuredOutput } = makeService();
    const result = await service.generate(123, buildDto(), 'corr-1');

    expect(generateStructuredOutput).toHaveBeenCalled();
    const llmParams = generateStructuredOutput.mock.calls[0][0];
    expect(llmParams.jsonSchema).toBeDefined();
    expect(llmParams.schemaVersion).toBe('1.0.0');

    expect(core.createRecommendation).toHaveBeenCalledWith(
      123,
      expect.objectContaining({
        rulesVersion: '1.0.0',
        limitationIds: [],
        aiMetadata: expect.objectContaining({ provider: 'gemini', schemaVersion: '1.0.0' }),
        proposal: expect.objectContaining({ programName: 'Plan Adaptado' }),
      }),
      'corr-1',
    );

    expect(result.validationStatus).toBe('PENDIENTE_VALIDACION');
    expect(result.proposal.programName).toBe('Plan Adaptado');
    expect(result.aiMetadata.provider).toBe('gemini');
    expect(result.disclaimer).toContain('inteligencia artificial');
    expect(result.aiWarning).toBeDefined();
  });

  it('refleja requiresTrainerApproval cuando el Core lo indica', async () => {
    const { service } = makeService({
      createRecommendation: { programId: 1, validationStatus: 'PENDIENTE_VALIDACION', requiresTrainerApproval: true, rulesVersion: '1.0.0', generatedAt: 't' },
    });
    const result = await service.generate(1, buildDto());
    expect(result.requiresTrainerApproval).toBe(true);
  });

  it('no marca aprobado si el Core devuelve pendiente', async () => {
    const { service } = makeService();
    const result = await service.generate(1, buildDto());
    expect(result.validationStatus).not.toBe('APROBADA');
    expect(result.validationStatus).toBe('PENDIENTE_VALIDACION');
  });

  it('incluye limitaciones activas y valida solo permitidas del Core', async () => {
    const { service, core } = makeService({
      limitations: { items: [{ id: 5, bodyZone: 'rodilla', severity: 'ALTA', description: 'd', status: 'ACTIVA' }] },
      safe: {
        rulesVersion: '1.1.0',
        activeLimitationsCount: 1,
        allowedExercises: [{ exerciseId: 1, name: 'Puente', muscleGroup: 'gluteos', difficultyLevel: 'PRINCIPIANTE' }],
      },
    });
    await service.generate(1, buildDto(), 'corr-x');
    expect(core.createRecommendation).toHaveBeenCalledWith(1, expect.objectContaining({ limitationIds: [5], rulesVersion: '1.1.0' }), 'corr-x');
  });

  it('falla ante error de proveedor que no es RoutineLlmError', async () => {
    const { service } = makeService({ llmError: new Error('boom no es llm error') });
    await expect(service.generate(1, buildDto())).rejects.toThrow(RoutineLlmUnavailableException);
  });

  it('falla seguro cuando el Core no devuelve ejercicios permitidos', async () => {
    const { service } = makeService({ safe: { rulesVersion: '1.0.0', activeLimitationsCount: 0, allowedExercises: [] } });
    await expect(service.generate(1, buildDto())).rejects.toThrow(RoutineValidationException);
  });

  it('propaga error del proveedor (timeout/unavailable) como 502 fallback', async () => {
    const { service } = makeService({ llmError: new RoutineLlmError('timeout', 'timeout') });
    await expect(service.generate(1, buildDto())).rejects.toThrow(RoutineLlmUnavailableException);
  });

  it('propaga JSON inválido del proveedor como error de proveedor', async () => {
    const { service } = makeService({ llmError: new RoutineLlmError('invalid-json', 'no json') });
    await expect(service.generate(1, buildDto())).rejects.toThrow(RoutineLlmUnavailableException);
  });

  it('rechaza propuesta que viola el esquema (no la manda a Core)', async () => {
    const bad = validProposal();
    (bad as any).confidence = 'alto';
    const { service, core } = makeService({ llmData: bad });
    await expect(service.generate(1, buildDto())).rejects.toThrow(RoutineLlmSchemaException);
    expect(core.createRecommendation).not.toHaveBeenCalled();
  });

  it('rechaza ID fuera de allowlist y no lo manda a Core', async () => {
    const { service, core } = makeService({ llmData: validProposal([999]) });
    await expect(service.generate(1, buildDto())).rejects.toThrow(RoutineExerciseNotAllowedException);
    expect(core.createRecommendation).not.toHaveBeenCalled();
  });

  it('propaga indisponibilidad de Core al persistir', async () => {
    const { service } = makeService({ createRecommendation: undefined });
    (service as any).core.createRecommendation.mockRejectedValue(new RoutineCoreUnavailableException('core down'));
    await expect(service.generate(1, buildDto())).rejects.toThrow(RoutineCoreUnavailableException);
  });

  it('propaga rechazo del Core', async () => {
    const { service } = makeService();
    (service as any).core.createRecommendation.mockRejectedValue(new RoutineCoreRejectedException(422, 'UNSAFE_DOSAGE', 'Dosificacion insegura'));
    await expect(service.generate(1, buildDto())).rejects.toThrow(RoutineCoreRejectedException);
  });

  it('lista recomendaciones del usuario', async () => {
    const { service, core } = makeService();
    (core as any).listRecommendations.mockResolvedValue({ items: [{ id: 1, validationStatus: 'PENDIENTE_VALIDACION', requiresTrainerApproval: false, generatedAt: 't' }], total: 1 });
    const res = await service.list(1);
    expect(res.total).toBe(1);
    expect(res.items[0].id).toBe(1);
  });

  it('consulta una recomendacion por id (mapea al DTO publico)', async () => {
    const { service } = makeService();
    const res = await service.get(1, 7);
    expect(res.id).toBe(7);
    expect(res.validationStatus).toBe('PENDIENTE_VALIDACION');
  });

  it('aplica decision (aceptar/rechazar) vía Core', async () => {
    const { service, core } = makeService();
    const dto: RecommendationDecisionDto = { decision: 'RECHAZADA', reason: 'no aplica' };
    const res = await service.decide(1, 3, dto);
    expect(core.decideRecommendation).toHaveBeenCalledWith(1, 3, 'RECHAZADA', 'no aplica', undefined);
    expect(res.decision).toBe('RECHAZADA');
  });

  it('soporta perfil camelCase de Core y propaga rol de entrenador', async () => {
    const { service, core } = makeService({
      profile: {
        physicalProfile: { activityLevel: 'ALTA', heightCm: 178, weightKg: 74 },
        objectives: [{ id: '20', type: 'GANAR_MASA', targetValue: 78 }],
        onboardingCompleted: true,
      },
    });
    await service.generate(1, buildDto({ objectiveId: 20 }), 'corr-r', 'ENTRENADOR');
    await service.list(1, 'corr-r', 'ENTRENADOR');
    await service.get(1, 7, 'corr-r', 'ENTRENADOR');
    await service.decide(1, 3, { decision: 'APROBADA', reason: 'OK' }, 'corr-r', 'ENTRENADOR');

    expect(core.getProfile).toHaveBeenCalledWith(1, 'corr-r', 'ENTRENADOR');
    expect(core.createRecommendation).toHaveBeenCalledWith(1, expect.any(Object), 'corr-r', 'ENTRENADOR');
    expect(core.listRecommendations).toHaveBeenCalledWith(1, 'corr-r', 'ENTRENADOR');
    expect(core.getRecommendation).toHaveBeenCalledWith(1, 7, 'corr-r', 'ENTRENADOR');
    expect(core.decideRecommendation).toHaveBeenCalledWith(1, 3, 'APROBADA', 'OK', 'corr-r', 'ENTRENADOR');
  });
});
