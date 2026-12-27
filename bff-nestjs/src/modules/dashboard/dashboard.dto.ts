import { ApiProperty } from '@nestjs/swagger';

export class AthleteDashboardSummaryDto {
  @ApiProperty()
  role!: 'ATLETA';

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  displayName!: string;

  @ApiProperty()
  onboardingCompleted!: boolean;

  @ApiProperty({ required: false, nullable: true })
  bmi!: number | null;

  @ApiProperty()
  activeObjectivesCount!: number;

  @ApiProperty()
  activeLimitationsCount!: number;

  @ApiProperty()
  programsCount!: number;

  @ApiProperty()
  activeProgramsCount!: number;

  @ApiProperty()
  pendingRecommendationsCount!: number;

  @ApiProperty({ required: false, nullable: true })
  latestWeightKg!: number | null;

  @ApiProperty({ required: false, nullable: true })
  latestMeasurementDate!: string | null;

  @ApiProperty({ type: [String] })
  partialFailures!: string[];

  @ApiProperty()
  generatedAt!: string;
}

export class TrainerDashboardSummaryDto {
  @ApiProperty()
  role!: 'ENTRENADOR';

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  contraindicationsCount!: number;

  @ApiProperty()
  catalogExercisesCount!: number;

  @ApiProperty()
  pendingValidationsCount!: number;

  @ApiProperty({ type: [String] })
  availableModules!: string[];

  @ApiProperty({ type: [String] })
  partialFailures!: string[];

  @ApiProperty()
  generatedAt!: string;
}

export class AdminDashboardSummaryDto {
  @ApiProperty()
  role!: 'ADMIN';

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  catalogExercisesCount!: number;

  @ApiProperty()
  contraindicationsCount!: number;

  @ApiProperty()
  ownProgramsCount!: number;

  @ApiProperty({ type: [String] })
  inheritedPortals!: string[];

  @ApiProperty({ type: [String] })
  partialFailures!: string[];

  @ApiProperty()
  generatedAt!: string;
}
