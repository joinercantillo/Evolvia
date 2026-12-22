package com.riwi.evolvia.domain;

public enum ObjectiveStatus {
	ACTIVO,
	PAUSADO,
	COMPLETADO,
	CANCELADO;

	public static ObjectiveStatus parse(String raw) {
		if (raw == null || raw.isBlank()) {
			return null;
		}
		String normalized = raw.trim().toUpperCase();
		for (ObjectiveStatus status : values()) {
			if (status.name().equals(normalized)) {
				return status;
			}
		}
		return null;
	}
}

