package com.riwi.evolvia.application.ports.input;

import com.riwi.evolvia.domain.AnthropometricMeasurement;
import com.riwi.evolvia.domain.ProgressRecord;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.util.List;

public interface AnthropometryUseCases {
	MeasurementWithProgress createMeasurement(
			ActorContext actor,
			Integer targetUserId,
			CreateMeasurementCommand command
	);

	MeasurementHistoryResult listMeasurements(
			ActorContext actor,
			Integer targetUserId,
			LocalDate from,
			LocalDate to
	);

	LatestMeasurementResult getLatestMeasurement(ActorContext actor, Integer targetUserId);

	ProgressHistoryResult listProgress(
			ActorContext actor,
			Integer targetUserId,
			LocalDate from,
			LocalDate to,
			String indicator
	);

	record ActorContext(Integer userId, UserRole role) {
	}

	record CreateMeasurementCommand(
			LocalDate date,
			Double weightKg,
			Double bodyFatPercentage,
			Double waistCircumferenceCm,
			Double hipCircumferenceCm
	) {
	}

	record MeasurementWithProgress(
			AnthropometricMeasurement measurement,
			List<ProgressRecord> progressRecords
	) {
	}

	record MeasurementHistoryResult(
			Integer userId,
			LocalDate from,
			LocalDate to,
			List<AnthropometricMeasurement> items
	) {
	}

	record LatestMeasurementResult(
			Integer userId,
			MeasurementWithProgress latest
	) {
	}

	record ProgressHistoryResult(
			Integer userId,
			LocalDate from,
			LocalDate to,
			String indicator,
			List<ProgressRecord> items
	) {
	}
}
