package com.riwi.evolvia.domain;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

public record SafetyEvaluationResult(
		String rulesVersion,
		Instant evaluatedAt,
		int activeLimitationsCount,
		List<Exercise> allowedExercises,
		List<BlockedExercise> blockedExercises
) {
	public Set<Integer> allowedExerciseIds() {
		return allowedExercises.stream()
				.map(Exercise::id)
				.collect(Collectors.toUnmodifiableSet());
	}

	public enum BlockReasonCode {
		EXPLICIT_CONTRAINDICATION,
		SEVERITY_ZONE_RULE,
		INSUFFICIENT_EXERCISE_DATA,
		UNCLASSIFIED_LIMITATION_FAIL_CLOSED
	}

	public record BlockReason(
			BlockReasonCode code,
			Integer limitationId,
			String message
	) {
	}

	public record BlockedExercise(
			Exercise exercise,
			List<BlockReason> reasons
	) {
	}
}
