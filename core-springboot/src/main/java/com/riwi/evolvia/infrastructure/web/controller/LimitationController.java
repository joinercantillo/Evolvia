package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.LimitationUseCases;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.CreateContraindicationCommand;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.CreateLimitationCommand;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.LimitationListResult;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.LimitationMutationResult;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.SafeExercisesResult;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.UpdateLimitationCommand;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.SafetyEvaluationResult;
import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockReason;
import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockedExercise;
import com.riwi.evolvia.domain.UserRole;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.BlockReasonResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.BlockedExerciseItemResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.ContraindicationListResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.ContraindicationResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.CreateContraindicationRequest;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.CreateLimitationRequest;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.LimitationItemResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.LimitationListResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.LimitationMutationResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.SafeExerciseItemResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.SafeExercisesResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.UpdateLimitationRequest;
import jakarta.validation.Valid;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal")
public class LimitationController {
	public static final String HEADER_ACTOR_USER_ID = "X-Actor-User-Id";
	public static final String HEADER_ACTOR_ROLE = "X-Actor-Role";

	private final LimitationUseCases useCases;

	public LimitationController(LimitationUseCases useCases) {
		this.useCases = useCases;
	}

	@PostMapping("/users/{userId}/limitations")
	public ResponseEntity<LimitationMutationResponse> createLimitation(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@Valid @RequestBody CreateLimitationRequest request
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		LimitationMutationResult result = useCases.createLimitation(
				actor,
				userId,
				new CreateLimitationCommand(
						request.bodyZone(),
						request.description(),
						request.severity(),
						request.reportDate()
				)
		);
		return ResponseEntity.status(HttpStatus.CREATED).body(toMutationResponse(result));
	}

	@GetMapping("/users/{userId}/limitations")
	public LimitationListResponse listLimitations(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@RequestParam(required = false) String status
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		LimitationListResult result = useCases.listLimitations(actor, userId, status);
		List<LimitationItemResponse> items = result.items().stream()
				.map(this::toItemResponse)
				.toList();
		return new LimitationListResponse(result.userId(), result.disclaimer(), items);
	}

	@PatchMapping("/users/{userId}/limitations/{limitationId}")
	public LimitationMutationResponse updateLimitation(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@PathVariable Integer limitationId,
			@Valid @RequestBody UpdateLimitationRequest request
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		LimitationMutationResult result = useCases.updateLimitation(
				actor,
				userId,
				limitationId,
				new UpdateLimitationCommand(
						request.bodyZone(),
						request.description(),
						request.severity(),
						request.status(),
						request.reportDate()
				)
		);
		return toMutationResponse(result);
	}

	@GetMapping("/users/{userId}/safe-exercises")
	public SafeExercisesResponse evaluateSafeExercises(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		SafeExercisesResult result = useCases.evaluateSafeExercises(actor, userId);
		SafetyEvaluationResult eval = result.evaluation();

		List<SafeExerciseItemResponse> allowed = eval.allowedExercises().stream()
				.map(this::toSafeExerciseResponse)
				.toList();
		List<BlockedExerciseItemResponse> blocked = eval.blockedExercises().stream()
				.map(this::toBlockedExerciseResponse)
				.toList();

		return new SafeExercisesResponse(
				result.userId(),
				eval.rulesVersion(),
				eval.evaluatedAt(),
				result.disclaimer(),
				eval.activeLimitationsCount(),
				allowed,
				blocked
		);
	}

	@PostMapping("/contraindications")
	public ResponseEntity<ContraindicationResponse> createContraindication(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@Valid @RequestBody CreateContraindicationRequest request
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		Contraindication created = useCases.createContraindication(
				actor,
				new CreateContraindicationCommand(request.exerciseId(), request.limitationId(), request.reason())
		);
		return ResponseEntity.status(HttpStatus.CREATED).body(toContraindicationResponse(created));
	}

	@GetMapping("/contraindications")
	public ContraindicationListResponse listContraindications(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@RequestParam(required = false) Integer limitationId,
			@RequestParam(required = false) Integer exerciseId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		List<ContraindicationResponse> items = useCases.listContraindications(actor, limitationId, exerciseId)
				.stream()
				.map(this::toContraindicationResponse)
				.toList();
		return new ContraindicationListResponse(items);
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

	private LimitationMutationResponse toMutationResponse(LimitationMutationResult result) {
		Limitation l = result.limitation();
		return new LimitationMutationResponse(
				l.id(),
				l.userId(),
				l.bodyZone(),
				l.description(),
				l.severity(),
				l.status().name(),
				l.reportDate(),
				l.updatedAt(),
				result.invalidatedRecommendations(),
				result.disclaimer()
		);
	}

	private LimitationItemResponse toItemResponse(Limitation l) {
		return new LimitationItemResponse(
				l.id(),
				l.userId(),
				l.bodyZone(),
				l.description(),
				l.severity(),
				l.status().name(),
				l.reportDate(),
				l.updatedAt()
		);
	}

	private SafeExerciseItemResponse toSafeExerciseResponse(Exercise e) {
		return new SafeExerciseItemResponse(e.id(), e.name(), e.muscleGroup(), e.difficultyLevel());
	}

	private BlockedExerciseItemResponse toBlockedExerciseResponse(BlockedExercise blocked) {
		Exercise e = blocked.exercise();
		List<BlockReasonResponse> reasons = blocked.reasons().stream()
				.map(this::toBlockReasonResponse)
				.toList();
		return new BlockedExerciseItemResponse(e.id(), e.name(), e.muscleGroup(), e.difficultyLevel(), reasons);
	}

	private BlockReasonResponse toBlockReasonResponse(BlockReason reason) {
		return new BlockReasonResponse(reason.code().name(), reason.limitationId(), reason.message());
	}

	private ContraindicationResponse toContraindicationResponse(Contraindication c) {
		return new ContraindicationResponse(c.id(), c.exerciseId(), c.limitationId(), c.reason());
	}
}
