import { BadRequestException, BadGatewayException, ForbiddenException, HttpException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';

const DISCLAIMER =
  'La recomendación generada por inteligencia artificial puede contener errores. Está sujeta a validación y no sustituye la evaluación de un profesional.';

function payload(errorCode: string, message: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { statusCode: 0, message, errorCode, disclaimer: DISCLAIMER, ...extra };
}

/** El proveedor LLM devolvió una salida inválida, truncada, vacía o con refusal. */
export class RoutineLlmSchemaException extends UnprocessableEntityException {
  constructor(reason: string) {
    super(payload('INVALID_LLM_SCHEMA', 'La salida del proveedor LLM no superó la validación del esquema o de la allowlist.', { reason }));
  }
}

/** Un exerciseId no pertenece a la allowlist del Core. */
export class RoutineExerciseNotAllowedException extends UnprocessableEntityException {
  constructor(exerciseId: number) {
    super(payload('EXERCISE_NOT_ALLOWED', `El ejercicio ${exerciseId} no está permitido para el usuario.`, { exerciseId }));
  }
}

/** El proveedor LLM falló (timeout, indisponibilidad, rate limit, clave ausente). Falla seguro. */
export class RoutineLlmUnavailableException extends BadGatewayException {
  readonly fallbackAvailable = true;
  constructor(detail: string) {
    super({ ...payload('AI_PROVIDER_UNAVAILABLE', 'No fue posible generar la propuesta con el proveedor de IA.', { detail, fallbackAvailable: true, hint: 'Puede crear un programa manual.' }) });
  }
}

/** El Core no está disponible o falló al persistir; no se marca éxito ficticio. */
export class RoutineCoreUnavailableException extends BadGatewayException {
  readonly fallbackAvailable = true;
  constructor(detail: string) {
    super({ ...payload('CORE_UNAVAILABLE', 'No fue posible completar la validación o persistencia en el Core.', { detail, fallbackAvailable: true }) });
  }
}

/** El Core rechazó la recomendación (ejercicio no permitido, dosificación insegura, stale allowlist, etc.). */
export class RoutineCoreRejectedException extends HttpException {
  constructor(statusCode: number, errorCode: string, message: string, detail?: string) {
    super({ statusCode, message, errorCode, ...(detail ? { detail } : {}), disclaimer: DISCLAIMER }, statusCode);
  }
}

/** Se intentó acceder/modificar una recomendación de otro usuario. */
export class RoutineAccessDeniedException extends ForbiddenException {
  constructor() {
    super(payload('FORBIDDEN', 'No tiene acceso a esta recomendación.'));
  }
}

export class RoutineNotFoundException extends NotFoundException {
  constructor(id: string) {
    super({ ...payload('RESOURCE_NOT_FOUND', 'Recomendación no encontrada.'), recommendationId: id });
  }
}

/** DTOs de entrada inválidos. */
export class RoutineValidationException extends BadRequestException {
  constructor(detail: string) {
    super({ ...payload('VALIDATION_ERROR', 'Datos de solicitud inválidos.', { detail }) });
  }
}
