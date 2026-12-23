package com.riwi.evolvia.domain;

import java.util.Locale;
import java.util.Optional;

public enum EmergencyEventStatus {
	CREATED,
	PENDING_DELIVERY,
	SENT,
	DELIVERED,
	ACKNOWLEDGED,
	FAILED,
	EXPIRED;

	public static Optional<EmergencyEventStatus> tryParse(String raw) {
		if (raw == null || raw.isBlank()) {
			return Optional.empty();
		}
		try {
			return Optional.of(EmergencyEventStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT)));
		} catch (IllegalArgumentException ex) {
			return Optional.empty();
		}
	}
}
