package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.riwi.evolvia.application.ports.input.PrivacyUseCases;
import com.riwi.evolvia.application.ports.output.ObjectiveRepositoryPort;
import com.riwi.evolvia.application.ports.output.PhysicalProfileRepositoryPort;
import com.riwi.evolvia.application.ports.output.PrivacyRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.ProfileExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.PrivacyService;
import com.riwi.evolvia.domain.Objective;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.domain.Privacy;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PrivacyServiceUnitTests {
	private InMemoryPrivacy privacy;
	private PrivacyService service;

	@BeforeEach
	void setUp() {
		privacy = new InMemoryPrivacy();
		Map<Integer, User> users = new HashMap<>();
		users.put(1, new User(1, "Laura", "laura@test.dev", "hash", UserRole.ATLETA, true, null, null, LocalDate.now()));
		UserRepositoryPort userPort = new InMemoryUsers(users);
		service = new PrivacyService(privacy, userPort, new EmptyPhysicalProfiles(), new EmptyObjectives());
		privacy.trainers.add(10);
	}

	@Test
	void upsertAndRevokeGeneralConsent() {
		var upsert = service.upsertConsent("1", new PrivacyUseCases.ConsentCommand(
				"AVISO_PRIVACIDAD",
				"1.0",
				true,
				LocalDate.of(2026, 12, 22),
				"ONBOARDING"
		));

		assertThat(upsert.created()).isTrue();
		Privacy.Consent revoked = service.revokeConsent("1", String.valueOf(upsert.consent().id()), LocalDate.of(2026, 12, 23));
		assertThat(revoked.accepted()).isFalse();
		assertThat(revoked.revokedAt()).isEqualTo(LocalDate.of(2026, 12, 23));
	}

	@Test
	void trainerConsentIsIndependentAndReviewTracksAdmin() {
		Privacy.TrainerConsent saved = service.saveTrainerConsent(
				"10",
				new PrivacyUseCases.TrainerConsentCommand(true, LocalDate.of(2026, 12, 22), "https://example.test/cert.pdf")
		);
		assertThat(saved.reviewStatus()).isEqualTo("PENDIENTE");

		Privacy.TrainerConsent reviewed = service.reviewTrainerConsent("10", "7", "APROBADO", "Verificado");
		assertThat(reviewed.reviewStatus()).isEqualTo("APROBADO");
		assertThat(reviewed.reviewedBy()).isEqualTo(7);
		assertThat(reviewed.reviewReason()).isEqualTo("Verificado");
	}

	@Test
	void duplicateActiveDeletionRequestIsRejected() {
		service.createDeletionRequest("1", "Eliminar", Instant.parse("2026-12-22T12:00:00Z"));
		assertThatThrownBy(() -> service.createDeletionRequest("1", "Eliminar otra vez", null))
				.isInstanceOf(com.riwi.evolvia.application.service.AuthExceptions.ConflictException.class);
	}

	private static class InMemoryUsers implements UserRepositoryPort {
		private final Map<Integer, User> users;

		private InMemoryUsers(Map<Integer, User> users) {
			this.users = users;
		}

		public Optional<User> findByEmail(String email) { return users.values().stream().filter(user -> user.email().equals(email)).findFirst(); }
		public Optional<User> findById(Integer id) { return Optional.ofNullable(users.get(id)); }
		public boolean existsByEmail(String email) { return users.values().stream().anyMatch(user -> user.email().equals(email)); }
		public User save(User user) { users.put(user.id(), user); return user; }
	}

	private static class EmptyPhysicalProfiles implements PhysicalProfileRepositoryPort {
		public Optional<PhysicalProfile> findByUserId(Integer userId) { return Optional.empty(); }
		public PhysicalProfile save(PhysicalProfile profile) { return profile; }
	}

	private static class EmptyObjectives implements ObjectiveRepositoryPort {
		public List<Objective> findByUserId(Integer userId) { return List.of(); }
		public Optional<Objective> findById(Integer id) { return Optional.empty(); }
		public Objective save(Objective objective) { return objective; }
		public void deleteById(Integer id) { }
	}

	private static class InMemoryPrivacy implements PrivacyRepositoryPort {
		private final Map<Integer, Privacy.Consent> consents = new HashMap<>();
		private final Map<Integer, Privacy.TrainerConsent> trainerConsents = new HashMap<>();
		private final List<Privacy.DeletionRequest> deletions = new ArrayList<>();
		private final List<Integer> trainers = new ArrayList<>();
		private int nextConsentId = 1;
		private int nextDeletionId = 1;

		public List<Privacy.Consent> findConsentsByUserId(Integer userId) {
			return consents.values().stream().filter(consent -> consent.userId().equals(userId)).toList();
		}
		public Optional<Privacy.Consent> findConsent(Integer userId, String scope, String version) {
			return consents.values().stream().filter(consent -> consent.userId().equals(userId)
					&& consent.scope().equals(scope) && consent.version().equals(version)).findFirst();
		}
		public Optional<Privacy.Consent> findConsentById(Integer id) { return Optional.ofNullable(consents.get(id)); }
		public Privacy.Consent saveConsent(Privacy.Consent consent) {
			Integer id = consent.id() == null ? nextConsentId++ : consent.id();
			Privacy.Consent saved = new Privacy.Consent(id, consent.userId(), consent.scope(), consent.version(), consent.accepted(),
					consent.effectiveDate(), consent.recordedAt(), consent.revokedAt());
			consents.put(id, saved);
			return saved;
		}
		public Optional<Privacy.TrainerConsent> findTrainerConsent(Integer trainerId) { return Optional.ofNullable(trainerConsents.get(trainerId)); }
		public boolean trainerExists(Integer trainerId) { return trainers.contains(trainerId); }
		public Privacy.TrainerConsent saveTrainerConsent(Privacy.TrainerConsent consent) {
			trainerConsents.put(consent.trainerId(), consent);
			return consent;
		}
		public Privacy.DeletionRequest saveDeletionRequest(Privacy.DeletionRequest request) {
			Integer id = request.id() == null ? nextDeletionId++ : request.id();
			Privacy.DeletionRequest saved = new Privacy.DeletionRequest(id, request.userId(), request.status(), request.requestedAt(),
					request.reason(), request.resolvedAt(), request.result());
			deletions.add(saved);
			return saved;
		}
		public List<Privacy.DeletionRequest> findDeletionRequestsByUserId(Integer userId) {
			return deletions.stream().filter(request -> request.userId().equals(userId)).toList();
		}
		public boolean hasActiveDeletionRequest(Integer userId) {
			return deletions.stream().anyMatch(request -> request.userId().equals(userId)
					&& ("PENDIENTE".equals(request.status()) || "EN_PROCESO".equals(request.status())));
		}
	}
}
