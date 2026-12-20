package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.RefreshTokenEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RefreshTokenJpaRepository extends JpaRepository<RefreshTokenEntity, Integer> {
	Optional<RefreshTokenEntity> findByTokenHash(String tokenHash);

	@Modifying
	@Query("update RefreshTokenEntity r set r.revoked = true where r.userId = :userId")
	void revokeAllForUser(@Param("userId") Integer userId);

	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("update RefreshTokenEntity r set r.revoked = true where r.id = :id and r.revoked = false")
	int revokeIfActive(@Param("id") Integer id);
}
