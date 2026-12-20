package com.riwi.evolvia.domain;

import java.time.LocalDateTime;

public record RefreshToken(
		Integer id,
		Integer userId,
		String tokenHash,
		LocalDateTime expiresAt,
		boolean revoked,
		LocalDateTime createdAt
) {
}
