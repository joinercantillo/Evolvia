package com.riwi.evolvia.application.ports.input;

import com.riwi.evolvia.domain.Privacy;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public interface PrivacyUseCases {
	List<Privacy.Consent> listConsents(String userId);

	UpsertConsentResult upsertConsent(String userId, ConsentCommand command);

	Privacy.Consent revokeConsent(String userId, String consentId, LocalDate effectiveDate);

	Privacy.TrainerConsent getTrainerConsent(String trainerId);

	Privacy.TrainerConsent saveTrainerConsent(String trainerId, TrainerConsentCommand command);

	Privacy.TrainerConsent reviewTrainerConsent(String trainerId, String reviewerId, String status, String reason);

	Privacy.UserDataExport exportUserData(String userId);

	Privacy.DeletionRequest createDeletionRequest(String userId, String reason, Instant requestedAt);

	List<Privacy.DeletionRequest> listDeletionRequests(String userId);

	record ConsentCommand(String scope, String version, boolean accepted, LocalDate effectiveDate, String source) {
	}

	record UpsertConsentResult(Privacy.Consent consent, boolean created) {
	}

	record TrainerConsentCommand(boolean acceptsDataTreatment, LocalDate consentDate, String certificateUrl) {
	}
}
