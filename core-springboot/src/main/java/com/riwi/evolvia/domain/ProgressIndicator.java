package com.riwi.evolvia.domain;

import java.util.Locale;
import java.util.Optional;

public enum ProgressIndicator {
	PESO_KG("peso_kg"),
	PORCENTAJE_GRASA("porcentaje_grasa"),
	CIRCUNFERENCIA_CINTURA_CM("circunferencia_cintura_cm"),
	CIRCUNFERENCIA_CADERA_CM("circunferencia_cadera_cm"),
	RELACION_CINTURA_CADERA("relacion_cintura_cadera");

	private final String code;

	ProgressIndicator(String code) {
		this.code = code;
	}

	public String code() {
		return code;
	}

	public static Optional<ProgressIndicator> tryParse(String raw) {
		if (raw == null || raw.isBlank()) {
			return Optional.empty();
		}
		String normalized = raw.trim().toLowerCase(Locale.ROOT);
		for (ProgressIndicator value : values()) {
			if (value.code.equals(normalized)) {
				return Optional.of(value);
			}
		}
		return Optional.empty();
	}
}
