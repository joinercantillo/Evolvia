import { RoutineRecommendationValidator } from './routine-recommendation.validator';
import {
  RoutineExerciseNotAllowedException,
  RoutineLlmSchemaException,
} from '../exceptions/routine-recommendation.exceptions';

function validProposal(overrides: Record<string, unknown> = {}): Record<string, unknown> {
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
            exercises: [
              { exerciseId: 1, sets: 3, reps: 12, loadKg: 0, restSeconds: 60, suggestedAction: 'INCLUIR_EN_SESION' },
              { exerciseId: 2, sets: 2, reps: 10, restSeconds: 45, suggestedAction: 'MANTENER' },
            ],
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe('RoutineRecommendationValidator', () => {
  const validator = new RoutineRecommendationValidator();

  it('acepta un JSON válido dentro de la allowlist', () => {
    const result = validator.validateAndCheckAllowlist(validProposal(), new Set([1, 2, 3]));
    expect(result.output.programName).toBe('Plan Adaptado');
    expect(result.exerciseIds).toEqual([1, 2]);
  });

  it('rechaza JSON vacío', () => {
    expect(() => validator.validateAndCheckAllowlist({}, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza respuestas nulas/undefined', () => {
    expect(() => validator.validateAndCheckAllowlist(null, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza campo faltante (rationale)', () => {
    const p = validProposal();
    delete (p as any).rationale;
    expect(() => validator.validateAndCheckAllowlist(p, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza propiedades adicionales no permitidas', () => {
    const p = validProposal();
    (p as any).injectedField = 'x';
    expect(() => validator.validateAndCheckAllowlist(p, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza tipo incorrecto (confidence string)', () => {
    const p = validProposal();
    (p as any).confidence = '0.9';
    expect(() => validator.validateAndCheckAllowlist(p, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza dosificación fuera de rango (sets > 10)', () => {
    const p = validProposal();
    (p.weeks as any)[0].sessions[0].exercises[0].sets = 99;
    expect(() => validator.validateAndCheckAllowlist(p, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza reps fuera de rango (reps > 50)', () => {
    const p = validProposal();
    (p.weeks as any)[0].sessions[0].exercises[0].reps = 1000;
    expect(() => validator.validateAndCheckAllowlist(p, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza restSeconds fuera de rango (< 15)', () => {
    const p = validProposal();
    (p.weeks as any)[0].sessions[0].exercises[0].restSeconds = 0;
    expect(() => validator.validateAndCheckAllowlist(p, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza enum inválido en suggestedAction', () => {
    const p = validProposal();
    (p.weeks as any)[0].sessions[0].exercises[0].suggestedAction = 'HACKEO';
    expect(() => validator.validateAndCheckAllowlist(p, new Set([1]))).toThrow(RoutineLlmSchemaException);
  });

  it('rechaza ID inexistente / fuera de allowlist', () => {
    expect(() => validator.validateAndCheckAllowlist(validProposal(), new Set([2, 3]))).toThrow(RoutineExerciseNotAllowedException);
  });

  it('rechaza ejercicios repetidos', () => {
    const p = validProposal();
    (p.weeks as any)[0].sessions[0].exercises.push({ exerciseId: 1, sets: 1, reps: 1, restSeconds: 30, suggestedAction: 'MANTENER' });
    expect(() => validator.validateAndCheckAllowlist(p, new Set([1, 2]))).toThrow(RoutineLlmSchemaException);
  });
});
