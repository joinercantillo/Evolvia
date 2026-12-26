package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.ExerciseCatalogUseCases;
import com.riwi.evolvia.application.ports.input.LimitationUseCases.ActorContext;
import com.riwi.evolvia.application.ports.output.ContraindicationRepositoryPort;
import com.riwi.evolvia.application.ports.output.ExerciseRepositoryPort;
import com.riwi.evolvia.application.ports.output.LimitationAuditPort;
import com.riwi.evolvia.application.ports.output.LimitationRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.application.service.DomainExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.DomainExceptions.NotFoundException;
import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.ExerciseCatalogModels.EligibilityFilter;
import com.riwi.evolvia.domain.ExerciseCatalogModels.EligibilityStatus;
import com.riwi.evolvia.domain.ExerciseCatalogModels.EnvironmentAlternatives;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseAlternative;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogFacets;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogItem;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogPage;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseCatalogQuery;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseDetail;
import com.riwi.evolvia.domain.ExerciseCatalogModels.ExerciseMedia;
import com.riwi.evolvia.domain.ExerciseEnvironment;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.SafetyEvaluationResult;
import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockReason;
import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockedExercise;
import com.riwi.evolvia.domain.SafetyRulesEngine;
import com.riwi.evolvia.domain.UserRole;
import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ExerciseCatalogService implements ExerciseCatalogUseCases {
	public static final int DEFAULT_PAGE = 0;
	public static final int DEFAULT_SIZE = 9;
	public static final int MAX_SIZE = 50;
	private static final int MAX_SEARCH_LENGTH = 120;
	private static final int MAX_FILTER_TEXT_LENGTH = 80;

	private static final Pattern DIACRITICS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");
	private static final Pattern SAFE_SEARCH_PATTERN = Pattern.compile("^[\\p{L}\\p{N}\\s\\-_,./()]+$");
	private static final Pattern SAFE_CATEGORY_PATTERN = Pattern.compile("^[\\p{L}\\s\\-_]+$");
	private static final List<String> CANONICAL_DIFFICULTIES = List.of("PRINCIPIANTE", "INTERMEDIO", "AVANZADO");
	private static final Set<String> ALLOWED_DIFFICULTIES = Set.copyOf(CANONICAL_DIFFICULTIES);

	private final ExerciseRepositoryPort exerciseRepository;
	private final LimitationRepositoryPort limitationRepository;
	private final ContraindicationRepositoryPort contraindicationRepository;
	private final UserRepositoryPort userRepository;
	private final LimitationAuditPort auditPort;
	private final SafetyRulesEngine safetyRulesEngine;

	public ExerciseCatalogService(
			ExerciseRepositoryPort exerciseRepository,
			LimitationRepositoryPort limitationRepository,
			ContraindicationRepositoryPort contraindicationRepository,
			UserRepositoryPort userRepository,
			LimitationAuditPort auditPort,
			SafetyRulesEngine safetyRulesEngine
	) {
		this.exerciseRepository = exerciseRepository;
		this.limitationRepository = limitationRepository;
		this.contraindicationRepository = contraindicationRepository;
		this.userRepository = userRepository;
		this.auditPort = auditPort;
		this.safetyRulesEngine = safetyRulesEngine;
	}

	@Override
	@Transactional
	public ExerciseCatalogPage listExercises(
			ActorContext actor,
			Integer targetUserId,
			ExerciseCatalogQuery rawQuery
	) {
		validateActor(actor);
		authorizeRead(actor, targetUserId, "LIST_EXERCISE_CATALOG");
		ensureUserExists(targetUserId);

		ValidatedQuery query = validateQuery(rawQuery);
		List<Exercise> allExercises = exerciseRepository.findAll();
		SafetyEvaluationResult evaluation = evaluateCatalog(targetUserId, allExercises);
		Map<Integer, List<BlockReason>> blockReasonsByExercise = indexBlockReasons(evaluation);

		List<ExerciseCatalogItem> evaluatedItems = allExercises.stream()
				.map(exercise -> toCatalogItem(exercise, blockReasonsByExercise))
				.toList();

		ExerciseCatalogFacets facets = buildFacets(allExercises);

		List<ExerciseCatalogItem> filtered = evaluatedItems.stream()
				.filter(item -> matchesQuery(item, query))
				.toList();

		long totalElements = filtered.size();
		int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / query.size());
		int fromIndex = query.page() * query.size();
		List<ExerciseCatalogItem> pageItems;
		if (fromIndex >= filtered.size()) {
			pageItems = List.of();
		} else {
			int toIndex = Math.min(fromIndex + query.size(), filtered.size());
			pageItems = filtered.subList(fromIndex, toIndex);
		}

		auditPort.record(
				actor.userId(),
				actor.role(),
				targetUserId,
				null,
				"LIST_EXERCISE_CATALOG",
				"rulesVersion=" + evaluation.rulesVersion()
						+ ";total=" + totalElements
						+ ";page=" + query.page()
						+ ";size=" + query.size()
		);

		return new ExerciseCatalogPage(
				targetUserId,
				evaluation.rulesVersion(),
				evaluation.evaluatedAt(),
				SafetyRulesEngine.SELF_DECLARED_DISCLAIMER,
				evaluation.activeLimitationsCount(),
				query.page(),
				query.size(),
				totalElements,
				totalPages,
				facets,
				pageItems
		);
	}

	@Override
	@Transactional
	public ExerciseDetail getExerciseDetail(ActorContext actor, Integer targetUserId, Integer exerciseId) {
		validateActor(actor);
		authorizeRead(actor, targetUserId, "VIEW_EXERCISE_DETAIL");
		ensureUserExists(targetUserId);

		if (exerciseId == null || exerciseId <= 0) {
			throw new BadRequestException("exerciseId inválido");
		}

		List<Exercise> allExercises = exerciseRepository.findAll();
		Exercise targetExercise = allExercises.stream()
				.filter(e -> exerciseId.equals(e.id()))
				.findFirst()
				.orElseThrow(() -> new NotFoundException("Ejercicio no encontrado"));

		SafetyEvaluationResult evaluation = evaluateCatalog(targetUserId, allExercises);
		Map<Integer, List<BlockReason>> blockReasonsByExercise = indexBlockReasons(evaluation);
		ExerciseCatalogItem item = toCatalogItem(targetExercise, blockReasonsByExercise);

		List<EnvironmentAlternatives> alternativesByEnvironment = buildSafeAlternatives(
				targetExercise,
				evaluation.allowedExercises()
		);

		auditPort.record(
				actor.userId(),
				actor.role(),
				targetUserId,
				null,
				"VIEW_EXERCISE_DETAIL",
				"exerciseId=" + exerciseId + ";allowed=" + item.allowed()
		);

		return new ExerciseDetail(
				targetUserId,
				evaluation.rulesVersion(),
				evaluation.evaluatedAt(),
				SafetyRulesEngine.SELF_DECLARED_DISCLAIMER,
				evaluation.activeLimitationsCount(),
				item,
				alternativesByEnvironment
		);
	}

	private SafetyEvaluationResult evaluateCatalog(Integer userId, List<Exercise> allExercises) {
		List<Limitation> userLimitations = limitationRepository.findByUserId(userId);
		List<Integer> activeLimitationIds = userLimitations.stream()
				.filter(Limitation::isActive)
				.map(Limitation::id)
				.toList();
		List<Contraindication> contraindications = contraindicationRepository.findByLimitationIds(activeLimitationIds);
		return safetyRulesEngine.evaluate(allExercises, userLimitations, contraindications, Instant.now());
	}

	private Map<Integer, List<BlockReason>> indexBlockReasons(SafetyEvaluationResult evaluation) {
		Map<Integer, List<BlockReason>> indexed = new LinkedHashMap<>();
		for (BlockedExercise blocked : evaluation.blockedExercises()) {
			indexed.put(blocked.exercise().id(), blocked.reasons());
		}
		return indexed;
	}

	private ExerciseCatalogItem toCatalogItem(
			Exercise exercise,
			Map<Integer, List<BlockReason>> blockReasonsByExercise
	) {
		List<BlockReason> reasons = blockReasonsByExercise.getOrDefault(exercise.id(), List.of());
		boolean allowed = reasons.isEmpty();
		EligibilityStatus status = allowed ? EligibilityStatus.PERMITIDO : EligibilityStatus.BLOQUEADO;
		String equipment = (exercise.equipment() == null || exercise.equipment().isBlank())
				? "SIN_EQUIPO"
				: exercise.equipment().trim().toUpperCase(Locale.ROOT);
		String environment = ExerciseEnvironment.tryParse(exercise.environment())
				.map(Enum::name)
				.orElse(ExerciseEnvironment.CASA_SIN_EQUIPO.name());

		String fallbackAlt = buildFallbackAltText(exercise);
		ExerciseMedia media = new ExerciseMedia(
				blankToNull(exercise.mediaUrl()),
				blankToNull(exercise.mediaType()),
				fallbackAlt,
				blankToNull(exercise.mediaSource()),
				blankToNull(exercise.mediaLicense())
		);

		return new ExerciseCatalogItem(
				exercise.id(),
				exercise.name(),
				exercise.muscleGroup(),
				exercise.difficultyLevel(),
				exercise.description(),
				exercise.correctTechnique(),
				equipment,
				environment,
				media,
				status,
				allowed,
				reasons
		);
	}

	private String buildFallbackAltText(Exercise exercise) {
		if (exercise.mediaAltText() != null && !exercise.mediaAltText().isBlank()) {
			return exercise.mediaAltText().trim();
		}
		String technique = exercise.correctTechnique() == null ? "" : exercise.correctTechnique().trim();
		if (!technique.isEmpty()) {
			return "Guía técnica de " + exercise.name() + ": " + technique;
		}
		return "Ejercicio " + exercise.name() + " para " + exercise.muscleGroup() + ".";
	}

	private List<EnvironmentAlternatives> buildSafeAlternatives(
			Exercise targetExercise,
			List<Exercise> allowedExercises
	) {
		String targetMuscle = normalize(targetExercise.muscleGroup());
		List<EnvironmentAlternatives> result = new ArrayList<>();

		for (ExerciseEnvironment env : ExerciseEnvironment.values()) {
			List<ExerciseAlternative> matches = allowedExercises.stream()
					.filter(candidate -> !targetExercise.id().equals(candidate.id()))
					.filter(candidate -> targetMuscle.equals(normalize(candidate.muscleGroup())))
					.filter(candidate -> env.name().equals(resolveEnvironmentName(candidate.environment())))
					.map(candidate -> new ExerciseAlternative(
							candidate.id(),
							candidate.name(),
							candidate.muscleGroup(),
							candidate.difficultyLevel(),
							resolveEquipmentName(candidate.equipment()),
							env.name()
					))
					.toList();
			result.add(new EnvironmentAlternatives(env, !matches.isEmpty(), matches));
		}

		return result;
	}

	private ExerciseCatalogFacets buildFacets(List<Exercise> exercises) {
		Set<String> muscleGroups = new TreeSet<>();
		Set<String> equipments = new TreeSet<>();
		for (Exercise exercise : exercises) {
			if (exercise.muscleGroup() != null && !exercise.muscleGroup().isBlank()) {
				muscleGroups.add(exercise.muscleGroup().trim().toLowerCase(Locale.ROOT));
			}
			equipments.add(resolveEquipmentName(exercise.equipment()));
		}
		List<String> environments = List.of(
				ExerciseEnvironment.CASA_SIN_EQUIPO.name(),
				ExerciseEnvironment.CASA_CON_EQUIPO.name(),
				ExerciseEnvironment.GIMNASIO.name()
		);
		return new ExerciseCatalogFacets(
				List.copyOf(muscleGroups),
				CANONICAL_DIFFICULTIES,
				List.copyOf(equipments),
				environments
		);
	}

	private boolean matchesQuery(ExerciseCatalogItem item, ValidatedQuery query) {
		if (query.searchNormalized() != null) {
			String haystack = normalize(String.join(" ",
					nonNull(item.name()),
					nonNull(item.muscleGroup()),
					nonNull(item.description()),
					nonNull(item.correctTechnique()),
					nonNull(item.equipment())
			));
			if (!haystack.contains(query.searchNormalized())) {
				return false;
			}
		}
		if (query.muscleGroupNormalized() != null
				&& !normalize(item.muscleGroup()).equals(query.muscleGroupNormalized())) {
			return false;
		}
		if (query.difficulty() != null
				&& !normalizeUpper(item.difficultyLevel()).equals(query.difficulty())) {
			return false;
		}
		if (query.equipmentNormalized() != null
				&& !normalizeUpper(item.equipment()).equals(query.equipmentNormalized())) {
			return false;
		}
		if (query.environment() != null
				&& !query.environment().name().equals(item.environment())) {
			return false;
		}
		return switch (query.eligibility()) {
			case ALL -> true;
			case ALLOWED -> item.allowed();
			case BLOCKED -> !item.allowed();
			default -> true;
		};
	}

	private ValidatedQuery validateQuery(ExerciseCatalogQuery raw) {
		if (raw == null) {
			return new ValidatedQuery(null, null, null, null, null, EligibilityFilter.ALL, DEFAULT_PAGE, DEFAULT_SIZE);
		}
		int page = raw.page() == null ? DEFAULT_PAGE : raw.page();
		if (page < 0) {
			throw new BadRequestException("El parámetro page debe ser mayor o igual a 0");
		}
		int size = raw.size() == null ? DEFAULT_SIZE : raw.size();
		if (size < 1 || size > MAX_SIZE) {
			throw new BadRequestException("El parámetro size debe estar entre 1 y " + MAX_SIZE);
		}

		String searchNormalized = null;
		if (raw.search() != null && !raw.search().isBlank()) {
			String trimmed = raw.search().trim();
			if (trimmed.length() > MAX_SEARCH_LENGTH) {
				throw new BadRequestException("El término de búsqueda no puede superar " + MAX_SEARCH_LENGTH + " caracteres");
			}
			if (!SAFE_SEARCH_PATTERN.matcher(trimmed).matches()) {
				throw new BadRequestException("El término de búsqueda contiene caracteres no permitidos");
			}
			searchNormalized = normalize(trimmed);
		}

		String muscleGroupNormalized = null;
		if (raw.muscleGroup() != null && !raw.muscleGroup().isBlank()) {
			String trimmed = raw.muscleGroup().trim();
			if (trimmed.length() > MAX_FILTER_TEXT_LENGTH) {
				throw new BadRequestException("El grupo muscular no puede superar " + MAX_FILTER_TEXT_LENGTH + " caracteres");
			}
			if (!SAFE_CATEGORY_PATTERN.matcher(trimmed).matches()) {
				throw new BadRequestException("El grupo muscular contiene caracteres no permitidos");
			}
			muscleGroupNormalized = normalize(trimmed);
		}

		String difficulty = null;
		if (raw.difficulty() != null && !raw.difficulty().isBlank()) {
			String candidate = normalizeUpper(raw.difficulty());
			if (!ALLOWED_DIFFICULTIES.contains(candidate)) {
				throw new BadRequestException("Dificultad inválida; use PRINCIPIANTE, INTERMEDIO o AVANZADO");
			}
			difficulty = candidate;
		}

		String equipmentNormalized = null;
		if (raw.equipment() != null && !raw.equipment().isBlank()) {
			String trimmed = raw.equipment().trim();
			if (trimmed.length() > MAX_FILTER_TEXT_LENGTH) {
				throw new BadRequestException("El equipo no puede superar " + MAX_FILTER_TEXT_LENGTH + " caracteres");
			}
			if (!SAFE_CATEGORY_PATTERN.matcher(trimmed).matches()) {
				throw new BadRequestException("El equipo contiene caracteres no permitidos");
			}
			equipmentNormalized = normalizeUpper(trimmed);
		}

		ExerciseEnvironment environment = null;
		if (raw.environment() != null && !raw.environment().isBlank()) {
			environment = ExerciseEnvironment.tryParse(raw.environment())
					.orElseThrow(() -> new BadRequestException(
							"Entorno inválido; use CASA_SIN_EQUIPO, CASA_CON_EQUIPO o GIMNASIO"
					));
		}

		EligibilityFilter eligibility = EligibilityFilter.ALL;
		if (raw.eligibility() != null && !raw.eligibility().isBlank()) {
			eligibility = EligibilityFilter.tryParse(raw.eligibility())
					.orElseThrow(() -> new BadRequestException("Filtro eligibility inválido; use ALL, ALLOWED o BLOCKED"));
		}

		return new ValidatedQuery(
				searchNormalized,
				muscleGroupNormalized,
				difficulty,
				equipmentNormalized,
				environment,
				eligibility,
				page,
				size
		);
	}

	private void validateActor(ActorContext actor) {
		if (actor == null || actor.userId() == null || actor.userId() <= 0 || actor.role() == null) {
			throw new BadRequestException("Contexto de actor inválido");
		}
	}

	private void authorizeRead(ActorContext actor, Integer targetUserId, String action) {
		if (targetUserId == null || targetUserId <= 0) {
			throw new BadRequestException("Usuario objetivo inválido");
		}
		boolean allowed = actor.role() == UserRole.ADMIN
				|| actor.role() == UserRole.ENTRENADOR
				|| (actor.role() == UserRole.ATLETA && actor.userId().equals(targetUserId));
		if (!allowed) {
			auditPort.record(actor.userId(), actor.role(), targetUserId, null, "DENIED_" + action, "ownership_or_role");
			throw new ForbiddenException("No tiene permisos para consultar el catálogo para este usuario");
		}
	}

	private void ensureUserExists(Integer userId) {
		userRepository.findById(userId)
				.orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
	}

	private String resolveEnvironmentName(String raw) {
		return ExerciseEnvironment.tryParse(raw)
				.map(Enum::name)
				.orElse(ExerciseEnvironment.CASA_SIN_EQUIPO.name());
	}

	private String resolveEquipmentName(String raw) {
		return (raw == null || raw.isBlank()) ? "SIN_EQUIPO" : raw.trim().toUpperCase(Locale.ROOT);
	}

	private String blankToNull(String value) {
		if (value == null || value.isBlank()) {
			return null;
		}
		return value.trim();
	}

	private String nonNull(String value) {
		return value == null ? "" : value;
	}

	private String normalize(String value) {
		if (value == null) {
			return "";
		}
		String decomposed = Normalizer.normalize(value.trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFD);
		return DIACRITICS.matcher(decomposed).replaceAll("");
	}

	private String normalizeUpper(String value) {
		return normalize(value).toUpperCase(Locale.ROOT);
	}

	private record ValidatedQuery(
			String searchNormalized,
			String muscleGroupNormalized,
			String difficulty,
			String equipmentNormalized,
			ExerciseEnvironment environment,
			EligibilityFilter eligibility,
			int page,
			int size
	) {
	}
}
