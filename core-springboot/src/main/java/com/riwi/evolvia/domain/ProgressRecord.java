package com.riwi.evolvia.domain;

import java.time.LocalDate;

public record ProgressRecord(
		Integer id,
		Integer userId,
		Integer measurementId,
		LocalDate date,
		String indicator,
		Double value
) {
}
