package com.riwi.evolvia.infrastructure.web.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.List;

public final class AnthropometryDtos {
	private AnthropometryDtos() {
	}

	public record CreateMeasurementRequest(
			@NotNull LocalDate date,
			Double weightKg,
			Double bodyFatPercentage,
			Double waistCircumferenceCm,
			Double hipCircumferenceCm
	) {
	}

	public record ProgressRecordResponse(
			Integer id,
			Integer measurementId,
			LocalDate date,
			String indicator,
			Double value
	) {
	}

	public record MeasurementResponse(
			Integer id,
			Integer userId,
			LocalDate date,
			Double weightKg,
			Double bodyFatPercentage,
			Double waistCircumferenceCm,
			Double hipCircumferenceCm,
			Double waistToHipRatio,
			List<ProgressRecordResponse> progressRecords
	) {
	}

	public record MeasurementListResponse(
			Integer userId,
			LocalDate from,
			LocalDate to,
			int count,
			List<MeasurementResponse> items
	) {
	}

	public record LatestMeasurementResponse(
			Integer userId,
			MeasurementResponse measurement
	) {
	}

	public record ProgressRecordListResponse(
			Integer userId,
			LocalDate from,
			LocalDate to,
			String indicator,
			int count,
			List<ProgressRecordResponse> items
	) {
	}
}
