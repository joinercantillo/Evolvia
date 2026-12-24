package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.ExerciseCatalogUseCases;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.domain.ExerciseCatalogModels.EnvironmentAlternatives;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseAlternative;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogFacets;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogItem;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogPage;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogQuery;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseDetail;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseMedia;
import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockReason;
import com.riwi.evolvia.domain.UserRole;
import com.riwi.evolvia.infrastructure.web.dto.ExerciseCatalogDtos.EnvironmentAlternativesResponse;
import com.riwi.evolvia.infrastructure.web.dto.ExerciseCatalogDtos.ExerciseAlternativeResponse;
import com.riwi.evolvia.infrastructure.web.dto.ExerciseCatalogDtos.ExerciseCatalogFacetsResponse;
import com.riwi.evolvia.infrastructure.web.dto.ExerciseCatalogDtos.ExerciseCatalogItemResponse;
import com.riwi.evolvia.infrastructure.web.dto.ExerciseCatalogDtos.ExerciseCatalogPageResponse;
import com.riwi.evolvia.infrastructure.web.dto.ExerciseCatalogDtos.ExerciseDetailResponse;
import com.riwi.evolvia.infrastructure.web.dto.ExerciseCatalogDtos.ExerciseMediaResponse;
import com.riwi.evolvia.infrastructure.web.dto.LimitationDtos.BlockReasonResponse;
import java.util.Locale;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal")
public class ExerciseCatalogController {
	public static final String HEADER_ACTOR_USER_ID = "X-Actor-User-Id";
	public static final String HEADER_ACTOR_ROLE = "X-Actor-Role";

	private final ExerciseCatalogUseCases useCases;

	public ExerciseCatalogController(ExerciseCatalogUseCases useCases) {
		this.useCases = useCases;
	}

	@GetMapping("/users/{userId}/exercises")
	public ExerciseCatalogPageResponse listExercises(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@RequestParam(required = false) String q,
			@RequestParam(required = false) String muscleGroup,
			@RequestParam(required = false) String difficulty,
			@RequestParam(required = false) String equipment,
			@RequestParam(required = false) String environment,
			@RequestParam(required = false) String eligibility,
			@RequestParam(required = false) Integer page,
			@RequestParam(required = false) Integer size
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		ExerciseCatalogPage result = useCases.listExercises(
				actor,
				userId,
				new ExerciseCatalogQuery(q, muscleGroup, difficulty, equipment, environment, eligibility, page, size)
		);
		return toPageResponse(result);
	}

	@GetMapping("/users/{userId}/exercises/{exerciseId}")
	public ExerciseDetailResponse getExerciseDetail(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@PathVariable Integer exerciseId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		ExerciseDetail result = useCases.getExerciseDetail(actor, userId, exerciseId);
		return toDetailResponse(result);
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

	private ExerciseCatalogPageResponse toPageResponse(ExerciseCatalogPage page) {
		ExerciseCatalogFacets facets = page.facets();
		return new ExerciseCatalogPageResponse(
				page.userId(),
				page.rulesVersion(),
				page.evaluatedAt(),
				page.disclaimer(),
				page.activeLimitationsCount(),
				page.page(),
				page.size(),
				page.totalElements(),
				page.totalPages(),
				new ExerciseCatalogFacetsResponse(
						facets.muscleGroups(),
						facets.difficultyLevels(),
						facets.equipments(),
						facets.environments()
				),
				page.items().stream().map(this::toItemResponse).toList()
		);
	}

	private ExerciseDetailResponse toDetailResponse(ExerciseDetail detail) {
		return new ExerciseDetailResponse(
				detail.userId(),
				detail.rulesVersion(),
				detail.evaluatedAt(),
				detail.disclaimer(),
				detail.activeLimitationsCount(),
				toItemResponse(detail.exercise()),
				detail.alternativesByEnvironment().stream()
						.map(this::toEnvironmentAlternativesResponse)
						.toList()
		);
	}

	private ExerciseCatalogItemResponse toItemResponse(ExerciseCatalogItem item) {
		ExerciseMedia media = item.media();
		return new ExerciseCatalogItemResponse(
				item.id(),
				item.name(),
				item.muscleGroup(),
				item.difficultyLevel(),
				item.description(),
				item.correctTechnique(),
				item.equipment(),
				item.environment(),
				new ExerciseMediaResponse(
						media.url(),
						media.type(),
						media.altText(),
						media.source(),
						media.license()
				),
				item.eligibilityStatus().name(),
				item.allowed(),
				item.blockReasons().stream().map(this::toBlockReasonResponse).toList()
		);
	}

	private EnvironmentAlternativesResponse toEnvironmentAlternativesResponse(EnvironmentAlternatives envAlts) {
		return new EnvironmentAlternativesResponse(
				envAlts.environment().name(),
				envAlts.available(),
				envAlts.alternatives().stream().map(this::toAlternativeResponse).toList()
		);
	}

	private ExerciseAlternativeResponse toAlternativeResponse(ExerciseAlternative alt) {
		return new ExerciseAlternativeResponse(
				alt.id(),
				alt.name(),
				alt.muscleGroup(),
				alt.difficultyLevel(),
				alt.equipment(),
				alt.environment()
		);
	}

	private BlockReasonResponse toBlockReasonResponse(BlockReason reason) {
		return new BlockReasonResponse(reason.code().name(), reason.limitationId(), reason.message());
	}
}
