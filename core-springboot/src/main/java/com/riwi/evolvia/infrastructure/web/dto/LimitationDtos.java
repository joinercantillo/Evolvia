package com.riwi.evolvia.infrastructure.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class LimitationDtos {
	private LimitationDtos() {
	}

	public record CreateLimitationRequest(
			@NotBlank @Size(min = 2, max = 100) String bodyZone,
			@Size(max = 1000) String description,
			@NotBlank @Size(max = 50) String severity,
			LocalDate reportDate
	) {
	}

	public record UpdateLimitationRequest(
			@Size(min = 2, max = 100) String bodyZone,
			@Size(max = 1000) String description,
			@Size(max = 50) String severity,
			@Size(max = 30) String status,
			LocalDate reportDate
	) {
	}

	public record LimitationItemResponse(
			Integer id,
			Integer userId,
			String bodyZone,
			String description,
			String severity,
			String status,
			LocalDate reportDate,
			LocalDateTime updatedAt
	) {
	}

	public record LimitationMutationResponse(
			Integer id,
			Integer userId,
			String bodyZone,
			String description,
			String severity,
			String status,
			LocalDate reportDate,
			LocalDateTime updatedAt,
			int invalidatedRecommendations,
			String disclaimer
	) {
	}

	public record LimitationListResponse(
			Integer userId,
			String disclaimer,
			List<LimitationItemResponse> items
	) {
	}

	public record SafeExerciseItemResponse(
			Integer exerciseId,
			String name,
			String muscleGroup,
			String difficultyLevel
	) {
	}

	public record BlockReasonResponse(
			String code,
			Integer limitationId,
			String message
	) {
	}

	public record BlockedExerciseItemResponse(
			Integer exerciseId,
			String name,
			String muscleGroup,
			String difficultyLevel,
			List<BlockReasonResponse> reasons
	) {
	}

	public record SafeExercisesResponse(
			Integer userId,
			String rulesVersion,
			Instant evaluatedAt,
			String disclaimer,
			int activeLimitationsCount,
			List<SafeExerciseItemResponse> allowedExercises,
			List<BlockedExerciseItemResponse> blockedExercises
	) {
	}

	public record CreateContraindicationRequest(
			@NotNull @Positive Integer exerciseId,
			@NotNull @Positive Integer limitationId,
			@NotBlank @Size(min = 3, max = 1000) String reason
	) {
	}

	public record ContraindicationResponse(
			Integer id,
			Integer exerciseId,
			Integer limitationId,
			String reason
	) {
	}

	public record ContraindicationListResponse(
			List<ContraindicationResponse> items
	) {
	}
}
