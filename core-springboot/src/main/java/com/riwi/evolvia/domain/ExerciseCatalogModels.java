package com.riwi.evolvia.domain;

import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockReason;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

public final class ExerciseCatalogModels {
	private ExerciseCatalogModels() {
	}

	public enum EligibilityStatus {
		PERMITIDO,
		BLOQUEADO
	}

	public enum EligibilityFilter {
		ALL,
		ALLOWED,
		BLOCKED;

		public static Optional<EligibilityFilter> tryParse(String raw) {
			if (raw == null || raw.isBlank()) {
				return Optional.empty();
			}
			try {
				return Optional.of(EligibilityFilter.valueOf(raw.trim().toUpperCase(Locale.ROOT)));
			} catch (IllegalArgumentException ex) {
				return Optional.empty();
			}
		}
	}

	public record ExerciseMedia(
			String url,
			String type,
			String altText,
			String source,
			String license
	) {
	}

	public record ExerciseCatalogItem(
			Integer id,
			String name,
			String muscleGroup,
			String difficultyLevel,
			String description,
			String correctTechnique,
			String equipment,
			String environment,
			ExerciseMedia media,
			EligibilityStatus eligibilityStatus,
			boolean allowed,
			List<BlockReason> blockReasons
	) {
	}

	public record ExerciseAlternative(
			Integer id,
			String name,
			String muscleGroup,
			String difficultyLevel,
			String equipment,
			String environment
	) {
	}

	public record EnvironmentAlternatives(
			ExerciseEnvironment environment,
			boolean available,
			List<ExerciseAlternative> alternatives
	) {
	}

	public record ExerciseCatalogFacets(
			List<String> muscleGroups,
			List<String> difficultyLevels,
			List<String> equipments,
			List<String> environments
	) {
	}

	public record ExerciseCatalogQuery(
			String search,
			String muscleGroup,
			String difficulty,
			String equipment,
			String environment,
			String eligibility,
			Integer page,
			Integer size
	) {
	}

	public record ExerciseCatalogPage(
			Integer userId,
			String rulesVersion,
			Instant evaluatedAt,
			String disclaimer,
			int activeLimitationsCount,
			int page,
			int size,
			long totalElements,
			int totalPages,
			ExerciseCatalogFacets facets,
			List<ExerciseCatalogItem> items
	) {
	}

	public record ExerciseDetail(
			Integer userId,
			String rulesVersion,
			Instant evaluatedAt,
			String disclaimer,
			int activeLimitationsCount,
			ExerciseCatalogItem exercise,
			List<EnvironmentAlternatives> alternativesByEnvironment
	) {
	}
}
