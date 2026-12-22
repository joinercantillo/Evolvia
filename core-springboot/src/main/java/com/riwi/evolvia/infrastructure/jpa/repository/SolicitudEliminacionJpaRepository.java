package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.SolicitudEliminacionEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SolicitudEliminacionJpaRepository extends JpaRepository<SolicitudEliminacionEntity, Integer> {
	List<SolicitudEliminacionEntity> findByUserId(Integer userId);

	boolean existsByUserIdAndStatusIn(Integer userId, List<String> statuses);
}
