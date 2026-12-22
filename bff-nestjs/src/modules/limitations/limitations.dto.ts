import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const LIMITATION_SEVERITIES = ['LEVE', 'MODERADA', 'SEVERA'] as const;
export const LIMITATION_STATUSES = ['ACTIVA', 'RESUELTA'] as const;
export const LIMITATION_STATUS_FILTERS = ['ACTIVA', 'RESUELTA', 'ALL'] as const;

export class CreateLimitationDto {
  @ApiProperty({ example: 'rodilla izquierda', minLength: 2, maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  bodyZone!: string;

  @ApiPropertyOptional({ example: 'Molestia leve al flexionar bajo impacto', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiProperty({ enum: LIMITATION_SEVERITIES, example: 'MODERADA' })
  @IsString()
  @IsIn(LIMITATION_SEVERITIES)
  severity!: (typeof LIMITATION_SEVERITIES)[number];

  @ApiPropertyOptional({ example: '2026-03-01' })
  @IsOptional()
  @IsDateString({ strict: true })
  reportDate?: string;
}

export class UpdateLimitationDto {
  @ApiPropertyOptional({ example: 'rodilla izquierda', minLength: 2, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  bodyZone?: string;

  @ApiPropertyOptional({ example: 'Dolor reducido con reposo', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ enum: LIMITATION_SEVERITIES })
  @IsOptional()
  @IsString()
  @IsIn(LIMITATION_SEVERITIES)
  severity?: (typeof LIMITATION_SEVERITIES)[number];

  @ApiPropertyOptional({ enum: LIMITATION_STATUSES })
  @IsOptional()
  @IsString()
  @IsIn(LIMITATION_STATUSES)
  status?: (typeof LIMITATION_STATUSES)[number];

  @ApiPropertyOptional({ example: '2026-03-01' })
  @IsOptional()
  @IsDateString({ strict: true })
  reportDate?: string;
}

export class ListLimitationsQueryDto {
  @ApiPropertyOptional({ enum: LIMITATION_STATUS_FILTERS, default: 'ALL' })
  @IsOptional()
  @IsIn(LIMITATION_STATUS_FILTERS)
  status?: (typeof LIMITATION_STATUS_FILTERS)[number];
}

export class CreateContraindicationDto {
  @ApiProperty({ example: 2, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  exerciseId!: number;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limitationId!: number;

  @ApiProperty({ example: 'Alto impacto articular contraindicado para lesión de rodilla', minLength: 3, maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;
}

export class ListContraindicationsQueryDto {
  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limitationId?: number;

  @ApiPropertyOptional({ example: 2, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  exerciseId?: number;
}

export class LimitationItemResponseDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  userId!: number;

  @ApiProperty()
  bodyZone!: string;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ enum: LIMITATION_SEVERITIES })
  severity!: string;

  @ApiProperty({ enum: LIMITATION_STATUSES })
  status!: string;

  @ApiProperty()
  reportDate!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class LimitationMutationResponseDto extends LimitationItemResponseDto {
  @ApiProperty({ description: 'Cantidad de recomendaciones IA invalidadas automáticamente' })
  invalidatedRecommendations!: number;

  @ApiProperty({ description: 'Aviso de datos autodeclarados sin carácter de diagnóstico médico' })
  disclaimer!: string;
}

export class LimitationListResponseDto {
  @ApiProperty()
  userId!: number;

  @ApiProperty()
  disclaimer!: string;

  @ApiProperty({ type: [LimitationItemResponseDto] })
  items!: LimitationItemResponseDto[];
}

export class SafeExerciseItemResponseDto {
  @ApiProperty()
  exerciseId!: number;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  muscleGroup!: string;

  @ApiProperty()
  difficultyLevel!: string;
}

export class BlockReasonResponseDto {
  @ApiProperty()
  code!: string;

  @ApiPropertyOptional({ nullable: true })
  limitationId!: number | null;

  @ApiProperty()
  message!: string;
}

export class BlockedExerciseItemResponseDto extends SafeExerciseItemResponseDto {
  @ApiProperty({ type: [BlockReasonResponseDto] })
  reasons!: BlockReasonResponseDto[];
}

export class SafeExercisesResponseDto {
  @ApiProperty()
  userId!: number;

  @ApiProperty({ example: '1.0.0' })
  rulesVersion!: string;

  @ApiProperty()
  evaluatedAt!: string;

  @ApiProperty()
  disclaimer!: string;

  @ApiProperty()
  activeLimitationsCount!: number;

  @ApiProperty({ type: [SafeExerciseItemResponseDto] })
  allowedExercises!: SafeExerciseItemResponseDto[];

  @ApiProperty({ type: [BlockedExerciseItemResponseDto] })
  blockedExercises!: BlockedExerciseItemResponseDto[];
}

export class ContraindicationResponseDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  exerciseId!: number;

  @ApiProperty()
  limitationId!: number;

  @ApiProperty()
  reason!: string;
}

export class ContraindicationListResponseDto {
  @ApiProperty({ type: [ContraindicationResponseDto] })
  items!: ContraindicationResponseDto[];
}
