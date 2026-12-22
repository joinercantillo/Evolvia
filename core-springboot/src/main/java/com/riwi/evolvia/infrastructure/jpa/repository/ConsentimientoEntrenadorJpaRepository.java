package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.ConsentimientoEntrenadorEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsentimientoEntrenadorJpaRepository extends JpaRepository<ConsentimientoEntrenadorEntity, Integer> {
	Optional<ConsentimientoEntrenadorEntity> findByTrainerId(Integer trainerId);
}
