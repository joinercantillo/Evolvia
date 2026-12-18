package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.RefreshTokenRepositoryPort;
import com.riwi.evolvia.domain.RefreshToken;
import com.riwi.evolvia.infrastructure.jpa.entity.RefreshTokenEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.RefreshTokenJpaRepository;
import java.util.Optional;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class RefreshTokenRepositoryAdapter implements RefreshTokenRepositoryPort {
	private final RefreshTokenJpaRepository repository;

	public RefreshTokenRepositoryAdapter(RefreshTokenJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public Optional<RefreshToken> findByTokenHash(String tokenHash) {
		return repository.findByTokenHash(tokenHash).map(this::toDomain);
	}

	@Override
	public RefreshToken save(RefreshToken refreshToken) {
		RefreshTokenEntity entity;
		if (refreshToken.id() == null) {
			entity = new RefreshTokenEntity();
		} else {
			entity = repository.findById(refreshToken.id())
					.orElseThrow(() -> new IllegalStateException("Refresh token no existe"));
		}
		entity.setUserId(refreshToken.userId());
		entity.setTokenHash(refreshToken.tokenHash());
		entity.setExpiresAt(refreshToken.expiresAt());
		entity.setRevoked(refreshToken.revoked());
		entity.setCreatedAt(refreshToken.createdAt());
		return toDomain(repository.save(entity));
	}

	@Override
	@Transactional
	public void revokeAllForUser(Integer userId) {
		repository.revokeAllForUser(userId);
	}

	@Override
	@Transactional
	public boolean revokeIfActive(Integer id) {
		return repository.revokeIfActive(id) == 1;
	}

	private RefreshToken toDomain(RefreshTokenEntity entity) {
		return new RefreshToken(
				entity.getId(),
				entity.getUserId(),
				entity.getTokenHash(),
				entity.getExpiresAt(),
				entity.isRevoked(),
				entity.getCreatedAt()
		);
	}
}
