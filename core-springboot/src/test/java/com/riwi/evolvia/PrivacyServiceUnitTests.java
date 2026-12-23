package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.riwi.evolvia.application.ports.input.PrivacyUseCases;
import com.riwi.evolvia.application.ports.output.ObjectiveRepositoryPort;
import com.riwi.evolvia.application.ports.output.PhysicalProfileRepositoryPort;
import com.riwi.evolvia.application.ports.output.PrivacyRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.AuthExceptions.BadRequestException;
import com.riwi.evolvia.application.service.AuthExceptions.ConflictException;
import com.riwi.evolvia.application.service.PrivacyService;
import com.riwi.evolvia.application.service.ProfileExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.ProfileExceptions.NotFoundException;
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
	private InMemoryUsers users;
	private InMemoryPhysicalProfiles physicalProfiles;
	private InMemoryObjectives objectives;
	private PrivacyService service;

	@BeforeEach
	void setUp() {
		privacy = new InMemoryPrivacy();
		users = new InMemoryUsers();
		physicalProfiles = new InMemoryPhysicalProfiles();
		objectives = new InMemoryObjectives();
		users.save(new User(1, "Laura", "laura@test.dev", "hash", UserRole.ATLETA, true,
				LocalDate.of(1998, 5, 10), "Femenino", LocalDate.now()));
		privacy.trainers.add(10);
		service = new PrivacyService(privacy, users, physicalProfiles, objectives);
	}

	@Test
	void listsCreatesUpdatesAndRevokesGeneralConsent() {
		var created = service.upsertConsent("1", consentCommand("1.0", "AVISO_PRIVACIDAD", true));
		assertThat(created.created()).isTrue();
		assertThat(service.listConsents("1")).hasSize(1);

		var updated = service.upsertConsent("1", consentCommand("1.0", "AVISO_PRIVACIDAD", false));
		assertThat(updated.created()).isFalse();
		assertThat(updated.consent().accepted()).isFalse();

		Privacy.Consent revoked = service.revokeConsent("1", String.valueOf(created.consent().id()), LocalDate.of(2026, 12, 23));
		assertThat(revoked.accepted()).isFalse();
		assertThat(revoked.revokedAt()).isEqualTo(LocalDate.of(2026, 12, 23));
	}

	@Test
	void validatesConsentAndUserIdentity() {
		assertThatThrownBy(() -> service.upsertConsent("1", new PrivacyUseCases.ConsentCommand(
				"DESCONOCIDO", "1.0", true, LocalDate.now(), null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.upsertConsent("1", new PrivacyUseCases.ConsentCommand(
				"AVISO_PRIVACIDAD", "", true, LocalDate.now(), null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.upsertConsent("1", new PrivacyUseCases.ConsentCommand(
				"AVISO_PRIVACIDAD", "1.0", true, null, null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listConsents("x")).isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listConsents("999")).isInstanceOf(NotFoundException.class);
	}

	@Test
	void revokeValidatesConsentOwnershipAndIdentifiers() {
		var created = service.upsertConsent("1", consentCommand("1.0", "DATOS_SENSIBLES", true));
		assertThatThrownBy(() -> service.revokeConsent("1", "invalid", LocalDate.now()))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.revokeConsent("1", "999", LocalDate.now()))
				.isInstanceOf(NotFoundException.class);

		users.save(new User(2, "Otro", "otro@test.dev", "hash", UserRole.ATLETA, true,
				null, null, LocalDate.now()));
		Privacy.Consent consent = created.consent();
		privacy.consents.put(consent.id(), consent);
		assertThatThrownBy(() -> service.revokeConsent("2", String.valueOf(consent.id()), LocalDate.now()))
				.isInstanceOf(ForbiddenException.class);
	}

	@Test
	void trainerConsentCreateGetAndUpdateKeepPENDING() {
		var created = service.saveTrainerConsent("10", new PrivacyUseCases.TrainerConsentCommand(
				true, LocalDate.of(2026, 12, 22), "https://example.test/cert.pdf"));
		assertThat(created.reviewStatus()).isEqualTo("PENDIENTE");
		assertThat(service.getTrainerConsent("10").trainerId()).isEqualTo(10);

		var updated = service.saveTrainerConsent("10", new PrivacyUseCases.TrainerConsentCommand(
				false, LocalDate.of(2026, 12, 23), "https://example.test/cert-2.pdf"));
		assertThat(updated.acceptsDataTreatment()).isFalse();

		assertThatThrownBy(() -> service.saveTrainerConsent("10", new PrivacyUseCases.TrainerConsentCommand(
				true, LocalDate.now(), "http://example.test/cert.pdf")))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void trainerConsentValidatesTrainerAndIdentifiers() {
		assertThatThrownBy(() -> service.getTrainerConsent("x")).isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.getTrainerConsent("11")).isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> service.saveTrainerConsent("11", new PrivacyUseCases.TrainerConsentCommand(
				true, LocalDate.now(), null))).isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> service.saveTrainerConsent("10", null))
				.isInstanceOf(NullPointerException.class);
	}

	@Test
	void trainerReviewSupportsApprovedAndRejectedAndTracksAdmin() {
		service.saveTrainerConsent("10", new PrivacyUseCases.TrainerConsentCommand(
				true, LocalDate.of(2026, 12, 22), null));

		Privacy.TrainerConsent approved = service.reviewTrainerConsent("10", "7", "APROBADO", "Verificado");
		assertThat(approved.reviewStatus()).isEqualTo("APROBADO");
		assertThat(approved.reviewedBy()).isEqualTo(7);
		assertThat(approved.reviewReason()).isEqualTo("Verificado");

		privacy.trainerConsents.put(10, new Privacy.TrainerConsent(10, true,
				Instant.parse("2026-12-22T00:00:00Z"), null, "PENDIENTE", null, null, null));
		Privacy.TrainerConsent rejected = service.reviewTrainerConsent("10", "8", "RECHAZADO", "Documento inválido");
		assertThat(rejected.reviewStatus()).isEqualTo("RECHAZADO");
		assertThat(rejected.reviewedBy()).isEqualTo(8);

		assertThatThrownBy(() -> service.reviewTrainerConsent("10", "7", "PENDIENTE", null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.reviewTrainerConsent("10", "7", "OTRO", null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.reviewTrainerConsent("10", "x", "APROBADO", null))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void trainerReviewRejectsNonPendingTransitionAndMissingResources() {
		assertThatThrownBy(() -> service.reviewTrainerConsent("11", "7", "APROBADO", null))
				.isInstanceOf(NotFoundException.class);
		privacy.trainers.add(12);
		assertThatThrownBy(() -> service.reviewTrainerConsent("12", "7", "APROBADO", null))
				.isInstanceOf(NotFoundException.class);
		service.saveTrainerConsent("10", new PrivacyUseCases.TrainerConsentCommand(
				true, LocalDate.now(), null));
		service.reviewTrainerConsent("10", "7", "APROBADO", null);
		assertThatThrownBy(() -> service.reviewTrainerConsent("10", "7", "RECHAZADO", null))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void exportsAvailableUserDataWithoutSecrets() {
		physicalProfiles.profile = new PhysicalProfile(5, 1, 165.0, 68.0, "MODERADA", "Asma");
		objectives.objectives = List.of(new Objective(9, 1, "GANAR_MASA", 72.0,
				LocalDate.of(2027, 3, 15), "ACTIVO"));

		Privacy.UserDataExport export = service.exportUserData("1");
		assertThat(export.profile()).isInstanceOf(Map.class);
		assertThat(export.objectives()).hasSize(1);
		assertThat(export.measurements()).isEmpty();
		assertThat(export.sessions()).isEmpty();
		assertThat(export.profile().toString()).doesNotContain("hash");
	}

	@Test
	void deletionRequestsAreCreatedListedAndDeduplicated() {
		Privacy.DeletionRequest created = service.createDeletionRequest(
				"1", "Eliminar", Instant.parse("2026-12-22T12:00:00Z"));
		assertThat(created.status()).isEqualTo("PENDIENTE");
		assertThat(service.listDeletionRequests("1")).hasSize(1);
		assertThatThrownBy(() -> service.createDeletionRequest("1", "Otro", null))
				.isInstanceOf(ConflictException.class);

		privacy.deletions.clear();
		Privacy.DeletionRequest defaultDate = service.createDeletionRequest("1", "No", null);
		assertThat(defaultDate.requestedAt()).isNotNull();
	}

	private PrivacyUseCases.ConsentCommand consentCommand(String version, String scope, boolean accepted) {
		return new PrivacyUseCases.ConsentCommand(scope, version, accepted, LocalDate.of(2026, 12, 22), "TEST");
	}

	private static class InMemoryUsers implements UserRepositoryPort {
		private final Map<Integer, User> users = new HashMap<>();
		public Optional<User> findByEmail(String email) { return users.values().stream().filter(u -> u.email().equals(email)).findFirst(); }
		public Optional<User> findById(Integer id) { return Optional.ofNullable(users.get(id)); }
		public boolean existsByEmail(String email) { return users.values().stream().anyMatch(u -> u.email().equals(email)); }
		public User save(User user) {
			users.put(user.id(), user);
			return user;
		}
	}

	private static class InMemoryPhysicalProfiles implements PhysicalProfileRepositoryPort {
		private PhysicalProfile profile;
		public Optional<PhysicalProfile> findByUserId(Integer userId) { return Optional.ofNullable(profile); }
		public PhysicalProfile save(PhysicalProfile profile) {
			this.profile = profile;
			return profile;
		}
	}

	private static class InMemoryObjectives implements ObjectiveRepositoryPort {
		private List<Objective> objectives = List.of();
		public List<Objective> findByUserId(Integer userId) { return objectives; }
		public Optional<Objective> findById(Integer id) { return objectives.stream().filter(o -> o.id().equals(id)).findFirst(); }
		public Objective save(Objective objective) {
			objectives = List.of(objective);
			return objective;
		}
		public void deleteById(Integer id) { objectives = List.of(); }
	}

	private static class InMemoryPrivacy implements PrivacyRepositoryPort {
		private final Map<Integer, Privacy.Consent> consents = new HashMap<>();
		private final Map<Integer, Privacy.TrainerConsent> trainerConsents = new HashMap<>();
		private final List<Privacy.DeletionRequest> deletions = new ArrayList<>();
		private final List<Integer> trainers = new ArrayList<>();
		private int nextConsentId = 1;
		private int nextDeletionId = 1;

		public List<Privacy.Consent> findConsentsByUserId(Integer userId) {
			return consents.values().stream().filter(c -> c.userId().equals(userId)).toList();
		}
		public Optional<Privacy.Consent> findConsent(Integer userId, String scope, String version) {
			return consents.values().stream().filter(c -> c.userId().equals(userId)
					&& c.scope().equals(scope) && c.version().equals(version)).findFirst();
		}
		public Optional<Privacy.Consent> findConsentById(Integer id) { return Optional.ofNullable(consents.get(id)); }
		public Privacy.Consent saveConsent(Privacy.Consent consent) {
			int id = consent.id() == null ? nextConsentId++ : consent.id();
			Privacy.Consent saved = new Privacy.Consent(id, consent.userId(), consent.scope(), consent.version(),
					consent.accepted(), consent.effectiveDate(), consent.recordedAt(), consent.revokedAt());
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
			int id = request.id() == null ? nextDeletionId++ : request.id();
			Privacy.DeletionRequest saved = new Privacy.DeletionRequest(id, request.userId(), request.status(),
					request.requestedAt(), request.reason(), request.resolvedAt(), request.result());
			deletions.add(saved);
			return saved;
		}
		public List<Privacy.DeletionRequest> findDeletionRequestsByUserId(Integer userId) { return List.copyOf(deletions); }
		public boolean hasActiveDeletionRequest(Integer userId) {
			return deletions.stream().anyMatch(r -> r.userId().equals(userId)
					&& ("PENDIENTE".equals(r.status()) || "EN_PROCESO".equals(r.status())));
		}
	}
}
