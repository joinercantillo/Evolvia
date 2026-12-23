package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.EmergencyEventUseCases;
import com.riwi.evolvia.domain.DeliveryStatus;
import com.riwi.evolvia.domain.EmergencyEvent;
import com.riwi.evolvia.domain.EmergencyEventStatus;
import com.riwi.evolvia.domain.EmergencyEventType;
import com.riwi.evolvia.domain.UserRole;
import com.riwi.evolvia.infrastructure.jpa.entity.EventoEmergenciaEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.EventoEmergenciaRepository;
import com.riwi.evolvia.infrastructure.web.dto.EmergencyDtos;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class EmergencyEventService implements EmergencyEventUseCases {

	private final EventoEmergenciaRepository repository;

	@Autowired
	public EmergencyEventService(EventoEmergenciaRepository repository) {
		this.repository = repository;
	}

	@Transactional
	@Override
	public EmergencyEventResult createEmergencyEvent(CreateEmergencyEventCommand command) {
		if (command.userId() == null || command.userId() <= 0) {
			throw new DomainExceptions.BadRequestException("usuario_id obligatorio");
		}
		if (command.type() == null) {
			throw new DomainExceptions.BadRequestException("tipo de evento obligatorio");
		}
		if (command.idempotencyKey() == null || command.idempotencyKey().isBlank()) {
			throw new DomainExceptions.BadRequestException("idempotency_key obligatorio");
		}

		if (repository.existsByIdempotencyKey(command.idempotencyKey())) {
			throw new DomainExceptions.BadRequestException("Evento ya registrado con esa idempotency_key");
		}

		EventoEmergenciaEntity entity = new EventoEmergenciaEntity();
		entity.setUsuarioId(command.userId());
		entity.setSesionId(command.sessionId());
		entity.setTipo(command.type().name());
		entity.setEstado(EmergencyEventStatus.CREATED.name());
		entity.setFechaCreacion(Instant.now());
		entity.setEstadoEntrega(DeliveryStatus.PENDING_DELIVERY.name());
		entity.setReconocimiento(false);
		entity.setIdempotencyKey(command.idempotencyKey());
		entity.setProtocoloMostrado(false);
		entity.setFallbackUsado(false);

		EventoEmergenciaEntity saved = repository.save(entity);

		return toResult(saved);
	}

	@Transactional(readOnly = true)
	@Override
	public EmergencyEventResult getEmergencyEvent(Long eventId, Integer requestingUserId, String requestingRole) {
		if (eventId == null || eventId <= 0) {
			throw new DomainExceptions.BadRequestException("event_id obligatorio");
		}
		if (requestingUserId == null || requestingUserId <= 0) {
			throw new DomainExceptions.BadRequestException("usuario solicitante obligatorio");
		}

		EventoEmergenciaEntity entity = repository.findById(eventId)
				.orElseThrow(() -> new DomainExceptions.NotFoundException("Evento de emergencia no encontrado"));

		UserRole role;
		try {
			role = UserRole.valueOf(requestingRole != null ? requestingRole.trim().toUpperCase(java.util.Locale.ROOT) : "");
		} catch (IllegalArgumentException ex) {
			throw new DomainExceptions.ForbiddenException("Rol inválido");
		}

		boolean isOwner = entity.getUsuarioId().equals(requestingUserId);
		boolean isAdmin = role == UserRole.ADMIN;

		// El entrenador destinatario puede ver el evento si está asignado a él
		boolean isDestinedTrainer = entity.getEntrenadorDestinatarioId() != null
				&& entity.getEntrenadorDestinatarioId().equals(requestingUserId)
				&& role == UserRole.ENTRENADOR;

		if (!isOwner && !isAdmin && !isDestinedTrainer) {
			throw new DomainExceptions.ForbiddenException("No autorizado para ver este evento de emergencia");
		}

		return toResult(entity);
	}

	@Transactional
	@Override
	public EmergencyEventResult updateDeliveryStatus(UpdateDeliveryStatusCommand command) {
		if (command.eventId() == null || command.eventId() <= 0) {
			throw new DomainExceptions.BadRequestException("event_id obligatorio");
		}
		if (command.deliveryStatus() == null) {
			throw new DomainExceptions.BadRequestException("estado de entrega obligatorio");
		}
		if (command.actorUserId() == null || command.actorUserId() <= 0) {
			throw new DomainExceptions.BadRequestException("usuario_id de actor obligatorio");
		}

		EventoEmergenciaEntity entity = repository.findById(command.eventId())
				.orElseThrow(() -> new DomainExceptions.NotFoundException("Evento de emergencia no encontrado"));

		// Solo el entrenador destinatario o ADMIN puede actualizar el estado de entrega
		boolean isDestinedTrainer = entity.getEntrenadorDestinatarioId() != null
				&& entity.getEntrenadorDestinatarioId().equals(command.actorUserId())
				&& command.actorRole() == UserRole.ENTRENADOR;
		boolean isAdmin = command.actorRole() == UserRole.ADMIN;

		if (!isDestinedTrainer && !isAdmin) {
			throw new DomainExceptions.ForbiddenException("No autorizado para actualizar la entrega de este evento");
		}

		entity.setEstadoEntrega(command.deliveryStatus().name());

		if (command.trainerDestinationId() != null) {
			entity.setEntrenadorDestinatarioId(command.trainerDestinationId());
		}

		if (command.deliveryStatus() == DeliveryStatus.SENT) {
			entity.setEstado(EmergencyEventStatus.SENT.name());
		}

		EventoEmergenciaEntity saved = repository.save(entity);
		return toResult(saved);
	}

	@Transactional
	@Override
	public EmergencyEventResult acknowledgeEmergency(AcknowledgeEmergencyCommand command) {
		if (command.eventId() == null || command.eventId() <= 0) {
			throw new DomainExceptions.BadRequestException("event_id obligatorio");
		}
		if (command.trainerId() == null || command.trainerId() <= 0) {
			throw new DomainExceptions.BadRequestException("entrenador_id obligatorio");
		}

		EventoEmergenciaEntity entity = repository.findById(command.eventId())
				.orElseThrow(() -> new DomainExceptions.NotFoundException("Evento de emergencia no encontrado"));

		if (entity.getEntrenadorDestinatarioId() == null
				|| !entity.getEntrenadorDestinatarioId().equals(command.trainerId())) {
			throw new DomainExceptions.ForbiddenException("Solo el entrenador destinatario puede reconocer la recepción");
		}

		entity.setReconocimiento(true);
		entity.setFechaReconocimiento(Instant.now());
		entity.setEstadoEntrega(DeliveryStatus.ACKNOWLEDGED.name());
		entity.setEstado(EmergencyEventStatus.ACKNOWLEDGED.name());

		EventoEmergenciaEntity saved = repository.save(entity);
		return toResult(saved);
	}

	@Transactional
	@Override
	public EmergencyEventResult resolveEmergency(ResolveEmergencyCommand command) {
		if (command.eventId() == null || command.eventId() <= 0) {
			throw new DomainExceptions.BadRequestException("event_id obligatorio");
		}
		if (command.trainerId() == null || command.trainerId() <= 0) {
			throw new DomainExceptions.BadRequestException("entrenador_id obligatorio");
		}
		if (command.resolution() == null || command.resolution().isBlank()) {
			throw new DomainExceptions.BadRequestException("resolución obligatoria");
		}

		EventoEmergenciaEntity entity = repository.findById(command.eventId())
				.orElseThrow(() -> new DomainExceptions.NotFoundException("Evento de emergencia no encontrado"));

		if (entity.getEntrenadorDestinatarioId() != null
				&& !entity.getEntrenadorDestinatarioId().equals(command.trainerId())) {
			throw new DomainExceptions.ForbiddenException("Solo el entrenador destinatario puede resolver el evento");
		}

		entity.setResolucion(command.resolution());
		entity.setFechaResolucion(Instant.now());
		entity.setEstado(EmergencyEventStatus.EXPIRED.name());

		EventoEmergenciaEntity saved = repository.save(entity);
		return toResult(saved);
	}

	@Override
	public boolean existsByIdempotencyKey(String idempotencyKey) {
		return repository.existsByIdempotencyKey(idempotencyKey);
	}

	private EmergencyEventResult toResult(EventoEmergenciaEntity entity) {
		return new EmergencyEventResult(
				entity.getId(),
				entity.getUsuarioId(),
				entity.getSesionId(),
				entity.getTipo(),
				entity.getEstado(),
				entity.getEstadoEntrega(),
				entity.isReconocimiento(),
				entity.getIdempotencyKey()
		);
	}

	public List<EventoEmergenciaEntity> findByUserId(Integer userId) {
		return repository.findByUsuarioIdOrderByFechaCreacionDesc(userId);
	}

	public List<EventoEmergenciaEntity> findByTrainerId(Integer trainerId) {
		return repository.findByEntrenadorDestinatarioIdOrderByFechaCreacionDesc(trainerId);
	}
}
