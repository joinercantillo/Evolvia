package com.riwi.evolvia.domain;

import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockReason;
import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockReasonCode;
import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockedExercise;
import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

public class SafetyRulesEngine {
	public static final String RULES_VERSION = "1.0.0";
	public static final String SELF_DECLARED_DISCLAIMER =
			"La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.";

	private static final Pattern DIACRITICS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");

	private static final Set<String> KNOWN_DIFFICULTIES = Set.of("PRINCIPIANTE", "INTERMEDIO", "AVANZADO");

	private static final Set<String> KNOWN_MUSCLE_GROUPS = Set.of(
			"piernas", "cuadriceps", "isquiotibiales", "gluteos", "pantorrillas", "gemelos", "tren inferior",
			"espalda", "pecho", "pectorales", "hombros", "brazos", "biceps", "triceps", "antebrazos", "tren superior",
			"core", "abdomen", "lumbar", "cuerpo completo", "full body"
	);

	private static final Set<String> LOWER_BODY_KEYWORDS = Set.of(
			"rodilla", "tobillo", "cadera", "pierna", "muslo", "pantorrilla", "pie", "gemelo",
			"isquiotibial", "cuadriceps", "gluteo", "menisco", "ligamento"
	);

	private static final Set<String> UPPER_BODY_KEYWORDS = Set.of(
			"hombro", "codo", "muneca", "brazo", "antebrazo", "pecho", "pectoral",
			"escapula", "mano", "manguito", "clavicula"
	);

	private static final Set<String> CORE_SPINE_KEYWORDS = Set.of(
			"lumbar", "espalda", "columna", "cuello", "cervical", "dorsal", "abdomen", "core", "hernia"
	);

	private static final Map<AnatomicalRegion, Set<String>> AFFECTED_MUSCLE_GROUPS = Map.of(
			AnatomicalRegion.LOWER_BODY, Set.of(
					"piernas", "cuadriceps", "isquiotibiales", "gluteos", "pantorrillas", "gemelos",
					"tren inferior", "cuerpo completo", "full body"
			),
			AnatomicalRegion.UPPER_BODY, Set.of(
					"hombros", "pecho", "pectorales", "espalda", "brazos", "biceps", "triceps",
					"antebrazos", "tren superior", "cuerpo completo", "full body"
			),
			AnatomicalRegion.CORE_SPINE, Set.of(
					"espalda", "lumbar", "core", "abdomen", "piernas", "gluteos",
					"cuerpo completo", "full body"
			)
	);

	public SafetyEvaluationResult evaluate(
			List<Exercise> exercises,
			List<Limitation> userLimitations,
			List<Contraindication> contraindications,
			Instant evaluatedAt
	) {
		List<Exercise> safeExercisesInput = exercises == null ? List.of() : exercises;
		List<Limitation> activeLimitations = userLimitations == null
				? List.of()
				: userLimitations.stream().filter(l -> l != null && l.isActive()).toList();
		Map<Integer, List<Contraindication>> contraindicationsByExercise = indexActiveContraindications(
				contraindications,
				activeLimitations
		);

		List<Exercise> allowed = new ArrayList<>();
		List<BlockedExercise> blocked = new ArrayList<>();

		for (Exercise exercise : safeExercisesInput) {
			if (exercise == null) {
				continue;
			}
			List<BlockReason> reasons = evaluateExercise(exercise, activeLimitations, contraindicationsByExercise);
			if (reasons.isEmpty()) {
				allowed.add(exercise);
			} else {
				blocked.add(new BlockedExercise(exercise, Collections.unmodifiableList(reasons)));
			}
		}

		return new SafetyEvaluationResult(
				RULES_VERSION,
				evaluatedAt == null ? Instant.now() : evaluatedAt,
				activeLimitations.size(),
				Collections.unmodifiableList(allowed),
				Collections.unmodifiableList(blocked)
		);
	}

	private Map<Integer, List<Contraindication>> indexActiveContraindications(
			List<Contraindication> contraindications,
			List<Limitation> activeLimitations
	) {
		if (contraindications == null || contraindications.isEmpty() || activeLimitations.isEmpty()) {
			return Map.of();
		}
		Set<Integer> activeLimitationIds = activeLimitations.stream()
				.map(Limitation::id)
				.collect(java.util.stream.Collectors.toSet());
		Map<Integer, List<Contraindication>> indexed = new LinkedHashMap<>();
		for (Contraindication contraindication : contraindications) {
			if (contraindication != null
					&& contraindication.exerciseId() != null
					&& activeLimitationIds.contains(contraindication.limitationId())) {
				indexed.computeIfAbsent(contraindication.exerciseId(), k -> new ArrayList<>())
						.add(contraindication);
			}
		}
		return indexed;
	}

