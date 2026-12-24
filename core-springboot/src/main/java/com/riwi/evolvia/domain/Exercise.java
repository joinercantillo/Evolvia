package com.riwi.evolvia.domain;

public record Exercise(
		Integer id,
		String name,
		String muscleGroup,
		String difficultyLevel,
		String description,
		String correctTechnique,
		String equipment,
		String environment,
		String mediaUrl,
		String mediaType,
		String mediaAltText,
		String mediaSource,
		String mediaLicense
) {
	public Exercise(
			Integer id,
			String name,
			String muscleGroup,
			String difficultyLevel,
			String description,
			String correctTechnique
	) {
		this(
				id,
				name,
				muscleGroup,
				difficultyLevel,
				description,
				correctTechnique,
				"SIN_EQUIPO",
				ExerciseEnvironment.CASA_SIN_EQUIPO.name(),
				null,
				null,
				null,
				null,
				null
		);
	}
}
