package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.ContraindicacionEntity;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContraindicacionJpaRepository extends JpaRepository<ContraindicacionEntity, Integer> {
	boolean existsByExerciseIdAndLimitationId(Integer exerciseId, Integer limitationId);

	List<ContraindicacionEntity> findByLimitationIdInOrderByIdAsc(Collection<Integer> limitationIds);

	List<ContraindicacionEntity> findByLimitationIdOrderByIdAsc(Integer limitationId);

	List<ContraindicacionEntity> findByExerciseIdOrderByIdAsc(Integer exerciseId);

	List<ContraindicacionEntity> findByLimitationIdAndExerciseIdOrderByIdAsc(Integer limitationId, Integer exerciseId);

	List<ContraindicacionEntity> findAllByOrderByIdAsc();
}