	private List<BlockReason> evaluateExercise(
			Exercise exercise,
			List<Limitation> activeLimitations,
			Map<Integer, List<Contraindication>> contraindicationsByExercise
	) {
		List<BlockReason> reasons = new ArrayList<>();

		String normalizedMuscleGroup = normalize(exercise.muscleGroup());
		String normalizedDifficulty = normalizeUpper(exercise.difficultyLevel());

		if (normalizedMuscleGroup.isBlank() || normalizedDifficulty.isBlank()
				|| !KNOWN_DIFFICULTIES.contains(normalizedDifficulty)) {
			reasons.add(new BlockReason(
					BlockReasonCode.INSUFFICIENT_EXERCISE_DATA,
					null,
					"No hay información suficiente de grupo muscular o dificultad para evaluar la seguridad del ejercicio."
			));
		}

		List<Contraindication> explicitMatches = contraindicationsByExercise.getOrDefault(exercise.id(), List.of());
		for (Contraindication contraindication : explicitMatches) {
			String reasonText = (contraindication.reason() == null || contraindication.reason().isBlank())
					? "Contraindicación registrada para esta limitación."
					: contraindication.reason().trim();
			reasons.add(new BlockReason(
					BlockReasonCode.EXPLICIT_CONTRAINDICATION,
					contraindication.limitationId(),
					reasonText
			));
		}

		if (activeLimitations.isEmpty()) {
			return reasons;
		}

		if (!normalizedMuscleGroup.isBlank() && !KNOWN_MUSCLE_GROUPS.contains(normalizedMuscleGroup)) {
			reasons.add(new BlockReason(
					BlockReasonCode.INSUFFICIENT_EXERCISE_DATA,
					null,
					"El grupo muscular del ejercicio ('" + exercise.muscleGroup()
							+ "') no está clasificado; se excluye por principio fail-closed."
			));
			return reasons;
		}

		for (Limitation limitation : activeLimitations) {
			Optional<LimitationSeverity> severityOpt = LimitationSeverity.tryParse(limitation.severity());
			Optional<AnatomicalRegion> regionOpt = classifyBodyZone(limitation.bodyZone());

			if (severityOpt.isEmpty() || regionOpt.isEmpty()) {
				reasons.add(new BlockReason(
						BlockReasonCode.UNCLASSIFIED_LIMITATION_FAIL_CLOSED,
						limitation.id(),
						"La limitación activa no tiene zona corporal o severidad clasificable; se excluye por principio fail-closed."
				));
				continue;
			}

			LimitationSeverity severity = severityOpt.get();
			AnatomicalRegion region = regionOpt.get();
			Set<String> affectedGroups = AFFECTED_MUSCLE_GROUPS.getOrDefault(region, Set.of());

			if (affectedGroups.contains(normalizedMuscleGroup)
					&& isBlockedBySeverityAndDifficulty(severity, normalizedDifficulty)) {
				reasons.add(new BlockReason(
						BlockReasonCode.SEVERITY_ZONE_RULE,
						limitation.id(),
						"Ejercicio de grupo muscular '" + exercise.muscleGroup()
								+ "' (nivel " + normalizedDifficulty
								+ ") bloqueado por limitación " + severity
								+ " en '" + limitation.bodyZone() + "'."
				));
			}
		}

		return reasons;
	}

	private boolean isBlockedBySeverityAndDifficulty(LimitationSeverity severity, String normalizedDifficulty) {
		return switch (severity) {
			case SEVERA -> true;
			case MODERADA -> "INTERMEDIO".equals(normalizedDifficulty) || "AVANZADO".equals(normalizedDifficulty);
			case LEVE -> "AVANZADO".equals(normalizedDifficulty);
		};
	}

	private Optional<AnatomicalRegion> classifyBodyZone(String bodyZone) {
		String normalized = normalize(bodyZone);
		if (normalized.isBlank()) {
			return Optional.empty();
		}
		if (containsAnyKeyword(normalized, CORE_SPINE_KEYWORDS)) {
			return Optional.of(AnatomicalRegion.CORE_SPINE);
		}
		if (containsAnyKeyword(normalized, LOWER_BODY_KEYWORDS)) {
			return Optional.of(AnatomicalRegion.LOWER_BODY);
		}
		if (containsAnyKeyword(normalized, UPPER_BODY_KEYWORDS)) {
			return Optional.of(AnatomicalRegion.UPPER_BODY);
		}
		return Optional.empty();
	}

	private boolean containsAnyKeyword(String text, Set<String> keywords) {
		for (String keyword : keywords) {
			if (text.contains(keyword)) {
				return true;
			}
		}
		return false;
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

	private enum AnatomicalRegion {
		LOWER_BODY,
		UPPER_BODY,
		CORE_SPINE
	}
}
