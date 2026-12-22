package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.PerfilFisicoEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PerfilFisicoJpaRepository extends JpaRepository<PerfilFisicoEntity, Integer> {
	Optional<PerfilFisicoEntity> findByUserId(Integer userId);
}

