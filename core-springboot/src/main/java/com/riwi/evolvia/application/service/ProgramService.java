package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.application.ports.input.ProgramUseCases;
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
import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.Objective;
import com.riwi.evolvia.domain.ProgramOrigin;
import com.riwi.evolvia.domain.ProgramValidationStatus;
import com.riwi.evolvia.domain.SafetyEvaluationResult;
import com.riwi.evolvia.domain.SafetyRulesEngine;
import com.riwi.evolvia.domain.TrainingProgramModels.AiRecommendation;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramSession;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramWeek;
import com.riwi.evolvia.domain.TrainingProgramModels.SessionExerciseDetail;
import com.riwi.evolvia.domain.TrainingProgramModels.TrainingProgram;
import com.riwi.evolvia.domain.UserRole;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProgramService implements ProgramUseCases {
	public static final String TRAINING_DISCLAIMER =
			"Las recomendaciones de entrenamiento no sustituyen valoración médica ni profesional.";
	public static final String AI_WARNING =
			"Esta propuesta fue generada con asistencia de IA y puede contener errores. "
					+ "No sustituye valoración médica ni de un entrenador certificado.";

	private static final int MAX_WEEKS = 12;
	private static final int MAX_SESSIONS_PER_WEEK = 7;
	private static final int MAX_EXERCISES_PER_SESSION = 15;
	private static final int MAX_SETS_PER_EXERCISE = 10;
	private static final int MAX_REPS_PER_SET = 50;
	private static final int MIN_REST_SECONDS = 15;
	private static final int MAX_REST_SECONDS = 600;
	private static final int MIN_DURATION_MIN = 10;
	private static final int MAX_DURATION_MIN = 180;
	private static final int MAX_WEEKLY_SETS = 210;

	private final ProgramRepositoryPort programRepository;
	private final ObjectiveRepositoryPort objectiveRepository;
	private final UserRepositoryPort userRepository;
	private final ExerciseRepositoryPort exerciseRepository;
	private final LimitationRepositoryPort limitationRepository;
	private final ContraindicationRepositoryPort contraindicationRepository;
	private final SafetyRulesEngine safetyRulesEngine;

	public ProgramService(
			ProgramRepositoryPort programRepository,
			ObjectiveRepositoryPort objectiveRepository,
			UserRepositoryPort userRepository,
			ExerciseRepositoryPort exerciseRepository,
			LimitationRepositoryPort limitationRepository,
			ContraindicationRepositoryPort contraindicationRepository,
			SafetyRulesEngine safetyRulesEngine
	) {
		this.programRepository = programRepository;
		this.objectiveRepository = objectiveRepository;
		this.userRepository = userRepository;
		this.exerciseRepository = exerciseRepository;
		this.limitationRepository = limitationRepository;
		this.contraindicationRepository = contraindicationRepository;
		this.safetyRulesEngine = safetyRulesEngine;
	}

	@Override
	@Transactional
	public ProgramResult createProgram(
			ActorContext actor,
			Integer targetUserId,
			CreateProgramCommand command
	) {
		validateActor(actor);
		authorizeAccess(actor, targetUserId);
		ensureUserExists(targetUserId);

		if (command == null) {
			throw new BadRequestException("Datos del programa requeridos");
		}

		Objective objective = resolveAndAuthorizeObjective(targetUserId, command.objectiveId(), true);
		ProgramOrigin origin = ProgramOrigin.tryParse(command.origin())
				.orElseThrow(() -> new BadRequestException("Origen inválido; use IA o MANUAL"));
		String name = validateText(command.name(), 3, 150, "El nombre del programa debe tener entre 3 y 150 caracteres");
		LocalDate startDate = command.startDate() != null ? command.startDate() : LocalDate.now();
		LocalDate endDate = command.endDate();
		if (endDate != null && endDate.isBefore(startDate)) {
			throw new BadRequestException("La fecha de fin no puede ser anterior a la fecha de inicio");
		}

		SafetyEvaluationResult evaluation = evaluateSafety(targetUserId);
		validateRulesVersionIfPresent(command.rulesVersion(), evaluation.rulesVersion());

		List<ProgramWeek> validatedWeeks = validateAndBuildWeeks(
				command.weeks(),
				startDate,
				evaluation.allowedExercises()
		);

		ProgramValidationStatus initialStatus = evaluation.activeLimitationsCount() > 0
				? ProgramValidationStatus.PENDIENTE_VALIDACION
				: ProgramValidationStatus.BORRADOR;

		TrainingProgram saved = programRepository.saveProgramTree(new TrainingProgram(
				null,
				targetUserId,
				command.trainerId(),
				objective.id(),
				name,
				startDate,
				endDate != null ? endDate : startDate.plusWeeks(validatedWeeks.size()).minusDays(1),
				origin,
				initialStatus,
				initialStatus == ProgramValidationStatus.PENDIENTE_VALIDACION,
				validatedWeeks
		));

		return new ProgramResult(saved, evaluation.rulesVersion(), TRAINING_DISCLAIMER);
	}

	@Override
	@Transactional(readOnly = true)
	public ProgramListResult listPrograms(ActorContext actor, Integer targetUserId) {
		validateActor(actor);
		authorizeAccess(actor, targetUserId);
		ensureUserExists(targetUserId);

		SafetyEvaluationResult evaluation = evaluateSafety(targetUserId);
		List<TrainingProgram> programs = programRepository.findProgramsByUserId(targetUserId);
		return new ProgramListResult(
				targetUserId,
				evaluation.rulesVersion(),
				evaluation.activeLimitationsCount(),
				TRAINING_DISCLAIMER,
				programs
		);
	}

	@Override
	@Transactional(readOnly = true)
	public ProgramResult getProgram(ActorContext actor, Integer targetUserId, Integer programId) {
		validateActor(actor);
		authorizeAccess(actor, targetUserId);
		ensureUserExists(targetUserId);

		TrainingProgram program = programRepository.findProgramByIdAndUserId(programId, targetUserId)
				.orElseThrow(() -> new NotFoundException("Programa de entrenamiento no encontrado"));
		return new ProgramResult(program, SafetyRulesEngine.RULES_VERSION, TRAINING_DISCLAIMER);
	}

	@Override
	@Transactional
	public ProgramResult activateProgram(ActorContext actor, Integer targetUserId, Integer programId) {
		validateActor(actor);
		authorizeAccess(actor, targetUserId);
		ensureUserExists(targetUserId);

		TrainingProgram program = programRepository.findProgramByIdAndUserId(programId, targetUserId)
				.orElseThrow(() -> new NotFoundException("Programa de entrenamiento no encontrado"));

		SafetyEvaluationResult evaluation = evaluateSafety(targetUserId);
		Set<Integer> allowedIds = evaluation.allowedExercises().stream()
				.map(Exercise::id)
				.collect(Collectors.toSet());

		for (ProgramWeek week : program.weeks()) {
			for (ProgramSession session : week.sessions()) {
				for (SessionExerciseDetail detail : session.exercises()) {
					if (!allowedIds.contains(detail.exerciseId())) {
						throw new ConflictException(
								"El programa contiene ejercicios bloqueados por limitaciones vigentes y no puede activarse",
								"STALE_ALLOWLIST"
						);
					}
				}
			}
		}

		if (program.validationStatus() == ProgramValidationStatus.RECHAZADO) {
			throw new ConflictException(
					"Un programa rechazado no puede activarse",
					"PROGRAM_REJECTED"
			);
		}
		if (program.validationStatus() == ProgramValidationStatus.PENDIENTE_VALIDACION
				|| (evaluation.activeLimitationsCount() > 0
						&& program.validationStatus() != ProgramValidationStatus.APROBADO
						&& program.validationStatus() != ProgramValidationStatus.ACTIVO)) {
			throw new ConflictException(
					"El programa requiere aprobación de un entrenador certificado antes de activarse",
					"TRAINER_APPROVAL_REQUIRED"
			);
		}

		programRepository.archiveActiveProgramsExcept(targetUserId, program.id());
		programRepository.updateProgramStatus(program.id(), ProgramValidationStatus.ACTIVO);

		TrainingProgram updated = programRepository.findProgramByIdAndUserId(program.id(), targetUserId)
				.orElse(program);
		return new ProgramResult(updated, evaluation.rulesVersion(), TRAINING_DISCLAIMER);
	}

	@Override
	@Transactional
	public RecommendationBatchResult createAiRecommendation(
			ActorContext actor,
			Integer targetUserId,
			CreateAiRecommendationCommand command
	) {
		validateActor(actor);
		authorizeAccess(actor, targetUserId);
		ensureUserExists(targetUserId);

		if (command == null || command.proposal() == null) {
			throw new BadRequestException("Propuesta de recomendación IA requerida");
		}

		Objective objective = resolveAndAuthorizeObjective(targetUserId, command.objectiveId(), false);
		List<Limitation> userLimitations = limitationRepository.findByUserId(targetUserId);
		List<Limitation> activeLimitations = userLimitations.stream()
				.filter(Limitation::isActive)
				.toList();

		SafetyEvaluationResult evaluation = evaluateSafetyWithLimitations(userLimitations);
		validateRulesVersionIfPresent(command.rulesVersion(), evaluation.rulesVersion());

		Set<Integer> currentActiveIds = activeLimitations.stream()
				.map(Limitation::id)
				.collect(Collectors.toSet());
		Set<Integer> requestedLimitationIds = command.limitationIds() == null
				? Set.of()
				: new HashSet<>(command.limitationIds());
		if (!currentActiveIds.equals(requestedLimitationIds)) {
			throw new ConflictException(
					"Las limitaciones activas cambiaron desde el prefiltrado; regenere la recomendación",
					"STALE_ALLOWLIST"
			);
		}

		ProposalInput proposal = command.proposal();
		String programName = validateText(
				proposal.programName(),
				3,
				150,
				"El nombre del programa propuesto debe tener entre 3 y 150 caracteres"
		);
		Double confidence = proposal.confidence();
		if (confidence != null && (confidence < 0.0 || confidence > 1.0)) {
			throw new BadRequestException("La confianza debe estar entre 0.0 y 1.0");
		}

		LocalDate startDate = LocalDate.now();
		List<ProgramWeek> validatedWeeks = validateAndBuildWeeks(
				proposal.weeks(),
				startDate,
				evaluation.allowedExercises()
		);

		ProgramValidationStatus programStatus = activeLimitations.isEmpty()
				? ProgramValidationStatus.BORRADOR
				: ProgramValidationStatus.PENDIENTE_VALIDACION;

		TrainingProgram savedProgram = programRepository.saveProgramTree(new TrainingProgram(
				null,
				targetUserId,
				null,
				objective.id(),
				programName,
				startDate,
				startDate.plusWeeks(validatedWeeks.size()).minusDays(1),
				ProgramOrigin.IA,
				programStatus,
				!activeLimitations.isEmpty(),
				validatedWeeks
		));

		Integer primaryLimitationId = activeLimitations.isEmpty() ? null : activeLimitations.get(0).id();
		LocalDateTime generatedAt = LocalDateTime.now(ZoneOffset.UTC);

		List<AiRecommendation> toSave = new ArrayList<>();
		for (WeekPlanInput week : proposal.weeks()) {
			for (SessionPlanInput session : week.sessions()) {
				for (ExercisePlanInput ex : session.exercises()) {
					String actionBase = (ex.suggestedAction() != null && !ex.suggestedAction().isBlank())
							? ex.suggestedAction().trim()
							: "INCLUIR_EN_SESION";
					String actionDetail = actionBase + " (" + ex.sets() + "x" + ex.reps()
							+ ", descanso " + ex.restSeconds() + "s)";
					toSave.add(new AiRecommendation(
							null,
							targetUserId,
							null,
							primaryLimitationId,
							ex.exerciseId(),
							savedProgram.id(),
							actionDetail,
							confidence,
							"PENDIENTE_VALIDACION",
							generatedAt
					));
				}
			}
		}

		List<AiRecommendation> savedRecommendations = programRepository.saveRecommendations(toSave);
		return new RecommendationBatchResult(
				savedProgram,
				savedRecommendations,
				evaluation.rulesVersion(),
				generatedAt.toInstant(ZoneOffset.UTC),
				command.aiMetadata(),
				AI_WARNING
		);
	}

	@Override
	@Transactional(readOnly = true)
	public RecommendationListResult listRecommendations(ActorContext actor, Integer targetUserId) {
		validateActor(actor);
		authorizeAccess(actor, targetUserId);
		ensureUserExists(targetUserId);

		SafetyEvaluationResult evaluation = evaluateSafety(targetUserId);
		boolean hasActiveLimitations = evaluation.activeLimitationsCount() > 0;
		Map<Integer, TrainingProgram> programsById = programRepository.findProgramsByUserId(targetUserId).stream()
				.collect(Collectors.toMap(TrainingProgram::id, Function.identity(), (left, right) -> left));

		List<RecommendationSummaryResult> items = programRepository.findRecommendationsByUserId(targetUserId).stream()
				.map(rec -> toSummary(rec, programsById.get(rec.programId()), hasActiveLimitations))
				.toList();
		return new RecommendationListResult(items, items.size());
	}

	@Override
	@Transactional(readOnly = true)
	public RecommendationSummaryResult getRecommendation(
			ActorContext actor,
			Integer targetUserId,
			Integer recommendationId
	) {
		validateActor(actor);
		authorizeAccess(actor, targetUserId);
		ensureUserExists(targetUserId);

		AiRecommendation rec = programRepository.findRecommendationByIdAndUserId(recommendationId, targetUserId)
				.orElseThrow(() -> new NotFoundException("Recomendación no encontrada"));
		SafetyEvaluationResult evaluation = evaluateSafety(targetUserId);
		TrainingProgram program = rec.programId() == null
				? null
				: programRepository.findProgramByIdAndUserId(rec.programId(), targetUserId).orElse(null);
		return toSummary(rec, program, evaluation.activeLimitationsCount() > 0);
	}

	@Override
	@Transactional
	public RecommendationSummaryResult decideRecommendation(
			ActorContext actor,
			Integer targetUserId,
			Integer recommendationId,
			DecideRecommendationCommand command
	) {
		validateActor(actor);
		authorizeAccess(actor, targetUserId);
		ensureUserExists(targetUserId);

		if (command == null || command.decision() == null || command.decision().isBlank()) {
			throw new BadRequestException("Decisión requerida (APROBADA o RECHAZADA)");
		}
		String decision = command.decision().trim().toUpperCase(Locale.ROOT);
		if (!"APROBADA".equals(decision) && !"RECHAZADA".equals(decision)) {
			throw new BadRequestException("Decisión inválida; use APROBADA o RECHAZADA");
		}

		AiRecommendation rec = programRepository.findRecommendationByIdAndUserId(recommendationId, targetUserId)
				.orElseThrow(() -> new NotFoundException("Recomendación no encontrada"));
		if ("INVALIDADA".equalsIgnoreCase(rec.validationStatus())) {
			throw new ConflictException("La recomendación fue invalidada por cambios en limitaciones", "STALE_ALLOWLIST");
		}

		SafetyEvaluationResult evaluation = evaluateSafety(targetUserId);
		boolean hasActiveLimitations = evaluation.activeLimitationsCount() > 0;
		if ("APROBADA".equals(decision) && hasActiveLimitations && actor.role() == UserRole.ATLETA) {
			throw new ForbiddenException(
					"Con limitaciones activas solo un entrenador certificado puede aprobar la recomendación",
					"TRAINER_APPROVAL_REQUIRED"
			);
		}

		AiRecommendation updated = programRepository.updateRecommendationStatus(rec.id(), decision);
		TrainingProgram linkedProgram = null;
		if (rec.programId() != null) {
			for (AiRecommendation sibling : programRepository.findRecommendationsByProgramId(rec.programId())) {
				if (!sibling.id().equals(rec.id()) && !"INVALIDADA".equalsIgnoreCase(sibling.validationStatus())) {
					programRepository.updateRecommendationStatus(sibling.id(), decision);
				}
			}
			ProgramValidationStatus newProgramStatus = "APROBADA".equals(decision)
					? ProgramValidationStatus.APROBADO
					: ProgramValidationStatus.RECHAZADO;
			programRepository.updateProgramStatus(rec.programId(), newProgramStatus);
			linkedProgram = programRepository.findProgramByIdAndUserId(rec.programId(), targetUserId).orElse(null);
		}

		return toSummary(updated, linkedProgram, hasActiveLimitations);
	}

	private RecommendationSummaryResult toSummary(
			AiRecommendation rec,
			TrainingProgram program,
			boolean hasActiveLimitations
	) {
		String programName = program != null ? program.name() : rec.suggestedAction();
		int weeksCount = program != null ? program.weeks().size() : 0;
		Instant generatedAt = rec.generatedAt() != null
				? rec.generatedAt().toInstant(ZoneOffset.UTC)
				: Instant.now();
		return new RecommendationSummaryResult(
				rec.id(),
				rec.programId(),
				programName,
				weeksCount,
				rec.validationStatus(),
				hasActiveLimitations,
				generatedAt
		);
	}

	private List<ProgramWeek> validateAndBuildWeeks(
			List<WeekPlanInput> weekInputs,
			LocalDate startDate,
			List<Exercise> allowedExercises
	) {
		if (weekInputs == null || weekInputs.isEmpty() || weekInputs.size() > MAX_WEEKS) {
			throw new BadRequestException("El programa debe incluir entre 1 y 12 semanas");
		}

		Map<Integer, Exercise> allowedById = allowedExercises.stream()
				.collect(Collectors.toMap(Exercise::id, Function.identity(), (left, right) -> left));

		Set<Integer> seenWeekNumbers = new HashSet<>();
		List<ProgramWeek> builtWeeks = new ArrayList<>();

		for (WeekPlanInput week : weekInputs) {
			if (week == null || week.weekNumber() == null || week.weekNumber() < 1 || week.weekNumber() > MAX_WEEKS) {
				throw new BadRequestException("El número de semana debe estar entre 1 y 12");
			}
			if (!seenWeekNumbers.add(week.weekNumber())) {
				throw new BadRequestException("Número de semana duplicado: " + week.weekNumber());
			}
			String focus = validateText(
					week.focus(),
					3,
					150,
					"El enfoque de cada semana debe tener entre 3 y 150 caracteres"
			);
			if (week.sessions() == null || week.sessions().isEmpty()
					|| week.sessions().size() > MAX_SESSIONS_PER_WEEK) {
				throw new UnprocessableEntityException(
						"Cada semana debe tener entre 1 y 7 sesiones planificadas",
						"UNSAFE_DOSAGE"
				);
			}

			int weeklySets = 0;
			List<ProgramSession> builtSessions = new ArrayList<>();
			int sessionOrder = 0;
			for (SessionPlanInput session : week.sessions()) {
				sessionOrder++;
				if (session == null || session.exercises() == null || session.exercises().isEmpty()
						|| session.exercises().size() > MAX_EXERCISES_PER_SESSION) {
					throw new UnprocessableEntityException(
							"Cada sesión debe tener entre 1 y 15 ejercicios",
							"UNSAFE_DOSAGE"
					);
				}
				int durationMin = session.durationMin() != null ? session.durationMin() : 45;
				if (durationMin < MIN_DURATION_MIN || durationMin > MAX_DURATION_MIN) {
					throw new UnprocessableEntityException(
							"La duración de la sesión debe estar entre 10 y 180 minutos",
							"UNSAFE_DOSAGE"
					);
				}

				LocalDateTime scheduledAt = resolveScheduledAt(session, startDate, week.weekNumber(), sessionOrder);
				List<SessionExerciseDetail> builtDetails = new ArrayList<>();
				for (ExercisePlanInput ex : session.exercises()) {
					if (ex == null || ex.exerciseId() == null || ex.exerciseId() <= 0) {
						throw new UnprocessableEntityException("Identificador de ejercicio inválido", "EXERCISE_NOT_ALLOWED");
					}
					Exercise allowed = allowedById.get(ex.exerciseId());
					if (allowed == null) {
						throw new UnprocessableEntityException(
								"El ejercicio #" + ex.exerciseId() + " no está permitido para las limitaciones vigentes",
								"EXERCISE_NOT_ALLOWED"
						);
					}
					if (ex.sets() == null || ex.sets() < 1 || ex.sets() > MAX_SETS_PER_EXERCISE) {
						throw new UnprocessableEntityException(
								"Las series deben estar entre 1 y 10",
								"UNSAFE_DOSAGE"
						);
					}
					if (ex.reps() == null || ex.reps() < 1 || ex.reps() > MAX_REPS_PER_SET) {
						throw new UnprocessableEntityException(
								"Las repeticiones deben estar entre 1 y 50",
								"UNSAFE_DOSAGE"
						);
					}
					if (ex.loadKg() != null && (ex.loadKg() < 0.0 || ex.loadKg() > 500.0)) {
						throw new UnprocessableEntityException(
								"La carga sugerida debe estar entre 0 y 500 kg",
								"UNSAFE_DOSAGE"
						);
					}
					int restSeconds = ex.restSeconds() != null ? ex.restSeconds() : 60;
					if (restSeconds < MIN_REST_SECONDS || restSeconds > MAX_REST_SECONDS) {
						throw new UnprocessableEntityException(
								"El descanso debe estar entre 15 y 600 segundos",
								"UNSAFE_DOSAGE"
						);
					}
					weeklySets += ex.sets();
					builtDetails.add(new SessionExerciseDetail(
							null,
							allowed.id(),
							allowed.name(),
							allowed.muscleGroup(),
							allowed.difficultyLevel(),
							allowed.equipment(),
							allowed.environment(),
							ex.sets(),
							ex.reps(),
							ex.loadKg(),
							restSeconds
					));
				}

				builtSessions.add(new ProgramSession(
						null,
						scheduledAt,
						"PLANIFICADA",
						durationMin,
						builtDetails
				));
			}

			if (weeklySets > MAX_WEEKLY_SETS) {
				throw new UnprocessableEntityException(
						"El volumen semanal excede el límite seguro permitido (" + MAX_WEEKLY_SETS + " series)",
						"UNSAFE_DOSAGE"
				);
			}

			builtWeeks.add(new ProgramWeek(null, week.weekNumber(), focus, builtSessions));
		}

		return builtWeeks;
	}

	private LocalDateTime resolveScheduledAt(
			SessionPlanInput session,
			LocalDate startDate,
			int weekNumber,
			int sessionOrder
	) {
		if (session.scheduledAt() != null) {
			return session.scheduledAt();
		}
		int dayOffset = session.dayIndex() != null && session.dayIndex() >= 1 && session.dayIndex() <= 7
				? session.dayIndex() - 1
				: Math.min(sessionOrder - 1, 6);
		return startDate.plusWeeks(weekNumber - 1L).plusDays(dayOffset).atTime(8, 0);
	}

	private SafetyEvaluationResult evaluateSafety(Integer targetUserId) {
		return evaluateSafetyWithLimitations(limitationRepository.findByUserId(targetUserId));
	}

	private SafetyEvaluationResult evaluateSafetyWithLimitations(List<Limitation> limitations) {
		List<Exercise> exercises = exerciseRepository.findAll();
		List<Integer> activeLimitationIds = limitations.stream()
				.filter(Limitation::isActive)
				.map(Limitation::id)
				.toList();
		List<Contraindication> contraindications = activeLimitationIds.isEmpty()
				? List.of()
				: contraindicationRepository.findByLimitationIds(activeLimitationIds);
		return safetyRulesEngine.evaluate(exercises, limitations, contraindications, Instant.now());
	}

	private void validateRulesVersionIfPresent(String requestedVersion, String currentVersion) {
		if (requestedVersion != null && !requestedVersion.isBlank()
				&& !requestedVersion.trim().equals(currentVersion)) {
			throw new ConflictException(
					"La versión de reglas de seguridad cambió; actualice la allowlist antes de continuar",
					"STALE_ALLOWLIST"
			);
		}
	}

	private Objective resolveAndAuthorizeObjective(Integer targetUserId, Integer objectiveId, boolean required) {
		if (objectiveId != null) {
			Objective objective = objectiveRepository.findById(objectiveId)
					.orElseThrow(() -> new NotFoundException("Objetivo no encontrado"));
			if (!objective.userId().equals(targetUserId)) {
				throw new ForbiddenException("El objetivo no pertenece al usuario");
			}
			return objective;
		}
		if (required) {
			throw new BadRequestException("El objetivo es obligatorio para crear el programa");
		}
		List<Objective> objectives = objectiveRepository.findByUserId(targetUserId);
		if (objectives.isEmpty()) {
			throw new BadRequestException("El usuario debe registrar al menos un objetivo antes de generar una rutina");
		}
		return objectives.stream()
				.filter(o -> "ACTIVO".equalsIgnoreCase(o.status()))
				.findFirst()
				.orElse(objectives.get(0));
	}

	private void validateActor(ActorContext actor) {
		if (actor == null || actor.userId() == null || actor.userId() <= 0 || actor.role() == null) {
			throw new BadRequestException("Contexto de actor inválido");
		}
	}

	private void authorizeAccess(ActorContext actor, Integer targetUserId) {
		if (targetUserId == null || targetUserId <= 0) {
			throw new BadRequestException("Identificador de usuario inválido");
		}
		if (actor.role() == UserRole.ATLETA && !actor.userId().equals(targetUserId)) {
			throw new ForbiddenException("No tiene permiso para acceder a programas de otro usuario");
		}
	}

	private void ensureUserExists(Integer targetUserId) {
		if (userRepository.findById(targetUserId).isEmpty()) {
			throw new NotFoundException("Usuario no encontrado");
		}
	}

	private String validateText(String raw, int minLength, int maxLength, String errorMessage) {
		if (raw == null || raw.isBlank()) {
			throw new BadRequestException(errorMessage);
		}
		String trimmed = raw.trim();
		if (trimmed.length() < minLength || trimmed.length() > maxLength) {
			throw new BadRequestException(errorMessage);
		}
		return trimmed;
	}
}
