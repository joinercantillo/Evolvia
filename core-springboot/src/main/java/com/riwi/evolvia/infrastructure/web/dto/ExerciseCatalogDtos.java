package com.riwi.evolvia.infrastructure.web.dto;

import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.BlockReasonResponse;
import java.time.Instant;
import java.util.List;

public final class ExerciseCatalogDtos {
	private ExerciseCatalogDtos() {
	}

	public record ExerciseMediaResponse(
			String url,
			String type,
			String altText,
			String source,
			String license
	) {
	}

	public record ExerciseCatalogItemResponse(
			Integer id,
			String name,
			String muscleGroup,
			String difficultyLevel,
			String description,
			String correctTechnique,
			String equipment,
			String environment,
			ExerciseMediaResponse media,
			String eligibilityStatus,
			boolean allowed,
			List<BlockReasonResponse> blockReasons
	) {
	}

	public record ExerciseCatalogFacetsResponse(
			List<String> muscleGroups,
			List<String> difficultyLevels,
			List<String> equipments,
			List<String> environments
	) {
	}

	public record ExerciseCatalogPageResponse(
			Integer userId,
			String rulesVersion,
			Instant evaluatedAt,
			String disclaimer,
			int activeLimitationsCount,
			int page,
			int size,
			long totalElements,
			int totalPages,
			ExerciseCatalogFacetsResponse facets,
			List<ExerciseCatalogItemResponse> items
	) {
	}

	public record ExerciseAlternativeResponse(
			Integer id,
			String name,
			String muscleGroup,
			String difficultyLevel,
			String equipment,
			String environment
	) {
	}

	public record EnvironmentAlternativesResponse(
			String environment,
			boolean available,
			List<ExerciseAlternativeResponse> alternatives
	) {
	}

	public record ExerciseDetailResponse(
			Integer userId,
			String rulesVersion,
			Instant evaluatedAt,
			String disclaimer,
			int activeLimitationsCount,
			ExerciseCatalogItemResponse exercise,
			List<EnvironmentAlternativesResponse> alternativesByEnvironment
	) {
	}
}
