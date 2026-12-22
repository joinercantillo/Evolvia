package com.riwi.evolvia.application.ports.input;

import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.SafetyEvaluationResult;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.util.List;

public interface LimitationUseCases {
	LimitationMutationResult createLimitation(ActorContext actor, Integer targetUserId, CreateLimitationCommand command);

	LimitationListResult listLimitations(ActorContext actor, Integer targetUserId, String statusFilter);

	LimitationMutationResult updateLimitation(
			ActorContext actor,
			Integer targetUserId,
			Integer limitationId,
			UpdateLimitationCommand command
	);

	SafeExercisesResult evaluateSafeExercises(ActorContext actor, Integer targetUserId);

	Contraindication createContraindication(ActorContext actor, CreateContraindicationCommand command);

	List<Contraindication> listContraindications(ActorContext actor, Integer limitationId, Integer exerciseId);

	record ActorContext(Integer userId, UserRole role) {
	}

	record CreateLimitationCommand(
			String bodyZone,
			String description,
			String severity,
			LocalDate reportDate
	) {
	}

	record UpdateLimitationCommand(
			String bodyZone,
			String description,
			String severity,
			String status,
			LocalDate reportDate
	) {
	}

	record LimitationMutationResult(
			Limitation limitation,
			int invalidatedRecommendations,
			String disclaimer
	) {
	}

	record LimitationListResult(
			Integer userId,
			String disclaimer,
			List<Limitation> items
	) {
	}

	record SafeExercisesResult(
			Integer userId,
			String disclaimer,
			SafetyEvaluationResult evaluation
	) {
	}

	record CreateContraindicationCommand(
			Integer exerciseId,
			Integer limitationId,
			String reason
	) {
	}
}
