package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;

import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.LimitationSeverity;
import com.riwi.evolvia.domain.LimitationStatus;
import com.riwi.evolvia.domain.SafetyEvaluationResult;
import com.riwi.evolvia.domain.SafetyEvaluationResult.BlockReasonCode;
import com.riwi.evolvia.domain.SafetyRulesEngine;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class SafetyRulesEngineTest {
	private final SafetyRulesEngine engine = new SafetyRulesEngine();
	private final Instant now = Instant.parse("2026-03-01T12:00:00Z");

	@Test
	void allowsValidExercisesWhenNoActiveLimitationsAndBlocksIncompleteExercisesFailClosed() {
		Exercise valid = new Exercise(1, "Puente de glúteo", "gluteos", "PRINCIPIANTE", "desc", "tec");
		Exercise missingMuscle = new Exercise(2, "Sin grupo", " ", "PRINCIPIANTE", "desc", "tec");
		Exercise unknownDifficulty = new Exercise(3, "Raro", "espalda", "EXTREMO", "desc", "tec");

		SafetyEvaluationResult result = engine.evaluate(List.of(valid, missingMuscle, unknownDifficulty), List.of(), List.of(), now);

		assertThat(result.rulesVersion()).isEqualTo(SafetyRulesEngine.RULES_VERSION);
		assertThat(result.evaluatedAt()).isEqualTo(now);
		assertThat(result.activeLimitationsCount()).isZero();
		assertThat(result.allowedExerciseIds()).containsExactly(1);
		assertThat(result.blockedExercises()).hasSize(2);
		assertThat(result.blockedExercises())
				.allSatisfy(b -> assertThat(b.reasons()).extracting(SafetyEvaluationResult.BlockReason::code)
						.contains(BlockReasonCode.INSUFFICIENT_EXERCISE_DATA));
	}

	@Test
	void appliesSeverityAndZoneRulesForMildModerateAndSevereLimitations() {
		Exercise legsBeginner = new Exercise(1, "Puente", "gluteos", "PRINCIPIANTE", null, null);
		Exercise legsIntermediate = new Exercise(2, "Zancada", "piernas", "INTERMEDIO", null, null);
		Exercise legsAdvanced = new Exercise(3, "Sentadilla con salto", "piernas", "AVANZADO", null, null);
		Exercise upperBeginner = new Exercise(4, "Remo banda", "espalda", "PRINCIPIANTE", null, null);
		Exercise upperIntermediate = new Exercise(5, "Press hombro", "hombros", "INTERMEDIO", null, null);

		Limitation mildKnee = limitation(10, "rodilla izquierda", "LEVE", LimitationStatus.ACTIVA);
		SafetyEvaluationResult mildResult = engine.evaluate(
				List.of(legsBeginner, legsIntermediate, legsAdvanced, upperBeginner),
				List.of(mildKnee),
				List.of(),
				now
		);
		assertThat(mildResult.allowedExerciseIds()).containsExactlyInAnyOrder(1, 2, 4);
		assertThat(mildResult.blockedExercises()).hasSize(1);
		assertThat(mildResult.blockedExercises().getFirst().exercise().id()).isEqualTo(3);
		assertThat(mildResult.blockedExercises().getFirst().reasons().getFirst().code())
				.isEqualTo(BlockReasonCode.SEVERITY_ZONE_RULE);

		Limitation moderateShoulder = limitation(11, "hombro derecho", "MODERADA", LimitationStatus.ACTIVA);
		SafetyEvaluationResult moderateResult = engine.evaluate(
				List.of(upperBeginner, upperIntermediate, legsBeginner),
				List.of(moderateShoulder),
				List.of(),
				now
		);
		assertThat(moderateResult.allowedExerciseIds()).containsExactlyInAnyOrder(1, 4);
		assertThat(moderateResult.blockedExercises()).hasSize(1);
		assertThat(moderateResult.blockedExercises().getFirst().exercise().id()).isEqualTo(5);

		Limitation severeLumbar = limitation(12, "zona lumbar", "SEVERA", LimitationStatus.ACTIVA);
		SafetyEvaluationResult severeResult = engine.evaluate(
				List.of(legsBeginner, upperBeginner, upperIntermediate),
				List.of(severeLumbar),
				List.of(),
				now
		);
		assertThat(severeResult.allowedExerciseIds()).containsExactly(5);
		assertThat(severeResult.blockedExercises()).extracting(b -> b.exercise().id())
				.containsExactlyInAnyOrder(1, 4);
	}

	@Test
	void appliesExplicitContraindicationsOnlyForActiveLimitations() {
		Exercise bridge = new Exercise(1, "Puente", "gluteos", "PRINCIPIANTE", null, null);
		Limitation active = limitation(1, "rodilla izquierda", "LEVE", LimitationStatus.ACTIVA);
		Limitation resolved = limitation(2, "rodilla derecha", "SEVERA", LimitationStatus.RESUELTA);

		Contraindication activeContra = new Contraindication(100, 1, 1, "Dolor al extender cadera");
		Contraindication resolvedContra = new Contraindication(101, 1, 2, "Ya superada");

		SafetyEvaluationResult withActive = engine.evaluate(
				List.of(bridge),
				List.of(active, resolved),
				List.of(activeContra, resolvedContra),
				now
		);
		assertThat(withActive.allowedExercises()).isEmpty();
		assertThat(withActive.blockedExercises()).hasSize(1);
		assertThat(withActive.blockedExercises().getFirst().reasons()).hasSize(1);
		assertThat(withActive.blockedExercises().getFirst().reasons().getFirst().code())
				.isEqualTo(BlockReasonCode.EXPLICIT_CONTRAINDICATION);
		assertThat(withActive.blockedExercises().getFirst().reasons().getFirst().message())
				.isEqualTo("Dolor al extender cadera");

		SafetyEvaluationResult onlyResolved = engine.evaluate(
				List.of(bridge),
				List.of(resolved),
				List.of(resolvedContra),
				now
		);
		assertThat(onlyResolved.allowedExerciseIds()).containsExactly(1);
		assertThat(onlyResolved.blockedExercises()).isEmpty();
	}

	@Test
	void appliesFailClosedWhenLimitationOrExerciseMuscleGroupIsUnclassified() {
		Exercise unknownMuscle = new Exercise(1, "Especial", "fascia plantar exotica", "PRINCIPIANTE", null, null);
		Exercise valid = new Exercise(2, "Remo", "espalda", "PRINCIPIANTE", null, null);
		Limitation unclassifiedZone = limitation(20, "zona desconocida xyz", "LEVE", LimitationStatus.ACTIVA);
		Limitation unclassifiedSeverity = limitation(21, "rodilla", "CRITICA_DESCONOCIDA", LimitationStatus.ACTIVA);
		Limitation validKnee = limitation(22, "rodilla", "LEVE", LimitationStatus.ACTIVA);

		SafetyEvaluationResult unknownMuscleRes = engine.evaluate(List.of(unknownMuscle), List.of(validKnee), List.of(), now);
		assertThat(unknownMuscleRes.allowedExercises()).isEmpty();
		assertThat(unknownMuscleRes.blockedExercises().getFirst().reasons().getFirst().code())
				.isEqualTo(BlockReasonCode.INSUFFICIENT_EXERCISE_DATA);

		SafetyEvaluationResult unknownZoneRes = engine.evaluate(List.of(valid), List.of(unclassifiedZone), List.of(), now);
		assertThat(unknownZoneRes.allowedExercises()).isEmpty();
		assertThat(unknownZoneRes.blockedExercises().getFirst().reasons().getFirst().code())
				.isEqualTo(BlockReasonCode.UNCLASSIFIED_LIMITATION_FAIL_CLOSED);

		SafetyEvaluationResult unknownSeverityRes = engine.evaluate(List.of(valid), List.of(unclassifiedSeverity), List.of(), now);
		assertThat(unknownSeverityRes.allowedExercises()).isEmpty();
		assertThat(unknownSeverityRes.blockedExercises().getFirst().reasons().getFirst().code())
				.isEqualTo(BlockReasonCode.UNCLASSIFIED_LIMITATION_FAIL_CLOSED);
	}

	@Test
	void handlesNullInputsAndEnumParsersSafely() {
		SafetyEvaluationResult result = engine.evaluate(null, null, null, null);
		assertThat(result.allowedExercises()).isEmpty();
		assertThat(result.blockedExercises()).isEmpty();
		assertThat(result.evaluatedAt()).isNotNull();

		assertThat(LimitationSeverity.tryParse("  moderada ")).contains(LimitationSeverity.MODERADA);
		assertThat(LimitationSeverity.tryParse("desconocida")).isEmpty();
		assertThat(LimitationSeverity.tryParse(null)).isEmpty();

		assertThat(LimitationStatus.tryParse("resuelta")).contains(LimitationStatus.RESUELTA);
		assertThat(LimitationStatus.tryParse("otra")).isEmpty();
		assertThat(LimitationStatus.tryParse(" ")).isEmpty();
	}

	private Limitation limitation(Integer id, String zone, String severity, LimitationStatus status) {
		return new Limitation(id, 1, zone, "desc", severity, status, LocalDate.of(2026, 2, 1), LocalDateTime.now());
	}
}
