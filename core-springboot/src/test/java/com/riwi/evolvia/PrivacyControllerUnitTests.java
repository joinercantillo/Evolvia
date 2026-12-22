package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.riwi.evolvia.application.ports.input.PrivacyUseCases;
import com.riwi.evolvia.application.service.ProfileExceptions.ForbiddenException;
import com.riwi.evolvia.domain.Privacy;
import com.riwi.evolvia.infrastructure.web.controller.PrivacyController;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PrivacyControllerUnitTests {
	private PrivacyUseCases useCases;
	private PrivacyController controller;

	@BeforeEach
	void setUp() {
		useCases = mock(PrivacyUseCases.class);
		controller = new PrivacyController(useCases);
	}

	@Test
	void mapsConsentEndpoints() {
		Privacy.Consent consent = consent();
		when(useCases.listConsents("1")).thenReturn(List.of(consent));
		when(useCases.upsertConsent(eq("1"), any())).thenReturn(new PrivacyUseCases.UpsertConsentResult(consent, true));
		when(useCases.revokeConsent(eq("1"), eq("10"), any())).thenReturn(consent);

		assertThat(controller.listConsents("1")).hasSize(1);
		assertThat(controller.upsertConsent("1", new PrivacyDtos.UpsertConsentRequest(
				"1.0", "AVISO_PRIVACIDAD", "ACEPTADO", LocalDate.now(), "TEST")).getStatusCode().value()).isEqualTo(201);
		assertThat(controller.revokeConsent("1", "10", new PrivacyDtos.RevokeConsentRequest(
				LocalDate.now(), "Retiro")).status()).isEqualTo("ACEPTADO");
		assertThatThrownBy(() -> controller.upsertConsent("1", new PrivacyDtos.UpsertConsentRequest(
				"1.0", "AVISO_PRIVACIDAD", "OTRO", LocalDate.now(), null)))
				.isInstanceOf(com.riwi.evolvia.application.service.AuthExceptions.BadRequestException.class);
	}

	@Test
	void mapsTrainerEndpointsAndAdminReview() {
		Privacy.TrainerConsent trainer = trainer();
		when(useCases.getTrainerConsent("10")).thenReturn(trainer);
		when(useCases.saveTrainerConsent(eq("10"), any())).thenReturn(trainer);
		when(useCases.reviewTrainerConsent(eq("10"), eq("7"), eq("APROBADO"), any())).thenReturn(trainer);

		assertThat(controller.getTrainerConsent("10").estadoRevision()).isEqualTo("APROBADO");
		assertThat(controller.saveTrainerConsent("10", new PrivacyDtos.TrainerConsentRequest(
				"10", true, LocalDate.now(), "https://example.test/cert.pdf")).entrenadorId()).isEqualTo("10");
		assertThat(controller.reviewTrainerConsent("10",
				new PrivacyDtos.TrainerConsentReviewRequest("APROBADO", "Verificado"),
				"ADMIN", "7").estadoRevision()).isEqualTo("APROBADO");

		assertThatThrownBy(() -> controller.saveTrainerConsent("10", new PrivacyDtos.TrainerConsentRequest(
				"11", true, LocalDate.now(), null)))
				.isInstanceOf(com.riwi.evolvia.application.service.AuthExceptions.BadRequestException.class);
		assertThatThrownBy(() -> controller.reviewTrainerConsent("10",
				new PrivacyDtos.TrainerConsentReviewRequest("APROBADO", null), "ENTRENADOR", "7"))
				.isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> controller.reviewTrainerConsent("10",
				new PrivacyDtos.TrainerConsentReviewRequest("APROBADO", null), "ADMIN", null))
				.isInstanceOf(ForbiddenException.class);
	}

	@Test
	void mapsExportAndDeletionEndpoints() {
		Privacy.UserDataExport export = new Privacy.UserDataExport(
				1, Instant.parse("2026-12-22T12:00:00Z"), "profile", List.of(), List.of(), List.of());
		Privacy.DeletionRequest deletion = new Privacy.DeletionRequest(
				1, 1, "PENDIENTE", Instant.parse("2026-12-22T12:00:00Z"), "Motivo", null, null);
		when(useCases.exportUserData("1")).thenReturn(export);
		when(useCases.createDeletionRequest(eq("1"), any(), any())).thenReturn(deletion);
		when(useCases.listDeletionRequests("1")).thenReturn(List.of(deletion));

		assertThat(controller.exportUserData("1").userId()).isEqualTo("1");
		assertThat(controller.createDeletionRequest("1",
				new PrivacyDtos.DeletionRequestCreateRequest("Motivo", null)).getStatusCode().value()).isEqualTo(201);
		assertThat(controller.listDeletionRequests("1")).hasSize(1);
	}

	private Privacy.Consent consent() {
		return new Privacy.Consent(10, 1, "AVISO_PRIVACIDAD", "1.0", true,
				LocalDate.of(2026, 12, 22), Instant.parse("2026-12-22T00:00:00Z"), null);
	}

	private Privacy.TrainerConsent trainer() {
		return new Privacy.TrainerConsent(10, true, Instant.parse("2026-12-22T00:00:00Z"),
				"https://example.test/cert.pdf", "APROBADO", 7,
				Instant.parse("2026-12-23T00:00:00Z"), "Verificado");
	}
}
