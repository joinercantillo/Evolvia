package com.riwi.evolvia.domain;

public enum EmergencyEventType {
	DOLORE,
	EMERGENCIA;

	public static EmergencyEventType tryParse(String raw) {
		if (raw == null || raw.isBlank()) {
			return null;
		}
		try {
			return EmergencyEventType.valueOf(raw.trim().toUpperCase(java.util.Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			return null;
		}
	}
}
