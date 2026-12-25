package com.riwi.evolvia.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

public record AnthropometricMeasurement(
		Integer id,
		Integer userId,
		LocalDate date,
		Double weightKg,
		Double bodyFatPercentage,
		Double waistCircumferenceCm,
		Double hipCircumferenceCm
) {
	public Double waistToHipRatio() {
		if (waistCircumferenceCm == null || hipCircumferenceCm == null || hipCircumferenceCm <= 0.0) {
			return null;
		}
		return BigDecimal.valueOf(waistCircumferenceCm / hipCircumferenceCm)
				.setScale(2, RoundingMode.HALF_UP)
				.doubleValue();
	}
}
