import { Injectable } from '@nestjs/common';
import { RoutineLlmUnavailableException, RoutineValidationException } from './exceptions/routine-recommendation.exceptions';
import { StructuredLlmFactory } from './adapters/llm/structured-llm.factory';
import { CoreRoutineAdapter } from './adapters/core/core-routine.adapter';
import { RoutineRecommendationValidator } from './validators/routine-recommendation.validator';
import { ROUTINE_SCHEMA_VERSION } from './schemas/schema-version';
import { ROUTINE_RECOMMENDATION_JSON_SCHEMA } from './schemas/routine-recommendation.schema';
import { RoutineContext } from './interfaces/routine-context';
import { RoutineRecommendationOutput } from './interfaces/recommendation-output';
import {
  RecommendationCreateDto,
  RecommendationCreateResponseDto,
  RecommendationSummaryDto as CoreRecommendationSummaryDto,
} from './adapters/core/core-routine.adapter';
import { GenerateRecommendationDto } from './dto/generate-recommendation.dto';
import { RecommendationDecisionDto } from './dto/recommendation-decision.dto';
import {
  RecommendationDecisionResponseDto,
  RecommendationListResponseDto,
  RecommendationResponseDto,
  RecommendationSummaryDto,
  AiMetadataDto,
  ProposedRoutineDto,
} from './dto/recommendation-response.dto';
import { RoutineLlmError } from './interfaces/structured-llm-provider.interface';

const DISCLAIMER =
  'La recomendación generada por inteligencia artificial puede contener errores. Está sujeta a validación y no sustituye la evaluación de un profesional.';

const SYSTEM_PROMPT =
  'Eres un generador de propuestas de rutina de entrenamiento. NO aportas rutinas aprobadas: solo una propuesta sujeta a validación. ' +
  'Usa exclusivamente los ejercicios de la allowlist provista (por exerciseId). No inventes ejercicios ni identificadores. ' +
  'Responde ESTRICTAMENTE con el JSON que define el esquema JSON Schema provisto (Structured Outputs), sin texto adicional. ' +
  'No incluyas campos fuera del esquema. Si la información es insuficiente para generar una propuesta segura, ' +
  'devuelve una propuesta mínima y refleja la limitación en rationale; no improvises dosificación insegura. ' +
  'No des diagnóstico médico ni sustituyes la evaluación de un profesional.';

@Injectable()
export class RoutineRecommendationService {
  constructor(
    private readonly core: CoreRoutineAdapter,
    private readonly llmFactory: StructuredLlmFactory,
    private readonly validator: RoutineRecommendationValidator,
  ) {}

  async generate(
    userId: number,
    dto: GenerateRecommendationDto,
    correlationId?: string,
    actorRole?: string,
  ): Promise<RecommendationResponseDto> {
    const context = await this.buildContext(userId, dto, correlationId, actorRole);

    if (context.allowedExercises.length === 0) {
      throw new RoutineValidationException(
        'El Core no devolvio ejercicios permitidos para generar la recomendacion.',
      );
    }

    const prompt = this.buildPrompt(context);
    const allowedIds = new Set(context.allowedExercises.map((e) => e.exerciseId));

    let raw: unknown;
    let providerMetadata: { provider: string; model: string; schemaVersion: string };
    try {
      const llm = this.llmFactory.create();
      const result = await llm.generateStructuredOutput({
        prompt,
        jsonSchema: ROUTINE_RECOMMENDATION_JSON_SCHEMA as object,
        schemaVersion: ROUTINE_SCHEMA_VERSION,
      });
      raw = result.data;
      providerMetadata = {
        provider: result.providerMetadata.provider,
        model: result.providerMetadata.model,
        schemaVersion: ROUTINE_SCHEMA_VERSION,
      };
    } catch (error) {
      if (error instanceof RoutineLlmError) {
        throw new RoutineLlmUnavailableException(error.message);
      }
      throw new RoutineLlmUnavailableException((error as Error)?.message ?? 'Error desconocido del proveedor LLM');
    }

    // Validación estructural (ajv) + allowlist + duplicados antes de remitir al Core.
    const validated = this.validator.validateAndCheckAllowlist(raw, allowedIds).output;

    const payload: RecommendationCreateDto = {
      objectiveId: dto.objectiveId,
      rulesVersion: context.rulesVersion ?? 'unknown',
      limitationIds: context.activeLimitations.map((l) => l.id),
      aiMetadata: providerMetadata,
      proposal: validated,
    };

    const coreResult: RecommendationCreateResponseDto = actorRole
      ? await this.core.createRecommendation(userId, payload, correlationId, actorRole)
      : await this.core.createRecommendation(userId, payload, correlationId);

    return this.toResponseDto(validated, coreResult, providerMetadata);
  }

  async list(userId: number, correlationId?: string, actorRole?: string): Promise<RecommendationListResponseDto> {
    const core = actorRole
      ? await this.core.listRecommendations(userId, correlationId, actorRole)
      : await this.core.listRecommendations(userId, correlationId);
    return {
      items: (core?.items ?? []).map((s) => this.toSummaryDto(s)),
      total: core?.total ?? 0,
    };
  }

  async get(userId: number, recommendationId: number, correlationId?: string, actorRole?: string): Promise<RecommendationSummaryDto> {
    const core = actorRole
      ? await this.core.getRecommendation(userId, recommendationId, correlationId, actorRole)
      : await this.core.getRecommendation(userId, recommendationId, correlationId);
    return this.toSummaryDto(core);
  }

