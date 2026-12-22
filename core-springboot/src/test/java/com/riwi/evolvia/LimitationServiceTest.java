package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.CreateContraindicationCommand;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.CreateLimitationCommand;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.LimitationMutationResult;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.UpdateLimitationCommand;
import com.riwi.evolvia.application.ports.output.ContraindicationRepositoryPort;
import com.riwi.evolvia.application.ports.output.ExerciseRepositoryPort;
import com.riwi.evolvia.application.ports.output.LimitationAuditPort;
import com.riwi.evolvia.application.ports.output.LimitationRepositoryPort;
import com.riwi.evolvia.application.ports.output.RecommendationInvalidationPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.application.service.DomainExceptions.ConflictException;
import com.riwi.evolvia.application.service.DomainExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.DomainExceptions.NotFoundException;
import com.riwi.evolvia.application.service.LimitationService;
import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.LimitationStatus;
import com.riwi.evolvia.domain.SafetyRulesEngine;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class LimitationServiceTest {
	private LimitationRepositoryPort limitationRepository;
	private ExerciseRepositoryPort exerciseRepository;
	private ContraindicationRepositoryPort contraindicationRepository;
	private RecommendationInvalidationPort recommendationInvalidation;
	private LimitationAuditPort auditPort;
	private UserRepositoryPort userRepository;
	private LimitationService service;

	@BeforeEach
	void setUp() {
		limitationRepository = mock(LimitationRepositoryPort.class);
		exerciseRepository = mock(ExerciseRepositoryPort.class);
		contraindicationRepository = mock(ContraindicationRepositoryPort.class);
		recommendationInvalidation = mock(RecommendationInvalidationPort.class);
		auditPort = mock(LimitationAuditPort.class);
		userRepository = mock(UserRepositoryPort.class);
		service = new LimitationService(
				limitationRepository,
				exerciseRepository,
				contraindicationRepository,
				recommendationInvalidation,
				auditPort,
				userRepository,
				new SafetyRulesEngine()
		);
	}

	@Test
	void createLimitationRejectsInvalidActorOwnershipAndInvalidPayload() {
		assertThatThrownBy(() -> service.createLimitation(null, 1, null))
				.isInstanceOf(BadRequestException.class);

		ActorContext athlete1 = new ActorContext(1, UserRole.ATLETA);
		assertThatThrownBy(() -> service.createLimitation(athlete1, 2,
				new CreateLimitationCommand("rodilla", "molestia", "LEVE", null)))
				.isInstanceOf(ForbiddenException.class);
		verify(auditPort).record(eq(1), eq(UserRole.ATLETA), eq(2), eq(null), eq("DENIED_CREATE_LIMITATION"), any());

		when(userRepository.findById(1)).thenReturn(Optional.of(user(1)));
		assertThatThrownBy(() -> service.createLimitation(athlete1, 1, null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createLimitation(athlete1, 1,
				new CreateLimitationCommand("a", "desc", "LEVE", null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createLimitation(athlete1, 1,
				new CreateLimitationCommand("rodilla", "x".repeat(1001), "LEVE", null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createLimitation(athlete1, 1,
				new CreateLimitationCommand("rodilla", "desc", "GRAVE", null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createLimitation(athlete1, 1,
				new CreateLimitationCommand("rodilla", "desc", "LEVE", LocalDate.now().plusDays(1))))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void createAndUpdateLimitationInvalidateUnsafeRecommendationsAndAudit() {
		ActorContext athlete = new ActorContext(1, UserRole.ATLETA);
		when(userRepository.findById(1)).thenReturn(Optional.of(user(1)));

		Limitation saved = new Limitation(10, 1, "rodilla", "dolor", "SEVERA", LimitationStatus.ACTIVA,
				LocalDate.now(), LocalDateTime.now());
		when(limitationRepository.save(any())).thenReturn(saved);
		when(limitationRepository.findByUserId(1)).thenReturn(List.of(saved));
		when(exerciseRepository.findAll()).thenReturn(List.of(
				new Exercise(1, "Puente", "gluteos", "PRINCIPIANTE", null, null),
				new Exercise(3, "Remo", "espalda", "PRINCIPIANTE", null, null)
		));
		when(contraindicationRepository.findByLimitationIds(any())).thenReturn(List.of());
		when(recommendationInvalidation.invalidateUnsafeRecommendations(eq(1), eq(Set.of(3)))).thenReturn(2);

		LimitationMutationResult created = service.createLimitation(
				athlete,
				1,
				new CreateLimitationCommand("rodilla", "dolor", "SEVERA", LocalDate.now())
		);
		assertThat(created.limitation().id()).isEqualTo(10);
		assertThat(created.invalidatedRecommendations()).isEqualTo(2);
		assertThat(created.disclaimer()).isEqualTo(SafetyRulesEngine.SELF_DECLARED_DISCLAIMER);

		when(limitationRepository.findById(10)).thenReturn(Optional.of(saved));
		LimitationMutationResult updated = service.updateLimitation(
				athlete,
				1,
				10,
				new UpdateLimitationCommand(null, "  ", null, "RESUELTA", null)
		);
		assertThat(updated.limitation().id()).isEqualTo(10);
		verify(auditPort).record(eq(1), eq(UserRole.ATLETA), eq(1), eq(10), eq("UPDATE_LIMITATION"), any());
	}

	@Test
	void updateAndListHandleNotFoundBadRequestAndForbidden() {
		ActorContext athlete = new ActorContext(1, UserRole.ATLETA);
		when(userRepository.findById(1)).thenReturn(Optional.of(user(1)));

		assertThatThrownBy(() -> service.updateLimitation(athlete, 1, 99,
				new UpdateLimitationCommand(null, null, null, null, null)))
				.isInstanceOf(BadRequestException.class);

		when(limitationRepository.findById(99)).thenReturn(Optional.empty());
		assertThatThrownBy(() -> service.updateLimitation(athlete, 1, 99,
				new UpdateLimitationCommand(null, null, "MODERADA", null, null)))
				.isInstanceOf(NotFoundException.class);

		assertThatThrownBy(() -> service.listLimitations(athlete, 1, "DESCONOCIDO"))
				.isInstanceOf(BadRequestException.class);

		assertThatThrownBy(() -> service.listLimitations(athlete, 2, "ACTIVA"))
				.isInstanceOf(ForbiddenException.class);
	}

	@Test
	void contraindicationChecksRolesExistenceAndDuplicates() {
		ActorContext athlete = new ActorContext(1, UserRole.ATLETA);
		ActorContext coach = new ActorContext(2, UserRole.ENTRENADOR);

		assertThatThrownBy(() -> service.createContraindication(athlete, new CreateContraindicationCommand(1, 1, "motivo")))
				.isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> service.listContraindications(athlete, null, null))
				.isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> service.createContraindication(coach, new CreateContraindicationCommand(1, 1, "ab")))
				.isInstanceOf(BadRequestException.class);

		when(exerciseRepository.findById(1)).thenReturn(Optional.of(new Exercise(1, "Puente", "gluteos", "PRINCIPIANTE", null, null)));
		when(limitationRepository.findById(1)).thenReturn(Optional.of(
				new Limitation(1, 1, "rodilla", "desc", "LEVE", LimitationStatus.ACTIVA, LocalDate.now(), LocalDateTime.now())));
		when(contraindicationRepository.existsByExerciseIdAndLimitationId(1, 1)).thenReturn(true);

		assertThatThrownBy(() -> service.createContraindication(coach, new CreateContraindicationCommand(1, 1, "riesgo articular")))
				.isInstanceOf(ConflictException.class);

		when(contraindicationRepository.existsByExerciseIdAndLimitationId(1, 1)).thenReturn(false);
		when(contraindicationRepository.save(any())).thenReturn(new Contraindication(5, 1, 1, "riesgo articular"));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of());
		when(exerciseRepository.findAll()).thenReturn(List.of());
		when(recommendationInvalidation.invalidateUnsafeRecommendations(anyInt(), any())).thenReturn(0);

		Contraindication saved = service.createContraindication(coach, new CreateContraindicationCommand(1, 1, "riesgo articular"));
		assertThat(saved.id()).isEqualTo(5);
	}

	private User user(Integer id) {
		return new User(id, "Atleta", "a@test.com", "hash", UserRole.ATLETA, true, LocalDate.of(1995, 1, 1), "M", LocalDate.now());
	}
}
