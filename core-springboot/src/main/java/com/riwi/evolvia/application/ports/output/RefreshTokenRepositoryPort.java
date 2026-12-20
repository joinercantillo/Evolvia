package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.RefreshToken;
import java.util.Optional;

public interface RefreshTokenRepositoryPort {
	Optional<RefreshToken> findByTokenHash(String tokenHash);

	RefreshToken save(RefreshToken refreshToken);

	void revokeAllForUser(Integer userId);

	boolean revokeIfActive(Integer id);
}
