import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const ACTIVITY_LEVELS = ['SEDENTARIO', 'LIGERA', 'MODERADA', 'ACTIVA', 'MUY_ACTIVA'] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

export const OBJECTIVE_STATUSES = ['ACTIVO', 'PAUSADO', 'COMPLETADO', 'CANCELADO'] as const;
export type ObjectiveStatus = (typeof OBJECTIVE_STATUSES)[number];

export class PersonalDataDto {
  @ApiPropertyOptional({ example: 'Laura Gómez', minLength: 2, maxLength: 150 })
  @IsOptional()
  @IsString({ message: 'El nombre debe ser texto' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres' })
  name?: string;

  @ApiPropertyOptional({ example: '1998-05-10', description: 'Fecha de nacimiento ISO (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de nacimiento debe tener formato YYYY-MM-DD' })
  birthDate?: string;

  @ApiPropertyOptional({ example: 'Femenino', maxLength: 50, nullable: true })
  @IsOptional()
  @IsString({ message: 'El género debe ser texto' })
  @MaxLength(50, { message: 'El género no puede superar 50 caracteres' })
  gender?: string | null;
}

export class OnboardingPersonalDataDto {
  @ApiProperty({ example: 'Laura Gómez', minLength: 2, maxLength: 150 })
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres' })
  name!: string;

  @ApiProperty({ example: '1998-05-10', description: 'Fecha de nacimiento ISO (YYYY-MM-DD)' })
  @IsDateString({}, { message: 'La fecha de nacimiento debe tener formato YYYY-MM-DD' })
  birthDate!: string;

  @ApiPropertyOptional({ example: 'Femenino', maxLength: 50, nullable: true })
  @IsOptional()
  @IsString({ message: 'El género debe ser texto' })
  @MaxLength(50, { message: 'El género no puede superar 50 caracteres' })
  gender?: string | null;
}

export class PhysicalProfileDto {
  @ApiProperty({ example: 165.0, minimum: 40, maximum: 280, description: 'Estatura en centímetros' })
  @IsNumber({}, { message: 'La estatura debe ser un número en centímetros' })
  @Min(40, { message: 'Ingresa una estatura válida en centímetros (mínimo 40 cm)' })
  @Max(280, { message: 'Ingresa una estatura válida en centímetros (máximo 280 cm)' })
  heightCm!: number;

  @ApiProperty({ example: 68.0, minimum: 10, maximum: 500, description: 'Peso en kilogramos' })
  @IsNumber({}, { message: 'El peso debe ser un número en kilogramos' })
  @Min(10, { message: 'Ingresa un peso válido en kilogramos (mínimo 10 kg)' })
  @Max(500, { message: 'Ingresa un peso válido en kilogramos (máximo 500 kg)' })
  weightKg!: number;

  @ApiProperty({ enum: ACTIVITY_LEVELS, example: 'MODERADA' })
  @IsIn(ACTIVITY_LEVELS, {
    message: 'Nivel de actividad inválido. Usa: SEDENTARIO, LIGERA, MODERADA, ACTIVA o MUY_ACTIVA',
  })
  activityLevel!: ActivityLevel;

  @ApiPropertyOptional({
    example: 'Molestia leve en rodilla derecha',
    maxLength: 2000,
    nullable: true,
    description: 'Dato sensible informativo para seguridad del entrenamiento; no es diagnóstico médico',
  })
  @IsOptional()
  @IsString({ message: 'Las condiciones médicas deben ser texto' })
  @MaxLength(2000, { message: 'Las condiciones médicas no pueden superar 2000 caracteres' })
  medicalConditions?: string | null;
}

export class ObjectiveDto {
  @ApiProperty({
    example: 'GANAR_MASA',
    minLength: 2,
    maxLength: 100,
    description: 'PERDER_GRASA, GANAR_MASA, GANAR_FUERZA, MEJORAR_RESISTENCIA u otro configurable',
  })
  @IsString({ message: 'El tipo de objetivo debe ser texto' })
  @IsNotEmpty({ message: 'El tipo de objetivo es obligatorio' })
  @MinLength(2, { message: 'El tipo de objetivo debe tener al menos 2 caracteres' })
  @MaxLength(100, { message: 'El tipo de objetivo no puede superar 100 caracteres' })
  type!: string;

  @ApiPropertyOptional({ example: 72.0, minimum: 0.01, maximum: 10000, nullable: true })
  @IsOptional()
  @IsNumber({}, { message: 'El valor meta debe ser numérico' })
  @Min(0.01, { message: 'El valor meta debe ser mayor que 0' })
  @Max(10000, { message: 'El valor meta no puede superar 10000' })
  targetValue?: number | null;

  @ApiPropertyOptional({ example: '2027-03-15', nullable: true })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha límite debe tener formato YYYY-MM-DD' })
  deadline?: string | null;

  @ApiPropertyOptional({ enum: OBJECTIVE_STATUSES, example: 'ACTIVO' })
  @IsOptional()
  @IsIn(OBJECTIVE_STATUSES, {
    message: 'Estado inválido. Usa: ACTIVO, PAUSADO, COMPLETADO o CANCELADO',
  })
  status?: ObjectiveStatus;
}

export class OnboardingDto {
  @ApiProperty({ type: OnboardingPersonalDataDto })
  @ValidateNested()
  @Type(() => OnboardingPersonalDataDto)
  personal!: OnboardingPersonalDataDto;

  @ApiProperty({ type: PhysicalProfileDto })
  @ValidateNested()
  @Type(() => PhysicalProfileDto)
  physical!: PhysicalProfileDto;

  @ApiProperty({ type: ObjectiveDto })
  @ValidateNested()
  @Type(() => ObjectiveDto)
  objective!: ObjectiveDto;

  @ApiProperty({ example: true, description: 'Confirmación explícita de consentimiento informado' })
  @IsBoolean({ message: 'El consentimiento informado debe ser booleano' })
  @Equals(true, { message: 'Debes aceptar el consentimiento informado antes de guardar tus datos' })
  consentAccepted!: boolean;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ type: PersonalDataDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PersonalDataDto)
  personal?: PersonalDataDto;

  @ApiPropertyOptional({ type: PhysicalProfileDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PhysicalProfileDto)
  physical?: PhysicalProfileDto;
}

export class UserProfileViewDto {
  @ApiProperty({ example: '1' })
  id!: string;

  @ApiProperty({ example: 'Laura Gómez' })
  name!: string;

  @ApiProperty({ example: 'laura@evolvia.dev' })
  email!: string;

  @ApiProperty({ example: 'ATLETA' })
  role!: string;

  @ApiPropertyOptional({ example: '1998-05-10', nullable: true })
  birthDate!: string | null;

  @ApiPropertyOptional({ example: 28, nullable: true })
  age!: number | null;

  @ApiPropertyOptional({ example: 'Femenino', nullable: true })
  gender!: string | null;

  @ApiProperty({ example: '2026-12-14' })
  registrationDate!: string;
}

export class PhysicalProfileViewDto {
  @ApiProperty({ example: '10' })
  id!: string;

  @ApiProperty({ example: 165.0 })
  heightCm!: number;

  @ApiProperty({ example: 68.0 })
  weightKg!: number;

  @ApiProperty({ example: 'MODERADA' })
  activityLevel!: string;

  @ApiPropertyOptional({ example: 'Molestia ocasional en rodilla derecha', nullable: true })
  medicalConditions!: string | null;

  @ApiPropertyOptional({ example: 24.98, nullable: true })
  bmi!: number | null;
}

export class ObjectiveResponseDto {
  @ApiProperty({ example: '20' })
  id!: string;

  @ApiProperty({ example: 'GANAR_MASA' })
  type!: string;

  @ApiPropertyOptional({ example: 72.0, nullable: true })
  targetValue!: number | null;

  @ApiPropertyOptional({ example: '2027-03-15', nullable: true })
  deadline!: string | null;

  @ApiProperty({ example: 'ACTIVO' })
  status!: string;
}

export class ProfileViewResponseDto {
  @ApiProperty({ type: UserProfileViewDto })
  user!: UserProfileViewDto;

  @ApiPropertyOptional({ type: PhysicalProfileViewDto, nullable: true })
  physicalProfile!: PhysicalProfileViewDto | null;

  @ApiProperty({ type: [ObjectiveResponseDto] })
  objectives!: ObjectiveResponseDto[];

  @ApiProperty({ example: true })
  onboardingCompleted!: boolean;

  @ApiProperty({
    example:
      'Los datos físicos y condiciones médicas son datos sensibles usados únicamente para adaptar tu entrenamiento de forma segura; no constituyen un diagnóstico médico.',
  })
  sensitiveDataNotice!: string;
}

