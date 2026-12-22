package com.riwi.evolvia.domain;

public record Exercise(
		Integer id,
		String name,
		String muscleGroup,
		String difficultyLevel,
		String description,
		String correctTechnique
) {
}
