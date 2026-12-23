package com.riwi.evolvia.infrastructure.web.dto;

import java.time.Instant;
import java.util.List;

public class EmergencyDtos {

	public record CreateEmergencyEventRequest(
			Integer userId,
			Integer sessionId,
			String type,
			String idempotencyKey
	) {
	}

	public record EmergencyEventResponse(
			Long id,
			Integer userId,
			Integer sessionId,
			String type,
			String status,
			String deliveryStatus,
			boolean acknowledged,
			String idempotencyKey,
			Instant createdAt
	) {
	}

	public record UpdateDeliveryStatusRequest(
			Long eventId,
			String deliveryStatus,
			Integer trainerDestinationId
	) {
	}

	public record AcknowledgeEmergencyRequest(
			Long eventId,
			Integer trainerId
	) {
	}

	public record ResolveEmergencyRequest(
			Long eventId,
			Integer trainerId,
			String resolution
	) {
	}

	public record EmergencyEventListResponse(
			List<EmergencyEventResponse> events,
			Integer total
	) {
	}

	public record EmergencyProtocolResponse(
			String title,
			String message,
			List<String> steps,
			boolean contactEmergencyServices,
			boolean trainerMayNotRespond
	) {
	}

	public static EmergencyProtocolResponse getStaticProtocol() {
		return new EmergencyProtocolResponse(
				"Protocolo de seguridad — Dolor o emergencia",
				"Detén inmediatamente el ejercicio. No continúes entrenando mientras exista dolor o riesgo. Solicita evaluación profesional. Ante señales de alarma, contacta directamente los servicios de emergencia locales. No esperes a que responda el entrenador si necesitas ayuda urgente. EVOLVIA no brinda primeros auxilios ni diagnóstico médico.",
				List.of(
						"1. Detén inmediatamente el ejercicio.",
						"2. No reanudes el entrenamiento mientras persista el dolor o el riesgo.",
						"3. Solicita evaluación de un profesional de la salud.",
						"4. Ante señales de alarma, contacta los servicios de emergencia locales de inmediato.",
						"5. El entrenador podría no estar disponible; no demores la búsqueda de ayuda urgente esperando su respuesta."
				),
				true,
				true
		);
	}
}
