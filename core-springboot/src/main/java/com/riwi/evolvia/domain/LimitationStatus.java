package com.riwi.evolvia.domain;

import java.util.Locale;
import java.util.Optional;

public enum LimitationStatus {
	ACTIVA,
	RESUELTA;

	public static Optional<LimitationStatus> tryParse(String raw) {
		if (raw == null || raw.isBlank()) {
			return Optional.empty();
		}
		try {
			return Optional.of(LimitationStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT)));
		} catch (IllegalArgumentException ex) {
			return Optional.empty();
		}
	}
}
