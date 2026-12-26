package com.riwi.evolvia.application.ports.input;

import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.domain.TrainingProgramModels.AiRecommendation;
import com.riwi.evolvia.domain.TrainingProgramModels.TrainingProgram;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public interface ProgramUseCases {
	record ExercisePlanInput(
			Integer exerciseId,
			Integer sets,
			Integer reps,
			Double loadKg,
			Integer restSeconds,
			String suggestedAction
	) {
	}

	record SessionPlanInput(
			LocalDateTime scheduledAt,
			Integer dayIndex,
			Integer durationMin,
			List<ExercisePlanInput> exercises
	) {
	}

	record WeekPlanInput(
			Integer weekNumber,
			String focus,
			List<SessionPlanInput> sessions
	) {
	}

	record CreateProgramCommand(
			Integer objectiveId,
			Integer trainerId,
			String name,
			LocalDate startDate,
			LocalDate endDate,
			String origin,
			String rulesVersion,
			List<WeekPlanInput> weeks
	) {
	}

	record AiMetadataInput(
			String provider,
			String model,
			String schemaVersion
	) {
	}

	record ProposalInput(
			String programName,
			Integer weeksCount,
			Double confidence,
			String rationale,
			List<WeekPlanInput> weeks
	) {
	}

	record CreateAiRecommendationCommand(
			Integer objectiveId,
			String rulesVersion,
			List<Integer> limitationIds,
			AiMetadataInput aiMetadata,
			ProposalInput proposal
	) {
	}

	record DecideRecommendationCommand(
			String decision,
			String reason
	) {
	}

	record ProgramResult(
			TrainingProgram program,
			String rulesVersion,
			String disclaimer
	) {
	}

	record ProgramListResult(
			Integer userId,
			String rulesVersion,
			int activeLimitationsCount,
			String disclaimer,
			List<TrainingProgram> items
	) {
	}

	record RecommendationBatchResult(
			TrainingProgram program,
			List<AiRecommendation> recommendations,
			String rulesVersion,
			Instant generatedAt,
			AiMetadataInput aiMetadata,
			String aiWarning
	) {
	}

	record RecommendationSummaryResult(
			Integer id,
			Integer programId,
			String programName,
			int weeksCount,
			String validationStatus,
			boolean requiresTrainerApproval,
			Instant generatedAt
	) {
	}

	record RecommendationListResult(
			List<RecommendationSummaryResult> items,
			int total
	) {
	}

	ProgramResult createProgram(ActorContext actor, Integer targetUserId, CreateProgramCommand command);

	ProgramListResult listPrograms(ActorContext actor, Integer targetUserId);

	ProgramResult getProgram(ActorContext actor, Integer targetUserId, Integer programId);

	ProgramResult activateProgram(ActorContext actor, Integer targetUserId, Integer programId);

	RecommendationBatchResult createAiRecommendation(
			ActorContext actor,
			Integer targetUserId,
			CreateAiRecommendationCommand command
	);

	RecommendationListResult listRecommendations(ActorContext actor, Integer targetUserId);

	RecommendationSummaryResult getRecommendation(
			ActorContext actor,
			Integer targetUserId,
			Integer recommendationId
	);

	RecommendationSummaryResult decideRecommendation(
			ActorContext actor,
			Integer targetUserId,
			Integer recommendationId,
			DecideRecommendationCommand command
	);
}
