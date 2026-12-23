package com.riwi.evolvia;

import com.riwi.evolvia.application.ports.input.EmergencyEventUseCases;
import com.riwi.evolvia.application.service.DomainExceptions;
import com.riwi.evolvia.application.service.EmergencyEventService;
import com.riwi.evolvia.domain.DeliveryStatus;
import com.riwi.evolvia.domain.EmergencyEventStatus;
import com.riwi.evolvia.domain.EmergencyEventType;
import com.riwi.evolvia.infrastructure.jpa.entity.EventoEmergenciaEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.EventoEmergenciaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmergencyEventServiceTest {

	@Mock
	private EventoEmergenciaRepository repository;

	@InjectMocks
	private EmergencyEventService service;

	private EmergencyEventUseCases.CreateEmergencyEventCommand command;

	@BeforeEach
	void setUp() {
		command = new EmergencyEventUseCases.CreateEmergencyEventCommand(
				123,
				456,
				EmergencyEventType.EMERGENCIA,
				"emergency:123:" + System.currentTimeMillis() + ":" + UUID.randomUUID()
		);
	}

	@Test
	void shouldCreateEmergencyEventSuccessfully() {
		EventoEmergenciaEntity saved = new EventoEmergenciaEntity();
		saved.setId(1L);
		saved.setUsuarioId(123);
		saved.setSesionId(456);
		saved.setTipo("EMERGENCIA");
		saved.setEstado(EmergencyEventStatus.CREATED.name());
		saved.setFechaCreacion(Instant.now());
		saved.setEstadoEntrega(DeliveryStatus.PENDING_DELIVERY.name());
		saved.setIdempotencyKey(command.idempotencyKey());

		when(repository.existsByIdempotencyKey(command.idempotencyKey())).thenReturn(false);
		when(repository.save(any(EventoEmergenciaEntity.class))).thenReturn(saved);

		EmergencyEventUseCases.EmergencyEventResult result = service.createEmergencyEvent(command);

		assertThat(result.id()).isEqualTo(1L);
		assertThat(result.userId()).isEqualTo(123);
		assertThat(result.type()).isEqualTo("EMERGENCIA");
		assertThat(result.status()).isEqualTo(EmergencyEventStatus.CREATED.name());
		assertThat(result.deliveryStatus()).isEqualTo(DeliveryStatus.PENDING_DELIVERY.name());
		verify(repository, times(1)).save(any(EventoEmergenciaEntity.class));
	}

	@Test
	void shouldRejectDuplicateIdempotencyKey() {
		when(repository.existsByIdempotencyKey(command.idempotencyKey())).thenReturn(true);

		assertThatThrownBy(() -> service.createEmergencyEvent(command))
				.isInstanceOf(DomainExceptions.BadRequestException.class)
				.hasMessageContaining("idempotency_key");

		verify(repository, never()).save(any());
	}

	@Test
	void shouldRejectNullUserId() {
		EmergencyEventUseCases.CreateEmergencyEventCommand badCommand = new EmergencyEventUseCases.CreateEmergencyEventCommand(
				null,
				456,
				EmergencyEventType.DOLORE,
				"emergency:key"
		);

		assertThatThrownBy(() -> service.createEmergencyEvent(badCommand))
				.isInstanceOf(DomainExceptions.BadRequestException.class)
				.hasMessageContaining("usuario_id obligatorio");
	}

	@Test
	void shouldRejectNullType() {
		EmergencyEventUseCases.CreateEmergencyEventCommand badCommand = new EmergencyEventUseCases.CreateEmergencyEventCommand(
				123,
				456,
				null,
				"emergency:key"
		);

		assertThatThrownBy(() -> service.createEmergencyEvent(badCommand))
				.isInstanceOf(DomainExceptions.BadRequestException.class)
				.hasMessageContaining("tipo de evento obligatorio");
	}

	@Test
	void shouldRejectBlankIdempotencyKey() {
		EmergencyEventUseCases.CreateEmergencyEventCommand badCommand = new EmergencyEventUseCases.CreateEmergencyEventCommand(
				123,
				456,
				EmergencyEventType.DOLORE,
				"   "
		);

		assertThatThrownBy(() -> service.createEmergencyEvent(badCommand))
				.isInstanceOf(DomainExceptions.BadRequestException.class)
				.hasMessageContaining("idempotency_key obligatorio");
	}

	@Test
	void shouldReturnTrueWhenIdempotencyKeyExists() {
		when(repository.existsByIdempotencyKey("existing-key")).thenReturn(true);
		assertThat(service.existsByIdempotencyKey("existing-key")).isTrue();
	}

	@Test
	void shouldReturnFalseWhenIdempotencyKeyDoesNotExist() {
		when(repository.existsByIdempotencyKey("missing-key")).thenReturn(false);
		assertThat(service.existsByIdempotencyKey("missing-key")).isFalse();
	}
}
