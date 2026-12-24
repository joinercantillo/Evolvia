import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export const EXERCISE_DIFFICULTIES = ['PRINCIPIANTE', 'INTERMEDIO', 'AVANZADO'] as const;
export const EXERCISE_ENVIRONMENTS = ['CASA_SIN_EQUIPO', 'CASA_CON_EQUIPO', 'GIMNASIO'] as const;
export const EXERCISE_ELIGIBILITY_FILTERS = ['ALL', 'ALLOWED', 'BLOCKED'] as const;
export const EXERCISE_ELIGIBILITY_STATUSES = ['PERMITIDO', 'BLOQUEADO'] as const;
export const EXERCISE_MEDIA_TYPES = ['IMAGEN', 'GIF', 'VIDEO'] as const;

export class ListExercisesQueryDto {
  @ApiPropertyOptional({
    description: 'Búsqueda por nombre, grupo muscular, descripción, técnica o equipo',
    maxLength: 120,
    example: 'gluteo',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Matches(/^[\p{L}\p{N}\s\-_,./()]+$/u, {
    message: 'El término de búsqueda contiene caracteres no permitidos',
  })
  q?: string;

  @ApiPropertyOptional({ description: 'Filtrar por grupo muscular', maxLength: 80, example: 'piernas' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(/^[\p{L}\s\-_]+$/u, {
    message: 'El grupo muscular solo permite letras, espacios o guiones',
  })
  muscleGroup?: string;

  @ApiPropertyOptional({ enum: EXERCISE_DIFFICULTIES, example: 'PRINCIPIANTE' })
  @IsOptional()
  @IsIn(EXERCISE_DIFFICULTIES)
  difficulty?: (typeof EXERCISE_DIFFICULTIES)[number];

  @ApiPropertyOptional({ description: 'Filtrar por equipo requerido', maxLength: 80, example: 'BANDA_ELASTICA' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(/^[\p{L}\s\-_]+$/u, {
    message: 'El equipo solo permite letras, espacios o guiones',
  })
  equipment?: string;

  @ApiPropertyOptional({ enum: EXERCISE_ENVIRONMENTS, example: 'CASA_SIN_EQUIPO' })
  @IsOptional()
  @IsIn(EXERCISE_ENVIRONMENTS)
  environment?: (typeof EXERCISE_ENVIRONMENTS)[number];

  @ApiPropertyOptional({
    enum: EXERCISE_ELIGIBILITY_FILTERS,
    default: 'ALL',
    description: 'Filtra la vista por estado calculado en Core sin alterar reglas de seguridad',
  })
  @IsOptional()
  @IsIn(EXERCISE_ELIGIBILITY_FILTERS)
  eligibility?: (typeof EXERCISE_ELIGIBILITY_FILTERS)[number];

  @ApiPropertyOptional({ minimum: 0, default: 0, example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 9, example: 9 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  size?: number;
}

export class ExerciseBlockReasonDto {
  @ApiProperty({ example: 'EXPLICIT_CONTRAINDICATION' })
  code!: string;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 1 })
  limitationId!: number | null;

  @ApiProperty({ example: 'Alto impacto articular contraindicado para molestia en rodilla izquierda' })
  message!: string;
}

export class ExerciseMediaDto {
  @ApiPropertyOptional({ type: String, nullable: true, example: '/exercises/puente-gluteo.svg' })
  url!: string | null;

  @ApiPropertyOptional({ enum: EXERCISE_MEDIA_TYPES, nullable: true, example: 'IMAGEN' })
  type!: string | null;

  @ApiProperty({ example: 'Ilustración técnica de puente de glúteo en colchoneta.' })
  altText!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'EvolvIA Biblioteca Ilustrada' })
  source!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'CC BY 4.0' })
  license!: string | null;
}

export class ExerciseCatalogItemDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Puente de glúteo' })
  name!: string;

  @ApiProperty({ example: 'gluteos' })
  muscleGroup!: string;

  @ApiProperty({ enum: EXERCISE_DIFFICULTIES, example: 'PRINCIPIANTE' })
  difficultyLevel!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  correctTechnique!: string | null;

  @ApiProperty({ example: 'COLCHONETA' })
  equipment!: string;

  @ApiProperty({ enum: EXERCISE_ENVIRONMENTS, example: 'CASA_SIN_EQUIPO' })
  environment!: string;

  @ApiProperty({ type: ExerciseMediaDto })
  media!: ExerciseMediaDto;

  @ApiProperty({ enum: EXERCISE_ELIGIBILITY_STATUSES, example: 'PERMITIDO' })
  eligibilityStatus!: string;

  @ApiProperty({ example: true })
  allowed!: boolean;

  @ApiProperty({ type: [ExerciseBlockReasonDto] })
  blockReasons!: ExerciseBlockReasonDto[];
}

export class ExerciseCatalogFacetsDto {
  @ApiProperty({ type: [String], example: ['core', 'espalda', 'gluteos', 'pecho', 'piernas'] })
  muscleGroups!: string[];

