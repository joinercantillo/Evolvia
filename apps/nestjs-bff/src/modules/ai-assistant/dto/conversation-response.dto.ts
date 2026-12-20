import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { ProposalResponseDto } from './proposal-response.dto';

export class ConversationResponseDto {
  @ApiProperty()
  conversationId!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiProperty()
  expiresAt!: string;

  @ApiProperty({ type: [ProposalResponseDto] })
  proposals!: ProposalResponseDto[];

  @ApiPropertyOptional()
  confirmation?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  manualFormRecommended?: boolean;
}
