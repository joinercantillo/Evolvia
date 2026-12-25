import { Injectable } from '@nestjs/common';
import type { ErrorObject } from 'ajv';
const Ajv2020 = require('ajv/dist/2020');
import { ROUTINE_RECOMMENDATION_JSON_SCHEMA } from '../schemas/routine-recommendation.schema';
import { RoutineExerciseNotAllowedException, RoutineLlmSchemaException } from '../exceptions/routine-recommendation.exceptions';
import { RoutineRecommendationOutput } from '../interfaces/recommendation-output';

interface ValidationOk {
  readonly output: RoutineRecommendationOutput;
  readonly exerciseIds: readonly number[];
}

/**
 * Valida la salida del LLM (ya parseada) contra el JSON Schema y la allowlist del Core.
 * No basta con que el JSON sea sintácticamente correcto: se rechazan JSON malformado
 * (fuera de esquema), campos adicionales, IDs inexistentes/fuera de allowlist y ejercicios
 * repetidos. La validación de negocio definitiva sigue siendo del Core.
 */
@Injectable()
export class RoutineRecommendationValidator {
  private readonly validate = new Ajv2020({ allErrors: true, strict: false }).compile(ROUTINE_RECOMMENDATION_JSON_SCHEMA as object);

  validateAndCheckAllowlist(data: unknown, allowedExerciseIds: ReadonlySet<number>): ValidationOk {
    if (data === null || data === undefined || (typeof data === 'object' && Object.keys(data as object).length === 0)) {
      throw new RoutineLlmSchemaException('respuesta vacia');
    }

    const ok = this.validate(data);
    if (!ok) {
      const details = (this.validate.errors ?? [])
        .slice(0, 10)
        .map((e: ErrorObject) => `${e.instancePath || '/'}: ${e.message}`);
      throw new RoutineLlmSchemaException(`schema: ${details.join('; ')}`);
    }

    const output = data as RoutineRecommendationOutput;
    const exerciseIds = this.collectExerciseIds(output);

    if (exerciseIds.length === 0) {
      throw new RoutineLlmSchemaException('la propuesta no contiene ejercicios');
    }

    const seen = new Set<number>();
    for (const exerciseId of exerciseIds) {
      if (!allowedExerciseIds.has(exerciseId)) {
        throw new RoutineExerciseNotAllowedException(exerciseId);
      }
      if (seen.has(exerciseId)) {
        throw new RoutineLlmSchemaException(`ejercicio repetido: ${exerciseId}`);
      }
      seen.add(exerciseId);
    }

    return { output, exerciseIds };
  }

  private collectExerciseIds(output: RoutineRecommendationOutput): number[] {
    const ids: number[] = [];
    for (const week of output.weeks) {
      for (const session of week.sessions) {
        for (const exercise of session.exercises) {
          ids.push(exercise.exerciseId);
        }
      }
    }
    return ids;
  }
}
