package com.riwi.evolvia.application.ports.input;

import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogPage;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogQuery;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseDetail;

public interface ExerciseCatalogUseCases {
	ExerciseCatalogPage listExercises(ActorContext actor, Integer targetUserId, ExerciseCatalogQuery query);

	ExerciseDetail getExerciseDetail(ActorContext actor, Integer targetUserId, Integer exerciseId);
}
