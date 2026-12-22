package com.riwi.evolvia.infrastructure.web.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class PrivacyDtos {
	private PrivacyDtos() {
	}

	public record UpsertConsentRequest(
			@NotBlank String version,
			@NotBlank String scope,
			@NotBlank String status,
			@NotNull LocalDate effectiveDate,
			String source
	) {
	}

	public record ConsentResponse(
			String id,
			String userId,
			String version,
			String scope,
			String status,
			LocalDate effectiveDate,
			Instant recordedAt,
			String source
	) {
	}

	public record RevokeConsentRequest(LocalDate effectiveDate, String reason) {
	}

	public record TrainerConsentRequest(
			@JsonProperty("entrenador_id") @NotBlank String entrenadorId,
			@JsonProperty("acepta_tratamiento_datos") @NotNull Boolean aceptaTratamientoDatos,
			@JsonProperty("fecha_consentimiento") @NotNull LocalDate fechaConsentimiento,
			@JsonProperty("url_certificado") String urlCertificado
	) {
	}

	public record TrainerConsentResponse(
			@JsonProperty("entrenador_id") String entrenadorId,
			@JsonProperty("acepta_tratamiento_datos") boolean aceptaTratamientoDatos,
			@JsonProperty("fecha_consentimiento") LocalDate fechaConsentimiento,
			@JsonProperty("url_certificado") String urlCertificado,
			@JsonProperty("estado_revision") String estadoRevision,
			Revision revision
	) {
	}

	public record Revision(
			@JsonProperty("revisado_por") String revisadoPor,
			@JsonProperty("fecha_revision") Instant fechaRevision,
			String motivo
	) {
	}

	public record TrainerConsentReviewRequest(
			@JsonProperty("estado_revision") @NotBlank String estadoRevision,
			String motivo
	) {
	}

	public record UserDataExportResponse(
			String userId,
			Instant generatedAt,
			Object profile,
			List<Object> measurements,
			List<Object> objectives,
			List<Object> sessions
	) {
	}

	public record DeletionRequestCreateRequest(String reason, Instant requestedAt) {
	}

	public record DeletionRequestResponse(
			String id,
			String userId,
			String status,
			Instant requestedAt,
			String reason,
			Instant completedAt,
			Object result,
			String actor
	) {
	}
}
