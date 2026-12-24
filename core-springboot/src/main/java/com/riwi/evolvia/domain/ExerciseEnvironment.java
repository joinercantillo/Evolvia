package com.riwi.evolvia.domain;

import java.util.Locale;
import java.util.Optional;

public enum ExerciseEnvironment {
	CASA_SIN_EQUIPO,
	CASA_CON_EQUIPO,
	GIMNASIO;

	public static Optional<ExerciseEnvironment> tryParse(String raw) {
		if (raw == null || raw.isBlank()) {
			return Optional.empty();
		}
		try {
			return Optional.of(ExerciseEnvironment.valueOf(raw.trim().toUpperCase(Locale.ROOT)));
		} catch (IllegalArgumentException ex) {
			return Optional.empty();
		}
	}
}
