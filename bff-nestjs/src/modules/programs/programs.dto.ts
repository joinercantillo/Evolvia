import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ExercisePlanDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  exerciseId!: number;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(1)
  @Max(10)
  sets!: number;

  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  @Max(50)
  reps!: number;

  @ApiPropertyOptional({ example: 10, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(500)
  loadKg?: number | null;

  @ApiPropertyOptional({ example: 60 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(600)
  restSeconds?: number;
}

export class SessionPlanDto {
  @ApiPropertyOptional({ example: '2026-04-06T08:00:00' })
  @IsOptional()
  @IsString()
  scheduledAt?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  dayIndex?: number;

  @ApiPropertyOptional({ example: 45 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(180)
  durationMin?: number;

  @ApiProperty({ type: [ExercisePlanDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(15)
  @ValidateNested({ each: true })
  @Type(() => ExercisePlanDto)
  exercises!: ExercisePlanDto[];
}

export class WeekPlanDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  @Max(12)
  weekNumber!: number;

  @ApiProperty({ example: 'Adaptación técnica y control' })
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  focus!: string;

  @ApiProperty({ type: [SessionPlanDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => SessionPlanDto)
  sessions!: SessionPlanDto[];
}

export class CreateManualProgramDto {
  @ApiProperty({ example: 20 })
  @IsInt()
  @Min(1)
  objectiveId!: number;

  @ApiPropertyOptional({ example: null, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  trainerId?: number | null;

  @ApiProperty({ example: 'Plan Fuerza Progresiva 4 Semanas' })
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ example: '2026-04-06' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-05-03' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ example: '1.0.0' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  rulesVersion?: string;

  @ApiProperty({ type: [WeekPlanDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => WeekPlanDto)
  weeks!: WeekPlanDto[];
}

export class SessionExerciseDetailResponseDto {
  @ApiProperty() detailId!: number;
  @ApiProperty() exerciseId!: number;
  @ApiProperty() exerciseName!: string;
  @ApiPropertyOptional() muscleGroup?: string | null;
  @ApiPropertyOptional() difficultyLevel?: string | null;
  @ApiPropertyOptional() equipment?: string | null;
  @ApiPropertyOptional() environment?: string | null;
  @ApiProperty() sets!: number;
  @ApiProperty() reps!: number;
  @ApiPropertyOptional() loadKg?: number | null;
  @ApiPropertyOptional() restSeconds?: number | null;
}

export class ProgramSessionResponseDto {
  @ApiProperty() id!: number;
  @ApiProperty() scheduledAt!: string;
  @ApiProperty() status!: string;
  @ApiPropertyOptional() durationMin?: number | null;
  @ApiProperty({ type: [SessionExerciseDetailResponseDto] })
  exercises!: SessionExerciseDetailResponseDto[];
}

export class ProgramWeekResponseDto {
  @ApiProperty() id!: number;
  @ApiProperty() weekNumber!: number;
  @ApiProperty() focus!: string;
  @ApiProperty({ type: [ProgramSessionResponseDto] })
  sessions!: ProgramSessionResponseDto[];
}

export class ProgramDetailResponseDto {
  @ApiProperty() id!: number;
  @ApiProperty() userId!: number;
  @ApiPropertyOptional() trainerId?: number | null;
  @ApiProperty() objectiveId!: number;
  @ApiProperty() name!: string;
  @ApiProperty() startDate!: string;
  @ApiPropertyOptional() endDate?: string | null;
  @ApiProperty() origin!: string;
  @ApiProperty() validationStatus!: string;
  @ApiProperty() requiresTrainerApproval!: boolean;
  @ApiProperty() rulesVersion!: string;
  @ApiProperty() disclaimer!: string;
  @ApiProperty({ type: [ProgramWeekResponseDto] })
  weeks!: ProgramWeekResponseDto[];
}

export class ProgramSummaryItemResponseDto {
  @ApiProperty() id!: number;
  @ApiProperty() objectiveId!: number;
  @ApiProperty() name!: string;
  @ApiProperty() startDate!: string;
  @ApiPropertyOptional() endDate?: string | null;
  @ApiProperty() origin!: string;
  @ApiProperty() validationStatus!: string;
  @ApiProperty() requiresTrainerApproval!: boolean;
  @ApiProperty() weeksCount!: number;
  @ApiProperty() sessionsCount!: number;
}

export class ProgramListResponseDto {
  @ApiProperty() userId!: number;
  @ApiProperty() rulesVersion!: string;
  @ApiProperty() activeLimitationsCount!: number;
  @ApiProperty() disclaimer!: string;
  @ApiProperty({ type: [ProgramSummaryItemResponseDto] })
  items!: ProgramSummaryItemResponseDto[];
}
