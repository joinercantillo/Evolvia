package com.riwi.evolvia.domain;

public record Contraindication(
		Integer id,
		Integer exerciseId,
		Integer limitationId,
		String reason
) {
}
