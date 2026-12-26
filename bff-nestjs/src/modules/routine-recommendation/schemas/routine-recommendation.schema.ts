/**
 * Schema JSON (Structured Outputs) para la propuesta de rutina de HU-016.
 * Espeja contractualmente `contracts/schemas/routine-recommendation.schema.json`
 * (schemaVersion "1.0.0"). Se valida con ajv y se comprueba su sincronía en
 * `routine-recommendation.schema.spec.ts` contra el archivo de contratos.
 *
 * Propósito: la propuesta es un BORRADOR generado por el LLM; no es una rutina
 * aprobada. La validación definitiva y la persistencia corresponden al Core.
 */
export const ROUTINE_RECOMMENDATION_JSON_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://evolvia.dev/contracts/schemas/routine-recommendation.schema.json',
  title: 'EvolviaRoutineRecommendation',
  description:
    'Structured Output JSON Schema para propuestas de rutina generadas por el proveedor LLM en HU-016. Solo permite IDs de ejercicios previamente autorizados por la allowlist determinista del Core Spring Boot.',
  type: 'object',
  additionalProperties: false,
  required: ['schemaVersion', 'programName', 'weeksCount', 'confidence', 'rationale', 'weeks'],
  properties: {
    schemaVersion: { type: 'string', const: '1.0.0' },
    programName: { type: 'string', minLength: 3, maxLength: 150 },
    weeksCount: { type: 'integer', minimum: 1, maximum: 12 },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    rationale: {
      type: 'string',
      minLength: 10,
      maxLength: 600,
      description: 'Explicación breve y no diagnóstica de por qué se propone esta distribución.',
    },
    weeks: {
      type: 'array',
      minItems: 1,
      maxItems: 12,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['weekNumber', 'focus', 'sessions'],
        properties: {
          weekNumber: { type: 'integer', minimum: 1, maximum: 12 },
          focus: { type: 'string', minLength: 3, maxLength: 150 },
          sessions: {
            type: 'array',
            minItems: 1,
            maxItems: 7,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['dayIndex', 'durationMin', 'exercises'],
              properties: {
                dayIndex: { type: 'integer', minimum: 1, maximum: 7 },
                durationMin: { type: 'integer', minimum: 10, maximum: 180 },
                exercises: {
                  type: 'array',
                  minItems: 1,
                  maxItems: 15,
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['exerciseId', 'sets', 'reps', 'restSeconds', 'suggestedAction'],
                    properties: {
                      exerciseId: { type: 'integer', minimum: 1, description: 'Debe pertenecer estrictamente a allowedExercises[].exerciseId entregado por Spring Boot.' },
                      sets: { type: 'integer', minimum: 1, maximum: 10 },
                      reps: { type: 'integer', minimum: 1, maximum: 50 },
                      loadKg: { type: ['number', 'null'], minimum: 0, maximum: 500 },
                      restSeconds: { type: 'integer', minimum: 15, maximum: 600 },
                      suggestedAction: {
                        type: 'string',
                        enum: [
                          'INCLUIR_EN_SESION',
                          'MANTENER',
                          'REDUCIR_CARGA',
                          'SUSTITUIR_BAJO_IMPACTO',
                          'PROGRESAR_CONTROLADO',
                        ],
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
} as const;
