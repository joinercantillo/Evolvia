package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.SesionEntrenamientoEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SesionEntrenamientoJpaRepository extends JpaRepository<SesionEntrenamientoEntity, Integer> {
	List<SesionEntrenamientoEntity> findByWeekIdOrderByScheduledAtAscIdAsc(Integer weekId);
}
