package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.riwi.evolvia.application.ports.input.ProfileUseCases.ObjectiveCommand;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.OnboardingCommand;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.PersonalDataCommand;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.PhysicalProfileCommand;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.ProfileAggregate;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.UpdateProfileCommand;
import com.riwi.evolvia.application.ports.output.ObjectiveRepositoryPort;
import com.riwi.evolvia.application.ports.output.PhysicalProfileRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.AuthExceptions.BadRequestException;
import com.riwi.evolvia.application.service.ProfileExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.ProfileExceptions.NotFoundException;
import com.riwi.evolvia.application.service.ProfileService;
import com.riwi.evolvia.domain.Objective;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ProfileServiceUnitTests {

	private InMemoryUsers users;
	private InMemoryPhysicalProfiles physicalProfiles;
	private InMemoryObjectives objectives;
	private ProfileService service;

	@BeforeEach
	void setUp() {
		users = new InMemoryUsers();
		physicalProfiles = new InMemoryPhysicalProfiles();
		objectives = new InMemoryObjectives();
		service = new ProfileService(users, physicalProfiles, objectives);

		users.save(new User(1, "Laura Gómez", "laura@test.dev", "$2a$hash", UserRole.ATLETA, true, null, null, LocalDate.now()));
		users.save(new User(2, "Carlos Pérez", "carlos@test.dev", "$2a$hash", UserRole.ATLETA, true, null, null, LocalDate.now()));
	}

	@Test
	void completeOnboardingSeparatesPersonalPhysicalAndObjectiveData() {
		ProfileAggregate aggregate = service.completeOnboarding(
				"1",
				new OnboardingCommand(
						new PersonalDataCommand("Laura Gómez", LocalDate.of(1998, 5, 10), "Femenino"),
						new PhysicalProfileCommand(165.456, 68.234, "moderada", "Asma controlada"),
						new ObjectiveCommand("GANAR_MASA", 72.0, LocalDate.now().plusMonths(3), null),
						true
				)
		);

		assertThat(aggregate.onboardingCompleted()).isTrue();
		assertThat(aggregate.user().gender()).isEqualTo("Femenino");
		assertThat(aggregate.user().birthDate()).isEqualTo(LocalDate.of(1998, 5, 10));
		assertThat(aggregate.physicalProfile().heightCm()).isEqualTo(165.46);
		assertThat(aggregate.physicalProfile().weightKg()).isEqualTo(68.23);
		assertThat(aggregate.physicalProfile().activityLevel()).isEqualTo("MODERADA");
		assertThat(aggregate.physicalProfile().medicalConditions()).isEqualTo("Asma controlada");
		assertThat(aggregate.objectives()).hasSize(1);
		assertThat(aggregate.objectives().getFirst().status()).isEqualTo("ACTIVO");
	}

	@Test
	void rejectsMissingConsentInvalidRangesAndPastDeadlines() {
		OnboardingCommand noConsent = new OnboardingCommand(
				new PersonalDataCommand("Laura", LocalDate.of(1998, 5, 10), null),
				new PhysicalProfileCommand(165.0, 68.0, "MODERADA", null),
				new ObjectiveCommand("PERDER_GRASA", 62.0, LocalDate.now().plusDays(30), null),
				false
		);
		assertThatThrownBy(() -> service.completeOnboarding("1", noConsent))
				.isInstanceOf(BadRequestException.class)
				.hasMessageContaining("consentimiento");

		OnboardingCommand badHeight = new OnboardingCommand(
				new PersonalDataCommand("Laura", LocalDate.of(1998, 5, 10), null),
				new PhysicalProfileCommand(20.0, 68.0, "MODERADA", null),
				new ObjectiveCommand("PERDER_GRASA", 62.0, null, null),
				true
		);
		assertThatThrownBy(() -> service.completeOnboarding("1", badHeight))
				.isInstanceOf(BadRequestException.class)
				.hasMessageContaining("estatura");

		// Valida inclusión clínica: talla corta (ej. 70 cm y 18 kg) es aceptada
		ProfileAggregate shortStature = service.completeOnboarding(
				"2",
				new OnboardingCommand(
						new PersonalDataCommand("Carlos Pérez", LocalDate.of(1995, 4, 12), null),
						new PhysicalProfileCommand(70.0, 18.0, "LIGERA", null),
						new ObjectiveCommand("GANAR_FUERZA", null, null, null),
						true
				)
		);
		assertThat(shortStature.physicalProfile().heightCm()).isEqualTo(70.0);
		assertThat(shortStature.physicalProfile().weightKg()).isEqualTo(18.0);

		OnboardingCommand pastDeadline = new OnboardingCommand(
				new PersonalDataCommand("Laura", LocalDate.of(1998, 5, 10), null),
				new PhysicalProfileCommand(165.0, 68.0, "MODERADA", null),
				new ObjectiveCommand("PERDER_GRASA", 62.0, LocalDate.now().minusDays(1), null),
				true
		);
		assertThatThrownBy(() -> service.completeOnboarding("1", pastDeadline))
				.isInstanceOf(BadRequestException.class)
				.hasMessageContaining("fecha límite");
	}

	@Test
	void enforcesOwnershipOnObjectiveUpdateAndDeleteAndAllowsProfileEdits() {
		Objective created = service.createObjective(
				"1",
				new ObjectiveCommand("Correr 10K", 10.0, LocalDate.now().plusMonths(2), null)
		);

		assertThatThrownBy(() -> service.updateObjective(
				"2",
				String.valueOf(created.id()),
				new ObjectiveCommand("Objetivo ajeno", 5.0, null, "PAUSADO")
		)).isInstanceOf(ForbiddenException.class);

		assertThatThrownBy(() -> service.deleteObjective("2", String.valueOf(created.id())))
				.isInstanceOf(ForbiddenException.class);

		Objective updated = service.updateObjective(
				"1",
				String.valueOf(created.id()),
				new ObjectiveCommand("MEJORAR_RESISTENCIA", 10.0, null, "COMPLETADO")
		);
		assertThat(updated.status()).isEqualTo("COMPLETADO");

		ProfileAggregate edited = service.updateProfile(
				"1",
				new UpdateProfileCommand(
						new PersonalDataCommand("Laura Editada", LocalDate.of(1998, 5, 10), "Femenino"),
						new PhysicalProfileCommand(166.0, 67.0, "ACTIVA", null)
				)
		);
		assertThat(edited.user().name()).isEqualTo("Laura Editada");
		assertThat(edited.physicalProfile().activityLevel()).isEqualTo("ACTIVA");

		service.deleteObjective("1", String.valueOf(created.id()));
		assertThatThrownBy(() -> service.deleteObjective("1", String.valueOf(created.id())))
				.isInstanceOf(NotFoundException.class);
	}

	private static class InMemoryUsers implements UserRepositoryPort {
		private final Map<Integer, User> store = new HashMap<>();

		@Override
		public Optional<User> findByEmail(String email) {
			return store.values().stream().filter(u -> u.email().equals(email)).findFirst();
		}

		@Override
		public Optional<User> findById(Integer id) {
			return Optional.ofNullable(store.get(id));
		}

		@Override
		public boolean existsByEmail(String email) {
			return findByEmail(email).isPresent();
		}

		@Override
		public User save(User user) {
			store.put(user.id(), user);
			return user;
		}
	}

	private static class InMemoryPhysicalProfiles implements PhysicalProfileRepositoryPort {
		private final Map<Integer, PhysicalProfile> byUser = new HashMap<>();
		private final AtomicInteger seq = new AtomicInteger(10);

		@Override
		public Optional<PhysicalProfile> findByUserId(Integer userId) {
			return Optional.ofNullable(byUser.get(userId));
		}

		@Override
		public PhysicalProfile save(PhysicalProfile profile) {
			int id = profile.id() != null ? profile.id() : seq.incrementAndGet();
			PhysicalProfile saved = new PhysicalProfile(
					id,
					profile.userId(),
					profile.heightCm(),
					profile.weightKg(),
					profile.activityLevel(),
					profile.medicalConditions()
			);
			byUser.put(profile.userId(), saved);
			return saved;
		}
	}

	private static class InMemoryObjectives implements ObjectiveRepositoryPort {
		private final Map<Integer, Objective> store = new HashMap<>();
		private final AtomicInteger seq = new AtomicInteger(100);

		@Override
		public List<Objective> findByUserId(Integer userId) {
			return store.values().stream().filter(o -> o.userId().equals(userId)).toList();
		}

		@Override
		public Optional<Objective> findById(Integer id) {
			return Optional.ofNullable(store.get(id));
		}

		@Override
		public Objective save(Objective objective) {
			int id = objective.id() != null ? objective.id() : seq.incrementAndGet();
			Objective saved = new Objective(
					id,
					objective.userId(),
					objective.type(),
					objective.targetValue(),
					objective.deadline(),
					objective.status()
			);
			store.put(id, saved);
			return saved;
		}

		@Override
		public void deleteById(Integer id) {
			store.remove(id);
		}
	}
}

