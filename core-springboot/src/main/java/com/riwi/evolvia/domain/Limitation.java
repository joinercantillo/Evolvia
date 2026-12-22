package com.riwi.evolvia.domain;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record Limitation(
		Integer id,
		Integer userId,
		String bodyZone,
		String description,
		String severity,
		LimitationStatus status,
		LocalDate reportDate,
		LocalDateTime updatedAt
) {
	public boolean isActive() {
		return status == LimitationStatus.ACTIVA;
	}
}
