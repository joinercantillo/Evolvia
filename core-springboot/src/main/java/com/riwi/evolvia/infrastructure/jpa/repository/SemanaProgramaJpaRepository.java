package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.SemanaProgramaEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SemanaProgramaJpaRepository extends JpaRepository<SemanaProgramaEntity, Integer> {
	List<SemanaProgramaEntity> findByProgramIdOrderByWeekNumberAsc(Integer programId);
}
