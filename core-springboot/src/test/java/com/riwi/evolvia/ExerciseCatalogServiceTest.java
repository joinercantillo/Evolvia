package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.application.ports.output.ContraindicationRepositoryPort;
import com.riwi.evolvia.application.ports.output.ExerciseRepositoryPort;
import com.riwi.evolvia.application.ports.output.LimitationAuditPort;
import com.riwi.evolvia.application.ports.output.LimitationRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.application.service.DomainExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.DomainExceptions.NotFoundException;
import com.riwi.evolvia.application.service.ExerciseCatalogService;
import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.ExerciseCatalogModels.EligibilityStatus;
import com.riwi.evolvia.domain.ExerciseCatalogModels.EnvironmentAlternatives;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogPage;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogQuery;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseDetail;
import com.riwi.evolvia.domain.ExerciseEnvironment;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.LimitationStatus;
import com.riwi.evolvia.domain.SafetyRulesEngine;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ExerciseCatalogServiceTest {
	private ExerciseRepositoryPort exerciseRepository;
	private LimitationRepositoryPort limitationRepository;
	private ContraindicationRepositoryPort contraindicationRepository;
	private UserRepositoryPort userRepository;
	private LimitationAuditPort auditPort;
	private ExerciseCatalogService service;

	private final User athlete = new User(
			1, "Atleta Demo", "atleta@test.local", "hash", UserRole.ATLETA, true,
			LocalDate.of(1998, 5, 14), "M", LocalDate.of(2026, 1, 10)
	);

	private final List<Exercise> catalog = List.of(
			new Exercise(1, "Puente de glúteo", "gluteos", "PRINCIPIANTE", "Bajo impacto", "Elevar cadera",
					"COLCHONETA", "CASA_SIN_EQUIPO", "/exercises/puente.svg", "IMAGEN",
					"Ilustración puente", "EvolvIA", "CC BY 4.0"),
			new Exercise(2, "Sentadilla con salto", "piernas", "AVANZADO", "Pliométrico", "Aterrizar suave",
					"SIN_EQUIPO", "CASA_SIN_EQUIPO", "/exercises/salto.svg", "IMAGEN",
					"Ilustración salto", "EvolvIA", "CC BY 4.0"),
			new Exercise(4, "Prensa de piernas", "piernas", "INTERMEDIO", "Empuje guiado", "No bloquear rodillas",
					"MAQUINA", "GIMNASIO", "/exercises/prensa.svg", "IMAGEN",
					"Ilustración prensa", "EvolvIA", "CC BY 4.0"),
			new Exercise(10, "Sentadilla asistida a silla", "piernas", "PRINCIPIANTE", "Rango controlado",
					"Tocar suavemente la silla", "SIN_EQUIPO", "CASA_SIN_EQUIPO", "/exercises/silla.svg",
					"IMAGEN", "Ilustración silla", "EvolvIA", "CC BY 4.0"),
			new Exercise(11, "Extensión de rodilla con banda", "piernas", "PRINCIPIANTE", "Banda elástica",
					"Extender suavemente", "BANDA_ELASTICA", "CASA_CON_EQUIPO", null, null,
					null, "EvolvIA", "CC BY 4.0")
	);

	@BeforeEach
	void setUp() {
		exerciseRepository = mock(ExerciseRepositoryPort.class);
		limitationRepository = mock(LimitationRepositoryPort.class);
		contraindicationRepository = mock(ContraindicationRepositoryPort.class);
		userRepository = mock(UserRepositoryPort.class);
		auditPort = mock(LimitationAuditPort.class);
		service = new ExerciseCatalogService(
				exerciseRepository,
				limitationRepository,
				contraindicationRepository,
				userRepository,
				auditPort,
				new SafetyRulesEngine()
		);

		when(userRepository.findById(1)).thenReturn(Optional.of(athlete));
		when(exerciseRepository.findAll()).thenReturn(catalog);
	}

	@Test
	void filtersSearchAndPaginationNeverAlterSafetyRules() {
		Limitation kneeMild = new Limitation(
				10, 1, "rodilla izquierda", "Molestia leve", "LEVE",
				LimitationStatus.ACTIVA, LocalDate.of(2026, 1, 10), LocalDateTime.now()
		);
		when(limitationRepository.findByUserId(1)).thenReturn(List.of(kneeMild));
		when(contraindicationRepository.findByLimitationIds(List.of(10))).thenReturn(List.of(
				new Contraindication(1, 2, 10, "Alto impacto contraindicado")
		));

		ActorContext actor = new ActorContext(1, UserRole.ATLETA);

		// Search accent-insensitive + muscleGroup filter still reports id=2 as BLOQUEADO
		ExerciseCatalogPage page = service.listExercises(
				actor,
				1,
				new ExerciseCatalogQuery("sentadilla", "piernas", null, null, "CASA_SIN_EQUIPO", "ALL", 0, 10)
		);

		assertThat(page.totalElements()).isEqualTo(2);
		assertThat(page.items()).extracting("id").containsExactly(2, 10);
		assertThat(page.items().get(0).eligibilityStatus()).isEqualTo(EligibilityStatus.BLOQUEADO);
		assertThat(page.items().get(0).allowed()).isFalse();
		assertThat(page.items().get(0).blockReasons()).isNotEmpty();
		assertThat(page.items().get(1).eligibilityStatus()).isEqualTo(EligibilityStatus.PERMITIDO);
		assertThat(page.items().get(1).allowed()).isTrue();

		// Eligibility filter ALLOWED excludes blocked without changing rules
		ExerciseCatalogPage onlyAllowed = service.listExercises(
				actor,
				1,
				new ExerciseCatalogQuery(null, "piernas", null, null, null, "ALLOWED", 0, 2)
		);
		assertThat(onlyAllowed.totalElements()).isEqualTo(3);
		assertThat(onlyAllowed.totalPages()).isEqualTo(2);
		assertThat(onlyAllowed.items()).hasSize(2);
		assertThat(onlyAllowed.items()).allMatch(item -> item.allowed());

		// Eligibility filter BLOCKED + out-of-range page
		ExerciseCatalogPage blockedPage = service.listExercises(
				actor,
				1,
				new ExerciseCatalogQuery(null, null, "AVANZADO", "SIN_EQUIPO", null, "BLOCKED", 5, 2)
		);
		assertThat(blockedPage.totalElements()).isEqualTo(1);
		assertThat(blockedPage.items()).isEmpty();

		verify(auditPort, times(3))
				.record(eq(1), eq(UserRole.ATLETA), eq(1), eq(null), eq("LIST_EXERCISE_CATALOG"), any());
	}

	@Test
	void detailComputesSafeAlternativesPerEnvironmentWithoutOfferingContraindicatedExercises() {
		Limitation kneeModerate = new Limitation(
				11, 1, "rodilla izquierda", "Molestia moderada", "MODERADA",
				LimitationStatus.ACTIVA, LocalDate.of(2026, 1, 10), LocalDateTime.now()
		);
		when(limitationRepository.findByUserId(1)).thenReturn(List.of(kneeModerate));
		when(contraindicationRepository.findByLimitationIds(List.of(11))).thenReturn(List.of());

		ActorContext actor = new ActorContext(1, UserRole.ATLETA);
		ExerciseDetail detail = service.getExerciseDetail(actor, 1, 2);

		assertThat(detail.exercise().allowed()).isFalse();
		assertThat(detail.alternativesByEnvironment()).hasSize(3);

		EnvironmentAlternatives homeNoEquip = detail.alternativesByEnvironment().stream()
				.filter(e -> e.environment() == ExerciseEnvironment.CASA_SIN_EQUIPO)
				.findFirst()
				.orElseThrow();
		assertThat(homeNoEquip.available()).isTrue();
		assertThat(homeNoEquip.alternatives()).extracting("id").containsExactly(10);

		EnvironmentAlternatives homeWithEquip = detail.alternativesByEnvironment().stream()
				.filter(e -> e.environment() == ExerciseEnvironment.CASA_CON_EQUIPO)
				.findFirst()
				.orElseThrow();
		assertThat(homeWithEquip.available()).isTrue();
		assertThat(homeWithEquip.alternatives()).extracting("id").containsExactly(11);

		// Con limitación MODERADA en rodilla, Prensa de piernas (INTERMEDIO, GIMNASIO) está bloqueada -> no se ofrece
		EnvironmentAlternatives gym = detail.alternativesByEnvironment().stream()
				.filter(e -> e.environment() == ExerciseEnvironment.GIMNASIO)
				.findFirst()
				.orElseThrow();
		assertThat(gym.available()).isFalse();
		assertThat(gym.alternatives()).isEmpty();
	}

	@Test
	void detailGeneratesAccessibleFallbackAltTextWhenMissingInExercise() {
		when(limitationRepository.findByUserId(1)).thenReturn(List.of());
		when(contraindicationRepository.findByLimitationIds(List.of())).thenReturn(List.of());

		ExerciseDetail detail = service.getExerciseDetail(new ActorContext(2, UserRole.ENTRENADOR), 1, 11);

		assertThat(detail.exercise().media().url()).isNull();
		assertThat(detail.exercise().media().altText()).contains("Extensión de rodilla con banda");
		assertThat(detail.exercise().media().license()).isEqualTo("CC BY 4.0");
	}

	@Test
	void enforcesAuthorizationAndInputValidation() {
		ActorContext otherAthlete = new ActorContext(99, UserRole.ATLETA);
		assertThatThrownBy(() -> service.listExercises(otherAthlete, 1, null))
				.isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> service.getExerciseDetail(otherAthlete, 1, 1))
				.isInstanceOf(ForbiddenException.class);

		ActorContext admin = new ActorContext(3, UserRole.ADMIN);
		assertThatThrownBy(() -> service.listExercises(null, 1, null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 0, null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 999, null))
				.isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> service.getExerciseDetail(admin, 1, 0))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.getExerciseDetail(admin, 1, 999))
				.isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, null, null, null, null, null, -1, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, null, null, null, null, null, 0, 51)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery("a".repeat(121), null, null, null, null, null, 0, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery("<script>alert(1)</script>", null, null, null, null, null, 0, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, "12345", null, null, null, null, 0, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, "a".repeat(81), null, null, null, null, 0, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, null, null, "BARRA;DROP", null, null, 0, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, null, null, "a".repeat(81), null, null, 0, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, null, "IMPOSIBLE", null, null, null, 0, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, null, null, null, "PARQUE", null, 0, 10)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.listExercises(admin, 1,
				new ExerciseCatalogQuery(null, null, null, null, null, "MAYBE", 0, 10)))
				.isInstanceOf(BadRequestException.class);
	}
}
