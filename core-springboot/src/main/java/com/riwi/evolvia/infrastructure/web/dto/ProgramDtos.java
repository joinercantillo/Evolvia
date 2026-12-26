package com.riwi.evolvia.infrastructure.web.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class ProgramDtos {
	private ProgramDtos() {
	}

	public record ExercisePlanRequest(
			Integer exerciseId,
			Integer sets,
			Integer reps,
			Double loadKg,
			Integer restSeconds,
			String suggestedAction
	) {
	}

	public record SessionPlanRequest(
			LocalDateTime scheduledAt,
			Integer dayIndex,
			Integer durationMin,
			List<ExercisePlanRequest> exercises
	) {
	}

	public record WeekPlanRequest(
			Integer weekNumber,
			String focus,
			List<SessionPlanRequest> sessions
	) {
	}

	public record CreateProgramRequest(
			Integer objectiveId,
			Integer trainerId,
			String name,
			LocalDate startDate,
			LocalDate endDate,
			String origin,
			String rulesVersion,
			List<WeekPlanRequest> weeks
	) {
	}

	public record AiMetadataDto(
			String provider,
			String model,
			String schemaVersion
	) {
	}

	public record ProposalRequest(
			String programName,
			Integer weeksCount,
			Double confidence,
			String rationale,
			List<WeekPlanRequest> weeks
	) {
	}

	public record CreateRecommendationRequest(
			Integer objectiveId,
			String rulesVersion,
			List<Integer> limitationIds,
			AiMetadataDto aiMetadata,
			ProposalRequest proposal
	) {
	}

	public record DecideRecommendationRequest(
			String decision,
			String reason
	) {
	}

	public record SessionExerciseDetailResponse(
			Integer detailId,
			Integer exerciseId,
			String exerciseName,
			String muscleGroup,
			String difficultyLevel,
			String equipment,
			String environment,
			Integer sets,
			Integer reps,
			Double loadKg,
			Integer restSeconds
	) {
	}

	public record ProgramSessionResponse(
			Integer id,
			LocalDateTime scheduledAt,
			String status,
			Integer durationMin,
			List<SessionExerciseDetailResponse> exercises
	) {
	}

	public record ProgramWeekResponse(
			Integer id,
			Integer weekNumber,
			String focus,
			List<ProgramSessionResponse> sessions
	) {
	}

	public record ProgramDetailResponse(
			Integer id,
			Integer userId,
			Integer trainerId,
			Integer objectiveId,
			String name,
			LocalDate startDate,
			LocalDate endDate,
			String origin,
			String validationStatus,
			boolean requiresTrainerApproval,
			String rulesVersion,
			String disclaimer,
			List<ProgramWeekResponse> weeks
	) {
	}

	public record ProgramSummaryItemResponse(
			Integer id,
			Integer objectiveId,
			String name,
			LocalDate startDate,
			LocalDate endDate,
			String origin,
			String validationStatus,
			boolean requiresTrainerApproval,
			int weeksCount,
			int sessionsCount
	) {
	}

	public record ProgramListResponse(
			Integer userId,
			String rulesVersion,
			int activeLimitationsCount,
			String disclaimer,
			List<ProgramSummaryItemResponse> items
	) {
	}

	public record RecommendationItemResponse(
			Integer id,
			Integer userId,
			Integer limitationId,
			Integer exerciseId,
			String suggestedAction,
			Double confidence,
			String validationStatus,
			Instant generatedAt
	) {
	}

	public record RecommendationProgramPreview(
			Integer id,
			String name,
			String origin,
			String validationStatus,
			int weeksCount
	) {
	}

	public record RecommendationBatchResponse(
			Integer programId,
			String validationStatus,
			boolean requiresTrainerApproval,
			String rulesVersion,
			Instant generatedAt,
			AiMetadataDto aiMetadata,
			String aiWarning,
			List<RecommendationItemResponse> recommendations,
			RecommendationProgramPreview program
	) {
	}

	public record RecommendationSummaryResponse(
			Integer id,
			Integer programId,
			String programName,
			int weeksCount,
			String validationStatus,
			boolean requiresTrainerApproval,
			Instant generatedAt
	) {
	}

	public record RecommendationListResponse(
			List<RecommendationSummaryResponse> items,
			int total
	) {
	}
}
