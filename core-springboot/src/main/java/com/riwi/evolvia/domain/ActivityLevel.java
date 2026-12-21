package com.riwi.evolvia.domain;

public enum ActivityLevel {
	SEDENTARIO,
	LIGERA,
	MODERADA,
	ACTIVA,
	MUY_ACTIVA;

	public static ActivityLevel parse(String raw) {
		if (raw == null || raw.isBlank()) {
			return null;
		}
		String normalized = raw.trim().toUpperCase().replace(' ', '_');
		for (ActivityLevel level : values()) {
			if (level.name().equals(normalized)) {
				return level;
			}
		}
		return null;
	}
}

