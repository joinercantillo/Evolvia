package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.RecommendationInvalidationPort;
import com.riwi.evolvia.infrastructure.jpa.repository.RecomendacionIaJpaRepository;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class RecommendationInvalidationAdapter implements RecommendationInvalidationPort {
	private final RecomendacionIaJpaRepository repository;

	public RecommendationInvalidationAdapter(RecomendacionIaJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public int invalidateUnsafeRecommendations(Integer userId, Set<Integer> allowedExerciseIds) {
		if (allowedExerciseIds == null || allowedExerciseIds.isEmpty()) {
			return repository.invalidateAllActiveForUser(userId);
		}
		return repository.invalidateNotInAllowedForUser(userId, allowedExerciseIds);
	}
}
