import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsIn, IsISO8601, IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export const CONSENT_SCOPES = ['AVISO_PRIVACIDAD', 'DATOS_SENSIBLES', 'IA_EXTERNA'] as const;
export const CONSENT_STATUSES = ['ACEPTADO', 'REVOCADO'] as const;
export const TRAINER_REVIEW_STATUSES = ['PENDIENTE', 'APROBADO', 'RECHAZADO'] as const;

export class UpsertConsentDto {
  @ApiProperty({ example: '1.0' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  version!: string;

  @ApiProperty({ enum: CONSENT_SCOPES })
  @IsIn([...CONSENT_SCOPES])
  scope!: (typeof CONSENT_SCOPES)[number];

  @ApiProperty({ enum: CONSENT_STATUSES })
  @IsIn([...CONSENT_STATUSES])
  status!: (typeof CONSENT_STATUSES)[number];

  @ApiProperty({ example: '2026-12-22' })
  @IsDateString()
  effectiveDate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string;
}

export class RevokeConsentDto {
  @ApiPropertyOptional({ example: '2026-12-22' })
  @IsOptional()
  @IsDateString()
  effectiveDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class TrainerConsentDto {
  @ApiProperty()
  @IsBoolean()
  acepta_tratamiento_datos!: boolean;

  @ApiProperty({ example: '2026-12-22' })
  @IsDateString()
  fecha_consentimiento!: string;

  @ApiPropertyOptional({ example: 'https://storage.evolvia.dev/certificados/trainer.pdf' })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  url_certificado?: string;
}

export class TrainerConsentReviewDto {
  @ApiProperty({ enum: ['APROBADO', 'RECHAZADO'] })
  @IsIn(['APROBADO', 'RECHAZADO'])
  estado_revision!: 'APROBADO' | 'RECHAZADO';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  motivo?: string;
}

export class DeletionRequestCreateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  @ApiPropertyOptional({ example: '2026-12-22T12:25:21Z' })
  @IsOptional()
  @IsISO8601()
  requestedAt?: string;
}
