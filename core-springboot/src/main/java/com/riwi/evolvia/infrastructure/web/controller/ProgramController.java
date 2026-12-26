package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.application.ports.input.ProgramUseCases;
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
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.domain.TrainingProgramModels.AiRecommendation;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramSession;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramWeek;
import com.riwi.evolvia.domain.TrainingProgramModels.SessionExerciseDetail;
import com.riwi.evolvia.domain.TrainingProgramModels.TrainingProgram;
import com.riwi.evolvia.domain.UserRole;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.AiMetadataDto;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.CreateProgramRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.CreateRecommendationRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.DecideRecommendationRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ExercisePlanRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ProgramDetailResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ProgramListResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ProgramSessionResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ProgramSummaryItemResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ProgramWeekResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.RecommendationBatchResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.RecommendationItemResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.RecommendationListResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.RecommendationProgramPreview;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.RecommendationSummaryResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.SessionExerciseDetailResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.SessionPlanRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.WeekPlanRequest;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal")
public class ProgramController {
	public static final String HEADER_ACTOR_USER_ID = "X-Actor-User-Id";
	public static final String HEADER_ACTOR_ROLE = "X-Actor-Role";

	private final ProgramUseCases useCases;

	public ProgramController(ProgramUseCases useCases) {
		this.useCases = useCases;
	}

	@PostMapping("/users/{userId}/programs")
	public ResponseEntity<ProgramDetailResponse> createProgram(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@RequestBody CreateProgramRequest request
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		ProgramResult result = useCases.createProgram(
				actor,
				userId,
				new CreateProgramCommand(
						request.objectiveId(),
						request.trainerId(),
						request.name(),
						request.startDate(),
						request.endDate(),
						request.origin(),
						request.rulesVersion(),
						mapWeeks(request.weeks())
				)
		);
		return ResponseEntity.status(HttpStatus.CREATED).body(toProgramDetail(result));
	}

	@GetMapping("/users/{userId}/programs")
	public ProgramListResponse listPrograms(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		ProgramListResult result = useCases.listPrograms(actor, userId);
		List<ProgramSummaryItemResponse> items = result.items().stream()
				.map(this::toSummaryItem)
				.toList();
		return new ProgramListResponse(
				result.userId(),
				result.rulesVersion(),
				result.activeLimitationsCount(),
				result.disclaimer(),
				items
		);
	}

	@GetMapping("/users/{userId}/programs/{programId}")
	public ProgramDetailResponse getProgram(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@PathVariable Integer programId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		return toProgramDetail(useCases.getProgram(actor, userId, programId));
	}

	@PatchMapping("/users/{userId}/programs/{programId}/activate")
	public ProgramDetailResponse activateProgram(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@PathVariable Integer programId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		return toProgramDetail(useCases.activateProgram(actor, userId, programId));
	}

	@PostMapping("/users/{userId}/recommendations")
	public ResponseEntity<RecommendationBatchResponse> createRecommendation(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@RequestBody CreateRecommendationRequest request
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		AiMetadataInput metadata = request.aiMetadata() == null
				? null
				: new AiMetadataInput(
						request.aiMetadata().provider(),
						request.aiMetadata().model(),
						request.aiMetadata().schemaVersion()
				);
		ProposalInput proposal = request.proposal() == null
				? null
				: new ProposalInput(
						request.proposal().programName(),
						request.proposal().weeksCount(),
						request.proposal().confidence(),
						request.proposal().rationale(),
						mapWeeks(request.proposal().weeks())
				);

		RecommendationBatchResult result = useCases.createAiRecommendation(
				actor,
				userId,
				new CreateAiRecommendationCommand(
						request.objectiveId(),
						request.rulesVersion(),
						request.limitationIds(),
						metadata,
						proposal
				)
		);
		return ResponseEntity.status(HttpStatus.CREATED).body(toBatchResponse(result));
	}

	@GetMapping("/users/{userId}/recommendations")
	public RecommendationListResponse listRecommendations(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		RecommendationListResult result = useCases.listRecommendations(actor, userId);
		List<RecommendationSummaryResponse> items = result.items().stream()
				.map(this::toSummaryResponse)
				.toList();
		return new RecommendationListResponse(items, result.total());
	}

	@GetMapping("/users/{userId}/recommendations/{recommendationId}")
	public RecommendationSummaryResponse getRecommendation(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@PathVariable Integer recommendationId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		return toSummaryResponse(useCases.getRecommendation(actor, userId, recommendationId));
	}

	@PatchMapping("/users/{userId}/recommendations/{recommendationId}/decision")
	public RecommendationSummaryResponse decideRecommendation(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@PathVariable Integer recommendationId,
			@RequestBody DecideRecommendationRequest request
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		DecideRecommendationCommand command = request == null
				? null
				: new DecideRecommendationCommand(request.decision(), request.reason());
		return toSummaryResponse(useCases.decideRecommendation(actor, userId, recommendationId, command));
	}

	private List<WeekPlanInput> mapWeeks(List<WeekPlanRequest> weeks) {
		if (weeks == null) {
			return null;
		}
		return weeks.stream()
				.map(w -> new WeekPlanInput(w.weekNumber(), w.focus(), mapSessions(w.sessions())))
				.toList();
	}

