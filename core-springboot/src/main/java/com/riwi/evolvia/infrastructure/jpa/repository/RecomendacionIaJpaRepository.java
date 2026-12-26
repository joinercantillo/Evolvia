package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.RecomendacionIaEntity;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RecomendacionIaJpaRepository extends JpaRepository<RecomendacionIaEntity, Integer> {
	List<RecomendacionIaEntity> findByUserIdOrderByGeneratedAtDescIdDesc(Integer userId);

	Optional<RecomendacionIaEntity> findByIdAndUserId(Integer id, Integer userId);

	List<RecomendacionIaEntity> findByProgramId(Integer programId);

	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("""
			UPDATE RecomendacionIaEntity r
			SET r.validationStatus = 'INVALIDADA'
			WHERE r.userId = :userId
			  AND r.validationStatus IN ('PENDIENTE_VALIDACION', 'APROBADA')
			""")
	int invalidateAllActiveForUser(@Param("userId") Integer userId);

	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("""
			UPDATE RecomendacionIaEntity r
			SET r.validationStatus = 'INVALIDADA'
			WHERE r.userId = :userId
			  AND r.validationStatus IN ('PENDIENTE_VALIDACION', 'APROBADA')
			  AND r.exerciseId NOT IN :allowedExerciseIds
			""")
	int invalidateNotInAllowedForUser(
			@Param("userId") Integer userId,
			@Param("allowedExerciseIds") Collection<Integer> allowedExerciseIds
	);
}
