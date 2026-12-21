import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum } from 'class-validator';
import { ProposalStatus } from '../schemas/profile-proposal.schema';

export class ProposalResponseDto {
  @ApiProperty()
  @IsString()
  proposalId!: string;

  @ApiProperty({ enum: ['USUARIO', 'PERFIL_FISICO', 'OBJETIVO', 'MEDICION_ANTROPOMETRICA', 'LIMITACION', 'REGISTRO_PROGRESO'] })
  @IsString()
  entity!: string;

  @ApiProperty()
  @IsString()
  attribute!: string;

  @ApiProperty()
  value!: unknown;

  @ApiProperty({ enum: ['string', 'number', 'date', 'boolean'] })
  @IsString()
  dataType!: string;

  @ApiProperty()
  @IsString()
  evidence!: string;

  @ApiProperty({ enum: ['PENDING', 'NEEDS_CLARIFICATION', 'CONFIRMED', 'REJECTED'] })
  @IsEnum(ProposalStatus as unknown as Record<string, unknown>)
  status!: ProposalStatus;

  @ApiProperty()
  clarificationRequired!: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  clarificationQuestion?: string;

  @ApiPropertyOptional()
  confidence?: number;

  @ApiPropertyOptional()
  providerMetadata?: Record<string, unknown>;

  @ApiProperty()
  createdAt!: string;

  @ApiPropertyOptional()
  confirmedAt?: string;
}
