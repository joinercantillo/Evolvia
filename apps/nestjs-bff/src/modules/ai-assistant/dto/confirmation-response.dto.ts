import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class ConfirmationResponseDto {
  @ApiProperty()
  sent!: number;

  @ApiProperty({ enum: ['SENT', 'ERROR'] })
  status!: 'SENT' | 'ERROR';

  @ApiProperty()
  proposalIds!: string[];

  @ApiPropertyOptional()
  coreResult?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  message?: string;
}
