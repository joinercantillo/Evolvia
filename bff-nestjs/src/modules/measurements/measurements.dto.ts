import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, Matches, Max, Min } from 'class-validator';

export const PROGRESS_INDICATORS = [
  'peso_kg',
  'porcentaje_grasa',
  'circunferencia_cintura_cm',
  'circunferencia_cadera_cm',
  'relacion_cintura_cadera',
] as const;

export type ProgressIndicatorCode = (typeof PROGRESS_INDICATORS)[number];

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class CreateMeasurementDto {
  @ApiProperty({ example: '2026-12-20', description: 'Fecha de la medición en formato YYYY-MM-DD (no futura)' })
  @Matches(ISO_DATE_REGEX, { message: 'La fecha debe tener formato YYYY-MM-DD' })
  date!: string;

  @ApiPropertyOptional({ example: 74.5, nullable: true, minimum: 10, maximum: 500, description: 'Peso en kg' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'weightKg debe ser un número válido (máximo 2 decimales)' })
  @Min(10, { message: 'weightKg debe ser al menos 10 kg' })
  @Max(500, { message: 'weightKg no puede superar 500 kg' })
  weightKg?: number | null;

  @ApiPropertyOptional({
    example: 16.8,
    nullable: true,
    minimum: 0,
    maximum: 100,
    description: 'Porcentaje de grasa corporal (%)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'bodyFatPercentage debe ser un número válido (máximo 2 decimales)' })
  @Min(0, { message: 'bodyFatPercentage debe estar entre 0 y 100 %' })
  @Max(100, { message: 'bodyFatPercentage debe estar entre 0 y 100 %' })
  bodyFatPercentage?: number | null;

  @ApiPropertyOptional({
    example: 81.2,
    nullable: true,
    minimum: 20,
    maximum: 300,
    description: 'Circunferencia de cintura en cm',
  })
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'waistCircumferenceCm debe ser un número válido (máximo 2 decimales)' },
  )
  @Min(20, { message: 'waistCircumferenceCm debe estar entre 20 y 300 cm' })
  @Max(300, { message: 'waistCircumferenceCm debe estar entre 20 y 300 cm' })
  waistCircumferenceCm?: number | null;

  @ApiPropertyOptional({
    example: 96.5,
    nullable: true,
    minimum: 20,
    maximum: 300,
    description: 'Circunferencia de cadera en cm',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'hipCircumferenceCm debe ser un número válido (máximo 2 decimales)' })
  @Min(20, { message: 'hipCircumferenceCm debe estar entre 20 y 300 cm' })
  @Max(300, { message: 'hipCircumferenceCm debe estar entre 20 y 300 cm' })
  hipCircumferenceCm?: number | null;
}

export class ListMeasurementsQueryDto {
  @ApiPropertyOptional({ example: '2026-11-01', description: 'Fecha inicial inclusiva (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(ISO_DATE_REGEX, { message: 'from debe tener formato YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Fecha final inclusiva (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(ISO_DATE_REGEX, { message: 'to debe tener formato YYYY-MM-DD' })
  to?: string;
}

export class ListProgressQueryDto extends ListMeasurementsQueryDto {
  @ApiPropertyOptional({ enum: PROGRESS_INDICATORS, description: 'Filtrar por indicador de progreso' })
  @IsOptional()
  @IsIn(PROGRESS_INDICATORS, { message: 'Indicador de progreso inválido' })
  indicator?: ProgressIndicatorCode;
}

export class ProgressRecordResponseDto {
  @ApiProperty({ example: 101 })
  id!: number;

  @ApiProperty({ example: 42, nullable: true })
  measurementId!: number | null;

  @ApiProperty({ example: '2026-12-20' })
  date!: string;

  @ApiProperty({ example: 'peso_kg', enum: PROGRESS_INDICATORS })
  indicator!: string;

  @ApiProperty({ example: 74.5 })
  value!: number;
}

export class MeasurementResponseDto {
  @ApiProperty({ example: 42 })
  id!: number;

  @ApiProperty({ example: 1 })
  userId!: number;

  @ApiProperty({ example: '2026-12-20' })
  date!: string;

  @ApiProperty({ example: 74.5, nullable: true })
  weightKg!: number | null;

  @ApiProperty({ example: 16.8, nullable: true })
  bodyFatPercentage!: number | null;

  @ApiProperty({ example: 81.2, nullable: true })
  waistCircumferenceCm!: number | null;

  @ApiProperty({ example: 96.5, nullable: true })
  hipCircumferenceCm!: number | null;

  @ApiProperty({ example: 0.84, nullable: true })
  waistToHipRatio!: number | null;

  @ApiProperty({ type: [ProgressRecordResponseDto] })
  progressRecords!: ProgressRecordResponseDto[];
}

export class MeasurementListResponseDto {
  @ApiProperty({ example: 1 })
  userId!: number;

  @ApiProperty({ example: '2026-11-01', nullable: true })
  from!: string | null;

  @ApiProperty({ example: '2026-12-31', nullable: true })
  to!: string | null;

  @ApiProperty({ example: 2 })
  count!: number;

  @ApiProperty({ type: [MeasurementResponseDto] })
  items!: MeasurementResponseDto[];
}

export class LatestMeasurementResponseDto {
  @ApiProperty({ example: 1 })
  userId!: number;

  @ApiProperty({ type: MeasurementResponseDto, nullable: true })
  measurement!: MeasurementResponseDto | null;
}

export class ProgressRecordListResponseDto {
  @ApiProperty({ example: 1 })
  userId!: number;

  @ApiProperty({ example: '2026-11-01', nullable: true })
  from!: string | null;

  @ApiProperty({ example: '2026-12-31', nullable: true })
  to!: string | null;

  @ApiProperty({ example: 'peso_kg', nullable: true })
  indicator!: string | null;

  @ApiProperty({ example: 2 })
  count!: number;

  @ApiProperty({ type: [ProgressRecordResponseDto] })
  items!: ProgressRecordResponseDto[];
}
