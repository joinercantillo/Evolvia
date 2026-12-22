package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.Privacy;
import java.util.List;
import java.util.Optional;

public interface PrivacyRepositoryPort {
	List<Privacy.Consent> findConsentsByUserId(Integer userId);

	Optional<Privacy.Consent> findConsent(Integer userId, String scope, String version);

	Optional<Privacy.Consent> findConsentById(Integer id);

	Privacy.Consent saveConsent(Privacy.Consent consent);

	Optional<Privacy.TrainerConsent> findTrainerConsent(Integer trainerId);

	boolean trainerExists(Integer trainerId);

	Privacy.TrainerConsent saveTrainerConsent(Privacy.TrainerConsent consent);

	Privacy.DeletionRequest saveDeletionRequest(Privacy.DeletionRequest request);

	List<Privacy.DeletionRequest> findDeletionRequestsByUserId(Integer userId);

	boolean hasActiveDeletionRequest(Integer userId);
}
