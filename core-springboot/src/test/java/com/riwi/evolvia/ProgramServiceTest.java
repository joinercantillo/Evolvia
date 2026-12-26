package com.riwi.evolvia;

import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.AiMetadataInput;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.CreateAiRecommendationCommand;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.CreateProgramCommand;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.DecideRecommendationCommand;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.ExercisePlanInput;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.ProgramListResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.ProgramResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.ProposalInput;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.RecommendationBatchResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.RecommendationListResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.RecommendationSummaryResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.SessionPlanInput;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.WeekPlanInput;
import com.riwi.evolvia.application.ports.output.ContraindicationRepositoryPort;
import com.riwi.evolvia.application.ports.output.ExerciseRepositoryPort;
import com.riwi.evolvia.application.ports.output.LimitationRepositoryPort;
import com.riwi.evolvia.application.ports.output.ObjectiveRepositoryPort;
import com.riwi.evolvia.application.ports.output.ProgramRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.application.service.DomainExceptions.ConflictException;
import com.riwi.evolvia.application.service.DomainExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.DomainExceptions.NotFoundException;
import com.riwi.evolvia.application.service.DomainExceptions.UnprocessableEntityException;
import com.riwi.evolvia.application.service.ProgramService;
import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.LimitationStatus;
import com.riwi.evolvia.domain.Objective;
import com.riwi.evolvia.domain.ProgramOrigin;
import com.riwi.evolvia.domain.ProgramValidationStatus;
import com.riwi.evolvia.domain.SafetyRulesEngine;
import com.riwi.evolvia.domain.TrainingProgramModels.AiRecommendation;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramSession;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramWeek;
import com.riwi.evolvia.domain.TrainingProgramModels.SessionExerciseDetail;
import com.riwi.evolvia.domain.TrainingProgramModels.TrainingProgram;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProgramServiceTest {
	@Mock
	private ProgramRepositoryPort programRepository;
	@Mock
	private ObjectiveRepositoryPort objectiveRepository;
	@Mock
	private UserRepositoryPort userRepository;
	@Mock
	private ExerciseRepositoryPort exerciseRepository;
	@Mock
	private LimitationRepositoryPort limitationRepository;
	@Mock
	private ContraindicationRepositoryPort contraindicationRepository;

	private ProgramService service;

	private final ActorContext athleteActor = new ActorContext(1, UserRole.ATLETA);
	private final ActorContext trainerActor = new ActorContext(9, UserRole.ENTRENADOR);
	private final User athleteUser = new User(
			1, "Laura", "laura@evolvia.dev", "hash", UserRole.ATLETA, true,
			LocalDate.of(1998, 5, 10), "Femenino", LocalDate.of(2026, 1, 1)
	);
	private final Objective athleteObjective = new Objective(
			20, 1, "GANAR_FUERZA", 70.0, LocalDate.of(2027, 3, 1), "ACTIVO"
	);
	private final Exercise safeExercise = new Exercise(
			1, "Puente de glúteo", "gluteos", "PRINCIPIANTE", "Desc", "Técnica"
	);
	private final Exercise jumpSquat = new Exercise(
			2, "Sentadilla con salto", "piernas", "AVANZADO", "Desc", "Técnica"
	);
	private final Limitation kneeLimitation = new Limitation(
			10, 1, "rodilla izquierda", "Molestia", "MODERADA", LimitationStatus.ACTIVA,
			LocalDate.of(2026, 3, 1), LocalDateTime.of(2026, 3, 1, 10, 0)
	);
	private final Contraindication kneeContraindication = new Contraindication(
			5, 2, 10, "Alto impacto contraindicado"
	);

	@BeforeEach
	void setUp() {
		service = new ProgramService(
				programRepository,
				objectiveRepository,
				userRepository,
				exerciseRepository,
				limitationRepository,
				contraindicationRepository,
				new SafetyRulesEngine()
		);
	}

	@Test
	void createManualProgramWithoutLimitationsCreatesDraft() {
		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
		when(objectiveRepository.findById(20)).thenReturn(Optional.of(athleteObjective));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of());
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise, jumpSquat));
		when(programRepository.saveProgramTree(any())).thenAnswer(inv -> {
			TrainingProgram p = inv.getArgument(0);
			return new TrainingProgram(
					101, p.userId(), p.trainerId(), p.objectiveId(), p.name(), p.startDate(), p.endDate(),
					p.origin(), p.validationStatus(), p.requiresTrainerApproval(), p.weeks()
			);
		});

		ProgramResult result = service.createProgram(athleteActor, 1, validManualCommand(1));

		assertThat(result.program().id()).isEqualTo(101);
		assertThat(result.program().origin()).isEqualTo(ProgramOrigin.MANUAL);
		assertThat(result.program().validationStatus()).isEqualTo(ProgramValidationStatus.BORRADOR);
		assertThat(result.program().requiresTrainerApproval()).isFalse();
		assertThat(result.rulesVersion()).isEqualTo(SafetyRulesEngine.RULES_VERSION);
	}

	@Test
	void createProgramWithActiveLimitationMarksPendingValidation() {
		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
		when(objectiveRepository.findById(20)).thenReturn(Optional.of(athleteObjective));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of(kneeLimitation));
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise, jumpSquat));
		when(contraindicationRepository.findByLimitationIds(List.of(10))).thenReturn(List.of(kneeContraindication));
		when(programRepository.saveProgramTree(any())).thenAnswer(inv -> inv.getArgument(0));

		ProgramResult result = service.createProgram(athleteActor, 1, validManualCommand(1));

		assertThat(result.program().validationStatus()).isEqualTo(ProgramValidationStatus.PENDIENTE_VALIDACION);
		assertThat(result.program().requiresTrainerApproval()).isTrue();
	}

	@Test
	void createProgramRejectsContraindicatedExercise() {
		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
		when(objectiveRepository.findById(20)).thenReturn(Optional.of(athleteObjective));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of(kneeLimitation));
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise, jumpSquat));
		when(contraindicationRepository.findByLimitationIds(List.of(10))).thenReturn(List.of(kneeContraindication));

		assertThatThrownBy(() -> service.createProgram(athleteActor, 1, validManualCommand(2)))
				.isInstanceOf(UnprocessableEntityException.class)
				.hasMessageContaining("no está permitido");
	}

	@Test
	void createProgramRejectsUnsafeDosageAndInvalidInputs() {
		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
		when(objectiveRepository.findById(20)).thenReturn(Optional.of(athleteObjective));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of());
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise));

		CreateProgramCommand unsafeSets = new CreateProgramCommand(
				20, null, "Plan Test", LocalDate.of(2026, 4, 6), LocalDate.of(2026, 4, 20), "MANUAL", "1.0.0",
				List.of(new WeekPlanInput(1, "Enfoque base", List.of(
						new SessionPlanInput(null, 1, 45, List.of(
								new ExercisePlanInput(1, 25, 12, 0.0, 60, null)
						))
				)))
		);
		assertThatThrownBy(() -> service.createProgram(athleteActor, 1, unsafeSets))
				.isInstanceOf(UnprocessableEntityException.class);

		CreateProgramCommand staleRules = new CreateProgramCommand(
				20, null, "Plan Test", LocalDate.of(2026, 4, 6), null, "MANUAL", "9.9.9",
				validManualCommand(1).weeks()
		);
		assertThatThrownBy(() -> service.createProgram(athleteActor, 1, staleRules))
				.isInstanceOf(ConflictException.class);

		CreateProgramCommand invalidDates = new CreateProgramCommand(
				20, null, "Plan Test", LocalDate.of(2026, 4, 20), LocalDate.of(2026, 4, 6), "MANUAL", null,
				validManualCommand(1).weeks()
		);
		assertThatThrownBy(() -> service.createProgram(athleteActor, 1, invalidDates))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void createProgramRejectsForeignAthleteAndMissingUser() {
		assertThatThrownBy(() -> service.createProgram(new ActorContext(2, UserRole.ATLETA), 1, validManualCommand(1)))
				.isInstanceOf(ForbiddenException.class);

		when(userRepository.findById(1)).thenReturn(Optional.empty());
		assertThatThrownBy(() -> service.createProgram(athleteActor, 1, validManualCommand(1)))
				.isInstanceOf(NotFoundException.class);
	}

	@Test
	void listGetAndActivateProgramWorkflow() {
		TrainingProgram draft = sampleProgram(101, ProgramValidationStatus.BORRADOR, 1);
		TrainingProgram active = sampleProgram(101, ProgramValidationStatus.ACTIVO, 1);

		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of());
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise));
		when(programRepository.findProgramsByUserId(1)).thenReturn(List.of(draft));
		when(programRepository.findProgramByIdAndUserId(101, 1))
				.thenReturn(Optional.of(draft), Optional.of(draft), Optional.of(active));

		ProgramListResult listed = service.listPrograms(athleteActor, 1);
		assertThat(listed.items()).hasSize(1);

		ProgramResult fetched = service.getProgram(athleteActor, 1, 101);
		assertThat(fetched.program().name()).isEqualTo("Plan Base");

		ProgramResult activated = service.activateProgram(athleteActor, 1, 101);
		assertThat(activated.program().validationStatus()).isEqualTo(ProgramValidationStatus.ACTIVO);
		verify(programRepository).archiveActiveProgramsExcept(1, 101);
		verify(programRepository).updateProgramStatus(101, ProgramValidationStatus.ACTIVO);
	}

	@Test
	void activateProgramBlocksPendingOrStaleAllowlist() {
		TrainingProgram pending = sampleProgram(102, ProgramValidationStatus.PENDIENTE_VALIDACION, 1);
		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
		when(programRepository.findProgramByIdAndUserId(102, 1)).thenReturn(Optional.of(pending));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of(kneeLimitation));
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise, jumpSquat));
		when(contraindicationRepository.findByLimitationIds(List.of(10))).thenReturn(List.of(kneeContraindication));

		assertThatThrownBy(() -> service.activateProgram(athleteActor, 1, 102))
				.isInstanceOf(ConflictException.class)
				.hasMessageContaining("aprobación de un entrenador");

		TrainingProgram stale = sampleProgram(103, ProgramValidationStatus.APROBADO, 2);
		when(programRepository.findProgramByIdAndUserId(103, 1)).thenReturn(Optional.of(stale));
		assertThatThrownBy(() -> service.activateProgram(athleteActor, 1, 103))
				.isInstanceOf(ConflictException.class)
				.hasMessageContaining("bloqueados");
	}

	@Test
	void aiRecommendationCreateListGetAndDecisionEnforceTrainerApproval() {
		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
		when(objectiveRepository.findByUserId(1)).thenReturn(List.of(athleteObjective));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of(kneeLimitation));
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise, jumpSquat));
		when(contraindicationRepository.findByLimitationIds(List.of(10))).thenReturn(List.of(kneeContraindication));
		when(programRepository.saveProgramTree(any())).thenAnswer(inv -> {
			TrainingProgram p = inv.getArgument(0);
			return new TrainingProgram(
					200, p.userId(), p.trainerId(), p.objectiveId(), p.name(), p.startDate(), p.endDate(),
					p.origin(), p.validationStatus(), p.requiresTrainerApproval(), p.weeks()
			);
		});
		when(programRepository.saveRecommendations(anyList())).thenAnswer(inv -> {
			List<AiRecommendation> items = inv.getArgument(0);
			AiRecommendation first = items.get(0);
			return List.of(new AiRecommendation(
					501, first.userId(), null, first.limitationId(), first.exerciseId(), first.programId(),
					first.suggestedAction(), first.confidence(), first.validationStatus(), first.generatedAt()
			));
		});

		CreateAiRecommendationCommand cmd = new CreateAiRecommendationCommand(
				null,
				SafetyRulesEngine.RULES_VERSION,
				List.of(10),
				new AiMetadataInput("gemini", "gemini-2.5-flash", "1.0.0"),
				new ProposalInput(
						"Plan IA Seguro",
						1,
						0.88,
						"Ejercicios sin impacto",
						List.of(new WeekPlanInput(1, "Estabilidad base", List.of(
								new SessionPlanInput(null, 1, 40, List.of(
										new ExercisePlanInput(1, 3, 12, 0.0, 60, "INCLUIR_EN_SESION")
								))
						)))
				)
		);

		RecommendationBatchResult batch = service.createAiRecommendation(athleteActor, 1, cmd);
		assertThat(batch.program().id()).isEqualTo(200);
		assertThat(batch.program().validationStatus()).isEqualTo(ProgramValidationStatus.PENDIENTE_VALIDACION);
		assertThat(batch.recommendations()).hasSize(1);
		assertThat(batch.recommendations().get(0).limitationId()).isEqualTo(10);

		AiRecommendation storedRec = batch.recommendations().get(0);
		when(programRepository.findRecommendationsByUserId(1)).thenReturn(List.of(storedRec));
		when(programRepository.findProgramsByUserId(1)).thenReturn(List.of(batch.program()));
		when(programRepository.findRecommendationByIdAndUserId(501, 1)).thenReturn(Optional.of(storedRec));
		when(programRepository.findProgramByIdAndUserId(200, 1)).thenReturn(Optional.of(batch.program()));

		RecommendationListResult recList = service.listRecommendations(athleteActor, 1);
		assertThat(recList.total()).isEqualTo(1);

		RecommendationSummaryResult recOne = service.getRecommendation(athleteActor, 1, 501);
		assertThat(recOne.requiresTrainerApproval()).isTrue();

		assertThatThrownBy(() -> service.decideRecommendation(
				athleteActor, 1, 501, new DecideRecommendationCommand("APROBADA", "Quiero aprobarla")
		)).isInstanceOf(ForbiddenException.class);

		AiRecommendation approvedRec = new AiRecommendation(
				501, 1, null, 10, 1, 200, storedRec.suggestedAction(), 0.88, "APROBADA", storedRec.generatedAt()
		);
		when(programRepository.updateRecommendationStatus(501, "APROBADA")).thenReturn(approvedRec);
		when(programRepository.findRecommendationsByProgramId(200)).thenReturn(List.of(storedRec));

		RecommendationSummaryResult approved = service.decideRecommendation(
				trainerActor, 1, 501, new DecideRecommendationCommand("APROBADA", "Validado por entrenador")
		);
		assertThat(approved.validationStatus()).isEqualTo("APROBADA");
		verify(programRepository).updateProgramStatus(200, ProgramValidationStatus.APROBADO);
	}

	@Test
	void aiRecommendationRejectsStaleLimitations() {
		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
		when(objectiveRepository.findById(20)).thenReturn(Optional.of(athleteObjective));
		when(limitationRepository.findByUserId(1)).thenReturn(List.of(kneeLimitation));
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise));
		when(contraindicationRepository.findByLimitationIds(List.of(10))).thenReturn(List.of());

		CreateAiRecommendationCommand staleLim = new CreateAiRecommendationCommand(
				20, SafetyRulesEngine.RULES_VERSION, List.of(), null,
				new ProposalInput("Plan IA", 1, 0.8, "Motivo válido", validManualCommand(1).weeks())
		);
		assertThatThrownBy(() -> service.createAiRecommendation(athleteActor, 1, staleLim))
				.isInstanceOf(ConflictException.class);
	}

	private CreateProgramCommand validManualCommand(int exerciseId) {
		return new CreateProgramCommand(
				20,
				null,
				"Plan Fuerza Base",
				LocalDate.of(2026, 4, 6),
				LocalDate.of(2026, 4, 19),
				"MANUAL",
				SafetyRulesEngine.RULES_VERSION,
				List.of(new WeekPlanInput(
						1,
						"Adaptación técnica",
						List.of(new SessionPlanInput(
								null,
								1,
								45,
								List.of(new ExercisePlanInput(exerciseId, 3, 12, 0.0, 60, null))
						))
				))
		);
	}

	private TrainingProgram sampleProgram(int id, ProgramValidationStatus status, int exerciseId) {
		return new TrainingProgram(
				id,
				1,
				null,
				20,
				"Plan Base",
				LocalDate.of(2026, 4, 6),
				LocalDate.of(2026, 4, 19),
				ProgramOrigin.MANUAL,
				status,
				status == ProgramValidationStatus.PENDIENTE_VALIDACION,
				List.of(new ProgramWeek(
						10,
						1,
						"Base",
						List.of(new ProgramSession(
								100,
								LocalDateTime.of(2026, 4, 6, 8, 0),
								"PLANIFICADA",
								45,
								List.of(new SessionExerciseDetail(
										1000, exerciseId, "Ejercicio", "gluteos", "PRINCIPIANTE",
										"SIN_EQUIPO", "CASA_SIN_EQUIPO", 3, 12, 0.0, 60
								))
						))
				))
		);
	}
}
