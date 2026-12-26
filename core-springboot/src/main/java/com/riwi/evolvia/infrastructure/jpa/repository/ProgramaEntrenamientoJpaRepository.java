package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.ProgramaEntrenamientoEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProgramaEntrenamientoJpaRepository extends JpaRepository<ProgramaEntrenamientoEntity, Integer> {
	List<ProgramaEntrenamientoEntity> findByUserIdOrderByIdDesc(Integer userId);

	Optional<ProgramaEntrenamientoEntity> findByIdAndUserId(Integer id, Integer userId);

	List<ProgramaEntrenamientoEntity> findByUserIdAndValidationStatus(Integer userId, String validationStatus);
}
