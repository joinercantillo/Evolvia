package com.riwi.evolvia.application.ports.output;

import java.util.Set;

public interface RecommendationInvalidationPort {
	int invalidateUnsafeRecommendations(Integer userId, Set<Integer> allowedExerciseIds);
}
