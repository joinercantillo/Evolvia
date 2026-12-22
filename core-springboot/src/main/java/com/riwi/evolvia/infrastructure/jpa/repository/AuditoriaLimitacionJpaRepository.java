package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.AuditoriaLimitacionEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditoriaLimitacionJpaRepository extends JpaRepository<AuditoriaLimitacionEntity, Long> {
	List<AuditoriaLimitacionEntity> findByTargetUserIdOrderByEventTimestampDesc(Integer targetUserId);
}
