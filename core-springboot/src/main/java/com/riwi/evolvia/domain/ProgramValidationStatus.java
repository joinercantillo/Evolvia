package com.riwi.evolvia.domain;

import java.util.Locale;
import java.util.Optional;

public enum ProgramValidationStatus {
	BORRADOR,
	PENDIENTE_VALIDACION,
	APROBADO,
	ACTIVO,
	RECHAZADO,
	ARCHIVADO;

	public static Optional<ProgramValidationStatus> tryParse(String raw) {
		if (raw == null || raw.isBlank()) {
			return Optional.empty();
		}
		try {
			return Optional.of(ProgramValidationStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT)));
		} catch (IllegalArgumentException ex) {
			return Optional.empty();
		}
	}
}
