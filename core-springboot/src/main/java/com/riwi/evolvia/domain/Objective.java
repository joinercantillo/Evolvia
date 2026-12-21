package com.riwi.evolvia.domain;

import java.time.LocalDate;

public record Objective(
		Integer id,
		Integer userId,
		String type,
		Double targetValue,
		LocalDate deadline,
		String status
) {
}

