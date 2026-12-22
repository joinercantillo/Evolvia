package com.riwi.evolvia.infrastructure.jpa.repository;

import com.riwi.evolvia.infrastructure.jpa.entity.EjercicioEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EjercicioJpaRepository extends JpaRepository<EjercicioEntity, Integer> {
	List<EjercicioEntity> findAllByOrderByIdAsc();
}
