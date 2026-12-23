package com.riwi.evolvia;

import com.riwi.evolvia.application.ports.input.EmergencyEventUseCases;
import com.riwi.evolvia.application.service.DomainExceptions;
import com.riwi.evolvia.infrastructure.web.controller.EmergencyController;
import com.riwi.evolvia.infrastructure.web.dto.EmergencyDtos;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmergencyControllerTest {

	@Mock
	private EmergencyEventUseCases useCases;

	@InjectMocks
	private EmergencyController controller;

	@BeforeEach
	void setUp() {
	}

	@Test
	void shouldCreateEmergencyEvent() {
		EmergencyEventUseCases.EmergencyEventResult result = new EmergencyEventUseCases.EmergencyEventResult(
				1L, 123, 456, "EMERGENCIA", "CREATED", "PENDING_DELIVERY", false, "emergency-key"
		);
		when(useCases.createEmergencyEvent(any())).thenReturn(result);

		EmergencyDtos.CreateEmergencyEventRequest request = new EmergencyDtos.CreateEmergencyEventRequest(
				123, 456, "EMERGENCIA", "emergency-key"
		);

		ResponseEntity<EmergencyDtos.EmergencyEventResponse> response =
				controller.createEmergencyEvent("internal-key", "123", "ATLETA", request);

		assertThat(response.getStatusCode().is2xxSuccessful()).isTrue();
		assertThat(response.getBody().id()).isEqualTo(1L);
		assertThat(response.getBody().type()).isEqualTo("EMERGENCIA");
	}

	@Test
	void shouldRejectMissingInternalApiKey() {
		EmergencyDtos.CreateEmergencyEventRequest request = new EmergencyDtos.CreateEmergencyEventRequest(
				123, 456, "EMERGENCIA", "emergency-key"
		);

		assertThatThrownBy(() -> controller.createEmergencyEvent(null, "123", "ATLETA", request))
				.isInstanceOf(DomainExceptions.BadRequestException.class)
				.hasMessageContaining("X-Internal-API-Key");
	}

	@Test
	void shouldRejectInvalidType() {
		EmergencyDtos.CreateEmergencyEventRequest request = new EmergencyDtos.CreateEmergencyEventRequest(
				123, 456, "INVALID_TYPE", "emergency-key"
		);

		assertThatThrownBy(() -> controller.createEmergencyEvent("internal-key", "123", "ATLETA", request))
				.isInstanceOf(DomainExceptions.BadRequestException.class)
				.hasMessageContaining("Tipo de evento inválido");
	}

	@Test
	void shouldRejectMissingActorHeaders() {
		EmergencyDtos.CreateEmergencyEventRequest request = new EmergencyDtos.CreateEmergencyEventRequest(
				123, 456, "EMERGENCIA", "emergency-key"
		);

		assertThatThrownBy(() -> controller.createEmergencyEvent("internal-key", null, null, request))
				.isInstanceOf(DomainExceptions.BadRequestException.class)
				.hasMessageContaining("Cabeceras de actor obligatorias");
	}
}
