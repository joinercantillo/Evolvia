package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.ConsentimientoUsuarioEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsentimientoUsuarioJpaRepository extends JpaRepository<ConsentimientoUsuarioEntity, Integer> {
	List<ConsentimientoUsuarioEntity> findByUserId(Integer userId);

	Optional<ConsentimientoUsuarioEntity> findByUserIdAndScopeAndVersion(Integer userId, String scope, String version);
}
