package com.riwi.evolvia.application.ports.input;

import com.riwi.evolvia.domain.DeliveryStatus;
import com.riwi.evolvia.domain.EmergencyEvent;
import com.riwi.evolvia.domain.EmergencyEventStatus;
import com.riwi.evolvia.domain.EmergencyEventType;
import com.riwi.evolvia.domain.UserRole;
import java.time.Instant;

public interface EmergencyEventUseCases {

	record CreateEmergencyEventCommand(
			Integer userId,
			Integer sessionId,
			EmergencyEventType type,
			String idempotencyKey
	) {
	}

	record UpdateDeliveryStatusCommand(
			Long eventId,
			DeliveryStatus deliveryStatus,
			Integer trainerDestinationId,
			Integer actorUserId,
			UserRole actorRole
	) {
	}

	record AcknowledgeEmergencyCommand(
			Long eventId,
			Integer trainerId
	) {
	}

	record ResolveEmergencyCommand(
			Long eventId,
			Integer trainerId,
			String resolution
	) {
	}

	record EmergencyEventResult(
			Long id,
			Integer userId,
			Integer sessionId,
			String type,
			String status,
			String deliveryStatus,
			boolean acknowledged,
			String idempotencyKey
	) {
	}

	EmergencyEventResult createEmergencyEvent(CreateEmergencyEventCommand command);

	EmergencyEventResult getEmergencyEvent(Long eventId, Integer requestingUserId, String requestingRole);

	EmergencyEventResult updateDeliveryStatus(UpdateDeliveryStatusCommand command);

	EmergencyEventResult acknowledgeEmergency(AcknowledgeEmergencyCommand command);

	EmergencyEventResult resolveEmergency(ResolveEmergencyCommand command);

	boolean existsByIdempotencyKey(String idempotencyKey);
}
