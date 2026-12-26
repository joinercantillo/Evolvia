package com.riwi.evolvia.domain;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class TrainingProgramModels {
	private TrainingProgramModels() {
	}

	public record SessionExerciseDetail(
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

	public record ProgramSession(
			Integer id,
			LocalDateTime scheduledAt,
			String status,
			Integer durationMin,
			List<SessionExerciseDetail> exercises
	) {
	}

	public record ProgramWeek(
			Integer id,
			Integer weekNumber,
			String focus,
			List<ProgramSession> sessions
	) {
	}

	public record TrainingProgram(
			Integer id,
			Integer userId,
			Integer trainerId,
			Integer objectiveId,
			String name,
			LocalDate startDate,
			LocalDate endDate,
			ProgramOrigin origin,
			ProgramValidationStatus validationStatus,
			boolean requiresTrainerApproval,
			List<ProgramWeek> weeks
	) {
	}

	public record AiRecommendation(
			Integer id,
			Integer userId,
			Integer trainerId,
			Integer limitationId,
			Integer exerciseId,
			Integer programId,
			String suggestedAction,
			Double confidence,
			String validationStatus,
			LocalDateTime generatedAt
	) {
	}
}
