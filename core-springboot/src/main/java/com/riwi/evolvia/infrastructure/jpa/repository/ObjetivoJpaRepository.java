package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.ObjetivoEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ObjetivoJpaRepository extends JpaRepository<ObjetivoEntity, Integer> {
	List<ObjetivoEntity> findByUserIdOrderByIdAsc(Integer userId);
}

