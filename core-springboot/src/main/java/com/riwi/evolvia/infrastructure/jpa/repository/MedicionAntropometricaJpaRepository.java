package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.MedicionAntropometricaEntity;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MedicionAntropometricaJpaRepository extends JpaRepository<MedicionAntropometricaEntity, Integer> {
	List<MedicionAntropometricaEntity> findByUserIdOrderByDateAscIdAsc(Integer userId);

	List<MedicionAntropometricaEntity> findByUserIdAndDateGreaterThanEqualOrderByDateAscIdAsc(
			Integer userId,
			LocalDate from
	);

	List<MedicionAntropometricaEntity> findByUserIdAndDateLessThanEqualOrderByDateAscIdAsc(
			Integer userId,
			LocalDate to
	);

	List<MedicionAntropometricaEntity> findByUserIdAndDateBetweenOrderByDateAscIdAsc(
			Integer userId,
			LocalDate from,
			LocalDate to
	);

	Optional<MedicionAntropometricaEntity> findFirstByUserIdOrderByDateDescIdDesc(Integer userId);
}
