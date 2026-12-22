package com.riwi.evolvia.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class Privacy {
	private Privacy() {
	}

	public record Consent(
			Integer id,
			Integer userId,
			String scope,
			String version,
			boolean accepted,
			LocalDate effectiveDate,
			Instant recordedAt,
			LocalDate revokedAt
	) {
	}

	public record TrainerConsent(
			Integer trainerId,
			boolean acceptsDataTreatment,
			Instant consentDate,
			String certificateUrl,
			String reviewStatus,
			Integer reviewedBy,
			Instant reviewDate,
			String reviewReason
	) {
	}

	public record DeletionRequest(
			Integer id,
			Integer userId,
			String status,
			Instant requestedAt,
			String reason,
			Instant resolvedAt,
			String result
	) {
	}

	public record UserDataExport(
			Integer userId,
			Instant generatedAt,
			Object profile,
			List<Object> measurements,
			List<Object> objectives,
			List<Object> sessions
	) {
	}
}
