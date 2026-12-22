package com.riwi.evolvia.domain;

import java.util.Locale;
import java.util.Optional;

public enum LimitationSeverity {
	LEVE,
	MODERADA,
	SEVERA;

	public static Optional<LimitationSeverity> tryParse(String raw) {
		if (raw == null || raw.isBlank()) {
			return Optional.empty();
		}
		try {
			return Optional.of(LimitationSeverity.valueOf(raw.trim().toUpperCase(Locale.ROOT)));
		} catch (IllegalArgumentException ex) {
			return Optional.empty();
		}
	}
}
