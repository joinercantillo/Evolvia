import { IsIn, IsInt, IsOptional, IsString, IsISO8601, Max, Min } from 'class-validator';

export const EQUIPMENT_MODES = ['CASA_SIN_EQUIPO', 'CASA_CON_EQUIPO', 'GIMNASIO'] as const;

/**
 * HU-016 — Solicitud de generación de recomendación de rutina.
 * El usuario NO envía exerciseId ni datos de ejercicios: el Core determina la allowlist.
 */
export class GenerateRecommendationDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  objectiveId?: number;

  @IsString()
  @IsIn(EQUIPMENT_MODES)
  equipmentMode!: (typeof EQUIPMENT_MODES)[number];

  @IsInt()
  @Min(1)
  @Max(7)
  daysPerWeek!: number;

  @IsInt()
  @Min(1)
  @Max(12)
  weeksCount!: number;

  @IsInt()
  @Min(15)
  @Max(120)
  sessionDurationMin!: number;

  @IsISO8601()
  startDate!: string;
}
