package com.riwi.evolvia.domain;

public record PhysicalProfile(
		Integer id,
		Integer userId,
		Double heightCm,
		Double weightKg,
		String activityLevel,
		String medicalConditions
) {
}

