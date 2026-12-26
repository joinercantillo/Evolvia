package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.DetalleSesionEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DetalleSesionJpaRepository extends JpaRepository<DetalleSesionEntity, Integer> {
	List<DetalleSesionEntity> findBySessionIdOrderByIdAsc(Integer sessionId);
}
