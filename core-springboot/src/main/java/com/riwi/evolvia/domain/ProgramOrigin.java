package com.riwi.evolvia.domain;

import java.util.Locale;
import java.util.Optional;

public enum ProgramOrigin {
	IA,
	MANUAL;

	public static Optional<ProgramOrigin> tryParse(String raw) {
		if (raw == null || raw.isBlank()) {
			return Optional.empty();
		}
		try {
			return Optional.of(ProgramOrigin.valueOf(raw.trim().toUpperCase(Locale.ROOT)));
		} catch (IllegalArgumentException ex) {
			return Optional.empty();
		}
	}
}
