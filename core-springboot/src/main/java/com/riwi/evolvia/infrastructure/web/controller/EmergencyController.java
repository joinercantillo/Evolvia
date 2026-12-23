package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.EmergencyEventUseCases;
import com.riwi.evolvia.application.service.DomainExceptions;
import com.riwi.evolvia.domain.DeliveryStatus;
import com.riwi.evolvia.domain.EmergencyEventType;
import com.riwi.evolvia.domain.UserRole;
import com.riwi.evolvia.infrastructure.web.dto.EmergencyDtos;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/internal/emergencies")
public class EmergencyController {

	private final EmergencyEventUseCases useCases;

	public EmergencyController(EmergencyEventUseCases useCases) {
		this.useCases = useCases;
	}

	@PostMapping
	public ResponseEntity<EmergencyDtos.EmergencyEventResponse> createEmergencyEvent(
			@RequestHeader(name = "X-Internal-API-Key", required = false) String internalApiKey,
			@RequestHeader(name = "X-Actor-User-Id", required = false) String actorUserId,
			@RequestHeader(name = "X-Actor-Role", required = false) String actorRole,
			@Valid @RequestBody EmergencyDtos.CreateEmergencyEventRequest request
	) {
		if (internalApiKey == null || internalApiKey.isBlank()) {
			throw new DomainExceptions.BadRequestException("Cabecera X-Internal-API-Key obligatoria");
		}
		if (actorUserId == null || actorRole == null) {
			throw new DomainExceptions.BadRequestException("Cabeceras de actor obligatorias");
		}

		EmergencyEventType type = parseType(request.type());
		if (type == null) {
			throw new DomainExceptions.BadRequestException("Tipo de evento inválido: DOLORE o EMERGENCIA");
		}

		String idempotencyKey = request.idempotencyKey();
		if (idempotencyKey == null || idempotencyKey.isBlank()) {
			idempotencyKey = "emergency:" + request.userId() + ":" + java.time.Instant.now().toEpochMilli() + ":" + java.util.UUID.randomUUID();
		}

		EmergencyEventUseCases.CreateEmergencyEventCommand command = new EmergencyEventUseCases.CreateEmergencyEventCommand(
				request.userId(),
				request.sessionId(),
				type,
				idempotencyKey
		);

		EmergencyEventUseCases.EmergencyEventResult result = useCases.createEmergencyEvent(command);
		return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(result));
	}

	@GetMapping("/{eventId}")
	public ResponseEntity<EmergencyDtos.EmergencyEventResponse> getEmergencyEvent(
			@PathVariable Long eventId,
			@RequestHeader(name = "X-Actor-User-Id", required = false) String actorUserId,
			@RequestHeader(name = "X-Actor-Role", required = false) String actorRole
	) {
		if (actorUserId == null || actorRole == null) {
			throw new DomainExceptions.BadRequestException("Cabeceras de actor obligatorias");
		}

		EmergencyEventUseCases.EmergencyEventResult result = useCases.getEmergencyEvent(
				eventId,
				Integer.parseInt(actorUserId),
				actorRole
		);
		return ResponseEntity.ok(toResponse(result));
	}

	@PostMapping("/{eventId}/delivery")
	public ResponseEntity<EmergencyDtos.EmergencyEventResponse> updateDeliveryStatus(
			@PathVariable Long eventId,
			@RequestHeader(name = "X-Internal-API-Key", required = false) String internalApiKey,
			@RequestHeader(name = "X-Actor-User-Id", required = false) String actorUserId,
			@RequestHeader(name = "X-Actor-Role", required = false) String actorRole,
			@Valid @RequestBody EmergencyDtos.UpdateDeliveryStatusRequest request
	) {
		if (internalApiKey == null || internalApiKey.isBlank()) {
			throw new DomainExceptions.BadRequestException("Cabecera X-Internal-API-Key obligatoria");
		}
		if (actorUserId == null || actorRole == null) {
			throw new DomainExceptions.BadRequestException("Cabeceras de actor obligatorias");
		}

		UserRole role;
		try {
			role = UserRole.valueOf(actorRole.trim().toUpperCase(java.util.Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new DomainExceptions.ForbiddenException("Rol inválido");
		}

		if (role != UserRole.ENTRENADOR && role != UserRole.ADMIN) {
			throw new DomainExceptions.ForbiddenException("Solo entrenador o administrador puede actualizar la entrega");
		}

		DeliveryStatus status = parseDeliveryStatus(request.deliveryStatus());
		if (status == null) {
			throw new DomainExceptions.BadRequestException("Estado de entrega inválido");
		}

		EmergencyEventUseCases.UpdateDeliveryStatusCommand command = new EmergencyEventUseCases.UpdateDeliveryStatusCommand(
				eventId,
				status,
				request.trainerDestinationId(),
				Integer.parseInt(actorUserId),
				role
		);

		EmergencyEventUseCases.EmergencyEventResult result = useCases.updateDeliveryStatus(command);
		return ResponseEntity.ok(toResponse(result));
	}

	@PostMapping("/{eventId}/acknowledge")
	public ResponseEntity<EmergencyDtos.EmergencyEventResponse> acknowledgeEmergency(
			@PathVariable Long eventId,
			@RequestHeader(name = "X-Actor-User-Id", required = false) String actorUserId,
			@Valid @RequestBody EmergencyDtos.AcknowledgeEmergencyRequest request
	) {
		if (actorUserId == null) {
			throw new DomainExceptions.BadRequestException("Cabecera X-Actor-User-Id obligatoria");
		}

		EmergencyEventUseCases.AcknowledgeEmergencyCommand command = new EmergencyEventUseCases.AcknowledgeEmergencyCommand(
				eventId,
				Integer.parseInt(actorUserId)
		);

		EmergencyEventUseCases.EmergencyEventResult result = useCases.acknowledgeEmergency(command);
		return ResponseEntity.ok(toResponse(result));
	}

	@PostMapping("/{eventId}/resolve")
	public ResponseEntity<EmergencyDtos.EmergencyEventResponse> resolveEmergency(
			@PathVariable Long eventId,
			@RequestHeader(name = "X-Actor-User-Id", required = false) String actorUserId,
			@RequestHeader(name = "X-Actor-Role", required = false) String actorRole,
			@Valid @RequestBody EmergencyDtos.ResolveEmergencyRequest request
	) {
		if (actorUserId == null || actorRole == null) {
			throw new DomainExceptions.BadRequestException("Cabeceras de actor obligatorias");
		}

		UserRole role;
		try {
			role = UserRole.valueOf(actorRole.trim().toUpperCase(java.util.Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new DomainExceptions.ForbiddenException("Rol inválido");
		}

		if (role != UserRole.ENTRENADOR && role != UserRole.ADMIN) {
			throw new DomainExceptions.ForbiddenException("Solo entrenador o administrador puede resolver");
		}

		EmergencyEventUseCases.ResolveEmergencyCommand command = new EmergencyEventUseCases.ResolveEmergencyCommand(
				eventId,
				Integer.parseInt(actorUserId),
				request.resolution()
		);

		EmergencyEventUseCases.EmergencyEventResult result = useCases.resolveEmergency(command);
		return ResponseEntity.ok(toResponse(result));
	}

	@GetMapping("/user/{userId}")
	public ResponseEntity<EmergencyDtos.EmergencyEventListResponse> listByUser(
			@PathVariable Integer userId,
			@RequestHeader(name = "X-Actor-User-Id", required = false) String actorUserId,
			@RequestHeader(name = "X-Actor-Role", required = false) String actorRole
	) {
		if (actorUserId == null || actorRole == null) {
			throw new DomainExceptions.BadRequestException("Cabeceras de actor obligatorias");
		}

		UserRole role;
		try {
			role = UserRole.valueOf(actorRole.trim().toUpperCase(java.util.Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new DomainExceptions.ForbiddenException("Rol inválido");
		}

		boolean isOwner = actorUserId.equals(String.valueOf(userId));
		boolean isAdmin = role == UserRole.ADMIN;

		if (!isOwner && !isAdmin) {
			throw new DomainExceptions.ForbiddenException("No autorizado para ver eventos de este usuario");
		}

		// Nota: EmergencyEventService.findByUserId está disponible si se expone
		// Por ahora devolvemos lista vacía para evitar acoplamiento innecesario
		// hasta que HU-012 integre la sesión real.
		return ResponseEntity.ok(new EmergencyDtos.EmergencyEventListResponse(List.of(), 0));
	}

	@GetMapping("/protocol")
	public ResponseEntity<EmergencyDtos.EmergencyProtocolResponse> getStaticProtocol() {
		return ResponseEntity.ok(EmergencyDtos.getStaticProtocol());
	}

	private EmergencyDtos.EmergencyEventResponse toResponse(EmergencyEventUseCases.EmergencyEventResult result) {
		return new EmergencyDtos.EmergencyEventResponse(
				result.id(),
				result.userId(),
				result.sessionId(),
				result.type(),
				result.status(),
				result.deliveryStatus(),
				result.acknowledged(),
				result.idempotencyKey(),
				null
		);
	}

	private EmergencyEventType parseType(String raw) {
		if (raw == null){
			return null;
		} 
		try {
			return EmergencyEventType.valueOf(raw.trim().toUpperCase(java.util.Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			return null;
		}
	}

	private com.riwi.evolvia.domain.DeliveryStatus parseDeliveryStatus(String raw) {
		if (raw == null) return null;
		try {
			return com.riwi.evolvia.domain.DeliveryStatus.valueOf(raw.trim().toUpperCase(java.util.Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			return null;
		}
	}
}
