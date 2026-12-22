package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.domain.LimitationStatus;
import com.riwi.evolvia.infrastructure.jpa.entity.LimitacionEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LimitacionJpaRepository extends JpaRepository<LimitacionEntity, Integer> {
	List<LimitacionEntity> findByUserIdOrderByIdAsc(Integer userId);

	List<LimitacionEntity> findByUserIdAndStatusOrderByIdAsc(Integer userId, LimitationStatus status);
}