	private List<SessionPlanInput> mapSessions(List<SessionPlanRequest> sessions) {
		if (sessions == null) {
			return null;
		}
		return sessions.stream()
				.map(s -> new SessionPlanInput(
						s.scheduledAt(),
						s.dayIndex(),
						s.durationMin(),
						mapExercises(s.exercises())
				))
				.toList();
	}

	private List<ExercisePlanInput> mapExercises(List<ExercisePlanRequest> exercises) {
		if (exercises == null) {
			return null;
		}
		return exercises.stream()
				.map(e -> new ExercisePlanInput(
						e.exerciseId(),
						e.sets(),
						e.reps(),
						e.loadKg(),
						e.restSeconds(),
						e.suggestedAction()
				))
				.toList();
	}

	private ActorContext resolveActor(String rawActorUserId, String rawActorRole) {
		if (rawActorUserId == null || rawActorUserId.isBlank() || rawActorRole == null || rawActorRole.isBlank()) {
			throw new BadRequestException("Cabeceras de actor obligatorias");
		}
		int parsedUserId;
		try {
			parsedUserId = Integer.parseInt(rawActorUserId.trim());
		} catch (NumberFormatException ex) {
			throw new BadRequestException("X-Actor-User-Id inválido");
		}
		if (parsedUserId <= 0) {
			throw new BadRequestException("X-Actor-User-Id inválido");
		}
		UserRole parsedRole;
		try {
			parsedRole = UserRole.valueOf(rawActorRole.trim().toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new BadRequestException("X-Actor-Role inválido");
		}
		return new ActorContext(parsedUserId, parsedRole);
	}

	private ProgramDetailResponse toProgramDetail(ProgramResult result) {
		TrainingProgram p = result.program();
		List<ProgramWeekResponse> weeks = p.weeks().stream()
				.map(this::toWeekResponse)
				.toList();
		return new ProgramDetailResponse(
				p.id(),
				p.userId(),
				p.trainerId(),
				p.objectiveId(),
				p.name(),
				p.startDate(),
				p.endDate(),
				p.origin().name(),
				p.validationStatus().name(),
				p.requiresTrainerApproval(),
				result.rulesVersion(),
				result.disclaimer(),
				weeks
		);
	}

	private ProgramWeekResponse toWeekResponse(ProgramWeek week) {
		List<ProgramSessionResponse> sessions = week.sessions().stream()
				.map(this::toSessionResponse)
				.toList();
		return new ProgramWeekResponse(week.id(), week.weekNumber(), week.focus(), sessions);
	}

	private ProgramSessionResponse toSessionResponse(ProgramSession session) {
		List<SessionExerciseDetailResponse> exercises = session.exercises().stream()
				.map(this::toExerciseDetailResponse)
				.toList();
		return new ProgramSessionResponse(
				session.id(),
				session.scheduledAt(),
				session.status(),
				session.durationMin(),
				exercises
		);
	}

	private SessionExerciseDetailResponse toExerciseDetailResponse(SessionExerciseDetail d) {
		return new SessionExerciseDetailResponse(
				d.detailId(),
				d.exerciseId(),
				d.exerciseName(),
				d.muscleGroup(),
				d.difficultyLevel(),
				d.equipment(),
				d.environment(),
				d.sets(),
				d.reps(),
				d.loadKg(),
				d.restSeconds()
		);
	}

	private ProgramSummaryItemResponse toSummaryItem(TrainingProgram p) {
		int sessionsCount = p.weeks().stream().mapToInt(w -> w.sessions().size()).sum();
		return new ProgramSummaryItemResponse(
				p.id(),
				p.objectiveId(),
				p.name(),
				p.startDate(),
				p.endDate(),
				p.origin().name(),
				p.validationStatus().name(),
				p.requiresTrainerApproval(),
				p.weeks().size(),
				sessionsCount
		);
	}

	private RecommendationBatchResponse toBatchResponse(RecommendationBatchResult result) {
		TrainingProgram p = result.program();
		AiMetadataDto metadata = result.aiMetadata() == null
				? null
				: new AiMetadataDto(
						result.aiMetadata().provider(),
						result.aiMetadata().model(),
						result.aiMetadata().schemaVersion()
				);
		List<RecommendationItemResponse> items = result.recommendations().stream()
				.map(this::toRecommendationItem)
				.toList();
		return new RecommendationBatchResponse(
				p.id(),
				p.validationStatus().name(),
				p.requiresTrainerApproval(),
				result.rulesVersion(),
				result.generatedAt(),
				metadata,
				result.aiWarning(),
				items,
				new RecommendationProgramPreview(
						p.id(),
						p.name(),
						p.origin().name(),
						p.validationStatus().name(),
						p.weeks().size()
				)
		);
	}

	private RecommendationItemResponse toRecommendationItem(AiRecommendation r) {
		return new RecommendationItemResponse(
				r.id(),
				r.userId(),
				r.limitationId(),
				r.exerciseId(),
				r.suggestedAction(),
				r.confidence(),
				r.validationStatus(),
				r.generatedAt().toInstant(ZoneOffset.UTC)
		);
	}

	private RecommendationSummaryResponse toSummaryResponse(RecommendationSummaryResult s) {
		return new RecommendationSummaryResponse(
				s.id(),
				s.programId(),
				s.programName(),
				s.weeksCount(),
				s.validationStatus(),
				s.requiresTrainerApproval(),
				s.generatedAt()
		);
	}
}