  @ApiProperty({ type: [String], example: ['PRINCIPIANTE', 'INTERMEDIO', 'AVANZADO'] })
  difficultyLevels!: string[];

  @ApiProperty({ type: [String], example: ['BANDA_ELASTICA', 'BARRA', 'COLCHONETA', 'MAQUINA', 'SIN_EQUIPO'] })
  equipments!: string[];

  @ApiProperty({ type: [String], example: ['CASA_SIN_EQUIPO', 'CASA_CON_EQUIPO', 'GIMNASIO'] })
  environments!: string[];
}

export class ExerciseCatalogPageResponseDto {
  @ApiProperty({ example: 1 })
  userId!: number;

  @ApiProperty({ example: '1.0.0' })
  rulesVersion!: string;

  @ApiProperty({ example: '2026-03-01T15:35:00Z' })
  evaluatedAt!: string;

  @ApiProperty({
    example: 'La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.',
  })
  disclaimer!: string;

  @ApiProperty({ example: 1 })
  activeLimitationsCount!: number;

  @ApiProperty({ example: 0 })
  page!: number;

  @ApiProperty({ example: 9 })
  size!: number;

  @ApiProperty({ example: 12 })
  totalElements!: number;

  @ApiProperty({ example: 2 })
  totalPages!: number;

  @ApiProperty({ type: ExerciseCatalogFacetsDto })
  facets!: ExerciseCatalogFacetsDto;

  @ApiProperty({ type: [ExerciseCatalogItemDto] })
  items!: ExerciseCatalogItemDto[];
}

export class ExerciseAlternativeDto {
  @ApiProperty({ example: 10 })
  id!: number;

  @ApiProperty({ example: 'Sentadilla asistida a silla' })
  name!: string;

  @ApiProperty({ example: 'piernas' })
  muscleGroup!: string;

  @ApiProperty({ enum: EXERCISE_DIFFICULTIES, example: 'PRINCIPIANTE' })
  difficultyLevel!: string;

  @ApiProperty({ example: 'SIN_EQUIPO' })
  equipment!: string;

  @ApiProperty({ enum: EXERCISE_ENVIRONMENTS, example: 'CASA_SIN_EQUIPO' })
  environment!: string;
}

export class EnvironmentAlternativesDto {
  @ApiProperty({ enum: EXERCISE_ENVIRONMENTS, example: 'CASA_SIN_EQUIPO' })
  environment!: string;

  @ApiProperty({ example: true })
  available!: boolean;

  @ApiProperty({ type: [ExerciseAlternativeDto] })
  alternatives!: ExerciseAlternativeDto[];
}

export class ExerciseDetailResponseDto {
  @ApiProperty({ example: 1 })
  userId!: number;

  @ApiProperty({ example: '1.0.0' })
  rulesVersion!: string;

  @ApiProperty({ example: '2026-03-01T15:35:00Z' })
  evaluatedAt!: string;

  @ApiProperty({
    example: 'La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.',
  })
  disclaimer!: string;

  @ApiProperty({ example: 1 })
  activeLimitationsCount!: number;

  @ApiProperty({ type: ExerciseCatalogItemDto })
  exercise!: ExerciseCatalogItemDto;

  @ApiProperty({ type: [EnvironmentAlternativesDto] })
  alternativesByEnvironment!: EnvironmentAlternativesDto[];
}