  async decide(
    userId: number,
    recommendationId: number,
    dto: RecommendationDecisionDto,
    correlationId?: string,
    actorRole?: string,
  ): Promise<RecommendationDecisionResponseDto> {
    const summary = actorRole
      ? await this.core.decideRecommendation(userId, recommendationId, dto.decision, dto.reason, correlationId, actorRole)
      : await this.core.decideRecommendation(userId, recommendationId, dto.decision, dto.reason, correlationId);
    return {
      id: summary.id,
      decision: dto.decision,
      validationStatus: summary.validationStatus,
      generatedAt: summary.generatedAt,
      disclaimer: DISCLAIMER,
    };
  }

  private toSummaryDto(s: CoreRecommendationSummaryDto): RecommendationSummaryDto {
    return {
      id: s.id,
      programName: s.programName ?? '',
      weeksCount: s.weeksCount ?? 0,
      validationStatus: s.validationStatus,
      requiresTrainerApproval: s.requiresTrainerApproval,
      generatedAt: s.generatedAt,
    };
  }

  private async buildContext(
    userId: number,
    dto: GenerateRecommendationDto,
    correlationId?: string,
    actorRole?: string,
  ): Promise<RoutineContext> {
    const [profile, limitations, safe] = await Promise.all([
      actorRole ? this.core.getProfile(userId, correlationId, actorRole) : this.core.getProfile(userId, correlationId),
      actorRole
        ? this.core.getActiveLimitations(userId, correlationId, actorRole)
        : this.core.getActiveLimitations(userId, correlationId),
      actorRole
        ? this.core.getSafeExercises(userId, correlationId, actorRole)
        : this.core.getSafeExercises(userId, correlationId),
    ]);

    return {
      userId,
      objectiveId: dto.objectiveId,
      equipmentMode: dto.equipmentMode,
      daysPerWeek: dto.daysPerWeek,
      weeksCount: dto.weeksCount,
      sessionDurationMin: dto.sessionDurationMin,
      startDate: dto.startDate,
      profile: {
        nivelActividad: profile?.physicalProfile?.activityLevel ?? profile?.physicalProfile?.nivel_actividad,
        estaturaCm: profile?.physicalProfile?.heightCm ?? profile?.physicalProfile?.estatura_cm,
        pesoKg: profile?.physicalProfile?.weightKg ?? profile?.physicalProfile?.peso_kg,
        onboardingCompleted: profile?.onboardingCompleted,
        objectives: profile?.objectives?.map((o) => ({
          id: Number(o.id),
          name: o.type ?? o.name,
          description: o.description ?? (o.targetValue !== undefined ? `Meta: ${o.targetValue}` : undefined),
        })),
      },
      activeLimitations: (limitations?.items ?? []).map((l) => ({
        id: l.id,
        bodyZone: l.bodyZone,
        severity: l.severity,
        description: l.description,
      })),
      activeLimitationsCount: safe?.activeLimitationsCount ?? (limitations?.items?.length ?? 0),
      rulesVersion: safe?.rulesVersion,
      allowedExercises: safe?.allowedExercises ?? [],
    };
  }

  private buildPrompt(context: RoutineContext): string {
    const allowed = context.allowedExercises.map((e) => ({
      exerciseId: e.exerciseId,
      name: e.name,
      muscleGroup: e.muscleGroup,
      difficultyLevel: e.difficultyLevel,
    }));
    const limitations = context.activeLimitations.map((l) => ({
      id: l.id,
      bodyZone: l.bodyZone,
      severity: l.severity,
    }));
    const objective = context.profile?.objectives?.find((o) => o.id === context.objectiveId) ?? context.profile?.objectives?.[0];

    // Minimización: solo datos necesarios. Sin email, nombre, fecha nacimiento, tokens ni PII clínica completa.
    const contextPayload = {
      objective: objective
        ? { id: objective.id, name: objective.name, description: objective.description }
        : undefined,
      equipmentMode: context.equipmentMode,
      daysPerWeek: context.daysPerWeek,
      weeksCount: context.weeksCount,
      sessionDurationMin: context.sessionDurationMin,
      nivelActividad: context.profile?.nivelActividad,
      activeLimitations: limitations,
      activeLimitationsCount: context.activeLimitationsCount,
      allowedExercises: allowed,
    };

    return [
      SYSTEM_PROMPT,
      '',
      'Contexto minimo (sin datos sensibles innecesarios):',
      JSON.stringify(contextPayload, null, 2),
      '',
      'Schema JSON obligatorio (Structured Outputs):',
      JSON.stringify(ROUTINE_RECOMMENDATION_JSON_SCHEMA, null, 2),
      '',
      'Genera una propuesta de rutina usando SOLO exerciseId de allowedExercises. NO añadas propiedades fuera del esquema.',
      '__ROUTINE_PROPOSAL__',
    ].join('\n');
  }

  private toResponseDto(
    validated: RoutineRecommendationOutput,
    core: RecommendationCreateResponseDto,
    providerMetadata: { provider: string; model: string; schemaVersion: string },
  ): RecommendationResponseDto {
    const proposal: ProposedRoutineDto = {
      programName: validated.programName,
      weeksCount: validated.weeksCount,
      confidence: validated.confidence,
      rationale: validated.rationale,
      weeks: validated.weeks,
    };
    const aiMetadata: AiMetadataDto = {
      provider: providerMetadata.provider,
      model: providerMetadata.model,
      schemaVersion: providerMetadata.schemaVersion,
    };
    return {
      proposal,
      validationStatus: core.validationStatus,
      requiresTrainerApproval: core.requiresTrainerApproval,
      rulesVersion: core.rulesVersion,
      generatedAt: core.generatedAt,
      aiMetadata,
      aiWarning: core.aiWarning ?? DISCLAIMER,
      disclaimer: DISCLAIMER,
      programId: core.programId,
    };
  }
}
