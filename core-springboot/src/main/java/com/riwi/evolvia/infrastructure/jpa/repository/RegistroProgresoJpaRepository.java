package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.RegistroProgresoEntity;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RegistroProgresoJpaRepository extends JpaRepository<RegistroProgresoEntity, Integer> {
	List<RegistroProgresoEntity> findByMeasurementIdOrderByIdAsc(Integer measurementId);

	List<RegistroProgresoEntity> findByUserIdOrderByDateAscIdAsc(Integer userId);

	List<RegistroProgresoEntity> findByUserIdAndDateGreaterThanEqualOrderByDateAscIdAsc(
			Integer userId,
			LocalDate from
	);

	List<RegistroProgresoEntity> findByUserIdAndDateLessThanEqualOrderByDateAscIdAsc(
			Integer userId,
			LocalDate to
	);

	List<RegistroProgresoEntity> findByUserIdAndDateBetweenOrderByDateAscIdAsc(
			Integer userId,
			LocalDate from,
			LocalDate to
	);

	List<RegistroProgresoEntity> findByUserIdAndIndicatorOrderByDateAscIdAsc(Integer userId, String indicator);

	List<RegistroProgresoEntity> findByUserIdAndIndicatorAndDateGreaterThanEqualOrderByDateAscIdAsc(
			Integer userId,
			String indicator,
			LocalDate from
	);

	List<RegistroProgresoEntity> findByUserIdAndIndicatorAndDateLessThanEqualOrderByDateAscIdAsc(
			Integer userId,
			String indicator,
			LocalDate to
	);

	List<RegistroProgresoEntity> findByUserIdAndIndicatorAndDateBetweenOrderByDateAscIdAsc(
			Integer userId,
			String indicator,
			LocalDate from,
			LocalDate to
	);
}
