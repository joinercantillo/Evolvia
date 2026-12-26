import { ApiProperty } from '@nestjs/swagger';

export class AiMetadataDto {
  @ApiProperty() provider!: string;
  @ApiProperty() model!: string;
  @ApiProperty() schemaVersion!: string;
}

export class ProposedRoutineDto {
  @ApiProperty() programName!: string;
  @ApiProperty() weeksCount!: number;
  @ApiProperty() confidence!: number;
  @ApiProperty() rationale!: string;
  @ApiProperty() weeks!: unknown;
}

/** Resultado enriquecido de una generación (puede estar pendiente de validación/entrenador). */
export class RecommendationResponseDto {
  @ApiProperty({ type: ProposedRoutineDto }) proposal!: ProposedRoutineDto;
  @ApiProperty() validationStatus!: string;
  @ApiProperty() requiresTrainerApproval!: boolean;
  @ApiProperty() rulesVersion!: string;
  @ApiProperty() generatedAt!: string;
  @ApiProperty({ type: AiMetadataDto }) aiMetadata!: AiMetadataDto;
  @ApiProperty() aiWarning!: string;
  @ApiProperty() disclaimer!: string;
  @ApiProperty({ required: false }) programId?: number;
}

export class RecommendationSummaryDto {
  @ApiProperty() id!: number;
  @ApiProperty() programName!: string;
  @ApiProperty() weeksCount!: number;
  @ApiProperty() validationStatus!: string;
  @ApiProperty() requiresTrainerApproval!: boolean;
  @ApiProperty() generatedAt!: string;
}

export class RecommendationListResponseDto {
  @ApiProperty({ isArray: true, type: RecommendationSummaryDto }) items!: RecommendationSummaryDto[];
  @ApiProperty() total!: number;
}

export class RecommendationDecisionResponseDto {
  @ApiProperty() id!: number;
  @ApiProperty() decision!: string;
  @ApiProperty() validationStatus!: string;
  @ApiProperty() generatedAt!: string;
  @ApiProperty() disclaimer!: string;
}
