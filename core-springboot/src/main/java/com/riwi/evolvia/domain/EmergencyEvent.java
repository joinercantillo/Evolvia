package com.riwi.evolvia.domain;

import java.time.Instant;

public record EmergencyEvent(
		Long id,
		Integer userId,
		Integer sessionId,
		EmergencyEventType type,
		EmergencyEventStatus status,
		Instant createdAt,
		Integer trainerDestinationId,
		DeliveryStatus deliveryStatus,
		boolean acknowledged,
		Instant acknowledgedAt,
		String resolution,
		Instant resolutionAt,
		String idempotencyKey,
		boolean protocolShown,
		boolean fallbackUsed
) {
}
